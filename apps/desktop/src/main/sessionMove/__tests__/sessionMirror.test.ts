// @vitest-environment node
import { cp, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { SyncError } from "@pine/account-sync";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RUNNING_LASTS_MS } from "../../../../../../packages/workspace-sync/src/sessionMove";
import {
  parseAttachmentMessage,
  serializeAttachmentMessage,
} from "../../../shared/attachments";
import { pathAfterMoves, sessionMovesOf } from "../../../shared/movedSessions";
import { packSession } from "../sessionPackage";
import { sideChatsDirectory } from "../../sideChats";
import {
  CHILD,
  PROJECT,
  ROOT,
  TestNetwork,
  WORKSPACE,
  type TestDevice,
} from "./devices";

let root: string;
let network: TestNetwork;
let a: TestDevice;
let b: TestDevice;

const target = { projectId: PROJECT, sessionId: ROOT };
const ok = { ok: true };
const OTHER = "44444444-4444-4444-8444-444444444444";

const look = async (...devices: TestDevice[]) => {
  for (const device of devices) await device.moves.check(PROJECT);
};
const goOffline = () => {
  network.server.before = () => {
    throw new SyncError("offline", "offline");
  };
};
const goOnline = () => {
  network.server.before = undefined;
};
const sessionsOf = async (device: TestDevice) =>
  (await readdir(device.dataPaths.sessionsRoot, { recursive: true })).filter(
    (name) => name.endsWith(".jsonl"),
  );
const keptBy = (device: TestDevice) =>
  device.changes.flatMap(({ kept }) => (kept ? [kept] : []));

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  root = await mkdtemp(path.join(tmpdir(), "pine-mirror-"));
  network = new TestNetwork();
  network.syncs = true;
  a = await network.add("a", path.join(root, "a"));
  b = await network.add("b", path.join(root, "b"));
  await a.write(ROOT, ["first", "second"]);
});

afterEach(async () => {
  vi.useRealTimers();
  for (const device of network.devices.values()) device.moves.stop();
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});

describe("reading along", () => {
  it("shows a conversation on the other devices, for reading only", async () => {
    await look(a, b);
    expect(await b.read(ROOT)).toContain("second");
    expect(await b.phase()).toBe("away");
    expect(() => b.moves.assertHere(ROOT)).toThrow("continues on a");
    expect(await a.canContinue()).toBe(true);
    await a.say(ROOT, "third");
    await look(a, b);
    expect(await b.read(ROOT)).toContain("third");
    expect(b.changes.some(({ updated }) => updated?.includes(ROOT))).toBe(true);
  });

  it("brings all that belongs to it", async () => {
    a.parents = { [CHILD]: ROOT };
    const photo = path.join(root, "photo one.png");
    await writeFile(photo, "photo");
    await a.write(ROOT, [
      serializeAttachmentMessage(
        [
          {
            path: photo,
            name: "photo one.png",
            kind: "file",
            extension: "png",
            size: 5,
            modifiedAt: "2026-12-01T00:00:00.000Z",
          },
        ],
        "look",
      ),
    ]);
    await a.write(CHILD, ["child"]);
    const chats = sideChatsDirectory(a.dataPaths.projectRoot, ROOT);
    await mkdir(chats, { recursive: true });
    await writeFile(
      path.join(chats, "side.jsonl"),
      JSON.stringify({ type: "session", id: "side", cwd: a.folder }),
    );
    await look(a, b);
    expect(b.parents).toEqual({ [CHILD]: ROOT });
    expect(await b.read(CHILD)).toContain("child");
    expect(b.moves.isElsewhere(CHILD)).toBe(true);
    expect(
      await readdir(sideChatsDirectory(b.dataPaths.projectRoot, ROOT)),
    ).toEqual(["side.jsonl"]);
    // More of the conversation does not bring the same picture again.
    await a.say(ROOT, "more");
    await look(a, b);
    expect(await readdir(b.dataPaths.attachmentsRoot)).toHaveLength(1);
    const entries = (await b.read(ROOT))!
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as never);
    const [first] = parseAttachmentMessage(
      (entries[1] as { message: { content: [{ text: string }] } }).message
        .content[0].text,
    ).attachments;
    expect(
      pathAfterMoves(
        first.path,
        sessionMovesOf(entries).map(({ move }) => move),
      ),
    ).toContain(b.dataPaths.attachmentsRoot);
  });

  it("does nothing while nothing changes", async () => {
    await look(a, b, a, b);
    const head = network.server.head(WORKSPACE);
    const { updated } = { updated: b.changes.length };
    await look(a, b, a, b);
    expect(network.server.head(WORKSPACE)).toBe(head);
    expect(b.changes).toHaveLength(updated);
  });

  it("sends only the end of a long conversation again", async () => {
    // Random, so that it cannot be made small.
    const long = Array.from({ length: 30 }, () =>
      Array.from({ length: 4_000 }, () => Math.random().toString(36)).join(""),
    );
    await a.write(ROOT, long);
    await look(a, b);
    network.server.uploads = 0;
    await a.say(ROOT, "one more");
    await look(a);
    // The last part, what describes the conversation, its list and place.
    expect(network.server.uploads).toBeLessThanOrEqual(4);
    await look(b);
    expect(await b.read(ROOT)).toContain("one more");
  });

  it("leaves a conversation alone while it is worked on", async () => {
    a.busy.add(ROOT);
    await look(a, b);
    expect(await b.read(ROOT)).toBeUndefined();
    a.busy.clear();
    await look(a, b);
    expect(await b.read(ROOT)).toContain("second");
  });

  it("goes on by itself after the cloud could not be reached", async () => {
    goOffline();
    await look(a, b);
    expect(await a.canContinue()).toBe(true);
    goOnline();
    await look(a, b);
    expect(await b.phase()).toBe("away");
  });

  it("does not bring a conversation another project has", async () => {
    await look(a);
    const own = b.project();
    const elsewhere = { ...own, id: OTHER };
    const dataPaths = {
      ...b.dataPaths,
      projectRoot: path.join(root, "other"),
      sessionsRoot: path.join(root, "other", "sessions"),
    };
    await mkdir(path.join(dataPaths.sessionsRoot, "x"), { recursive: true });
    await writeFile(
      path.join(dataPaths.sessionsRoot, "x", "s.jsonl"),
      JSON.stringify({ type: "session", id: ROOT }),
    );
    const { host } = b.moves as unknown as { host: Record<string, unknown> };
    host.projects = () => Promise.resolve([own, elsewhere]);
    host.dataPaths = (id: string) => (id === OTHER ? dataPaths : b.dataPaths);
    await look(b);
    expect(await b.read(ROOT)).toBeUndefined();
  });
});

describe("continuing here", () => {
  it("works without the other device, which then only shows it", async () => {
    await look(a, b);
    a.isOnline = false;
    expect(await b.moves.continueHere(target)).toEqual(ok);
    expect(await b.canContinue()).toBe(true);
    expect(b.changes.some(({ arrived }) => arrived?.includes(ROOT))).toBe(true);
    await b.say(ROOT, "from b");
    await look(b, a);
    expect(await a.canContinue()).toBe(false);
    expect(await a.read(ROOT)).toContain("from b");
    // And back again, with every message as it was written.
    expect(await a.moves.continueHere(target)).toEqual(ok);
    await a.say(ROOT, "from a");
    await look(a, b);
    const text = (await b.read(ROOT))!;
    for (const said of ["first", "second", "from b", "from a"])
      expect(text).toContain(said);
    expect(keptBy(a)).toEqual([]);
    expect(keptBy(b)).toEqual([]);
  });

  it("brings the last version first", async () => {
    await look(a, b);
    await a.say(ROOT, "third");
    await look(a);
    expect(await b.moves.continueHere(target)).toEqual(ok);
    expect(await b.read(ROOT)).toContain("third");
  });

  it("lets one of two devices win", async () => {
    const c = await network.add("c", path.join(root, "c"));
    await look(a, b, c);
    const results = await Promise.all([
      b.moves.continueHere(target),
      c.moves.continueHere(target),
    ]);
    await look(a, b, c, a, b, c);
    const owners = await Promise.all(
      [a, b, c].map((device) => device.canContinue()),
    );
    expect(owners.filter(Boolean)).toHaveLength(1);
    // Whoever was slower may have taken it from the first one, in order.
    expect(results.some((result) => result.ok)).toBe(true);
    expect(owners[0]).toBe(false);
  });

  it("waits until the other device stops", async () => {
    await look(a, b);
    a.busy.add(ROOT);
    await a.moves.workStarted(PROJECT, ROOT);
    await look(b);
    expect((await b.moves.list(PROJECT))[ROOT]).toMatchObject({
      phase: "away",
      activity: "running",
    });
    expect(await b.moves.continueHere(target)).toEqual({
      ok: false,
      problem: "running",
    });
    await a.say(ROOT, "answer");
    a.busy.clear();
    await look(a, b);
    expect((await b.moves.list(PROJECT))[ROOT]).not.toHaveProperty("activity");
    expect(await b.moves.continueHere(target)).toEqual(ok);
    expect(await b.read(ROOT)).toContain("answer");
  });

  it("says so for a sub-session that works, too", async () => {
    a.parents = { [CHILD]: ROOT };
    await a.write(CHILD, ["child"]);
    await look(a, b);
    a.busy.add(CHILD);
    await a.moves.workStarted(PROJECT, CHILD);
    expect(await b.moves.continueHere(target)).toEqual({
      ok: false,
      problem: "running",
    });
  });

  it("does not wait for a device that is gone, and keeps what it wrote", async () => {
    await look(a, b);
    a.busy.add(ROOT);
    await a.moves.workStarted(PROJECT, ROOT);
    await a.say(ROOT, "never uploaded");
    await look(a);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + RUNNING_LASTS_MS });
    await look(b);
    expect((await b.moves.list(PROJECT))[ROOT]).toMatchObject({
      activity: "interrupted",
    });
    expect(await b.moves.continueHere(target)).toEqual(ok);
    await b.say(ROOT, "from b");
    await look(b);
    // Still at work: nothing is taken away from under it.
    await look(a);
    expect(await a.read(ROOT)).toContain("never uploaded");
    expect(await a.phase()).toBeUndefined();
    a.busy.clear();
    await look(a);
    expect(await a.phase()).toBe("away");
    expect(await a.read(ROOT)).toContain("from b");
    const [kept] = keptBy(a);
    expect(kept.device).toBe("a");
    expect(await a.read(kept.sessionId)).toContain("never uploaded");
    expect(await a.canContinue(kept.sessionId)).toBe(true);
  });

  it("keeps both when both went on, also one that was offline", async () => {
    a.parents = { [CHILD]: ROOT };
    await a.write(CHILD, ["child"]);
    await look(a, b);
    goOffline();
    await a.say(ROOT, "offline words");
    await look(a);
    goOnline();
    expect(await b.moves.continueHere(target)).toEqual(ok);
    await b.say(ROOT, "from b");
    await look(b, a);
    const [kept] = keptBy(a);
    const text = (await a.read(kept.sessionId))!;
    expect(text).toContain("offline words");
    expect(text).toContain("first (a)");
    expect(await a.read(ROOT)).not.toContain("offline words");
    expect(Object.values(a.parents)).toContain(kept.sessionId);
    // The kept one is a conversation like any other, once.
    await look(a, b, a, b);
    expect(await b.read(kept.sessionId)).toContain("offline words");
    expect(await sessionsOf(a)).toHaveLength(4);
    expect(await sessionsOf(b)).toHaveLength(4);
    expect(keptBy(b)).toEqual([]);
  });

  it("notices before new work that it went on elsewhere", async () => {
    await look(a, b);
    await b.moves.continueHere(target);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 120_000 });
    await a.moves.beforeWork(PROJECT, ROOT);
    expect(() => a.moves.assertHere(ROOT)).toThrow("continues on b");
  });

  it("does not hold up work without a network", async () => {
    await look(a, b);
    network.server.before = () => new Promise(() => undefined);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 120_000 });
    const start = performance.now();
    await a.moves.beforeWork(PROJECT, ROOT);
    await a.moves.beforeWork(PROJECT, ROOT);
    expect(performance.now() - start).toBeLessThan(2_500);
    expect(await a.canContinue()).toBe(true);
  });

  it("is safe to interrupt anywhere", async () => {
    await look(a, b);
    await a.say(ROOT, "third");
    await look(a);
    for (let nth = 1; nth <= 12; nth += 1) {
      let calls = 0;
      network.server.after = () => {
        if (++calls === nth) throw new SyncError("offline", "offline");
      };
      await b.moves.continueHere(target);
      network.server.after = undefined;
      await b.start();
      await look(b, a, b, a);
      const owners = [await a.canContinue(), await b.canContinue()];
      expect(owners.filter(Boolean)).toHaveLength(1);
      if (owners[1]) await a.moves.continueHere(target);
      await look(a, b);
    }
    expect(await a.read(ROOT)).toContain("third");
    expect([...keptBy(a), ...keptBy(b)]).toEqual([]);
  });
});

describe("coming back with something else than the cloud has", () => {
  it("takes the newer version of its own conversation", async () => {
    // As when Pine Cloud starts from an archive that is a while old.
    const archive = path.join(root, "archive");
    await look(a, b);
    await cp(a.root, archive, { recursive: true });
    await a.say(ROOT, "after the archive");
    await look(a);
    a.moves.stop();
    await rm(a.root, { recursive: true });
    await cp(archive, a.root, { recursive: true });
    await a.start();
    await look(a);
    expect(await a.canContinue()).toBe(true);
    const text = (await a.read(ROOT))!;
    expect(text).toContain("after the archive");
    // It never was anywhere else, so nothing says that it moved.
    expect(text).not.toContain("pine.session-moved");
    expect(keptBy(a)).toEqual([]);
  });

  it("brings its conversations back to a device that lost them", async () => {
    await look(a, b);
    await rm(a.dataPaths.projectRoot, { recursive: true });
    await a.start();
    await look(a);
    expect(await a.read(ROOT)).toContain("second");
    expect(await a.canContinue()).toBe(true);
  });

  it("does not need its records to know that both are the same", async () => {
    await look(a, b);
    await rm(path.join(a.dataPaths.projectRoot, "session-moves"), {
      recursive: true,
    });
    await a.start();
    await look(a, b);
    expect(await a.canContinue()).toBe(true);
    expect(keptBy(a)).toEqual([]);
    expect(await sessionsOf(a)).toHaveLength(1);
  });
});

describe("deleting", () => {
  it("removes it everywhere when its own device deletes it", async () => {
    await look(a, b);
    await a.delete();
    await look(a, b);
    expect(await b.read(ROOT)).toBeUndefined();
    expect(b.deletedCopies).toEqual([ROOT]);
    await look(a, b);
    expect(await a.read(ROOT)).toBeUndefined();
  });

  it("removes only the copy where it is only shown", async () => {
    await look(a, b);
    await b.delete();
    await a.say(ROOT, "third");
    await look(a, b);
    expect(await b.read(ROOT)).toBeUndefined();
    expect(await a.canContinue()).toBe(true);
  });
});

describe("turning sync off", () => {
  it("leaves what was shown as conversations of this device", async () => {
    await look(a, b);
    b.hasWorkspace = false;
    await look(b);
    expect(await b.canContinue()).toBe(true);
    expect(await b.phase()).toBeUndefined();
  });
});

describe("the switch", () => {
  const everything = async (device: TestDevice) => {
    await device.moves.beforeWork(PROJECT, ROOT);
    await device.moves.workStarted(PROJECT, ROOT);
    device.moves.workStopped(PROJECT);
    device.moves.sessionsChanged();
    await device.moves.settleAll();
    await look(device);
  };

  it("is off until something turns it on, and then sends nothing", async () => {
    const c = new TestNetwork();
    const device = await c.add("c", path.join(root, "c"));
    await device.write(ROOT, ["first"]);
    expect(device.moves.syncsConversations).toBe(false);
    device.busy.add(ROOT);
    await everything(device);
    device.busy.clear();
    await everything(device);
    expect(c.server.head(WORKSPACE)).toBe(0);
    expect(device.moves.isBusy).toBe(false);
    device.setSync(true);
    await look(device);
    expect(c.server.head(WORKSPACE)).toBeGreaterThan(0);
  });

  it("stops everything when it goes off, and keeps what is here", async () => {
    await look(a, b);
    for (const device of [a, b]) device.setSync(false);
    expect(b.changes.at(-1)).toMatchObject({ syncsConversations: false });
    const head = network.server.head(WORKSPACE);
    a.busy.add(ROOT);
    await everything(a);
    await a.say(ROOT, "after it went off");
    a.busy.clear();
    await everything(a);
    await everything(b);
    expect(network.server.head(WORKSPACE)).toBe(head);
    expect(await a.canContinue()).toBe(true);
    expect(await b.phase()).toBe("away");
    expect(await b.read(ROOT)).toContain("second");
    expect(await b.read(ROOT)).not.toContain("after it went off");
  });

  it("brings a copy up to date when it is moved back", async () => {
    await look(a, b);
    for (const device of [a, b]) device.setSync(false);
    await a.say(ROOT, "after it went off");
    a.isOnline = false;
    expect(await b.moves.continueHere(target)).toEqual({
      ok: false,
      problem: "offline",
    });
    a.isOnline = true;
    expect(await b.moves.continueHere(target)).toEqual(ok);
    await look(b, a);
    expect(await b.canContinue()).toBe(true);
    expect(await b.read(ROOT)).toContain("after it went off");
    expect(await a.phase()).toBe("away");
    expect([...keptBy(a), ...keptBy(b)]).toEqual([]);
  });

  it("does not delete a copy whose device deleted it", async () => {
    await look(a, b);
    for (const device of [a, b]) device.setSync(false);
    await a.delete();
    await look(a, b);
    expect(b.deletedCopies).toEqual([]);
    expect(await b.canContinue()).toBe(true);
  });

  it("still keeps what only one device had", async () => {
    await look(a, b);
    goOffline();
    await a.say(ROOT, "offline words");
    goOnline();
    expect(await b.moves.continueHere(target)).toEqual(ok);
    await b.say(ROOT, "from b");
    for (const device of [a, b]) device.setSync(false);
    await look(a);
    expect(await a.phase()).toBe("away");
    expect(await a.read(ROOT)).toContain("offline words");
    expect(await a.moves.continueHere(target)).toEqual(ok);
    await look(a, b);
    expect(await a.canContinue()).toBe(true);
    expect(await a.read(ROOT)).toContain("from b");
    const [kept] = keptBy(a);
    expect(await a.read(kept.sessionId)).toContain("offline words");
  });

  it("catches up when it goes on again", async () => {
    await look(a, b);
    for (const device of [a, b]) device.setSync(false);
    await a.say(ROOT, "meanwhile");
    await a.write(OTHER, ["new"]);
    await look(a, b);
    for (const device of [a, b]) device.setSync(true);
    await look(a, b);
    expect(await b.read(ROOT)).toContain("meanwhile");
    expect(await b.read(OTHER)).toContain("new");
    expect([...keptBy(a), ...keptBy(b)]).toEqual([]);
  });

  it("stops an upload under way", async () => {
    await a.write(OTHER, ["other"]);
    let calls = 0;
    network.server.before = () => {
      if (++calls === 3) a.setSync(false);
    };
    await look(a);
    network.server.before = undefined;
    await look(b);
    expect(await b.read(ROOT)).toBeUndefined();
    expect(await b.read(OTHER)).toBeUndefined();
    expect(await a.canContinue()).toBe(true);
  });

  it("moves a conversation in the form every Pine reads", async () => {
    const place = {
      device: { name: "a", platform: "darwin" },
      dataPaths: a.dataPaths,
      cwd: a.folder,
      folders: [],
    };
    const directory = path.join(root, "package");
    await packSession(place, [ROOT], directory, { inParts: false });
    expect(await readdir(path.join(directory, "sessions"))).toEqual([
      `${ROOT}.jsonl`,
    ]);
  });
});
