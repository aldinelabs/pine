import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type AccountKeyState,
  createSyncService,
  MOST_TRANSFER_BYTES,
  SyncError,
  type SyncEvent,
  type SyncServiceOptions,
} from "..";
import { decodeChunks, encodeChunks, splitUpload } from "../transfer";

interface Call {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
}
type Reply = Response | Error | ((call: Call) => Response);

const json = (body: unknown, status = 200) => Response.json(body, { status });
const status = (code: number, headers?: Record<string, string>) =>
  new Response(null, { status: code, headers });
const refused = (code: string, httpStatus: number) =>
  json({ error: { code, message: "secret words" } }, httpStatus);

function setup(replies: Reply[], overrides: Partial<SyncServiceOptions> = {}) {
  const calls: Call[] = [];
  const waits: number[] = [];
  const token = vi.fn(async (rejected?: string) => (rejected ? "t2" : "t1"));
  const service = createSyncService({
    url: "https://sync.example",
    token,
    fetch: (async (url: string, init: RequestInit) => {
      const call: Call = {
        method: init.method!,
        path: String(url).replace("https://sync.example", ""),
        headers: init.headers as Record<string, string>,
        body: typeof init.body === "string" ? JSON.parse(init.body) : init.body,
      };
      calls.push(call);
      const reply = replies.shift();
      if (!reply) throw new Error("No reply left.");
      if (reply instanceof Error) throw reply;
      return typeof reply === "function" ? reply(call) : reply;
    }) as unknown as typeof fetch,
    openSocket: () => {
      throw new Error("No socket.");
    },
    sleep: async (ms) => {
      waits.push(ms);
    },
    ...overrides,
  });
  return { service, calls, waits, token };
}

const usage = { bytes: 1, limit: 2 };
const state: AccountKeyState = {
  keyId: "k",
  mode: "managed",
  key: "secret",
  locks: [],
};

describe("requests", () => {
  it("renews a refused token once", async () => {
    const { service, calls, token } = setup([status(401), json(usage)]);
    expect(await service.usage()).toEqual(usage);
    expect(calls.map(({ headers }) => headers.Authorization)).toEqual([
      "Bearer t1",
      "Bearer t2",
    ]);
    expect(token).toHaveBeenLastCalledWith("t1");

    const twice = setup([status(401), status(401)]);
    await expect(twice.service.usage()).rejects.toMatchObject({
      reason: "signed-out",
    });
  });

  it("tells why there is no token", async () => {
    const failing = (error: Error) =>
      setup([], { token: () => Promise.reject(error) }).service.usage();
    await expect(
      failing(Object.assign(new Error(), { code: "signed-out" })),
    ).rejects.toMatchObject({ reason: "signed-out" });
    await expect(failing(new Error())).rejects.toMatchObject({
      reason: "offline",
    });
  });

  it("repeats what may work later, waiting longer each time", async () => {
    const { service, waits } = setup([
      new TypeError("fetch failed"),
      status(503),
      status(429, { "retry-after": "7" }),
      json(usage),
    ]);
    expect(await service.usage()).toEqual(usage);
    expect(waits[0]).toBeLessThanOrEqual(500);
    expect(waits[1]).toBeGreaterThanOrEqual(500);
    expect(waits[2]).toBe(7_000);
  });

  it("gives up in the end", async () => {
    const offline = setup(Array.from({ length: 5 }, () => new TypeError()));
    await expect(offline.service.usage()).rejects.toMatchObject({
      reason: "offline",
    });
    const patient = setup([status(429, { "retry-after": "3600" })]);
    await expect(patient.service.usage()).rejects.toMatchObject({
      reason: "unavailable",
    });
    expect(patient.calls).toHaveLength(1);
  });

  it("tells a plan's refusal from the others", async () => {
    const { service } = setup([refused("paid_plan_required", 403)]);
    await expect(service.usage()).rejects.toMatchObject({
      reason: "needs-plan",
      message: "paid_plan_required",
    });
  });

  it("names refusals by code only", async () => {
    const { service } = setup([
      refused("not_allowed", 403),
      refused("conflict", 409),
      new Response("<html>", { status: 413 }),
    ]);
    await expect(service.usage()).rejects.toMatchObject({
      reason: "not-allowed",
      message: "not_allowed",
    });
    await expect(service.setKeys(state, "x")).rejects.toMatchObject({
      reason: "rejected",
      message: "conflict",
    });
    await expect(service.usage()).rejects.toMatchObject({
      reason: "rejected",
      message: "http_413",
    });
  });

  it("refuses answers that do not fit", async () => {
    const { service } = setup([
      json({ bytes: -1, limit: 2 }),
      new Response("not json"),
      json({ ...state, key: undefined }),
      json({ kind: "committed" }),
      json({
        head: 1,
        isComplete: true,
        changes: [{ key: "a", file: { key: "b", meta: "", chunks: [] } }],
      }),
      json({ chunks: ["never-asked"] }),
    ]);
    const invalid = { reason: "unavailable", message: "invalid_answer" };
    await expect(service.usage()).rejects.toMatchObject(invalid);
    await expect(service.usage()).rejects.toMatchObject(invalid);
    await expect(service.keys()).rejects.toMatchObject(invalid);
    await expect(service.commit("w", 0, [])).rejects.toMatchObject(invalid);
    await expect(service.changes("w", 0)).rejects.toMatchObject(invalid);
    await expect(service.missingChunks("w", ["a"])).rejects.toMatchObject(
      invalid,
    );
  });

  it("follows the documented paths", async () => {
    const { service, calls } = setup([
      status(404),
      status(204),
      json({ sealedKey: null }),
      status(204),
      json({ head: 3, isComplete: false, changes: [] }),
      json({ kind: "behind", head: 4 }),
      status(204),
    ]);
    expect(await service.keys()).toBeUndefined();
    expect(await service.unlockAnswer("r/1")).toBeUndefined();
    expect(await service.unlockAnswer("r")).toBeNull();
    await service.answerUnlock("r", "sealed");
    await service.changes("w", 2);
    expect(await service.commit("w", 2, [])).toEqual({
      kind: "behind",
      head: 4,
    });
    await service.removeLock("k", "l");
    expect(calls.map(({ method, path }) => `${method} ${path}`)).toEqual([
      "GET /v1/keys",
      "GET /v1/keys/requests/r%2F1/answer",
      "GET /v1/keys/requests/r/answer",
      "PUT /v1/keys/requests/r/answer",
      "GET /v1/workspaces/w/changes?since=2",
      "POST /v1/workspaces/w/commits",
      "DELETE /v1/keys/k/locks/l",
    ]);
    expect(calls[3]!.body).toEqual({ sealedKey: "sealed" });
    await expect(service.deleteWorkspace("..")).rejects.toThrow(SyncError);
  });

  it("recognizes its own change after a lost reply", async () => {
    const keys = setup([
      new TypeError(),
      refused("conflict", 409),
      json(state),
    ]);
    expect(await keys.service.setKeys(state, undefined)).toEqual(state);

    const other = setup([
      new TypeError(),
      refused("conflict", 409),
      json({ ...state, keyId: "other" }),
    ]);
    await expect(other.service.setKeys(state, undefined)).rejects.toThrow(
      "conflict",
    );

    const made = {
      id: "w",
      keyId: "k",
      info: "i",
      head: 0,
      bytes: 0,
      createdAt: 1,
      updatedAt: 1,
    };
    const workspace = setup([
      status(502),
      refused("conflict", 409),
      json({ workspaces: [made] }),
    ]);
    expect(await workspace.service.createWorkspace(made)).toEqual(made);
  });

  it("only talks to https, or to this computer", () => {
    const at = (url: string) => () => setup([], { url });
    expect(at("http://sync.example")).toThrow();
    expect(at("http://localhost:8787")).not.toThrow();
    // Names that only the machine's own supervisor answers.
    expect(() =>
      setup([], { url: "http://sync.internal", isInternal: true }),
    ).not.toThrow();
  });
});

describe("chunks", () => {
  const chunk = (id: string, size: number) => ({
    id,
    data: new Uint8Array(size).fill(7),
  });

  it("uses the documented bytes", () => {
    const bytes = encodeChunks([{ id: "ab", data: new Uint8Array([9, 8, 7]) }]);
    expect([...bytes]).toEqual([2, 97, 98, 0, 0, 0, 3, 9, 8, 7]);
    expect(decodeChunks(bytes)).toEqual([
      { id: "ab", data: new Uint8Array([9, 8, 7]) },
    ]);
    expect(() => decodeChunks(bytes.subarray(0, 9))).toThrow();
    expect(() => decodeChunks(bytes.subarray(0, 4))).toThrow();
    expect(() => encodeChunks([chunk("é", 1)])).toThrow();
  });

  it("splits uploads at the limit", () => {
    const groups = splitUpload(
      ["a", "b", "c", "d", "e"].map((id) => chunk(id, 4 * 1024 * 1024 + 29)),
    );
    expect(groups.map((group) => group.length)).toEqual([3, 2]);
    for (const group of groups)
      expect(encodeChunks(group).length).toBeLessThanOrEqual(
        MOST_TRANSFER_BYTES,
      );
    expect(splitUpload([])).toEqual([]);
  });

  it("asks again for what a download left out", async () => {
    const answer = (...ids: string[]) =>
      new Response(encodeChunks(ids.map((id) => chunk(id, 2))));
    const { service, calls } = setup([answer("a", "b"), answer("c")]);
    const received = await service.downloadChunks("w", ["a", "b", "c", "a"]);
    expect(received.map(({ id }) => id)).toEqual(["a", "b", "c"]);
    expect(calls[1]!.body).toEqual({ chunks: ["c"] });

    const empty = setup([answer()]);
    await expect(
      empty.service.downloadChunks("w", ["a"]),
    ).rejects.toMatchObject({ reason: "rejected" });
    const foreign = setup([answer("z")]);
    await expect(
      foreign.service.downloadChunks("w", ["a"]),
    ).rejects.toMatchObject({ reason: "unavailable" });
  });
});

describe("listen", () => {
  class FakeSocket {
    readonly listeners = new Map<string, (event: { data: unknown }) => void>();
    isClosed = false;
    constructor(readonly headers: Record<string, string>) {}
    addEventListener(
      type: string,
      listener: (event: { data: unknown }) => void,
    ) {
      this.listeners.set(type, listener);
    }
    fire(type: string, data?: unknown) {
      this.listeners.get(type)?.({ data });
    }
    close() {
      this.isClosed = true;
    }
  }

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function connect(replies: Reply[]) {
    const sockets: FakeSocket[] = [];
    const urls: string[] = [];
    const made = setup(replies, {
      openSocket: (url, headers) => {
        urls.push(url);
        const socket = new FakeSocket(headers);
        sockets.push(socket);
        return socket;
      },
    });
    const events: SyncEvent[] = [];
    const stop = made.service.listen((event) => events.push(event));
    return { ...made, sockets, urls, events, stop };
  }

  it("closes a connection that is made only after it was told to stop", async () => {
    let made!: (socket: FakeSocket) => void;
    const { service } = setup([], {
      openSocket: () => new Promise<FakeSocket>((resolve) => (made = resolve)),
    });
    const stop = service.listen(() => undefined);
    await vi.advanceTimersByTimeAsync(0);
    stop();
    const socket = new FakeSocket({});
    made(socket);
    await vi.advanceTimersByTimeAsync(0);
    expect(socket.isClosed).toBe(true);
  });

  it("passes on valid events and stops when told", async () => {
    const { sockets, urls, events, stop } = connect([]);
    await vi.advanceTimersByTimeAsync(0);
    expect(urls).toEqual(["wss://sync.example/v1/events"]);
    expect(sockets[0]!.headers).toEqual({ Authorization: "Bearer t1" });
    sockets[0]!.fire("open");
    sockets[0]!.fire("message", '{"type":"keys"}');
    sockets[0]!.fire("message", '{"type":"workspace","id":"w"}');
    sockets[0]!.fire("message", "nonsense");
    expect(events).toEqual([{ type: "keys" }]);
    stop();
    expect(sockets[0]!.isClosed).toBe(true);
    sockets[0]!.fire("message", '{"type":"keys"}');
    sockets[0]!.fire("close");
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(events).toHaveLength(1);
    expect(sockets).toHaveLength(1);
  });

  it("reconnects and reports what it may have missed", async () => {
    const workspace = {
      id: "w",
      keyId: "k",
      info: "",
      head: 5,
      bytes: 0,
      createdAt: 1,
      updatedAt: 1,
    };
    const { sockets, events, stop } = connect([
      json({ revision: 3, items: {} }),
      json({ workspaces: [workspace] }),
    ]);
    await vi.advanceTimersByTimeAsync(0);
    sockets[0]!.fire("open");
    sockets[0]!.fire("close");
    await vi.advanceTimersByTimeAsync(1_000);
    sockets[1]!.fire("open");
    await vi.advanceTimersByTimeAsync(0);
    expect(events).toEqual([
      { type: "keys" },
      { type: "workspaces" },
      { type: "settings", revision: 3 },
      { type: "workspace", id: "w", head: 5 },
    ]);
    stop();
  });

  it("reports what it may read when the account has only a part", async () => {
    const refusal = () => json({ error: { code: "not_allowed" } }, 403);
    const { sockets, events, stop } = connect([
      json({ revision: 3, items: {} }),
      refusal(),
    ]);
    await vi.advanceTimersByTimeAsync(0);
    sockets[0]!.fire("open");
    sockets[0]!.fire("close");
    await vi.advanceTimersByTimeAsync(1_000);
    sockets[1]!.fire("open");
    await vi.advanceTimersByTimeAsync(0);
    expect(events).toEqual([
      { type: "keys" },
      { type: "workspaces" },
      { type: "settings", revision: 3 },
    ]);
    // The connection stays.
    await vi.advanceTimersByTimeAsync(60_000);
    expect(sockets).toHaveLength(2);
    stop();
  });

  it("renews the token when the handshake is refused", async () => {
    const { sockets, token, stop } = connect([status(401), json(usage)]);
    await vi.advanceTimersByTimeAsync(0);
    sockets[0]!.fire("error");
    sockets[0]!.fire("close");
    await vi.advanceTimersByTimeAsync(1_000);
    expect(token).toHaveBeenCalledWith("t1");
    expect(sockets).toHaveLength(2);
    stop();
  });

  it("replaces a connection that may have died silently", async () => {
    const { sockets, stop } = connect([]);
    await vi.advanceTimersByTimeAsync(0);
    sockets[0]!.fire("open");
    await vi.advanceTimersByTimeAsync(15 * 60_000 + 10);
    expect(sockets[0]!.isClosed).toBe(true);
    expect(sockets).toHaveLength(2);
    stop();
  });
});
