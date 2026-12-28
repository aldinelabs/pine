// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PineActivity } from "../../main/core/host";
import {
  Supervision,
  supervisorChannel,
  type SupervisedMessage,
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

afterEach(() => vi.useRealTimers());

describe("Supervision", () => {
  it("is off unless the program that started Pine asked for it", () => {
    expect(supervisorChannel({})).toBeUndefined();
  });

  it("reports activity only when it changed", () => {
    vi.useFakeTimers();
    const { sent, supervision } = setup();
    let activity = idle;
    supervision.start({
      activity: () => activity,
      continueCutOff: () => Promise.resolve(),
    });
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
      activity: () => idle,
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
});
