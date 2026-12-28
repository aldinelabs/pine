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
import type { SyncService } from "@pine/account-sync";
import { MemorySyncServer } from "@pine/account-sync/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ProjectRepository } from "../../projects/projectRepository";
import { AccountSync } from "../accountSync";
import { joinSyncParts } from "../createSyncParts";
import { FakeSource } from "./fakes";

/** The real encryption, engine and folders; only the network is missing. */

const FOLDER_ID = "6f1f3f0e-6f55-4c1c-9d43-3c1f5a0e8a01";
const PATIENCE = { timeout: 15_000, interval: 50 };

let root: string;
let connect: () => SyncService;
const running: AccountSync[] = [];

const storage = {
  isEncryptionAvailable: () => true,
  encryptString: (text: string) => Buffer.from(text).reverse(),
  decryptString: (sealed: Buffer) => Buffer.from(sealed).reverse().toString(),
};

async function device(name: string) {
  const directory = path.join(root, name);
  await mkdir(path.join(directory, "projects"), { recursive: true });
  const repository = new ProjectRepository(path.join(directory, "projects"));
  const source = new FakeSource();
  const own = { id: name, name };
  const make = async () => {
    const sync = new AccountSync({
      parts: joinSyncParts(connect(), {
        storage,
        directory,
        device: own,
        accountId: () => Promise.resolve("someone"),
      }),
      directory,
      device: own,
      isSignedIn: () => true,
      source,
      watchSettings: () => () => undefined,
      watchFolders: () => () => undefined,
      projects: {
        list: () => repository.list(),
        get: (id) => repository.get(id),
        create: (input) => repository.create(input),
        dataRoot: (id) => repository.dataPaths(id).projectRoot,
        changed: () => undefined,
        isBusy: () => false,
      },
      onChanged: () => undefined,
      onSettingsApplied: () => undefined,
    });
    running.push(sync);
    await sync.start();
    return sync;
  };
  return { directory, make, repository, source, sync: await make() };
}

type Device = Awaited<ReturnType<typeof device>>;

/** A project on the first device, and the same one added on the second. */
async function shared(mac: Device, pc: Device) {
  const macFolder = path.join(root, "mac-files");
  await mkdir(macFolder);
  await writeFile(path.join(macFolder, "notes.md"), "one\ntwo\nthree\n");
  await mkdir(path.join(macFolder, "node_modules"));
  await writeFile(path.join(macFolder, "node_modules", "big.js"), "x");
  const project = await mac.repository.create({
    name: "Notes",
    defaultFolderId: FOLDER_ID,
    folders: [
      { id: FOLDER_ID, name: "Notes", path: macFolder, access: "read-write" },
    ],
  });
  expect(
    await mac.sync.startProject({ projectId: project.id, choices: {} }),
  ).toEqual({ ok: true });
  expect(await mac.sync.syncProject(project.id)).toEqual({ ok: true });

  const listed = await pc.sync.cloudWorkspaces();
  if (!listed.ok) throw new Error(listed.problem);
  const parentPath = path.join(root, "pc-files");
  await mkdir(parentPath);
  const added = await pc.sync.addWorkspace({
    workspaceId: listed.workspaces[0].id,
    parentPath,
  });
  if (!added.ok) throw new Error(added.problem);
  expect(await pc.sync.syncProject(added.projectId)).toEqual({ ok: true });
  const { folders } = await pc.repository.get(added.projectId);
  return {
    macProject: project.id,
    pcProject: added.projectId,
    macFolder,
    pcFolder: folders[0].path,
  };
}

const text = (...parts: string[]) => readFile(path.join(...parts), "utf8");

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "pine-devices-"));
  const server = new MemorySyncServer();
  connect = () => server.connect();
});
afterEach(async () => {
  await Promise.all(running.splice(0).map((sync) => sync.stop()));
  await rm(root, { recursive: true, force: true });
});

describe("two devices of one account", () => {
  it("shares settings", async () => {
    const mac = await device("mac");
    mac.source.values.set("a", "dark");
    expect(await mac.sync.setSettings({ enabled: true })).toEqual({ ok: true });
    const pc = await device("pc");
    pc.source.values.set("a", "light");
    await pc.sync.setSettings({ enabled: true, keep: "account" });
    expect(pc.source.values.get("a")).toBe("dark");
  });

  it("shares files, merges edits and keeps both when they clash", async () => {
    const [mac, pc] = [await device("mac"), await device("pc")];
    const { macProject, pcProject, macFolder, pcFolder } = await shared(
      mac,
      pc,
    );
    expect(await readdir(pcFolder)).toEqual(["notes.md"]);

    await writeFile(path.join(macFolder, "notes.md"), "ONE\ntwo\nthree\n");
    await writeFile(path.join(pcFolder, "notes.md"), "one\ntwo\nTHREE\n");
    for (const [side, id] of [
      [mac, macProject],
      [pc, pcProject],
      [mac, macProject],
    ] as const)
      expect(await side.sync.syncProject(id)).toEqual({ ok: true });
    expect(await text(macFolder, "notes.md")).toBe("ONE\ntwo\nTHREE\n");
    expect(await text(pcFolder, "notes.md")).toBe("ONE\ntwo\nTHREE\n");

    await writeFile(path.join(macFolder, "notes.md"), "mac\n");
    await writeFile(path.join(pcFolder, "notes.md"), "pc\n");
    await mac.sync.syncProject(macProject);
    await pc.sync.syncProject(pcProject);
    expect(pc.sync.projectWorkspace(pcProject)?.status.conflicts).toBe(1);
    const kept = await Promise.all(
      (await readdir(pcFolder)).map((name) => text(pcFolder, name)),
    );
    expect(kept.sort()).toEqual(["mac\n", "pc\n"]);
  });

  it("goes on after a restart, and with the key only the devices have", async () => {
    const [mac, pc] = [await device("mac"), await device("pc")];
    const { macProject, pcProject, macFolder, pcFolder } = await shared(
      mac,
      pc,
    );
    const code = await mac.sync.newRecoveryCode();
    expect(await mac.sync.makePrivate(code)).toEqual({ ok: true });
    await expect
      .poll(async () => (await mac.sync.syncProject(macProject)).ok, PATIENCE)
      .toBe(true);
    await pc.sync.refresh();
    expect(pc.sync.status().isLocked).toBe(true);
    expect(await pc.sync.unlock("ABCD-EFGH")).toMatchObject({
      problem: "wrong-code",
    });
    expect(await pc.sync.unlock(code)).toEqual({ ok: true });

    await mac.sync.stop();
    const again = await mac.make();
    await writeFile(path.join(macFolder, "later.md"), "later");
    await expect
      .poll(async () => (await again.syncProject(macProject)).ok, PATIENCE)
      .toBe(true);
    await expect
      .poll(async () => {
        await pc.sync.syncProject(pcProject);
        return text(pcFolder, "later.md").catch(() => "");
      }, PATIENCE)
      .toBe("later");
    expect(await text(pcFolder, "notes.md")).toBe("one\ntwo\nthree\n");
  }, 40_000);

  it("unlocks a device from another with the code it shows", async () => {
    const mac = await device("mac");
    await mac.sync.setSettings({ enabled: true });
    expect(
      await mac.sync.makePrivate(await mac.sync.newRecoveryCode()),
    ).toEqual({ ok: true });
    const pc = await device("pc");
    await pc.sync.refresh();
    expect(pc.sync.status().isLocked).toBe(true);
    expect(await pc.sync.requestUnlock()).toEqual({ ok: true });
    const { code } = (await pc.sync.privacy()).waiting ?? {};
    const [asked] = (await mac.sync.privacy()).requests;
    expect(
      await mac.sync.answerUnlock({ id: asked.id, code: "00000-00000" }),
    ).toMatchObject({ problem: "wrong-code" });
    expect(
      await mac.sync.answerUnlock({ id: asked.id, code: code ?? "" }),
    ).toEqual({ ok: true });
    await expect.poll(() => pc.sync.status().isLocked, PATIENCE).toBe(false);
  }, 20_000);
});
