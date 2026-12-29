import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { SyncError, type SyncService } from "@pine/account-sync";
import { MemorySyncServer } from "@pine/account-sync/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectRepository } from "../../projects/projectRepository";
import { AccountSync } from "../accountSync";
import { joinSyncParts } from "../createSyncParts";
import { FakeSource } from "./fakes";

/** The account's machine in the cloud beside a computer of the same account. */

const FOLDER_ID = "6f1f3f0e-6f55-4c1c-9d43-3c1f5a0e8a01";
const PATIENCE = { timeout: 15_000, interval: 50 };
const ok = { ok: true };

let root: string;
let server: MemorySyncServer;
let failing: Set<keyof SyncService>;
let hold: Promise<void> | undefined;
const running: AccountSync[] = [];

const storage = {
  isEncryptionAvailable: () => true,
  encryptString: (text: string) => Buffer.from(text).reverse(),
  decryptString: (sealed: Buffer) => Buffer.from(sealed).reverse().toString(),
};

/** Only the machine in the cloud meets `failing` and `hold`. */
function unreliable(service: SyncService): SyncService {
  return new Proxy(service, {
    get: (target, name: keyof SyncService) =>
      name === "listen"
        ? (onEvent: Parameters<SyncService["listen"]>[0]) =>
            target.listen(onEvent)
        : async (...args: unknown[]) => {
            if (failing.has(name)) throw new SyncError("offline");
            if (name === "downloadChunks") await hold;
            return (target[name] as (...all: unknown[]) => unknown)(...args);
          },
  });
}

async function device(name: string) {
  const isCloud = name === "pine-cloud";
  const directory = path.join(root, name);
  const projectsDirectory = path.join(root, "home", "projects");
  await mkdir(path.join(directory, "projects"), { recursive: true });
  const repository = new ProjectRepository(path.join(directory, "projects"));
  const source = new FakeSource();
  const own = { id: name, name };
  const make = async () => {
    const service = server.connect();
    const sync = new AccountSync({
      parts: joinSyncParts(isCloud ? unreliable(service) : service, {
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
      openPasskeyPage: (request) =>
        Promise.resolve(isCloud ? `https://account/${request}` : undefined),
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
      ...(isCloud
        ? {
            cloud: { projectsDirectory, firstRoundMs: 300, downloadRetryMs: 5 },
          }
        : {}),
    });
    running.push(sync);
    await sync.start();
    return sync;
  };
  return { make, repository, source, sync: await make(), projectsDirectory };
}
type Device = Awaited<ReturnType<typeof device>>;

/** A workspace that the computer put into the cloud. */
async function upload(mac: Device): Promise<{ id: string; folder: string }> {
  const folder = path.join(root, "mac-files");
  await mkdir(folder);
  await writeFile(path.join(folder, "notes.md"), "one\n");
  await writeFile(path.join(folder, "plan.md"), "plan\n");
  const { id } = await mac.repository.create({
    name: "Notes",
    defaultFolderId: FOLDER_ID,
    folders: [
      { id: FOLDER_ID, name: "Notes", path: folder, access: "read-write" },
    ],
  });
  expect(await mac.sync.startProject({ projectId: id, choices: {} })).toEqual(
    ok,
  );
  expect(await mac.sync.syncProject(id)).toEqual(ok);
  return { id, folder };
}

async function firstWorkspace(sync: AccountSync): Promise<string> {
  const listed = await sync.cloudWorkspaces();
  if (!listed.ok) throw new Error(listed.problem);
  return listed.workspaces[0].id;
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "pine-cloud-"));
  server = new MemorySyncServer();
  failing = new Set();
  hold = undefined;
});
afterEach(async () => {
  await Promise.all(running.splice(0).map((sync) => sync.stop()));
  await rm(root, { recursive: true, force: true });
});

describe("the account's machine in the cloud", () => {
  it("never makes the account's key, and takes the settings once there is one", async () => {
    const cloud = await device("pine-cloud");
    expect(await cloud.sync.setSettings({ enabled: true })).toEqual({
      ok: false,
      problem: "no-key",
    });
    const mac = await device("mac");
    mac.source.values.set("a", "dark");
    expect(await mac.sync.setSettings({ enabled: true })).toEqual(ok);
    await vi.waitFor(() => {
      expect(cloud.source.values.get("a")).toBe("dark");
      expect(cloud.sync.status()).toMatchObject({
        isCloud: true,
        settingsEnabled: true,
      });
    }, PATIENCE);

    // Turned off there, it stays so.
    await cloud.sync.setSettings({ enabled: false });
    await cloud.sync.stop();
    const again = await cloud.make();
    expect(again.status().settingsEnabled).toBe(false);
  });

  it("puts a workspace into its place, and work waits for the files", async () => {
    const mac = await device("mac");
    await upload(mac);
    const cloud = await device("pine-cloud");
    const workspaceId = await firstWorkspace(cloud.sync);
    expect(await cloud.sync.hasWorkspace(workspaceId)).toBe(true);
    expect(await cloud.sync.hasWorkspace("other")).toBe(false);
    await expect(access(cloud.projectsDirectory)).rejects.toThrow();

    let release = () => undefined as void;
    hold = new Promise((resolve) => (release = resolve));
    const [project, same] = await Promise.all([
      cloud.sync.openWorkspace(workspaceId),
      cloud.sync.openWorkspace(workspaceId),
    ]);
    expect(same).toBe(project);
    expect(cloud.sync.status().projects[0].isDownloading).toBe(true);
    expect(cloud.sync.isBusy).toBe(true);
    const isReady = vi.fn();
    const ready = cloud.sync.filesReady(project).then(isReady);
    // Longer than the wait after a start: without files nothing begins.
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(isReady).not.toHaveBeenCalled();
    release();
    await ready;
    expect(cloud.sync.status().projects[0].isDownloading).toBeUndefined();
    const file = path.join(cloud.projectsDirectory, "Notes", "notes.md");
    expect(await readFile(file, "utf8")).toBe("one\n");
  });

  it("says when the files cannot be downloaded, and tries again when asked", async () => {
    const mac = await device("mac");
    await upload(mac);
    const cloud = await device("pine-cloud");
    failing.add("downloadChunks");
    const project = await cloud.sync.openWorkspace(
      await firstWorkspace(cloud.sync),
    );
    await expect(cloud.sync.filesReady(project)).rejects.toThrow(
      "could not be downloaded",
    );
    failing.clear();
    await cloud.sync.filesReady(project);
    expect(cloud.sync.status().projects[0].isDownloading).toBeUndefined();
  });

  it("waits only so long for the first round after a start", async () => {
    const mac = await device("mac");
    const { id, folder } = await upload(mac);
    const cloud = await device("pine-cloud");
    const project = await cloud.sync.openWorkspace(
      await firstWorkspace(cloud.sync),
    );
    await cloud.sync.filesReady(project);
    await cloud.sync.stop();
    await writeFile(path.join(folder, "notes.md"), "two\n");
    expect(await mac.sync.syncProject(id)).toEqual(ok);

    let release = () => undefined as void;
    hold = new Promise((resolve) => (release = resolve));
    const again = await cloud.make();
    const before = Date.now();
    await again.filesReady(project);
    expect(Date.now() - before).toBeGreaterThanOrEqual(250);
    const file = path.join(cloud.projectsDirectory, "Notes", "notes.md");
    expect(await readFile(file, "utf8")).toBe("one\n");
    release();
    await vi.waitFor(
      async () => expect(await readFile(file, "utf8")).toBe("two\n"),
      PATIENCE,
    );
  });

  it.each([true, false])(
    "loses nothing that the archive lacks (stopped: %s)",
    async (isStopped) => {
      const mac = await device("mac");
      const { id, folder } = await upload(mac);
      const cloud = await device("pine-cloud");
      const project = await cloud.sync.openWorkspace(
        await firstWorkspace(cloud.sync),
      );
      await cloud.sync.filesReady(project);
      const place = path.join(cloud.projectsDirectory, "Notes");
      await writeFile(path.join(folder, "notes.md"), "newer\n");
      expect(await mac.sync.syncProject(id)).toEqual(ok);
      expect(await cloud.sync.syncProject(project)).toEqual(ok);
      await cloud.sync.stop();
      if (isStopped) await rm(path.join(place, "plan.md"));
      else {
        // The record is from after the files, and says nothing of a stop.
        const state = path.join(root, "pine-cloud", "account-sync.json");
        const saved = JSON.parse(await readFile(state, "utf8")) as object;
        await writeFile(
          state,
          JSON.stringify({ ...saved, wasStopped: undefined }),
        );
        await rm(place, { recursive: true });
        await mkdir(place);
        await writeFile(path.join(place, "notes.md"), "one\n");
      }
      const again = await cloud.make();
      expect(await again.syncProject(project)).toEqual(ok);
      expect(await mac.sync.syncProject(id)).toEqual(ok);
      expect(await readFile(path.join(folder, "plan.md"), "utf8")).toBe(
        "plan\n",
      );
      const notes = await readFile(path.join(folder, "notes.md"), "utf8");
      if (isStopped) expect(notes).toBe("newer\n");
      else {
        const { conflicts } = await again.files(project);
        expect(conflicts).toHaveLength(1);
      }
    },
  );

  it("makes a folder again that the archive does not have", async () => {
    const mac = await device("mac");
    await upload(mac);
    const cloud = await device("pine-cloud");
    const project = await cloud.sync.openWorkspace(
      await firstWorkspace(cloud.sync),
    );
    await cloud.sync.filesReady(project);
    await cloud.sync.stop();
    const place = path.join(cloud.projectsDirectory, "Notes");
    await rm(place, { recursive: true });
    const again = await cloud.make();
    await again.filesReady(project);
    await access(path.join(place, "plan.md"));
  });

  it("brings the cloud up to date before a stop", async () => {
    const mac = await device("mac");
    const { id, folder } = await upload(mac);
    const cloud = await device("pine-cloud");
    const project = await cloud.sync.openWorkspace(
      await firstWorkspace(cloud.sync),
    );
    await cloud.sync.filesReady(project);
    await writeFile(
      path.join(cloud.projectsDirectory, "Notes", "made.md"),
      "made there\n",
    );
    await cloud.sync.settle();
    await cloud.sync.stop();
    expect(await mac.sync.syncProject(id)).toEqual(ok);
    expect(await readFile(path.join(folder, "made.md"), "utf8")).toBe(
      "made there\n",
    );
  });

  it("gives the browser the passkey page to unlock with", async () => {
    const mac = await device("mac");
    await upload(mac);
    const code = await mac.sync.newRecoveryCode();
    expect(await mac.sync.makePrivate(code)).toEqual(ok);
    const cloud = await device("pine-cloud");
    expect(cloud.sync.status().isLocked).toBe(true);
    const page = await cloud.sync.openPasskeyPage("unlock");
    const { waiting } = await cloud.sync.privacy();
    expect(page).toEqual({ ok: true, url: `https://account/${waiting?.id}` });
  });

  it("waits for nobody to unlock what can be read already", async () => {
    const mac = await device("mac");
    await upload(mac);
    const cloud = await device("pine-cloud");
    const project = await cloud.sync.openWorkspace(
      await firstWorkspace(cloud.sync),
    );
    await cloud.sync.filesReady(project);
    await cloud.sync.stop();
    const code = await mac.sync.newRecoveryCode();
    expect(await mac.sync.makePrivate(code)).toEqual(ok);
    const again = await cloud.make();
    expect(again.status().isLocked).toBe(true);
    await again.filesReady(project);
    expect(await again.unlock(code)).toEqual(ok);
    expect(again.status().isLocked).toBe(false);
  });
});
