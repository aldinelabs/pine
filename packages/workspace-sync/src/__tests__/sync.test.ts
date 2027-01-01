import { createHash } from "node:crypto";
import {
  appendFileSync,
  closeSync,
  existsSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { mkdir, readFile, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import {
  CHUNK_BYTES,
  createAccountCipher,
  generateAccountKey,
  SESSIONS_FOLDER,
  SyncError,
  type FileChange,
} from "@pine/account-sync";
import { MemorySyncServer } from "@pine/account-sync/testing";
import { afterEach, describe, expect, it } from "vitest";
import { createWorkspaceSync } from "../engine";
import { DAY, Device, makeTemporary, removeTemporary } from "./device";
import { createCipher, MemoryService } from "./doubles";

afterEach(removeTemporary);

const TODAY = new Date(2026, 11, 28, 12).getTime();
const now = () => TODAY;
const isPosix = process.platform !== "win32";
const ignoresCase = process.platform !== "linux";

async function makePair(files: Record<string, string> = {}) {
  const service = new MemoryService();
  const a = await Device.make("A", service, { now });
  const b = await Device.make("B", service, { now });
  for (const [name, content] of Object.entries(files))
    await a.write(name, content);
  await a.sync();
  await b.sync();
  return { service, a, b };
}

async function settle(...devices: Device[]) {
  for (let round = 0; round < 3; round++)
    for (const device of devices) await device.sync();
}

describe("the first sync", () => {
  it("fills an empty folder on another device", async () => {
    const { a, b } = await makePair({ "a.txt": "1", "d/ü.txt": "2", e: "" });
    expect(await b.tree()).toEqual({ "a.txt": "1", "d/ü.txt": "2", e: "" });
    expect(await b.tree()).toEqual(await a.tree());
    expect(b.engine.status()).toMatchObject({ phase: "idle", conflicts: 0 });
    expect(statSync(b.at("a.txt")).mtimeMs).toBeCloseTo(
      statSync(a.at("a.txt")).mtimeMs,
      -1,
    );
  });

  it("joins two folders that already hold files and keeps both versions", async () => {
    const service = new MemoryService();
    const a = await Device.make("A", service, { now });
    const b = await Device.make("B", service, { now });
    await a.write("same", "same");
    await a.write("note.txt", "from a");
    await a.write("only-a", "a");
    await b.write("same", "same");
    await b.write("note.txt", "from b");
    await b.write("only-b", "b");
    await settle(a, b);
    const expected = {
      "note (A 2026-12-28).txt": "from a",
      "note.txt": "from b",
      "only-a": "a",
      "only-b": "b",
      same: "same",
    };
    expect(await a.tree()).toEqual(expected);
    expect(await b.tree()).toEqual(expected);
    expect(await b.engine.conflicts()).toMatchObject([
      {
        path: "f/note.txt",
        kind: "both-changed",
        copyPath: "f/note (A 2026-12-28).txt",
        otherDevice: "A",
      },
    ]);
  });

  it("previews without the cloud and without changing anything", async () => {
    const service = new MemoryService();
    const a = await Device.make("A", service);
    await a.write("a.txt", "12345");
    await a.write("node_modules/x/index.js", "123");
    await a.write(".env", "KEY=1");
    service.interfere = async () => {
      throw new Error("no requests");
    };
    expect(await a.engine.preview()).toEqual({
      files: 1,
      bytes: 5,
      skipped: [
        {
          path: "f/.env",
          reason: "secret",
          isDirectory: false,
          files: 1,
          bytes: 5,
        },
        {
          path: "f/node_modules",
          reason: "rebuildable",
          isDirectory: true,
          files: 1,
          bytes: 3,
        },
      ],
    });
  });
});

describe("changes on both sides", () => {
  it("merges text that was changed in different places", async () => {
    const { a, b } = await makePair({ t: "1\n2\n3\n4\n5\n" });
    await a.write("t", "one\n2\n3\n4\n5\n");
    await b.write("t", "1\n2\n3\n4\nfive\n");
    await settle(a, b);
    expect(await a.tree()).toEqual({ t: "one\n2\n3\n4\nfive\n" });
    expect(await b.tree()).toEqual(await a.tree());
    expect(await b.engine.conflicts()).toEqual([]);
  });

  it("keeps both when the same line or a binary file was changed", async () => {
    const { a, b } = await makePair({ t: "1\n2\n3\n", "p.png": "\0" });
    await a.write("t", "1\na\n3\n");
    await b.write("t", "1\nb\n3\n");
    await a.write("p.png", "\0a");
    await b.write("p.png", "\0b");
    await settle(a, b);
    expect(await a.tree()).toEqual({
      "p (A 2026-12-28).png": "\0a",
      "p.png": "\0b",
      t: "1\nb\n3\n",
      "t (A 2026-12-28)": "1\na\n3\n",
    });
    expect(await b.tree()).toEqual(await a.tree());
  });

  it("keeps two versions when the service lost the common one", async () => {
    const { service, a, b } = await makePair({ t: "1\n2\n3\n" });
    const old = [...service.chunks.keys()];
    await a.write("t", "one\n2\n3\n");
    await b.write("t", "1\n2\nthree\n");
    await a.sync();
    for (const id of old) service.chunks.delete(id);
    await b.sync();
    expect(Object.keys(await b.tree())).toEqual(["t", "t (A 2026-12-28)"]);
  });

  it("keeps the changed version when the other side deleted it", async () => {
    const { a, b } = await makePair({ x: "1", y: "1", z: "1" });
    await a.remove("x");
    await b.write("x", "changed");
    await a.write("y", "changed");
    await b.remove("y");
    await settle(a, b);
    expect(await a.tree()).toEqual({ x: "changed", y: "changed", z: "1" });
    expect(await b.tree()).toEqual(await a.tree());
    expect(
      (await b.engine.conflicts()).map(({ path, kind }) => [path, kind]).sort(),
    ).toEqual([
      ["f/x", "deleted-there"],
      ["f/y", "deleted-here"],
    ]);
  });

  it("follows deletions and renames without downloading again", async () => {
    const { service, a, b } = await makePair({ "d/x": "content", y: "1" });
    const before = service.downloadedChunks;
    await mkdir(a.at("e"));
    await rename(a.at("d/x"), a.at("e/z"));
    await a.remove("d");
    await a.remove("y");
    await settle(a, b);
    expect(await b.tree()).toEqual({ "e/z": "content" });
    expect(existsSync(b.at("d"))).toBe(false);
    expect(service.downloadedChunks).toBe(before);
    // What was removed can still be found in Pine's data.
    const kept = readdirSync(path.join(b.state, "replaced")).map((name) =>
      readFileSync(path.join(b.state, "replaced", name), "utf8"),
    );
    expect(kept.sort()).toEqual(["1", "content"]);
  });

  it("clears replaced versions after 30 days", async () => {
    const { a, b } = await makePair({ x: "1" });
    await a.write("x", "2");
    await settle(a, b);
    const kept = path.join(b.state, "replaced");
    expect(readdirSync(kept)).toHaveLength(1);
    await b.reopen({ now: () => TODAY + 31 * DAY });
    await b.sync();
    expect(readdirSync(kept)).toHaveLength(0);
  });

  it("gives a file another name when a folder took its place", async () => {
    const { a, b } = await makePair({ keep: "1" });
    await a.write("x", "file");
    await b.write("x/y", "folder");
    await settle(a, b);
    expect(await a.tree()).toEqual({
      keep: "1",
      "x (A 2026-12-28)": "file",
      "x/y": "folder",
    });
    expect(await b.tree()).toEqual(await a.tree());
  });

  it("replaces an emptied folder with a file, but not one that holds something", async () => {
    const { a, b } = await makePair({ keep: "1" });
    await mkdir(b.at("x/deep"), { recursive: true });
    await b.write("z/node_modules/m", "m");
    await a.write("x", "file");
    await a.write("z", "file");
    await a.sync();
    expect((await b.sync()).phase).toBe("idle");
    expect(await b.read("x")).toBe("file");
    expect(await b.read("z/node_modules/m")).toBe("m");
    expect(await b.engine.skipped()).toContainEqual(
      expect.objectContaining({ path: "f/z", reason: "unsupported" }),
    );
  });

  it.runIf(isPosix)("carries the permission to run a file", async () => {
    const { a, b } = await makePair({ run: "1\n2\n3\n" });
    await a.makeExecutable("run");
    await b.write("run", "1\n2\nthree\n");
    await settle(a, b);
    for (const device of [a, b]) {
      expect(statSync(device.at("run")).mode & 0o100).toBe(0o100);
      expect(await device.read("run")).toBe("1\n2\nthree\n");
    }
  });
});

describe("resolving a conflict", () => {
  async function makeConflict() {
    const pair = await makePair({ t: "0" });
    await pair.a.write("t", "a");
    await pair.b.write("t", "b");
    await settle(pair.a, pair.b);
    const [conflict] = await pair.b.engine.conflicts();
    return { ...pair, id: conflict!.id };
  }

  it.each([
    ["this", { t: "b" }],
    ["other", { t: "a" }],
    ["both", { t: "b", "t (A 2026-12-28)": "a" }],
  ] as const)("keeps %s", async (keep, expected) => {
    const { a, b, id } = await makeConflict();
    await b.engine.resolve(id, keep);
    await settle(b, a);
    expect(await b.tree()).toEqual(expected);
    expect(await a.tree()).toEqual(expected);
    expect(b.engine.status().conflicts).toBe(0);
  });

  it("notices when the person removed the copy", async () => {
    const { b } = await makeConflict();
    await b.remove("t (A 2026-12-28)");
    expect((await b.sync()).conflicts).toBe(0);
  });

  it.each([
    ["this", undefined],
    ["other", "changed"],
  ] as const)("keeps %s after a deletion", async (keep, expected) => {
    const { a, b } = await makePair({ x: "1", y: "1" });
    await a.write("x", "changed");
    await b.remove("x");
    await settle(a, b);
    const [conflict] = await b.engine.conflicts();
    await b.engine.resolve(conflict!.id, keep);
    await settle(b, a);
    expect((await a.tree()).x).toBe(expected);
  });
});

describe("protection against losing files", () => {
  const many = Object.fromEntries(
    Array.from({ length: 30 }, (_, index) => [`n${index}`, `${index}`]),
  );

  it.each([
    [true, 5],
    [false, 30],
  ])("asks before deleting most files (allowed: %s)", async (allow, left) => {
    const { a, b } = await makePair(many);
    for (let index = 0; index < 25; index++) await a.remove(`n${index}`);
    expect(await a.sync()).toMatchObject({
      phase: "paused",
      message: "confirm-deletions",
      filesTotal: 25,
    });
    await b.sync();
    expect(Object.keys(await b.tree())).toHaveLength(30);
    await a.engine.confirmDeletions(allow);
    expect((await a.sync()).phase).toBe("idle");
    // The other device asks its own person too.
    const other = await b.sync();
    expect(other.phase).toBe(allow ? "paused" : "idle");
    await b.engine.confirmDeletions(true);
    await settle(b, a);
    expect(Object.keys(await a.tree())).toHaveLength(left);
    expect(await b.tree()).toEqual(await a.tree());
  });

  it("does not ask when a large folder was only renamed", async () => {
    const { a, b } = await makePair(
      Object.fromEntries(
        Object.entries(many).map(([name, content]) => [`d/${name}`, content]),
      ),
    );
    await rename(a.at("d"), a.at("e"));
    expect((await a.sync()).phase).toBe("idle");
    expect((await b.sync()).phase).toBe("idle");
    expect(await b.tree()).toEqual(await a.tree());
  });

  it("takes an empty or missing folder for a problem, not a deletion", async () => {
    const { service, a } = await makePair({ x: "1", y: "2" });
    await a.remove("x");
    await a.remove("y");
    expect(await a.sync()).toMatchObject({ phase: "paused" });
    await rename(a.folder, `${a.folder}-gone`);
    expect(await a.sync()).toMatchObject({
      phase: "waiting",
      message: "folder-unavailable",
    });
    expect(existsSync(a.folder)).toBe(false);
    expect(service.files.size).toBe(2);
  });

  it("restores files when the folder was moved to a new place", async () => {
    const { a } = await makePair({ x: "1", y: "2", z: "3" });
    const moved = path.join(a.root, "moved");
    await mkdir(moved);
    writeFileSync(path.join(moved, "x"), "1");
    await a.reopen({ folders: [{ id: "f", path: moved }] });
    expect((await a.sync()).phase).toBe("idle");
    expect(readdirSync(moved).sort()).toEqual(["x", "y", "z"]);
  });

  it("deletes nothing after its own memory is lost or damaged", async () => {
    const { a, b } = await makePair({ x: "1", y: "2" });
    await a.engine.close();
    writeFileSync(path.join(a.state, "sync.sqlite"), "broken".repeat(1_000));
    for (const suffix of ["-wal", "-shm"])
      await rm(path.join(a.state, `sync.sqlite${suffix}`), { force: true });
    a.engine = a.open();
    await a.remove("x");
    await settle(a, b);
    expect(await a.tree()).toEqual({ x: "1", y: "2" });
    expect(await b.tree()).toEqual(await a.tree());
  });

  it("deletes nothing when the cloud's history starts over", async () => {
    const { service, a } = await makePair({ x: "1", y: "2" });
    await a.write("x", "changed");
    await a.sync();
    service.files.clear();
    service.log.length = 0;
    service.head = 1;
    await a.sync();
    expect(await a.tree()).toEqual({ x: "changed", y: "2" });
    expect(service.files.size).toBe(2);
  });

  it("starts anew with another account key", async () => {
    const { a, b } = await makePair({ x: "1", y: "2" });
    await a.write("x", "edited");
    const service = new MemoryService();
    const cipher = createCipher("new");
    const again = { service: service.forDevice(), cipher, workspaceId: "w2" };
    await b.reopen(again);
    await b.sync();
    await a.reopen(again);
    await a.sync();
    await b.sync();
    expect(await a.tree()).toEqual({ x: "edited", y: "2" });
    expect(await b.tree()).toEqual(await a.tree());
  });

  it("says that it is locked when the key was replaced", async () => {
    const { service, a } = await makePair({ x: "1" });
    service.keyId = "other";
    await a.reopen({ cipher: createCipher("other") });
    service.keyId = "yet-another";
    expect((await a.sync()).phase).toBe("locked");
    expect(await a.tree()).toEqual({ x: "1" });
  });

  it("does not trust files from before a power failure", async () => {
    const { service, a, b } = await makePair({ x: "1", y: "2", z: "3" });
    // The names or the content never reached the disk.
    writeFileSync(b.at("x"), "");
    await b.remove("y");
    await b.engine.close();
    b.hooks = { startedAt: Date.now() + 1 };
    b.engine = b.open();
    await settle(b, a);
    const tree = await a.tree();
    expect(Object.values(tree)).toEqual(
      expect.arrayContaining(["1", "2", "3"]),
    );
    expect(await b.tree()).toEqual(tree);
    expect(service.files.size).toBeGreaterThanOrEqual(3);
  });

  it("brings back what an archive left out", async () => {
    const { a, b } = await makePair({ x: "1", y: "2", z: "3" });
    await b.remove("y");
    await b.write("z", "edited");
    await b.reopen({ mayLack: "missing" });
    await settle(b, a);
    expect(await a.tree()).toEqual({ x: "1", y: "2", z: "edited" });
    expect(await b.tree()).toEqual(await a.tree());
    // From then on a missing file is a deleted one again.
    await b.remove("y");
    await settle(b, a);
    expect(await a.tree()).toEqual({ x: "1", z: "edited" });
  });

  it("does not take older content from an archive for a change", async () => {
    const { a, b } = await makePair({ x: "old", y: "2" });
    await a.write("x", "new");
    await settle(a, b);
    await b.write("x", "old");
    await b.remove("y");
    await b.reopen({ mayLack: "older" });
    await settle(b, a);
    const tree = await a.tree();
    expect(Object.values(tree).sort()).toEqual(["2", "new", "old"]);
    expect(await b.tree()).toEqual(tree);
  });

  it("does not replace a file that changed at the last moment", async () => {
    const { a, b } = await makePair({ x: "1" });
    await a.write("x", "2");
    await a.sync();
    let isDone = false;
    b.hooks.checkpoint = async (point) => {
      if (point !== "kept" || isDone) return;
      isDone = true;
      writeFileSync(b.at("x"), "just typed");
    };
    await settle(b, a);
    expect(isDone).toBe(true);
    expect(await b.tree()).toEqual({
      x: "just typed",
      "x (A 2026-12-28)": "2",
    });
  });

  it.runIf(isPosix)(
    "saves what a program still writes into a replaced file",
    async () => {
      const { a, b } = await makePair({ log: "1\n" });
      await a.write("log", "other\n");
      await a.sync();
      const handle = openSync(b.at("log"), "a");
      b.hooks.checkpoint = async (point) => {
        if (point === "renamed") writeSync(handle, "late\n");
      };
      await b.sync();
      closeSync(handle);
      expect(Object.values(await b.tree()).sort()).toEqual([
        "1\nlate\n",
        "other\n",
      ]);
    },
  );

  it("does not remove a file that changed at the last moment", async () => {
    const { a, b } = await makePair({ x: "1", y: "1" });
    await a.remove("x");
    await a.sync();
    b.hooks.checkpoint = async (point) => {
      if (point === "before-remove") appendFileSync(b.at("x"), "2");
    };
    await settle(b, a);
    expect(await a.tree()).toEqual({ x: "12", y: "1" });
  });

  it("leaves files alone that keep changing", async () => {
    const { a } = await makePair({ x: "1", y: "1" });
    const service = a.service;
    let count = 0;
    const cipher = createCipher();
    await a.reopen({
      cipher: {
        ...cipher,
        chunkId: async (workspace, content) => {
          if (Buffer.from(content).toString().startsWith("busy"))
            appendFileSync(a.at("x"), `${count++}`);
          return cipher.chunkId(workspace, content);
        },
      },
    });
    await a.write("x", "busy");
    await a.write("y", "2");
    const head = service.head;
    expect(await a.sync()).toMatchObject({
      phase: "waiting",
      message: "files-in-use",
    });
    expect(service.head).toBe(head + 1);
    expect(await a.engine.skipped()).toMatchObject([
      { path: "f/x", reason: "unreadable" },
    ]);
  });
});

describe("paths", () => {
  it.runIf(isPosix)("follows no links, in either direction", async () => {
    const { a, b } = await makePair({ "d/x": "1", y: "1" });
    const outside = await makeTemporary();
    writeFileSync(path.join(outside, "x"), "private");
    await rm(b.at("d"), { recursive: true });
    symlinkSync(outside, b.at("d"));
    symlinkSync(path.join(outside, "x"), b.at("link"));
    await a.write("d/x", "2");
    await a.write("d/new", "3");
    await settle(a, b);
    expect(readdirSync(outside)).toEqual(["x"]);
    expect(readFileSync(path.join(outside, "x"), "utf8")).toBe("private");
    expect(await a.tree()).toEqual({ "d/new": "3", "d/x": "2", y: "1" });
    expect(
      (await b.engine.skipped()).map(({ path, reason }) => [path, reason]),
    ).toEqual([
      ["f/d", "unsupported"],
      ["f/link", "unsupported"],
    ]);
  });

  it("ignores names that lead out of the folder", async () => {
    const { service, b } = await makePair({ y: "1" });
    const cipher = createCipher();
    const content = Buffer.from("evil");
    const id = await cipher.chunkId("w", content);
    service.chunks.set(id, await cipher.sealChunk("w", id, content));
    // The last one is fine and proves that the others were looked at.
    const bad = [
      "f/../../evil",
      "f//evil",
      "f/./evil",
      "other/evil",
      "evil",
      "f/ok",
    ];
    const changes = await Promise.all(
      [...bad, "f/.git/hooks/post-checkout", "f/.GIT/config"].map(
        async (file) => {
          const key = await cipher.fileKey("w", file);
          const meta = {
            path: file,
            size: 4,
            mtimeMs: 1,
            hash: createHash("sha256").update(content).digest("base64url"),
          };
          return {
            key,
            file: {
              key,
              meta: await cipher.seal(
                `workspace/w/file/${key}`,
                Buffer.from(JSON.stringify(meta)),
              ),
              chunks: [id],
            },
          };
        },
      ),
    );
    await service.forDevice().commit("w", service.head, changes);
    await b.sync();
    expect(await b.tree()).toEqual({ ok: "evil", y: "1" });
    expect(readdirSync(path.join(b.root, "B")).sort()).toEqual([
      "folder",
      "state",
    ]);
  });

  it("does not write names Windows cannot hold", async () => {
    const service = new MemoryService();
    const a = await Device.make("A", service, { now });
    const b = await Device.make("B", service, { now }, { platform: "win32" });
    if (isPosix) await a.write("what?.txt", "1");
    await a.write("aux.txt", "1");
    await a.write("fine.txt", "1");
    await settle(a, b);
    expect(await b.tree()).toEqual({ "fine.txt": "1" });
    expect(await b.engine.skipped()).toContainEqual({
      path: "f/aux.txt",
      reason: "unsupported",
      isDirectory: false,
      files: 1,
      bytes: 1,
    });
    expect(Object.keys(await a.tree())).toContain("aux.txt");
  });

  it.runIf(ignoresCase)(
    "follows a name that only changed its letter case",
    async () => {
      const { a, b } = await makePair({ "Docs/Read.md": "1", y: "1" });
      renameSync(a.at("Docs/Read.md"), a.at("Docs/README.md"));
      renameSync(a.at("Docs"), a.at("docs"));
      await settle(a, b);
      expect(await b.tree()).toEqual({ "docs/README.md": "1", y: "1" });
      expect(await a.tree()).toEqual(await b.tree());
    },
  );

  it.runIf(ignoresCase)(
    "does not write a name that differs only in case",
    async () => {
      const { a, b } = await makePair({ "Read.md": "1" });
      const service = a.service;
      await a.engine.close();
      // Another device whose disk tells the two apart.
      const c = await Device.make("C", service, { now });
      await c.write("read.md", "2");
      const cipher = createCipher();
      const lone = new MemoryService();
      const only = await Device.make("D", lone, { now });
      await only.write("read.md", "2");
      await only.sync();
      const file = [...lone.files.values()][0]!;
      for (const [id, data] of lone.chunks) service.chunks.set(id, data);
      await service
        .forDevice()
        .commit("w", service.head, [{ key: file.key, file }]);
      expect(await cipher.fileKey("w", "f/read.md")).toBe(file.key);
      await b.sync();
      expect(await b.tree()).toEqual({ "Read.md": "1" });
      expect(await b.engine.skipped()).toMatchObject([
        { path: "f/read.md", reason: "unsupported" },
      ]);
      expect(service.files.size).toBe(2);
    },
  );

  it("keeps the state outside the folders", async () => {
    const root = await makeTemporary();
    expect(() =>
      createWorkspaceSync({
        workspaceId: "w",
        folders: [{ id: "f", path: root }],
        statePath: path.join(root, "state"),
        deviceId: "a",
        deviceName: "A",
        service: new MemoryService().forDevice(),
        cipher: createCipher(),
        onStatus: () => {},
      }),
    ).toThrow("outside");
  });
});

describe("a read-only folder", () => {
  it("is uploaded and never written", async () => {
    const { a, b } = await makePair({ x: "1", y: "1" });
    await b.reopen({
      folders: [{ id: "f", path: b.folder, isReadOnly: true }],
    });
    await a.write("x", "from a");
    await a.write("new", "n");
    await a.sync();
    await b.write("x", "from b");
    await settle(b, a);
    expect(await b.tree()).toEqual({ x: "from b", y: "1" });
    expect(await a.tree()).toEqual({
      new: "n",
      x: "from b",
      "x (A 2026-12-28)": "from a",
      y: "1",
    });
    expect(b.engine.status().phase).toBe("idle");
  });
});

describe("choices", () => {
  it("shares them with every device", async () => {
    const { a, b } = await makePair({ x: "1" });
    await a.write(".env", "KEY=1");
    await a.write("big/x", "1");
    await a.engine.choose("f/.env", "always");
    await a.engine.choose("f/big", "never");
    await settle(a, b);
    expect(await b.tree()).toEqual({ ".env": "KEY=1", x: "1" });
    expect(await b.engine.choices()).toEqual({
      "f/.env": "always",
      "f/big": "never",
    });
    expect(await b.engine.elsewhere()).toEqual([
      { path: "f/big", device: "A", isDirectory: true, bytes: 0 },
    ]);
    await b.engine.choose("f/big", null);
    await settle(b, a, b);
    expect(await a.engine.choices()).toEqual({ "f/.env": "always" });
    expect(await b.read("big/x")).toBe("1");
    expect(await b.engine.elsewhere()).toEqual([]);
  });

  it("removes only the cloud's copy of what is left out later", async () => {
    const { service, a, b } = await makePair({ x: "1", y: "1" });
    await b.engine.choose("f/x", "never");
    await settle(b, a);
    expect(await a.tree()).toEqual({ x: "1", y: "1" });
    expect(await b.tree()).toEqual({ x: "1", y: "1" });
    const cipher = createCipher();
    expect(service.files.has(await cipher.fileKey("w", "f/x"))).toBe(false);
  });

  it("refuses paths outside the workspace", async () => {
    const { a } = await makePair();
    await expect(a.engine.choose("g/x", "never")).rejects.toThrow();
    await expect(a.engine.choose("f/../x", "never")).rejects.toThrow();
  });

  it("goes on syncing what a rule would leave out by now", async () => {
    const { a, b } = await makePair({ "build/x": "1", y: "1" });
    await a.write("package.json", "{}");
    await a.write("build/x", "2");
    await a.write("build/new", "3");
    await settle(a, b);
    expect(await b.tree()).toEqual({
      "build/x": "2",
      "package.json": "{}",
      y: "1",
    });
  });
});

describe("the exchange", () => {
  it("continues large files where it stopped", async () => {
    const service = new MemoryService();
    let uploads = 0;
    let downloads = 0;
    let isFailing = true;
    const a = await Device.make("A", service, {}, {}, async (call, moment) => {
      if (isFailing && call === "uploadChunks" && moment === "before")
        if (++uploads > 1) throw new SyncError("offline");
    });
    const b = await Device.make("B", service, {}, {}, async (call, moment) => {
      if (isFailing && call === "downloadChunks" && moment === "before")
        if (++downloads > 1) throw new SyncError("offline");
    });
    const content = Buffer.alloc(CHUNK_BYTES * 8 + 5);
    for (let index = 0; index <= 8; index++)
      content.fill(65 + index, index * CHUNK_BYTES);
    await a.write("large", content);
    expect((await a.sync()).phase).toBe("offline");
    const sent = service.uploadedChunks;
    expect(sent).toBeGreaterThan(0);
    isFailing = false;
    expect((await a.sync()).phase).toBe("idle");
    expect(service.uploadedChunks).toBe(9);

    isFailing = true;
    expect((await b.sync()).phase).toBe("offline");
    const received = service.downloadedChunks;
    expect(received).toBeGreaterThan(0);
    isFailing = false;
    await b.reopen();
    expect((await b.sync()).phase).toBe("idle");
    expect(service.downloadedChunks).toBe(9);
    expect(content.equals(await readFile(b.at("large")))).toBe(true);

    // Only the changed part is sent again.
    content[CHUNK_BYTES * 3] = 1;
    await a.write("large", content);
    await a.sync();
    expect(service.uploadedChunks).toBe(10);
    await b.sync();
    expect(content.equals(await readFile(b.at("large")))).toBe(true);
  });

  it("merges again when another device was faster", async () => {
    const { service, a, b } = await makePair({ x: "1" });
    await a.write("a", "a");
    await b.write("b", "b");
    let isDone = false;
    a.hooks.checkpoint = async (point) => {
      if (point !== "before-commit" || isDone) return;
      isDone = true;
      await b.sync();
    };
    expect((await a.sync()).phase).toBe("idle");
    expect(await a.tree()).toEqual({ a: "a", b: "b", x: "1" });
    expect(service.head).toBe(3);
  });

  it("reads and sends nothing when nothing changed", async () => {
    const { service, a } = await makePair({ x: "1" });
    utimesSync(a.at("x"), new Date(TODAY - DAY), new Date(TODAY - DAY));
    await a.sync();
    const calls: string[] = [];
    service.interfere = async (call, moment) => {
      if (moment === "before") calls.push(call);
    };
    expect((await a.sync()).phase).toBe("idle");
    expect(calls).toEqual(["changes"]);
  });

  it("tells when the space is used up, and still deletes", async () => {
    const { service, a } = await makePair({ x: "1", y: "1" });
    service.limit = 100;
    await a.write("large", "x".repeat(1_000));
    await a.remove("y");
    expect((await a.sync()).phase).toBe("full");
    expect(service.files.size).toBe(1);
  });

  it("tells when uploads are refused for room, and still deletes", async () => {
    const { service, a } = await makePair({ x: "1", y: "1" });
    service.refusesUploads = true;
    await a.write("new", "n");
    await a.remove("y");
    expect((await a.sync()).phase).toBe("full");
    expect(service.files.size).toBe(1);
  });

  it("tells when the plan keeps no more, and still deletes", async () => {
    const { service, a, b } = await makePair({ x: "1", y: "1" });
    service.keepsNothingNew = true;
    await a.write("new", "n");
    await a.remove("y");
    expect(await a.sync()).toMatchObject({
      phase: "error",
      message: "needs-plan",
    });
    expect(service.files.size).toBe(1);
    // What is there still comes down.
    expect((await b.sync()).phase).toBe("idle");
    expect(await b.tree()).toEqual({ x: "1" });
  });

  it("reports content the cloud lost and keeps the rest going", async () => {
    const service = new MemoryService();
    const a = await Device.make("A", service);
    const b = await Device.make("B", service);
    await a.write("x", "1");
    await a.write("y", "2");
    await a.sync();
    service.chunks.delete([...service.chunks.keys()][0]!);
    expect(await b.sync()).toMatchObject({
      phase: "error",
      message: "damaged-files",
    });
    expect(Object.keys(await b.tree())).toHaveLength(1);
  });

  it("shares one waiting round and stops when closed", async () => {
    const { a } = await makePair({ x: "1" });
    const first = a.engine.sync();
    await Promise.resolve();
    const second = a.engine.sync();
    expect(a.engine.sync()).toBe(second);
    await a.engine.close();
    await Promise.all([first, second]);
    await expect(a.engine.preview()).rejects.toThrow("stopped");
    expect((await stat(a.folder)).isDirectory()).toBe(true);
  });
});

describe("conversations in the same workspace", () => {
  const cipher = createCipher();

  async function conversation(name: string, text: string): Promise<FileChange> {
    const file = `${SESSIONS_FOLDER}/sessions/${name}`;
    const key = await cipher.fileKey("w", file);
    const content = Buffer.from(`talk ${text}`);
    const id = await cipher.chunkId("w", content);
    const meta = {
      path: file,
      size: content.length,
      mtimeMs: 1,
      hash: createHash("sha256").update(content).digest("base64url"),
    };
    return {
      key,
      file: {
        key,
        meta: await cipher.seal(
          `workspace/w/file/${key}`,
          Buffer.from(JSON.stringify(meta)),
        ),
        chunks: [id],
      },
    };
  }

  async function commit(service: MemoryService, changes: FileChange[]) {
    for (const { file } of changes)
      for (const id of file?.chunks ?? [])
        service.chunks.set(id, new Uint8Array([1]));
    const result = await service.forDevice().commit("w", service.head, changes);
    expect(result.kind).toBe("committed");
  }

  it("leaves them alone, however many come and go", async () => {
    const { service, a, b } = await makePair({ x: "1" });
    const talks = await Promise.all(
      Array.from({ length: 30 }, (_, index) =>
        conversation(`s${index}/log.jsonl`, `${index}`),
      ),
    );
    await commit(service, talks);
    await a.write("y", "2");
    await settle(a, b);
    expect(await b.tree()).toEqual({ x: "1", y: "2" });
    for (const { key } of talks) expect(service.files.has(key)).toBe(true);
    expect(await b.engine.skipped()).toEqual([]);
    expect(await b.engine.elsewhere()).toEqual([]);

    // A device that starts now, and one that reads the whole list again.
    service.prunedUntil = service.head + 1;
    const c = await Device.make("C", service, { now });
    expect(await c.sync()).toMatchObject({ phase: "idle", filesTotal: 2 });
    expect(await c.tree()).toEqual({ x: "1", y: "2" });

    // Removing them is not taken for deleting many files.
    await commit(
      service,
      talks.map(({ key }) => ({ key, file: null })),
    );
    expect(await b.sync()).toMatchObject({ phase: "idle", conflicts: 0 });
    expect(await b.tree()).toEqual({ x: "1", y: "2" });
    expect(readdirSync(path.join(b.state, "replaced"))).toEqual([]);
  });

  it("commits between their changes without scanning again", async () => {
    const { service, a, b } = await makePair({ x: "1" });
    let turns = 0;
    let scans = 0;
    a.hooks.checkpoint = async (point) => {
      if (point === "scanned") scans++;
      if (point !== "before-commit" || turns >= 25) return;
      turns++;
      await commit(service, [await conversation("s/log.jsonl", `${turns}`)]);
    };
    await a.write("y", "2");
    expect((await a.sync()).phase).toBe("idle");
    expect(turns).toBe(25);
    expect(scans).toBe(1);
    await b.sync();
    expect(await b.tree()).toEqual({ x: "1", y: "2" });
  });

  it("still plans again when a file changed along with one", async () => {
    const { service, a, b } = await makePair({ x: "0" });
    await a.write("x", "a");
    let isDone = false;
    a.hooks.checkpoint = async (point) => {
      if (point !== "before-commit" || isDone) return;
      isDone = true;
      await commit(service, [await conversation("s/log.jsonl", "1")]);
      await b.write("x", "b");
      await b.sync();
    };
    await settle(a, b);
    expect(await a.tree()).toEqual({ x: "a", "x (B 2026-12-28)": "b" });
    expect(await b.tree()).toEqual(await a.tree());
  });

  it("does not take their folder id for a folder of the person", async () => {
    const { a } = await makePair();
    expect(() =>
      a.open({
        statePath: path.join(a.root, "other"),
        folders: [{ id: SESSIONS_FOLDER, path: a.folder }],
      }),
    ).toThrow("valid id");
    await expect(
      a.engine.choose(`${SESSIONS_FOLDER}/sessions`, "never"),
    ).rejects.toThrow();
  });
});

it("works with the real cipher and the shared in-memory service", async () => {
  const key = generateAccountKey();
  const cipher = await createAccountCipher(key);
  const server = new MemorySyncServer();
  const service = server.connect();
  await service.setKeys(
    {
      keyId: cipher.keyId,
      mode: "managed",
      key: Buffer.from(key).toString("base64url"),
      locks: [],
    },
    undefined,
  );
  await service.createWorkspace({
    id: "w",
    keyId: cipher.keyId,
    info: await cipher.seal("workspace/w/info", Buffer.from("{}")),
  });
  const make = (name: string) =>
    Device.make(name, new MemoryService(), {
      now,
      cipher,
      service: server.connect(),
    });
  const [a, b] = [await make("A"), await make("B")];
  await a.write("t", "1\n2\n3\n4\n");
  await a.write("large", Buffer.alloc(CHUNK_BYTES * 5 + 1, "x"));
  await settle(a, b);
  await a.write("t", "a\n2\n3\n4\n");
  await b.write("t", "1\n2\n3\nb\n");
  await b.remove("large");
  await settle(a, b);
  expect(await a.tree()).toEqual({ t: "a\n2\n3\nb\n" });
  expect(await b.tree()).toEqual(await a.tree());
  expect(a.engine.status().phase).toBe("idle");
});
