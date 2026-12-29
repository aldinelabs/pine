import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { SyncService } from "@pine/account-sync";
import { MemorySyncServer } from "@pine/account-sync/testing";
import { expect } from "vitest";
import { ProjectRepository } from "../../projects/projectRepository";
import { AccountSync } from "../accountSync";
import { joinSyncParts } from "../createSyncParts";
import { findUnfinished } from "../rekey";
import { FakeSource } from "./fakes";

/** The real encryption, engine and folders; only the network is missing. */

const FOLDER_ID = "6f1f3f0e-6f55-4c1c-9d43-3c1f5a0e8a01";
export const PATIENCE = { timeout: 15_000, interval: 50 };

export const world = {
  root: "",
  server: new MemorySyncServer(),
  connect: (): SyncService => world.server.connect(),
  /** How far the devices' clocks are ahead. */
  ahead: 0,
  /** What the account has. */
  scope: { settings: true, projects: true },
};
const running: AccountSync[] = [];

export async function openWorld(): Promise<void> {
  world.root = await mkdtemp(path.join(tmpdir(), "pine-devices-"));
  world.server = new MemorySyncServer();
  world.connect = () => world.server.connect();
  world.ahead = 0;
  world.scope = { settings: true, projects: true };
}

export async function closeWorld(): Promise<void> {
  await Promise.all(running.splice(0).map((sync) => sync.stop()));
  await rm(world.root, { recursive: true, force: true });
}

const storage = {
  isEncryptionAvailable: () => true,
  encryptString: (text: string) => Buffer.from(text).reverse(),
  decryptString: (sealed: Buffer) => Buffer.from(sealed).reverse().toString(),
};

export async function device(name: string) {
  const directory = path.join(world.root, name);
  await mkdir(path.join(directory, "projects"), { recursive: true });
  const repository = new ProjectRepository(path.join(directory, "projects"));
  const source = new FakeSource();
  const own = { id: name, name };
  /** The requests that the passkey page was opened with. */
  const pages: (string | undefined)[] = [];
  const make = async () => {
    const sync = new AccountSync({
      parts: joinSyncParts(world.connect(), {
        storage,
        directory,
        device: own,
        accountId: () => Promise.resolve("someone"),
      }),
      directory,
      device: own,
      isSignedIn: () => true,
      allows: () => world.scope,
      source,
      watchSettings: () => () => undefined,
      watchFolders: () => () => undefined,
      openPasskeyPage: (request) => {
        pages.push(request);
        return Promise.resolve();
      },
      projects: {
        list: () => repository.list(),
        get: (id) => repository.get(id),
        create: (input) => repository.create(input),
        setIcon: async (id, projectIcon) => {
          await repository.updateAppearance(id, { projectIcon });
        },
        dataRoot: (id) => repository.dataPaths(id).projectRoot,
        changed: () => undefined,
        isBusy: () => false,
      },
      onChanged: () => undefined,
      onSettingsApplied: () => undefined,
      now: () => Date.now() + world.ahead,
    });
    running.push(sync);
    await sync.start();
    return sync;
  };
  return { directory, make, pages, repository, source, sync: await make() };
}

export type Device = Awaited<ReturnType<typeof device>>;

/** A project on the first device, and the same one added on the second. */
export async function shared(mac: Device, pc: Device) {
  const macFolder = path.join(world.root, "mac-files");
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
  const parentPath = path.join(world.root, "pc-files");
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

export const text = (...parts: string[]) =>
  readFile(path.join(...parts), "utf8");

export const keyIds = async () => {
  const service = world.server.connect();
  const [state, { items }, workspaces] = await Promise.all([
    service.keys(),
    service.settings(),
    service.workspaces(),
  ]);
  return {
    current: state?.keyId,
    used: new Set(
      [...Object.values(items), ...workspaces].map(({ keyId }) => keyId),
    ),
  };
};

export type Method = keyof SyncService;
export type Hook = (
  method: Method,
  args: unknown[],
  moment: "before" | "after",
) => void | Promise<void>;

/** A device whose requests `hook` sees; it can hold them up or fail them. */
export async function hooked(name: string, hook?: Hook) {
  const line: { hook?: Hook } = { hook };
  const plain = world.connect;
  world.connect = () =>
    new Proxy(world.server.connect(), {
      get: (service, method: Method) => {
        if (method === "listen")
          return (listener: Parameters<SyncService["listen"]>[0]) =>
            service.listen(listener);
        return async (...args: unknown[]) => {
          await line.hook?.(method, args, "before");
          const call = service[method] as (
            ...all: unknown[]
          ) => Promise<unknown>;
          const result = await call(...args);
          await line.hook?.(method, args, "after");
          return result;
        };
      },
    });
  const made = await device(name);
  world.connect = plain;
  return { ...made, line };
}

export async function cloudFiles(sync: AccountSync, projectId: string) {
  const found = sync.projectWorkspace(projectId);
  if (!found?.cipher) throw new Error("The workspace is not open.");
  const { service, cipher, workspaceId: id } = found;
  const files: Record<string, unknown> = {};
  for (const { key, file } of (await service.changes(id, 0)).changes) {
    if (!file) continue;
    const meta = JSON.parse(
      new TextDecoder().decode(
        await cipher.unseal(`workspace/${id}/file/${key}`, file.meta),
      ),
    ) as { path: string };
    expect(key).toBe(await cipher.fileKey(id, meta.path));
    const hash = createHash("sha256");
    for (const chunk of file.chunks) {
      const [{ data }] = await service.downloadChunks(id, [chunk]);
      hash.update(await cipher.unsealChunk(id, chunk, data));
    }
    files[meta.path] = { ...meta, content: hash.digest("hex") };
  }
  return files;
}

/** What moving a conversation leaves in the workspace. */
async function addConversation(sync: AccountSync, projectId: string) {
  const found = sync.projectWorkspace(projectId);
  if (!found?.cipher) throw new Error("The workspace is not open.");
  const { service, cipher, workspaceId: id } = found;
  const changes = [];
  for (const name of ["place.json", "session.jsonl", "files/a.txt"]) {
    const filePath = `pine/sessions/s1/${name}`;
    const content = new TextEncoder().encode(`content of ${name}`);
    const chunk = await cipher.chunkId(id, content);
    const data = await cipher.sealChunk(id, chunk, content);
    await service.uploadChunks(id, [{ id: chunk, data }]);
    const key = await cipher.fileKey(id, filePath);
    const meta = { path: filePath, size: content.length, mtimeMs: 1 };
    const sealed = await cipher.seal(
      `workspace/${id}/file/${key}`,
      new TextEncoder().encode(JSON.stringify(meta)),
    );
    changes.push({ key, file: { key, meta: sealed, chunks: [chunk] } });
  }
  const { head } = await service.changes(id, 0);
  expect(await service.commit(id, head, changes)).toMatchObject({
    kind: "committed",
  });
}

/** A project on two devices, and a third device to shut out. */
export async function ready() {
  const mac = await hooked("mac");
  const [pc, lost] = [await hooked("pc"), await device("lost")];
  mac.source.values.set("a", "dark");
  await mac.sync.setSettings({ enabled: true });
  const project = await shared(mac, pc);
  const first = await mac.sync.newRecoveryCode();
  expect(await mac.sync.makePrivate(first)).toEqual({ ok: true });
  for (const { sync } of [pc, lost]) {
    await sync.refresh();
    expect(await sync.unlock(first)).toEqual({ ok: true });
  }
  await lost.sync.stop();
  // More than one commit moves at once.
  for (const name of ["large-1.bin", "large-2.bin"])
    await writeFile(
      path.join(project.macFolder, name),
      Buffer.alloc(12 * 1024 * 1024, name),
    );
  await addConversation(mac.sync, project.macProject);
  for (const [side, id] of [
    [mac, project.macProject],
    [pc, project.pcProject],
  ] as const)
    await expect
      .poll(async () => (await side.sync.syncProject(id)).ok, PATIENCE)
      .toBe(true);
  await mac.sync.refresh();
  const lockId =
    (await mac.sync.privacy()).locks.find(({ name }) => name === "lost")?.id ??
    "";
  const before = await keyIds();
  const [{ id: oldId }] = await world.server.connect().workspaces();
  return {
    ...project,
    before,
    files: await cloudFiles(mac.sync, project.macProject),
    mac,
    oldId,
    pc,
    async shutOut() {
      const typed = await mac.sync.newRecoveryCode();
      return mac.sync.removeDevice({ lockId, typed });
    },
  };
}

/** Whether nothing has an earlier key any more. */
export const isMoved = async (before: { current?: string }) => {
  const { current, used } = await keyIds();
  return (
    current !== before.current &&
    used.size === 1 &&
    used.has(current ?? "") &&
    (await world.server.connect().workspaces()).length === 1
  );
};
export const inStep = (side: { sync: AccountSync }, projectId: string) =>
  expect
    .poll(async () => (await side.sync.syncProject(projectId)).ok, PATIENCE)
    .toBe(true);

/** Waits until a device has seen how far the others are. */
export async function hasLooked(name: string): Promise<void> {
  const file = path.join(world.root, name, "account-sync.json");
  await expect
    .poll(async () => {
      const service = world.server.connect();
      const keyId = (await service.keys())?.keyId ?? "";
      const state = JSON.parse(await readFile(file, "utf8")) as {
        rekeyWait?: { progress: string };
      };
      return (
        state.rekeyWait?.progress ===
        (await findUnfinished(service, keyId))?.progress
      );
    }, PATIENCE)
    .toBe(true);
}
