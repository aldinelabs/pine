import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { CHUNK_BYTES, SyncError } from "@pine/account-sync";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  RUNNING_LASTS_MS,
  SessionMoveError,
  SessionMover,
} from "../sessionMove";
import { createTestCipher, TestSyncServer } from "./memorySync";

const WORKSPACE = "workspace";
const SESSION = "019a-session";
let root: string;
let server: TestSyncServer;

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "pine-session-move-"));
  server = new TestSyncServer();
});
afterEach(() => rm(root, { recursive: true, force: true }));

function mover(deviceId: string, statePath?: string) {
  return new SessionMover({
    workspaceId: WORKSPACE,
    deviceId,
    service: server.connect(),
    cipher: createTestCipher(),
    ...(statePath ? { statePath } : {}),
  });
}

async function fill(files: Record<string, string | Uint8Array>) {
  const directory = await mkdtemp(path.join(root, "out-"));
  for (const [name, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(directory, name)), { recursive: true });
    await writeFile(path.join(directory, name), content);
  }
  return directory;
}

async function read(directory: string) {
  const entries = await readdir(directory, {
    recursive: true,
    withFileTypes: true,
  });
  const files: Record<string, string> = {};
  for (const entry of entries)
    if (entry.isFile()) {
      const file = path.join(entry.parentPath, entry.name);
      files[path.relative(directory, file)] = await readFile(file, "utf8");
    }
  return files;
}

const reason = (work: Promise<unknown>) =>
  work.then(
    () => "done",
    (error: unknown) =>
      error instanceof SessionMoveError ? error.reason : String(error),
  );

/** Fails the nth call of a method from now on, once. */
function failOnce(
  when: "before" | "after",
  method: string,
  nth = 1,
): () => boolean {
  let calls = 0;
  let hit = false;
  server[when] = (name) => {
    if (name !== method || ++calls !== nth) return;
    hit = true;
    throw new SyncError("offline");
  };
  return () => hit;
}

describe("handing a conversation over", () => {
  it("brings every file to the other device and makes it the owner", async () => {
    const files = {
      "session.jsonl": "one\ntwo\n",
      "children/a.jsonl": "child",
      "attachments/1": "",
      "attachments/照片.txt": "picture",
    };
    const a = mover("a");
    const b = mover("b");
    await a.handOver(SESSION, await fill(files), "b");
    expect((await b.places()).get(SESSION)).toMatchObject({
      state: "moving",
      from: "a",
      to: "b",
    });
    const target = path.join(root, "in");
    const handover = await b.retrieve(SESSION, target);
    expect(await read(target)).toEqual(files);
    await b.take(SESSION, handover);
    expect(await a.place(SESSION)).toMatchObject({
      state: "here",
      deviceId: "b",
    });
  });

  it("moves back with only what changed, and drops removed files", async () => {
    const big = Buffer.alloc(CHUNK_BYTES * 2 + 7, "x");
    big.write("start");
    const a = mover("a");
    const b = mover("b");
    await a.handOver(SESSION, await fill({ big, gone: "1" }), "b");
    await b.take(SESSION, await b.retrieve(SESSION, path.join(root, "b")));
    server.uploads = 0;
    await b.handOver(SESSION, await fill({ big, added: "2" }), "a");
    // The new file, the list and the place.
    expect(server.uploads).toBe(3);
    const target = path.join(root, "a");
    await a.take(SESSION, await a.retrieve(SESSION, target));
    expect(Object.keys(await read(target)).sort()).toEqual(["added", "big"]);
  });

  it("goes on when file sync commits in between", async () => {
    const a = mover("a");
    let commits = 0;
    server.before = (method) => {
      if (method === "commit" && ++commits < 6) server.bump(WORKSPACE);
    };
    await a.handOver(SESSION, await fill({ one: "1" }), "b");
    expect(await a.place(SESSION)).toMatchObject({ state: "moving" });
  });

  it("refuses a conversation another device has", async () => {
    const a = mover("a");
    const b = mover("b");
    const directory = await fill({ one: "1" });
    await a.handOver(SESSION, directory, "b");
    await b.take(SESSION, await b.retrieve(SESSION, path.join(root, "b")));
    expect(await reason(a.handOver(SESSION, directory, "c"))).toBe("not-here");
    expect(await reason(mover("c").retrieve(SESSION, root))).toBe("withdrawn");
  });

  it("does not let names lead out of the folder", async () => {
    const a = mover("a");
    for (const name of ["place.json", "a/con.txt", "x:y"])
      expect(
        await reason(a.handOver(SESSION, await fill({ [name]: "1" }), "b")),
      ).toBe("damaged");
    expect(await reason(a.place("../other"))).toBe("damaged");
  });

  it("says when the cloud is full and leaves the conversation here", async () => {
    const a = mover("a");
    server.isFull = true;
    expect(
      await reason(a.handOver(SESSION, await fill({ one: "1" }), "b")),
    ).toBe("full");
    expect(await a.place(SESSION)).toBeUndefined();
  });

  it("starts from what it remembers", async () => {
    const statePath = path.join(root, "state", "places.json");
    await mover("a", statePath).handOver(
      SESSION,
      await fill({ one: "1" }),
      "b",
    );
    const asked: number[] = [];
    const service = server.connect();
    const again = new SessionMover({
      workspaceId: WORKSPACE,
      deviceId: "a",
      service: {
        ...service,
        changes: (id, since) => {
          asked.push(since);
          return service.changes(id, since);
        },
      },
      cipher: createTestCipher(),
      statePath,
    });
    expect((await again.places()).size).toBe(1);
    expect(asked).toEqual([server.head(WORKSPACE)]);
  });
});

describe("interruptions", () => {
  it("keeps the conversation here when anything before the handover fails", async () => {
    const directory = await fill({ one: "1", two: "2" });
    for (const [when, method, nth] of [
      ["before", "changes", 1],
      ["before", "missingChunks", 1],
      ["before", "uploadChunks", 1],
      ["after", "uploadChunks", 1],
      ["before", "commit", 1],
      ["after", "commit", 1],
      ["before", "uploadChunks", 2],
    ] as const) {
      server = new TestSyncServer();
      const wasHit = failOnce(when, method, nth);
      let isCommitting = false;
      const a = mover("a");
      await expect(
        a.handOver(SESSION, directory, "b", {
          beforeHandover: async () => {
            isCommitting = true;
          },
        }),
      ).rejects.toThrow("offline");
      expect(wasHit()).toBe(true);
      expect(isCommitting).toBe(false);
      server.before = server.after = undefined;
      expect(await mover("a").place(SESSION)).toBeUndefined();
      // And simply doing it again works.
      await a.handOver(SESSION, directory, "b");
      expect(await a.place(SESSION)).toMatchObject({ state: "moving" });
    }
  });

  it("notices a handover whose reply was lost", async () => {
    failOnce("after", "commit", 2);
    const place = await mover("a").handOver(
      SESSION,
      await fill({ one: "1" }),
      "b",
    );
    expect(place).toMatchObject({ state: "moving", to: "b" });
  });

  /**
   * The service's client sends a commit again when its reply got lost, and
   * hears that it is behind: its own first attempt went through.
   */
  function repeating(meanwhile?: () => Promise<unknown>) {
    const service = server.connect();
    let commits = 0;
    const commit: typeof service.commit = async (...request) => {
      const result = await service.commit(...request);
      if (result.kind !== "committed") return result;
      commits += 1;
      if (commits === 2) await meanwhile?.();
      return service.commit(...request);
    };
    const mover = new SessionMover({
      workspaceId: WORKSPACE,
      deviceId: "a",
      service: { ...service, commit },
      cipher: createTestCipher(),
    });
    return { mover, commits: () => commits };
  }

  it("knows its own commit when the repeated one is behind", async () => {
    const { mover: a, commits } = repeating();
    expect(
      await a.handOver(SESSION, await fill({ one: "1" }), "b"),
    ).toMatchObject({ state: "moving", to: "b" });
    // The files and the handover, each only once.
    expect(commits()).toBe(2);
    expect(await a.cancel(SESSION)).toMatchObject({ deviceId: "a" });
    expect(commits()).toBe(3);

    const b = mover("b");
    await a.handOver(SESSION, await fill({ one: "2" }), "b");
    await b.take(SESSION, await b.retrieve(SESSION, path.join(root, "b")));
    await b.handOver(SESSION, await fill({ one: "3" }), "a");
    const before = commits();
    const back = await a.retrieve(SESSION, path.join(root, "a"));
    expect(await a.take(SESSION, back)).toMatchObject({ deviceId: "a" });
    expect(commits()).toBe(before + 1);
    await a.remove(SESSION);
    expect(await mover("c").place(SESSION)).toBeUndefined();
  });

  it("knows that it handed over when the other already took it", async () => {
    const b = mover("b");
    const { mover: a } = repeating(async () => {
      await b.take(SESSION, await b.retrieve(SESSION, path.join(root, "b")));
    });
    expect(
      await a.handOver(SESSION, await fill({ one: "1" }), "b"),
    ).toMatchObject({ state: "here", deviceId: "b" });
  });

  it("says so when it cannot know, and cancelling settles it", async () => {
    let commits = 0;
    let isOffline = false;
    server.after = (method) => {
      if (method === "commit" && ++commits === 2) isOffline = true;
      if (isOffline) throw new SyncError("offline");
    };
    server.before = () => {
      if (isOffline) throw new SyncError("offline");
    };
    const a = mover("a");
    expect(
      await reason(a.handOver(SESSION, await fill({ one: "1" }), "b")),
    ).toBe("unsettled");
    await expect(a.cancel(SESSION)).rejects.toThrow("offline");
    server.before = server.after = undefined;
    expect(await a.cancel(SESSION)).toMatchObject({
      state: "here",
      deviceId: "a",
    });
    expect(await reason(mover("b").retrieve(SESSION, root))).toBe("withdrawn");
  });

  it("does not let a handover arrive after it was cancelled", async () => {
    // The commit is on its way while the device already gave up on it.
    const service = server.connect();
    let late: (() => Promise<unknown>) | undefined;
    let commits = 0;
    const a = new SessionMover({
      workspaceId: WORKSPACE,
      deviceId: "a",
      cipher: createTestCipher(),
      service: {
        ...service,
        commit: (id, base, changes) => {
          if (++commits !== 2) return service.commit(id, base, changes);
          late = () => service.commit(id, base, changes);
          return Promise.reject(new SyncError("offline"));
        },
      },
    });
    expect(
      await reason(a.handOver(SESSION, await fill({ one: "1" }), "b")),
    ).toBe("unsettled");
    await a.cancel(SESSION);
    expect(await late!()).toMatchObject({ kind: "behind" });
    expect(await a.place(SESSION)).toMatchObject({ deviceId: "a" });
  });

  it("resumes a download and repairs what is broken", async () => {
    const files = { a: "first", b: "second", c: "third" };
    await mover("a").handOver(SESSION, await fill(files), "b");
    const target = path.join(root, "in");
    const b = mover("b");
    failOnce("before", "downloadChunks", 3);
    await expect(b.retrieve(SESSION, target)).rejects.toThrow("offline");
    server.before = undefined;
    await mkdir(target, { recursive: true });
    await writeFile(path.join(target, "b"), "broken");
    await writeFile(path.join(target, "stray"), "x");
    await b.retrieve(SESSION, target);
    expect(await read(target)).toEqual(files);
  });

  it("takes nothing that is incomplete or was changed", async () => {
    await mover("a").handOver(SESSION, await fill({ one: "first" }), "b");
    for (const [id, data] of server.chunks)
      if (Buffer.from(data).toString().endsWith("first"))
        server.chunks.set(
          id,
          data.map((byte) => byte ^ 1),
        );
    expect(
      await reason(mover("b").retrieve(SESSION, path.join(root, "in"))),
    ).toBe("damaged");
    expect(await mover("b").place(SESSION)).toMatchObject({ state: "moving" });
  });

  it("takes it once when the reply is lost", async () => {
    await mover("a").handOver(SESSION, await fill({ one: "1" }), "b");
    const b = mover("b");
    const handover = await b.retrieve(SESSION, path.join(root, "in"));
    failOnce("after", "commit");
    await expect(b.take(SESSION, handover)).rejects.toThrow("offline");
    server.after = undefined;
    const head = server.head(WORKSPACE);
    expect(await b.take(SESSION, handover)).toMatchObject({ deviceId: "b" });
    expect(server.head(WORKSPACE)).toBe(head);
  });
});

describe("cancelling and taking at once", () => {
  it("lets exactly one of them win", async () => {
    for (const first of ["cancel", "take"] as const) {
      server = new TestSyncServer();
      const a = mover("a");
      const b = mover("b");
      await a.handOver(SESSION, await fill({ one: "1" }), "b");
      const handover = await b.retrieve(SESSION, path.join(root, first));
      // Both have read the same state before either commits.
      let waiting = 0;
      let release!: () => void;
      const both = new Promise<void>((resolve) => (release = resolve));
      server.before = async (method) => {
        if (method !== "commit" || waiting >= 2) return;
        if (++waiting === 2) release();
        await both;
      };
      const work = {
        cancel: () => a.cancel(SESSION),
        take: () => reason(b.take(SESSION, handover)),
      };
      const results =
        first === "cancel"
          ? await Promise.all([work.cancel(), work.take()])
          : (await Promise.all([work.take(), work.cancel()])).reverse();
      const place = await mover("c").place(SESSION);
      const owner = place?.state === "here" ? place.deviceId : undefined;
      expect(results[0]).toMatchObject({ state: "here", deviceId: owner });
      expect(results[1]).toBe(owner === "b" ? "done" : "withdrawn");
    }
  });

  it("refuses what was retrieved before a newer handover", async () => {
    const a = mover("a");
    const b = mover("b");
    await a.handOver(SESSION, await fill({ one: "old" }), "b");
    const handover = await b.retrieve(SESSION, path.join(root, "in"));
    await a.cancel(SESSION);
    await a.handOver(SESSION, await fill({ one: "new" }), "b");
    expect(await reason(b.take(SESSION, handover))).toBe("withdrawn");
    const again = await b.retrieve(SESSION, path.join(root, "in"));
    await b.take(SESSION, again);
    expect(await read(path.join(root, "in"))).toEqual({ one: "new" });
  });

  it("stops an upload when asked to", async () => {
    const a = mover("a");
    const stop = new AbortController();
    server.after = (method) => {
      if (method === "uploadChunks") stop.abort();
    };
    await expect(
      a.handOver(SESSION, await fill({ one: "1" }), "b", {
        signal: stop.signal,
      }),
    ).rejects.toThrow();
    expect(await a.place(SESSION)).toBeUndefined();
  });
});

describe("reading places", () => {
  it("does not let one damaged conversation hide the others", async () => {
    const a = mover("a");
    await a.handOver("first", await fill({ one: "1" }), "b");
    const before = new Set(server.chunks.keys());
    await a.handOver("second", await fill({ one: "2" }), "c");
    for (const id of server.chunks.keys())
      if (!before.has(id)) server.chunks.delete(id);
    const places = await mover("b").places();
    expect(places.get("first")).toMatchObject({ to: "b" });
    expect(places.has("second")).toBe(true);
    expect(places.get("second")).toBeUndefined();
  });
});

describe("removing", () => {
  it("removes the cloud's copy only where the conversation is", async () => {
    const a = mover("a");
    const b = mover("b");
    await a.handOver(SESSION, await fill({ one: "1" }), "b");
    await b.take(SESSION, await b.retrieve(SESSION, path.join(root, "in")));
    await a.remove(SESSION);
    expect(await a.place(SESSION)).toMatchObject({ deviceId: "b" });
    await b.remove(SESSION);
    expect(await a.place(SESSION)).toBeUndefined();
  });
});

describe("reading along", () => {
  const files = { one: "1", two: "2" };

  it("lets the other devices read each version", async () => {
    const a = mover("a");
    const b = mover("b");
    const first = await a.publish(SESSION, await fill(files), {
      hasTasks: true,
    });
    expect(first).toMatchObject({ state: "here", deviceId: "a", tasks: true });
    const target = path.join(root, "view");
    expect(await b.read(SESSION, target)).toEqual({
      content: first.content,
      place: first,
    });
    expect(await read(target)).toEqual(files);
    const second = await a.publish(
      SESSION,
      await fill({ one: "1", three: "3" }),
    );
    expect(second.content).toBeGreaterThan(first.content);
    expect(second).not.toHaveProperty("tasks");
    await b.read(SESSION, target);
    expect(await read(target)).toEqual({ one: "1", three: "3" });
    expect(await reason(b.publish(SESSION, target))).toBe("not-here");
  });

  it("commits nothing when nothing changed", async () => {
    const a = mover("a");
    const first = await a.publish(SESSION, await fill(files));
    const head = server.head(WORKSPACE);
    expect(await mover("a").publish(SESSION, await fill(files))).toEqual(first);
    expect(server.head(WORKSPACE)).toBe(head);
  });

  it("changes the version in one step", async () => {
    const a = mover("a");
    await a.publish(SESSION, await fill(files));
    const head = server.head(WORKSPACE);
    await a.publish(SESSION, await fill({ one: "new", three: "3" }));
    expect(server.head(WORKSPACE)).toBe(head + 1);
  });

  it("has no version of what never was in the cloud", async () => {
    expect(await mover("b").read(SESSION, root)).toBeUndefined();
    expect(await mover("a").setRunning(SESSION, true)).toBeUndefined();
  });
});

describe("going on elsewhere", () => {
  async function shared() {
    const a = mover("a");
    const b = mover("b");
    await a.publish(SESSION, await fill({ one: "1" }));
    const version = (await b.read(SESSION, path.join(root, "view")))!;
    return { a, b, version };
  }

  it("takes the version that was read, without the other device", async () => {
    const { a, b, version } = await shared();
    const place = await b.claim(SESSION, version);
    expect(place).toMatchObject({
      state: "here",
      deviceId: "b",
      content: version.content,
    });
    expect(await b.claim(SESSION, version)).toEqual(place);
    expect(await reason(a.publish(SESSION, await fill({ one: "2" })))).toBe(
      "not-here",
    );
    // Still readable for a third one, before anything new is there.
    expect(await mover("c").read(SESSION, path.join(root, "c"))).toMatchObject({
      content: version.content,
    });
  });

  it("refuses a version that is not the last", async () => {
    const { a, b, version } = await shared();
    await a.publish(SESSION, await fill({ one: "2" }));
    expect(await reason(b.claim(SESSION, version))).toBe("withdrawn");
  });

  it("waits for the other device to stop, unless that is gone", async () => {
    const { a, b, version } = await shared();
    await a.setRunning(SESSION, true);
    expect(await reason(b.claim(SESSION, version))).toBe("running");
    await a.setRunning(SESSION, false);
    await a.setRunning(SESSION, true);
    const later = new SessionMover({
      workspaceId: WORKSPACE,
      deviceId: "b",
      service: server.connect(),
      cipher: createTestCipher(),
      now: () => Date.now() + RUNNING_LASTS_MS,
    });
    expect(await later.claim(SESSION, version)).toMatchObject({
      deviceId: "b",
    });
    expect(await reason(a.setRunning(SESSION, true))).toBe("not-here");
  });

  it("lets exactly one device win", async () => {
    const { a, b, version } = await shared();
    const c = mover("c");
    let waiting = 0;
    let release!: () => void;
    const all = new Promise<void>((resolve) => (release = resolve));
    server.before = async (method) => {
      if (method !== "commit" || waiting >= 3) return;
      if (++waiting === 3) release();
      await all;
    };
    const results = await Promise.all([
      reason(b.claim(SESSION, version)),
      reason(c.claim(SESSION, version)),
      reason(a.setRunning(SESSION, true)),
    ]);
    const place = await mover("d").place(SESSION);
    const owner = place?.state === "here" ? place.deviceId : undefined;
    expect(results.filter((result) => result === "done")).toHaveLength(1);
    expect(results["bca".indexOf(owner!)]).toBe("done");
  });
});
