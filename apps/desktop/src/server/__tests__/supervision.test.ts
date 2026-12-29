// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PineActivity } from "../../main/core/host";
import {
  Supervision,
  supervisorChannel,
  type SupervisedMessage,
  type SupervisedPine,
} from "../supervision";

const idle: PineActivity = {
  running: [],
  waiting: 0,
  tasks: 0,
  automations: 0,
};

function setup() {
  const sent: SupervisedMessage[] = [];
  let receive: (message: unknown) => void = () => undefined;
  const supervision = new Supervision({
    send: (message) => sent.push(message),
    onMessage: (listener) => (receive = listener),
  });
  return { sent, supervision, receive: (message: unknown) => receive(message) };
}

const quietPine: SupervisedPine = {
  activity: () => idle,
  continueCutOff: () => Promise.resolve(),
  conversations: { follow: () => () => undefined },
  syncActivity: () => undefined,
  settle: () => Promise.resolve(),
};
const cloudEnv = {
  PINE_SUPERVISED_SYNC_URL: "http://sync.pine.internal/",
  PINE_SUPERVISED_ACCOUNT: "someone",
};

afterEach(() => vi.useRealTimers());

describe("Supervision", () => {
  it("is off unless the program that started Pine asked for it", () => {
    expect(supervisorChannel({})).toBeUndefined();
  });

  it("reports activity only when it changed", () => {
    vi.useFakeTimers();
    const { sent, supervision } = setup();
    let activity = idle;
    supervision.start({ ...quietPine, activity: () => activity });
    vi.advanceTimersByTime(5_000);
    expect(sent).toEqual([
      { type: "ready" },
      { type: "activity", activity: idle },
    ]);
    activity = { ...idle, running: [{ sessionId: "s", projectId: "p" }] };
    vi.advanceTimersByTime(1_000);
    expect(sent.at(-1)).toEqual({ type: "activity", activity });
    supervision.stop();
  });

  it("asks for tokens and fails when none is given", async () => {
    const { sent, supervision, receive } = setup();
    const access = supervision.octavoAccess({
      PINE_SUPERVISED_OCTAVO_URL: "https://octavo.example",
    });
    const first = access?.accessToken();
    receive({ type: "access-token", id: 1, token: "token" });
    await expect(first).resolves.toBe("token");
    const second = access?.accessToken("token");
    expect(sent.at(-1)).toEqual({
      type: "access-token",
      id: 2,
      rejected: "token",
    });
    receive({ type: "access-token", id: 2 });
    await expect(second).rejects.toThrow("not available");
  });

  it("goes on with the next session when one cannot continue", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { supervision, receive } = setup();
    const continued: string[] = [];
    supervision.start({
      ...quietPine,
      continueCutOff: (_project, session) => {
        if (session === "gone") return Promise.reject(new Error("gone"));
        continued.push(session);
        return Promise.resolve();
      },
    });
    receive({
      type: "continue",
      sessions: [
        { sessionId: "gone", projectId: "p" },
        { sessionId: 3 },
        { sessionId: "kept", projectId: "p" },
      ],
    });
    await vi.waitFor(() => expect(continued).toEqual(["kept"]));
    supervision.stop();
  });

  it("is the account's machine once it is told whose sync it is", async () => {
    const { sent, supervision, receive } = setup();
    expect(supervision.cloudMachine({}, "/home/pine")).toBeUndefined();
    const cloud = supervision.cloudMachine(cloudEnv, "/home/pine");
    expect(cloud).toMatchObject({
      deviceId: "pine-cloud",
      accountId: "someone",
      syncUrl: "http://sync.pine.internal",
      projectsDirectory: "/home/pine/projects",
    });
    const resource = "http://sync.pine.internal";
    const both = Promise.all([cloud?.accessToken(), cloud?.accessToken()]);
    expect(sent).toEqual([{ type: "access-token", id: 1, resource }]);
    receive({ type: "access-token", id: 1, token: "random" });
    await expect(both).resolves.toEqual(["random", "random"]);
    await cloud?.accessToken();
    expect(sent).toHaveLength(1);

    const renewed = cloud?.accessToken("random");
    await vi.waitFor(() =>
      expect(sent.at(-1)).toEqual({
        type: "access-token",
        id: 2,
        resource,
        rejected: "random",
      }),
    );
    receive({ type: "access-token", id: 2, token: "other" });
    await expect(renewed).resolves.toBe("other");
    await expect(cloud?.accessToken("random")).resolves.toBe("other");
  });

  it("reports conversations, and sync when it changed", () => {
    vi.useFakeTimers();
    const { sent, supervision } = setup();
    let hear: Parameters<SupervisedPine["conversations"]["follow"]>[0];
    let isBusy = true;
    supervision.start({
      ...quietPine,
      conversations: {
        follow: (listener) => {
          hear = listener;
          return () => undefined;
        },
      },
      syncActivity: () => ({ isLocked: false, isBusy }),
    });
    hear!([]);
    expect(sent.slice(-2)).toEqual([
      { type: "sync", isLocked: false, isBusy: true },
      { type: "conversations", conversations: [] },
    ]);
    vi.advanceTimersByTime(3_000);
    isBusy = false;
    vi.advanceTimersByTime(3_000);
    expect(sent.filter(({ type }) => type === "sync")).toHaveLength(2);
    supervision.stop();
  });

  it("answers that it settled even when sync could not finish", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { sent, supervision, receive } = setup();
    supervision.start({
      ...quietPine,
      settle: () => Promise.reject(new Error("offline")),
    });
    receive({ type: "settle", id: 7 });
    await vi.waitFor(() =>
      expect(sent.at(-1)).toEqual({ type: "settled", id: 7 }),
    );
    supervision.stop();
  });
});
