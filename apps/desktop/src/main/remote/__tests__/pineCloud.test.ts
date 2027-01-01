// @vitest-environment node
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cloudConnection } from "../../../shared/pineCloud";
import { unlockCloud } from "../cloudUnlock";
import type { DeviceLinkState } from "../deviceLink";
import { CloudRoute, type PineCloud } from "../pineCloud";
import { cloudConversation, connectTo, FakeCloud } from "./fakeCloud";

let directory: string;
let service: FakeCloud;
let cloud: PineCloud;
let userId: string | undefined;
const routes: CloudRoute[] = [];

const filePath = () => path.join(directory, "pine-cloud.json");
const make = () =>
  connectTo(service, { filePath: filePath(), userId: () => userId });

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "pine-cloud-"));
  service = new FakeCloud();
  userId = "ann";
  cloud = make();
});
afterEach(async () => {
  for (const route of routes.splice(0)) route.close();
  cloud.stop();
  await rm(directory, { recursive: true, force: true, maxRetries: 5 });
});

async function open(isWanted = false) {
  const states: DeviceLinkState[] = [];
  const route = new CloudRoute(cloud, {
    onState: (state) => states.push(state),
    isBackground: () => !isWanted,
  });
  routes.push(route);
  await cloud.start();
  route.connect({ ask: isWanted });
  await vi.waitFor(() => expect(service.sockets.size).toBe(1));
  await vi.waitFor(() => expect(cloud.view).toBeDefined());
  return { route, states };
}

const get = (pathname: string, init?: RequestInit) =>
  new Request(`https://pine.invalid${pathname}`, init);

describe("who may use it", () => {
  it("is remembered for starting without a network", async () => {
    await cloud.start();
    await vi.waitFor(() => expect(cloud.isAllowed).toBe(true));
    await vi.waitFor(async () =>
      expect(JSON.parse(await readFile(filePath(), "utf8"))).toEqual({
        userId: "ann",
      }),
    );
    cloud.stop();
    service.isDown = true;
    cloud = make();
    await cloud.start();
    expect(cloud.isAllowed).toBe(true);
  });

  it("is nobody the service refuses, also later", async () => {
    await cloud.start();
    await vi.waitFor(() => expect(cloud.isAllowed).toBe(true));
    service.isAllowed = false;
    await cloud.refresh();
    expect(cloud.isAllowed).toBe(false);
    expect(cloud.connection).toEqual({
      state: "failed",
      problem: "not-allowed",
    });
    await vi.waitFor(() => expect(readFile(filePath())).rejects.toThrow());
  });

  it("asks again at once when told that the plan may have changed", async () => {
    service.isAllowed = false;
    service.refusalPlan = "pro";
    await cloud.start();
    await vi.waitFor(() => expect(cloud.connection.state).toBe("failed"));
    service.isAllowed = true;
    await cloud.refresh();
    expect(cloud.isAllowed).toBe(false);
    await cloud.recheck();
    expect(cloud.isAllowed).toBe(true);
  });

  it("does not ask again after a refusal that names no plan", async () => {
    service.isAllowed = false;
    await cloud.start();
    await vi.waitFor(() => expect(cloud.connection.state).toBe("failed"));
    const asked = service.requests.length;
    await cloud.recheck();
    expect(service.requests).toHaveLength(asked);
  });

  it("is not decided by a request that was refused for another reason", async () => {
    await cloud.start();
    await vi.waitFor(() => expect(cloud.isAllowed).toBe(true));
    service.isAllowed = false;
    service.refusalCode = "origin_not_allowed";
    await cloud.refresh();
    expect(cloud.isAllowed).toBe(true);
  });

  it("is only the person signed in", async () => {
    await open();
    userId = undefined;
    cloud.accountChanged();
    expect(cloud.isAllowed).toBe(false);
    expect(cloud.view).toBeUndefined();
    expect(service.sockets.size).toBe(0);
    userId = "bob";
    cloud.accountChanged();
    await vi.waitFor(() => expect(cloud.isAllowed).toBe(true));
  });
});

describe("looking at it", () => {
  it("wakes nothing, and lists the conversations it had", async () => {
    service.view = { state: "asleep", conversations: [cloudConversation] };
    const { route } = await open();
    const reader = (await route.handle(get("/api/conversations")))
      .body!.pipeThrough(new TextDecoderStream())
      .getReader();
    expect(JSON.parse((await reader.read()).value!)).toEqual({
      conversations: [cloudConversation],
    });
    service.set({ conversations: [] });
    expect(JSON.parse((await reader.read()).value!)).toEqual({
      conversations: [],
    });
    expect(await (await route.handle(get("/session"))).text()).toBe("page");
    expect(service.paths()).toContain("GET /pine/session");
    expect(service.wakes).toEqual([]);
    await reader.cancel();
  });

  it("holds a page's requests until a person wakes it", async () => {
    const { route } = await open();
    const answer = route.handle(get("/api/invoke", { method: "POST" }));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(service.wakes).toEqual([]);
    expect(service.paths()).not.toContain("POST /api/invoke");
    route.use();
    expect((await answer).status).toBe(200);
    expect(service.wakes).toEqual(["own"]);
  });

  it("gives up a request that its page no longer waits for", async () => {
    const { route } = await open();
    const page = new AbortController();
    const answer = route.handle(get("/api/invoke", { signal: page.signal }));
    page.abort();
    expect((await answer).status).toBe(502);
  });
});

describe("using it", () => {
  it("tells the service every so often, not each time", async () => {
    const { route } = await open(true);
    await vi.waitFor(() => expect(cloud.view?.state).toBe("awake"));
    route.use();
    route.use();
    expect(service.wakes).toHaveLength(1);
    service.set({ state: "asleep" });
    route.use();
    await vi.waitFor(() => expect(service.wakes).toHaveLength(2));
  });

  it("waits for the machine when Pine itself was asked for something", async () => {
    service.startsAtOnce = false;
    const { route } = await open();
    const answer = route.handle(
      get("/api/invoke", { method: "POST", body: "{}" }),
      { wakes: true },
    );
    await vi.waitFor(() => expect(cloud.view?.state).toBe("waking"));
    service.view = { state: "awake" };
    expect((await answer).status).toBe(200);
    expect(service.requests.at(-1)).toMatchObject({
      path: "/api/invoke",
      body: "{}",
    });
  });

  it.each([
    [402, "used-up"],
    [503, "not-started"],
  ])("says why it does not start (%i)", async (refusal, problem) => {
    service.refusal = refusal;
    const { route } = await open();
    const answer = await route.handle(get("/api/invoke"), { wakes: true });
    expect(answer.status).toBe(refusal);
    expect(cloudConnection(route.state, cloud.status)).toEqual({
      state: "failed",
      problem,
    });
  });

  it("ends the event stream when the machine wants to sleep", async () => {
    const { route } = await open(true);
    await vi.waitFor(() => expect(cloud.view?.state).toBe("awake"));
    const reader = (await route.handle(get("/api/events"))).body!.getReader();
    service.events!.enqueue(new TextEncoder().encode("data: 1\n\n"));
    expect((await reader.read()).done).toBe(false);
    service.set({ state: "stopping" });
    expect((await reader.read()).done).toBe(true);
  });
});

it("does not wake a machine that fell asleep for the page's next stream", async () => {
  const { route } = await open(true);
  await vi.waitFor(() => expect(cloud.view?.state).toBe("awake"));
  const reader = (await route.handle(get("/api/events"))).body!.getReader();
  // The stream ends before the service said why.
  service.view = { state: "asleep" };
  service.events!.close();
  expect((await reader.read()).done).toBe(true);
  const page = new AbortController();
  const next = route.handle(get("/api/events", { signal: page.signal }));
  await vi.waitFor(() => expect(cloud.view?.state).toBe("asleep"));
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(
    service.paths().filter((path) => path === "GET /api/events"),
  ).toHaveLength(1);
  page.abort();
  await next;
});

describe("the way there", () => {
  it("carries the token, never the page's own secrets", async () => {
    const { route } = await open(true);
    const answer = await route.handle(
      get("/assets/app.js", {
        headers: {
          Accept: "text/javascript",
          Authorization: "Bearer page",
          "X-Pine-Device": "someone",
        },
      }),
    );
    expect(answer.headers.has("set-cookie")).toBe(false);
    const { headers } = service.requests.at(-1)!;
    expect(headers.get("accept")).toBe("text/javascript");
    expect(headers.get("authorization")).toBe("Bearer token-1");
    expect(headers.get("x-pine-device")).toBe("own");
    expect(headers.get("x-pine-device-name")).toBe(
      encodeURIComponent("Ann’s Mac"),
    );
    expect(service.socketHeaders[0]).toMatchObject({
      Authorization: "Bearer token-1",
    });
  });

  it("renews a refused token once", async () => {
    service.validToken = "token-2";
    await cloud.start();
    await vi.waitFor(() => expect(cloud.isAllowed).toBe(true));
    service.validToken = "token-3";
    await cloud.refresh();
    expect(cloud.connection.state).not.toBe("connected");
    expect(service.requests).toHaveLength(4);
  });

  it("comes back by itself after a cut", async () => {
    const { states } = await open();
    service.cut();
    await vi.waitFor(() =>
      expect(cloud.connection).toEqual({ state: "reconnecting" }),
    );
    await vi.waitFor(() =>
      expect(cloud.connection).toEqual({ state: "failed", problem: "network" }),
    );
    service.isDown = false;
    service.view = { state: "awake" };
    await vi.waitFor(() => expect(cloud.view?.state).toBe("awake"));
    expect(cloud.connection).toEqual({ state: "connected" });
    expect(states.at(-1)).toEqual({ state: "connected" });
  });

  it("ends with the last one who looks", async () => {
    const { route } = await open();
    route.close();
    expect(service.sockets.size).toBe(0);
  });
});

describe("letting it open the private key", () => {
  const status = { isLocked: false } as never;

  it("answers with the code that it gave", async () => {
    service.view = { state: "awake", isLocked: true };
    await open(true);
    const waiting = { id: "machine", code: "123456" };
    const answerUnlock = vi.fn(() => {
      service.set({ isLocked: false });
      return Promise.resolve({ ok: true as const });
    });
    const asked: string[] = [];
    expect(
      await unlockCloud({
        cloud,
        invoke: (_id, channel) => {
          asked.push(channel);
          return Promise.resolve(
            asked.length === 1 ? { ok: true } : { waiting },
          );
        },
        sync: { status: () => status, answerUnlock },
      }),
    ).toEqual({ ok: true });
    expect(asked).toEqual([
      "account-sync:request-unlock",
      "account-sync:privacy",
    ]);
    expect(answerUnlock).toHaveBeenCalledWith(waiting);
  });

  it("does not start a machine that this device cannot let in", async () => {
    const invoke = vi.fn();
    expect(
      await unlockCloud({
        cloud,
        invoke,
        sync: {
          status: () => ({ isLocked: true }) as never,
          answerUnlock: vi.fn(),
        },
      }),
    ).toEqual({ ok: false, problem: "locked" });
    expect(invoke).not.toHaveBeenCalled();
  });

  it("says when it cannot be reached or gives no code", async () => {
    const unlock = (invoke: () => Promise<unknown>) =>
      unlockCloud({
        cloud,
        invoke,
        sync: { status: () => status, answerUnlock: vi.fn() },
      });
    expect(await unlock(() => Promise.reject(new Error("gone")))).toEqual({
      ok: false,
      problem: "offline",
    });
    expect(await unlock(() => Promise.resolve({ ok: true }))).toEqual({
      ok: false,
      problem: "failed",
    });
  });
});
