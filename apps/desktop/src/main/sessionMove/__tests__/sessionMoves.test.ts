// @vitest-environment node
import {
  mkdtemp,
  mkdir,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { SyncError } from "@pine/account-sync";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  parseAttachmentMessage,
  serializeAttachmentMessage,
} from "../../../shared/attachments";
import { pathAfterMoves, sessionMovesOf } from "../../../shared/movedSessions";
import { projectSessionDirectory } from "../../../shared/sessionPaths";
import { sideChatsDirectory } from "../../sideChats";
import { PINE_CLOUD_ID } from "../../../shared/pineCloud";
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

const toB = { projectId: PROJECT, sessionId: ROOT, deviceId: "b" };
const target = { projectId: PROJECT, sessionId: ROOT };
const ok = { ok: true };
const offline = () => new SyncError("offline", "offline");

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  root = await mkdtemp(path.join(tmpdir(), "pine-moves-"));
  network = new TestNetwork();
  a = await network.add("a", path.join(root, "a"));
  b = await network.add("b", path.join(root, "b"));
  await a.write(ROOT, ["first", "second"]);
});

afterEach(async () => {
  for (const device of network.devices.values()) device.moves.stop();
  vi.restoreAllMocks();
  await rm(root, { recursive: true, force: true });
});

/** At no moment may both devices go on with the conversation. */
async function expectOneOwner(): Promise<void> {
  const owners = [await a.canContinue(), await b.canContinue()];
  expect(owners.filter(Boolean).length).toBeLessThanOrEqual(1);
}

async function settle(): Promise<void> {
  network.server.before = undefined;
  network.server.after = undefined;
  for (let round = 0; round < 3; round += 1) {
    await a.moves.check(PROJECT);
    await b.moves.check(PROJECT);
  }
}

describe("moving a conversation", () => {
  it("continues on the other device and can only be read here", async () => {
    expect(await a.moves.move(toB)).toEqual(ok);
    expect(await a.phase()).toBe("waiting");
    expect(() => a.moves.assertHere(ROOT)).toThrow("continues on b");
    await b.moves.check(PROJECT);
    expect(await b.canContinue()).toBe(true);
    await a.moves.check(PROJECT);
    expect(await a.phase()).toBe("away");
    expect(await a.canContinue()).toBe(false);
    expect(await a.read(ROOT)).toContain("second");
    expect(b.changes.at(-1)).toMatchObject({ arrived: [ROOT], moves: {} });
  });

  it("keeps every line as it was and adds one entry", async () => {
    const before = (await a.read(ROOT))!;
    await a.moves.move(toB);
    await b.moves.check(PROJECT);
    const after = (await b.read(ROOT))!;
    expect(after.startsWith(before)).toBe(true);
    const added = after.slice(before.length).trim().split("\n");
    expect(added).toHaveLength(1);
    expect(JSON.parse(added[0])).toMatchObject({
      customType: "pine.session-moved",
      data: { from: { name: "a" }, to: { name: "b" }, cwd: a.folder },
    });
  });

  it("comes back with what was added there", async () => {
    await a.moves.move(toB);
    await settle();
    const file = (await b.read(ROOT))!;
    await b.write(ROOT, ["first", "second", "from b"]);
    expect(file).toBeTruthy();
    expect(await a.moves.continueHere(target)).toEqual(ok);
    await settle();
    expect(await a.canContinue()).toBe(true);
    expect(await a.read(ROOT)).toContain("from b");
    expect(await b.phase()).toBe("away");
    await expectOneOwner();
  });

  it("brings sub-sessions, side chats and attachments along", async () => {
    a.parents = { [CHILD]: ROOT };
    const outside = path.join(root, "photo one.png");
    await writeFile(outside, "photo");
    const inside = path.join(a.folder, "notes.md");
    await writeFile(inside, "notes");
    const attachment = (file: string) => ({
      path: file,
      name: path.basename(file),
      kind: "file" as const,
      extension: path.extname(file).slice(1),
      size: 5,
      modifiedAt: "2026-12-01T00:00:00.000Z",
    });
    await a.write(ROOT, [
      serializeAttachmentMessage(
        [attachment(outside), attachment(inside)],
        "look",
      ),
    ]);
    await a.write(CHILD, ["child"]);
    const sideChats = sideChatsDirectory(a.dataPaths.projectRoot, ROOT);
    await mkdir(sideChats, { recursive: true });
    const side = JSON.stringify({ type: "session", id: "side", cwd: a.folder });
    await writeFile(path.join(sideChats, "side.jsonl"), side);

    expect(await a.moves.move(toB)).toEqual(ok);
    expect(a.released).toEqual([ROOT, CHILD]);
    expect(() => a.moves.assertHere(CHILD)).toThrow();
    // From the sub-session's own view it is taken back as a whole.
    expect(
      await a.moves.cancel({ projectId: PROJECT, sessionId: CHILD }),
    ).toEqual(ok);
    expect(await a.canContinue(CHILD)).toBe(true);
    expect(await a.moves.move(toB)).toEqual(ok);
    await settle();

    expect(await b.canContinue(CHILD)).toBe(true);
    expect(await a.canContinue(CHILD)).toBe(false);
    expect(b.parents).toEqual({ [CHILD]: ROOT });
    expect(
      await readdir(sideChatsDirectory(b.dataPaths.projectRoot, ROOT)),
    ).toEqual(["side.jsonl"]);

    const entries = (await b.read(ROOT))!
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, never>);
    const moves = sessionMovesOf(entries).map(({ move }) => move);
    const text = (
      entries[1] as unknown as {
        message: { content: Array<{ text: string }> };
      }
    ).message.content[0].text;
    const [first, second] = parseAttachmentMessage(text).attachments;
    // The message is as written; its paths are read through the move.
    expect(first.path).toBe(outside);
    const now = pathAfterMoves(first.path, moves);
    expect(path.dirname(now)).toBe(b.dataPaths.attachmentsRoot);
    expect(await readFile(now, "utf8")).toBe("photo");
    expect(pathAfterMoves(second.path, moves)).toBe(
      path.join(b.folder, "notes.md"),
    );
  });
});

describe("what keeps a conversation here", () => {
  const problem = async () => {
    const result = await a.moves.move(toB);
    expect(await a.canContinue()).toBe(true);
    expect(await a.phase()).toBeUndefined();
    return result.ok ? undefined : result.problem;
  };

  it("is a project that is not a cloud workspace", async () => {
    a.hasWorkspace = false;
    expect(await problem()).toBe("no-sync");
  });

  it("is a running conversation or sub-session", async () => {
    a.busy.add(ROOT);
    expect(await problem()).toBe("running");
    a.busy.clear();
    a.parents = { [CHILD]: ROOT };
    a.busy.add(CHILD);
    expect(await problem()).toBe("running");
  });

  it("is a target that is offline, unreachable or without the project", async () => {
    b.isOnline = false;
    expect(await problem()).toBe("offline");
    b.isOnline = true;
    network.isCut = true;
    expect(await problem()).toBe("offline");
    network.isCut = false;
    b.hasWorkspace = false;
    expect(await problem()).toBe("no-workspace");
  });

  it("is file sync that does not finish", async () => {
    a.canSync = false;
    expect(await problem()).toBe("not-synced");
  });

  it("is full storage", async () => {
    network.server.isFull = true;
    expect(await problem()).toBe("full");
  });

  it("is a sub-session, which goes with its conversation", async () => {
    a.parents = { [ROOT]: CHILD };
    expect(await problem()).toBe("sub-session");
  });

  it("are background tasks, until the person agrees", async () => {
    a.tasks.add(ROOT);
    expect(await problem()).toBe("background-tasks");
    expect(a.tasks.has(ROOT)).toBe(true);
    expect(await a.moves.move({ ...toB, endsTasks: true })).toEqual(ok);
    expect(a.tasks.has(ROOT)).toBe(false);
  });

  it("is a second move of the same conversation", async () => {
    const [first, second] = await Promise.all([
      a.moves.move(toB),
      a.moves.move(toB),
    ]);
    expect([first.ok, second.ok].sort()).toEqual([false, true]);
  });
});

describe("interruptions", () => {
  // Every request of the whole way, failing before it or losing its answer.
  const methods = [
    "changes",
    "missingChunks",
    "uploadChunks",
    "downloadChunks",
    "commit",
  ] as const;
  const points = methods.flatMap((method) =>
    (["before", "after"] as const).flatMap((when) =>
      [1, 2, 3].map((nth) => ({ method, when, nth })),
    ),
  );

  it.each(points)(
    "never loses or doubles it: $method #$nth fails $when",
    async ({ method, when, nth }) => {
      let count = 0;
      network.server[when] = (current) => {
        if (current === method && ++count === nth) throw offline();
      };
      await a.moves.move(toB);
      await expectOneOwner();
      await b.moves.check(PROJECT);
      await expectOneOwner();
      await settle();
      await expectOneOwner();
      if ((await a.phase()) === undefined) {
        // It stayed, or came back, and can simply be sent again.
        expect(await a.canContinue()).toBe(true);
        expect(await a.moves.move(toB)).toEqual(ok);
        await settle();
      }
      expect(await b.canContinue()).toBe(true);
      expect(await a.canContinue()).toBe(false);
      expect(await b.read(ROOT)).toContain("second");
    },
  );

  it.each(points)(
    "survives Pine ending on both sides: $method #$nth, $when",
    async ({ method, when, nth }) => {
      let count = 0;
      let hasEnded = false;
      // From this point on nothing works until both start again.
      network.server[when] = (current) => {
        if (current === method && ++count === nth) hasEnded = true;
        if (hasEnded) throw offline();
      };
      await a.moves.move(toB);
      await b.moves.check(PROJECT);
      await a.start();
      await b.start();
      await expectOneOwner();
      await settle();
      const owners = [await a.canContinue(), await b.canContinue()];
      expect(owners.filter(Boolean)).toHaveLength(1);
    },
  );

  it("puts a taken conversation in place after a restart, offline too", async () => {
    await a.moves.move(toB);
    // The file system fails right after the cloud made it this device's.
    const directory = projectSessionDirectory(
      b.dataPaths.sessionsRoot,
      b.folder,
    );
    await mkdir(b.dataPaths.sessionsRoot, { recursive: true });
    network.server.after = async (method) => {
      if (method === "commit") await writeFile(directory, "in the way");
    };
    await b.moves.check(PROJECT);
    network.server.after = undefined;
    expect(await b.canContinue()).toBe(false);
    await a.moves.check(PROJECT);
    expect(await a.phase()).toBe("away");
    await rm(directory);
    network.server.before = () => {
      throw offline();
    };
    await b.start();
    await b.moves.check(PROJECT);
    expect(await b.canContinue()).toBe(true);
    await expectOneOwner();
  });

  it("does not replace what was added after it was put in place", async () => {
    await a.moves.move(toB);
    await settle();
    const text = (await b.read(ROOT))!;
    await b.start();
    await settle();
    expect(await b.read(ROOT)).toBe(text);
  });

  it("waits for the project's files before it takes a conversation", async () => {
    await a.moves.move(toB);
    b.canSync = false;
    await b.moves.check(PROJECT);
    expect(await b.canContinue()).toBe(false);
    expect(await a.phase()).toBe("waiting");
    b.canSync = true;
    await settle();
    expect(await b.canContinue()).toBe(true);
  });

  it("stays read-only after a restart without a network", async () => {
    await a.moves.move(toB);
    await settle();
    network.server.before = () => {
      throw offline();
    };
    await a.start();
    expect(a.moves.isElsewhere(ROOT)).toBe(true);
    await a.moves.check(PROJECT);
    expect(a.moves.isElsewhere(ROOT)).toBe(true);
  });
});

describe("taking it back", () => {
  it("stops an upload", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let reached!: () => void;
    const uploading = new Promise<void>((resolve) => (reached = resolve));
    network.server.before = (method) => {
      if (method !== "uploadChunks") return undefined;
      reached();
      return held;
    };
    const moving = a.moves.move(toB);
    await uploading;
    expect(await a.phase()).toBe("uploading");
    expect(await a.moves.cancel(target)).toEqual(ok);
    release();
    expect(await moving).toEqual({ ok: false, problem: "cancelled" });
    expect(await a.canContinue()).toBe(true);
    await settle();
    expect(await b.read(ROOT)).toBeUndefined();
  });

  it("works while the other device has not taken it", async () => {
    await a.moves.move(toB);
    expect(await a.moves.cancel(target)).toEqual(ok);
    expect(await a.canContinue()).toBe(true);
    await settle();
    expect(await b.canContinue()).toBe(false);
  });

  it("needs the cloud, and stays read-only without it", async () => {
    await a.moves.move(toB);
    network.server.before = () => {
      throw offline();
    };
    expect(await a.moves.cancel(target)).toEqual({
      ok: false,
      problem: "offline",
    });
    expect(await a.canContinue()).toBe(false);
  });

  it.each([0, 1, 2, 3, 4, 5, 6, 8, 12, 20])(
    "has one winner when both act at once (%i turns apart)",
    async (turns) => {
      await a.moves.move(toB);
      network.server.before = () => new Promise((done) => setImmediate(done));
      const taking = b.moves.check(PROJECT);
      for (let turn = 0; turn < turns; turn += 1)
        await new Promise((done) => setImmediate(done));
      const result = await a.moves.cancel(target);
      await expectOneOwner();
      await taking;
      await expectOneOwner();
      await settle();
      expect(await a.canContinue()).toBe(result.ok);
      expect(await b.canContinue()).toBe(!result.ok);
    },
  );
});

describe("moving it back", () => {
  beforeEach(async () => {
    await a.moves.move(toB);
    await settle();
  });

  it("needs the device that has it", async () => {
    b.isOnline = false;
    expect(await a.moves.continueHere(target)).toEqual({
      ok: false,
      problem: "offline",
    });
    expect((await a.moves.list(PROJECT))[ROOT]).toEqual({
      phase: "away",
      device: { id: "b", name: "b" },
    });
  });

  it("says why it cannot leave there", async () => {
    b.busy.add(ROOT);
    expect(await a.moves.continueHere(target)).toEqual({
      ok: false,
      problem: "running",
    });
    b.busy.clear();
    b.tasks.add(ROOT);
    expect(await a.moves.continueHere(target)).toEqual({
      ok: false,
      problem: "background-tasks",
    });
    await expectOneOwner();
  });
});

describe("deleting", () => {
  it("removes only the copy here when it continues elsewhere", async () => {
    await a.moves.move(toB);
    await settle();
    await a.moves.deleted(PROJECT, ROOT);
    expect(await a.phase()).toBeUndefined();
    await b.moves.check(PROJECT);
    expect(await b.canContinue()).toBe(true);
  });

  it("is refused while the conversation is on its way", async () => {
    await a.moves.move(toB);
    expect(() => a.moves.assertDeletable(ROOT)).toThrow("Cancel moving");
    await settle();
    expect(() => a.moves.assertDeletable(ROOT)).not.toThrow();
  });

  it("tells the devices that had it, also later", async () => {
    await a.moves.move(toB);
    await settle();
    network.server.before = () => {
      throw offline();
    };
    await b.moves.deleted(PROJECT, ROOT);
    await b.moves.check(PROJECT);
    await a.moves.check(PROJECT);
    expect(await a.phase()).toBe("away");
    await b.start();
    network.server.before = undefined;
    await b.moves.check(PROJECT);
    await a.moves.check(PROJECT);
    // What is left here is the only copy, so it can go on.
    expect(await a.canContinue()).toBe(true);
  });
});

describe("environments", () => {
  it("offers nothing without another device", async () => {
    network.devices.delete("b");
    expect(await a.moves.environments({ projectId: PROJECT })).toEqual({
      environments: [],
    });
  });

  it("lists this device first and says why another cannot be chosen", async () => {
    const list = async () =>
      (await a.moves.environments(target)).environments.map(
        ({ id, problem }) => [id, problem],
      );
    expect(await list()).toEqual([
      ["a", undefined],
      ["b", undefined],
    ]);
    b.hasWorkspace = false;
    expect((await list())[1]).toEqual(["b", "no-workspace"]);
    // A new conversation does not need the project there.
    expect(
      (await a.moves.environments({ projectId: PROJECT })).environments[1],
    ).not.toHaveProperty("problem");
    b.isOnline = false;
    expect((await list())[1]).toEqual(["b", "offline"]);
  });

  it("names what the conversation waits for", async () => {
    const blocker = async () => (await a.moves.environments(target)).blocker;
    expect(await blocker()).toBeUndefined();
    a.isSynced = false;
    expect(await blocker()).toBe("not-synced");
    a.busy.add(ROOT);
    expect(await blocker()).toBe("running");
    a.isKeyUntrusted = true;
    expect(await blocker()).toBe("key-untrusted");
    a.hasWorkspace = false;
    expect(await blocker()).toBe("no-sync");
    a.canSyncAtAll = false;
    expect(await a.moves.environments(target)).toEqual({ environments: [] });
  });
});

it("finds the conversation on the device that has it", async () => {
  expect(await a.moves.findMoved(target)).toMatchObject({ ok: false });
  await a.moves.move(toB);
  await settle();
  expect(await a.moves.findMoved(target)).toEqual({
    ok: true,
    device: { id: "b", name: "b", kind: "desktop" },
    projectId: PROJECT,
  });
  b.hasWorkspace = false;
  expect(await a.moves.findMoved(target)).toEqual({
    ok: false,
    problem: "no-workspace",
  });
  b.isOnline = false;
  expect(await a.moves.findMoved(target)).toEqual({
    ok: false,
    problem: "offline",
  });
});

describe("a key that has to be confirmed", () => {
  const untrusted = { ok: false, problem: "key-untrusted" };

  it("keeps a conversation where it is", async () => {
    a.isKeyUntrusted = true;
    expect(await a.moves.move(toB)).toEqual(untrusted);
    expect(await a.canContinue()).toBe(true);
    a.isKeyUntrusted = false;
    expect(await a.moves.move(toB)).toEqual(ok);
    a.isKeyUntrusted = true;
    expect(await a.moves.cancel(target)).toEqual(untrusted);
  });

  it("says so when it only shows while the files sync", async () => {
    a.syncProblem = "key-untrusted";
    expect(await a.moves.move(toB)).toEqual(untrusted);
    expect(await a.canContinue()).toBe(true);
  });

  it("asks for nothing back that could not arrive", async () => {
    await a.moves.move(toB);
    await settle();
    a.isKeyUntrusted = true;
    expect(await a.moves.continueHere(target)).toEqual(untrusted);
    expect(await a.moves.moveOn("b", { ...target, deviceId: "a" })).toEqual(
      untrusted,
    );
    expect(await b.canContinue()).toBe(true);
  });
});

it("needs a person to connect to a device for the first time", async () => {
  a.unpaired.add("b");
  expect((await a.moves.environments(target)).environments[1]).toMatchObject({
    problem: "not-paired",
  });
  expect(await a.moves.move(toB)).toEqual({
    ok: false,
    problem: "not-paired",
  });
});

describe("a device that the others have no way to", () => {
  beforeEach(async () => {
    await a.moves.move(toB);
    await settle();
    a.isRemoteOff = true;
    b.unpaired.add("a");
  });

  it("still gets its conversation back", async () => {
    expect(await a.moves.continueHere(target)).toEqual(ok);
    await settle();
    expect(await a.canContinue()).toBe(true);
    await expectOneOwner();
  });

  it("still moves what it shows from there", async () => {
    const { environments } = await a.moves.environmentsOn("b", target);
    expect(environments[0]).toMatchObject({ id: "a", isThisDevice: true });
    expect(environments[0]).not.toHaveProperty("problem");
    expect(await a.moves.moveOn("b", { ...target, deviceId: "a" })).toEqual(ok);
    await settle();
    expect(await a.canContinue()).toBe(true);
  });

  it("needs the project all the same", async () => {
    a.hasWorkspace = false;
    const { environments } = await a.moves.environmentsOn("b", target);
    expect(environments[0]).toMatchObject({ id: "a", problem: "no-workspace" });
    expect(await a.moves.moveOn("b", { ...target, deviceId: "a" })).toEqual({
      ok: false,
      problem: "no-workspace",
    });
  });
});

describe("a conversation shown from another device", () => {
  it("is asked about there, seen from here", async () => {
    b.isSynced = false;
    const there = await a.moves.environmentsOn("b", target);
    expect(there.blocker).toBe("not-synced");
    expect(
      there.environments.map(({ id, isThisDevice }) => [id, isThisDevice]),
    ).toEqual([
      ["a", true],
      ["b", false],
    ]);
    b.canSync = false;
    expect(await a.moves.syncOn("b", PROJECT)).toEqual({ ok: false });
  });

  it("comes here when moved", async () => {
    await a.moves.move(toB);
    await settle();
    expect(await a.canContinue()).toBe(false);
    expect(await a.moves.moveOn("b", { ...target, deviceId: "a" })).toEqual(ok);
    await settle();
    expect(await a.canContinue()).toBe(true);
    expect(await b.canContinue()).toBe(false);
  });

  it("stays there when that device cannot be reached", async () => {
    b.isOnline = false;
    expect(await a.moves.moveOn("b", { ...target, deviceId: "a" })).toEqual({
      ok: false,
      problem: "offline",
    });
    expect(await a.moves.syncOn("b", PROJECT)).toEqual({ ok: false });
  });
});

describe("Pine Cloud", () => {
  let cloud: TestDevice;
  const toCloud = { ...target, deviceId: PINE_CLOUD_ID };

  beforeEach(async () => {
    network.devices.delete("b");
    cloud = await network.add(PINE_CLOUD_ID, path.join(root, "cloud"));
    cloud.kind = "cloud";
    cloud.cloud = { state: "asleep" };
    // It is on no list and has no address of a device.
    cloud.isRemoteOff = true;
  });

  const problem = async (request = target as { projectId: string }) =>
    (await a.moves.environments(request)).environments[1]?.problem;

  it("can be chosen while it sleeps, without asking it", async () => {
    const invoke = vi.spyOn(network, "invoke");
    expect((await a.moves.environments(target)).environments[1]).toEqual({
      id: PINE_CLOUD_ID,
      name: PINE_CLOUD_ID,
      kind: "cloud",
      isThisDevice: false,
      cloud: { state: "asleep" },
    });
    expect(invoke).not.toHaveBeenCalled();
  });

  it("says why it cannot be", async () => {
    cloud.cloud = { state: "empty" };
    expect(await problem()).toBe("used-up");
    expect(await problem({ projectId: PROJECT })).toBe("used-up");
    expect(await a.moves.move(toCloud)).toEqual({
      ok: false,
      problem: "used-up",
    });
    cloud.cloud = { state: "awake", isLocked: true };
    expect(await problem()).toBe("locked");
    expect(await problem({ projectId: PROJECT })).toBe("locked");
    expect(await a.moves.move(toCloud)).toEqual({
      ok: false,
      problem: "locked",
    });
    expect(await a.canContinue()).toBe(true);
    // What is not synced needs no key.
    a.hasWorkspace = false;
    expect(await problem({ projectId: PROJECT })).toBeUndefined();
    cloud.isOnline = false;
    expect(await problem()).toBe("offline");
  });

  it("is told of a conversation until it hears", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      cloud.missedChecks = 2;
      expect(await a.moves.move(toCloud)).toEqual(ok);
      await vi.advanceTimersByTimeAsync(10_000);
      expect(cloud.checked).toEqual([]);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(cloud.checked).toEqual([WORKSPACE]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("moves its conversation here though it lists no other device", async () => {
    await a.moves.move(toCloud);
    for (let round = 0; round < 3; round += 1) {
      await cloud.moves.check(PROJECT);
      await a.moves.check(PROJECT);
    }
    const there = vi.spyOn(cloud.moves, "environments").mockResolvedValue({
      environments: [],
      workspaceId: WORKSPACE,
    });
    const result = await a.moves.environmentsOn(PINE_CLOUD_ID, target);
    expect(result.blocker).toBeUndefined();
    expect(result.environments.map(({ id }) => id)).toEqual([
      "a",
      PINE_CLOUD_ID,
    ]);
    there.mockResolvedValue({ environments: [] });
    expect((await a.moves.environmentsOn(PINE_CLOUD_ID, target)).blocker).toBe(
      "no-sync",
    );
  });
});

it("goes on here without the cloud features, and is elsewhere with them", async () => {
  await a.moves.move(toB);
  await settle();
  expect(a.moves.isElsewhere(ROOT)).toBe(true);
  expect(() => a.moves.assertHere(ROOT)).toThrow("continues on b");

  a.hasCloudFeatures = false;
  a.moves.featuresChanged();
  expect(a.moves.isElsewhere(ROOT)).toBe(false);
  expect(() => a.moves.assertHere(ROOT)).not.toThrow();
  expect(() => a.moves.assertDeletable(ROOT)).not.toThrow();
  expect(a.changes.at(-1)).toMatchObject({ moves: {} });

  a.hasCloudFeatures = true;
  a.moves.featuresChanged();
  expect(a.moves.isElsewhere(ROOT)).toBe(true);
});
