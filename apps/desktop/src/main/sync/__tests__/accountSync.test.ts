import { mkdtemp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { SyncError } from "@pine/account-sync";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectRepository } from "../../projects/projectRepository";
import { AccountSync, safeFolderName } from "../accountSync";
import { FakeCloud, fakeKeys, FakeProjectSync, FakeSource } from "./fakes";

const FOLDER_ID = "6f1f3f0e-6f55-4c1c-9d43-3c1f5a0e8a01";

let root: string;
let cloud: FakeCloud;
const running: AccountSync[] = [];

async function device(
  name: string,
  holds: string[] = [],
  settings: Record<string, string> = {},
) {
  const directory = path.join(root, name);
  const projects = path.join(directory, "projects");
  await mkdir(projects, { recursive: true });
  const repository = new ProjectRepository(projects);
  const source = new FakeSource();
  for (const [id, value] of Object.entries(settings))
    source.values.set(id, value);
  const keys = fakeKeys(cloud, { holds });
  const syncs: FakeProjectSync[] = [];
  const session = { isSignedIn: true, accountId: "someone" };
  const onSettingsApplied = vi.fn();
  const make = () => {
    const sync = new AccountSync({
      parts: {
        service: cloud.connect(),
        keys,
        createWorkspaceSync: (options) => {
          const made = new FakeProjectSync(options);
          syncs.push(made);
          return made;
        },
        accountId: () =>
          cloud.failure
            ? Promise.reject(cloud.failure)
            : Promise.resolve(session.accountId),
      },
      directory,
      device: { id: name, name },
      isSignedIn: () => session.isSignedIn,
      source,
      watchSettings: (onChange) => {
        source.onChange = onChange;
        return () => undefined;
      },
      watchFolders: () => () => undefined,
      openPasskeyPage: () => Promise.resolve(),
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
      onSettingsApplied,
    });
    running.push(sync);
    return sync;
  };
  const sync = make();
  await sync.start();
  const addProject = async (title = "Notes") => {
    const folder = path.join(root, `${name}-files`);
    await mkdir(folder);
    return repository.create({
      name: title,
      defaultFolderId: FOLDER_ID,
      folders: [
        { id: FOLDER_ID, name: title, path: folder, access: "read-write" },
      ],
    });
  };
  return {
    addProject,
    directory,
    keys,
    make,
    onSettingsApplied,
    repository,
    session,
    source,
    sync,
    syncs,
  };
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "pine-account-"));
  cloud = new FakeCloud();
});
afterEach(async () => {
  await Promise.all(running.splice(0).map((sync) => sync.stop()));
  await rm(root, { recursive: true, force: true });
});

describe("AccountSync", () => {
  it("syncs settings by itself, but no project", async () => {
    const mac = await device("mac");
    await mac.addProject();
    expect(cloud.keys).toBeDefined();
    expect(mac.sync.status()).toMatchObject({
      isAvailable: true,
      settingsEnabled: true,
      isLocked: false,
      projects: [],
      indicator: { kind: "quiet" },
    });
  });

  it("stays off once turned off, also after a restart", async () => {
    const mac = await device("mac");
    await mac.sync.setSettings({ enabled: false });
    await mac.sync.refresh();
    await mac.sync.stop();
    const again = mac.make();
    await again.start();
    expect(again.status().settingsEnabled).toBe(false);
  });

  it("starts by itself once the service can be reached", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      cloud.failure = new SyncError("offline");
      const mac = await device("mac");
      expect(mac.sync.status().settingsEnabled).toBe(false);
      cloud.failure = undefined;
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      vi.useRealTimers();
      await expect.poll(() => mac.sync.status().settingsEnabled).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("is quiet while the service syncs no settings, and tries again", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const mac = await device("mac");
      const project = await mac.addProject();
      await mac.sync.startProject({ projectId: project.id, choices: {} });
      cloud.refusesSettings = true;
      mac.source.values.set("a", "dark");
      await mac.sync.refresh();
      await vi.advanceTimersByTimeAsync(5_000);
      expect(mac.sync.status()).toMatchObject({
        scope: { settings: false, projects: true },
        settingsEnabled: false,
        projects: [{ projectId: project.id }],
        indicator: { kind: "quiet" },
      });
      cloud.refusesSettings = false;
      await vi.advanceTimersByTimeAsync(60 * 60_000);
      vi.useRealTimers();
      await expect
        .poll(() => mac.sync.status())
        .toMatchObject({ scope: { settings: true }, settingsEnabled: true });
      await expect.poll(() => cloud.settings.items.a).toBeDefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks which settings to keep, then follows the account", async () => {
    await device("mac", [], { a: "dark" });
    const pc = await device("pc", [], { a: "light" });
    expect(pc.sync.status()).toMatchObject({
      settingsEnabled: false,
      needsSettingsChoice: true,
      indicator: { kind: "settings" },
    });
    expect(pc.source.values.get("a")).toBe("light");
    expect(await pc.sync.setSettings({ enabled: true })).toMatchObject({
      ok: true,
      choice: { differing: ["a"] },
    });
    expect(pc.sync.status().settingsEnabled).toBe(false);
    expect(
      await pc.sync.setSettings({ enabled: true, keep: "account" }),
    ).toEqual({ ok: true });
    expect(pc.source.values.get("a")).toBe("dark");
    expect(pc.onSettingsApplied).toHaveBeenCalledWith(["a"]);
    expect(pc.sync.status().settingsEnabled).toBe(true);
    expect(pc.sync.status().needsSettingsChoice).toBeUndefined();
  });

  it("stops asking about settings once they are to stay apart", async () => {
    await device("mac", [], { a: "dark" });
    const pc = await device("pc", [], { a: "light" });
    await pc.sync.setSettings({ enabled: false });
    await pc.sync.refresh();
    expect(pc.sync.status()).toMatchObject({
      settingsEnabled: false,
      indicator: { kind: "quiet" },
    });
    expect(pc.sync.status().needsSettingsChoice).toBeUndefined();
  });

  it("remembers what is on after a restart", async () => {
    const mac = await device("mac");
    await mac.sync.setSettings({ enabled: true });
    const project = await mac.addProject();
    await mac.sync.startProject({ projectId: project.id, choices: {} });
    await mac.sync.stop();
    const again = mac.make();
    await again.start();
    expect(again.status()).toMatchObject({
      settingsEnabled: true,
      projects: [{ projectId: project.id }],
    });
  });

  it("uploads with the choices made on the summary", async () => {
    const mac = await device("mac");
    const project = await mac.addProject();
    const preview = await mac.sync.preview(project.id);
    expect(preview).toMatchObject({ ok: true, summary: { files: 2 } });
    expect(cloud.workspaces.size).toBe(0);
    const choices = { [`${FOLDER_ID}/.env`]: "always" as const };
    expect(
      await mac.sync.startProject({ projectId: project.id, choices }),
    ).toEqual({ ok: true });
    expect(cloud.workspaces.size).toBe(1);
    // The one that was previewed goes on, so nothing is read twice.
    expect(mac.syncs).toHaveLength(1);
    expect(mac.syncs[0].chosen).toEqual(choices);
    await vi.waitFor(() => expect(mac.syncs[0].rounds).toBe(1));
  });

  it("adds a workspace from the cloud into a new folder", async () => {
    const mac = await device("mac");
    const project = await mac.addProject("Trip: Rome/2026");
    await mac.sync
      .startProject({ projectId: project.id, choices: {} })
      .catch(() => undefined);
    const pc = await device("pc");
    const list = await pc.sync.cloudWorkspaces();
    if (!list.ok) throw new Error(list.problem);
    expect(list.workspaces).toMatchObject([{ name: "Trip: Rome/2026" }]);

    const parentPath = path.join(root, "documents");
    await mkdir(path.join(parentPath, "Trip Rome 2026"), { recursive: true });
    await writeFile(path.join(parentPath, "Trip Rome 2026", "mine"), "");
    const added = await pc.sync.addWorkspace({
      workspaceId: list.workspaces[0].id,
      parentPath,
    });
    if (!added.ok) throw new Error(added.problem);
    // Never into a folder that already holds something.
    expect((await readdir(parentPath)).sort()).toEqual([
      "Trip Rome 2026",
      "Trip Rome 2026 2",
    ]);
    const created = await pc.repository.get(added.projectId);
    expect(created.folders[0].id).toBe(FOLDER_ID);
    expect(pc.syncs[0].options?.workspaceId).toBe(list.workspaces[0].id);
  });

  it("stops with or without the copy in the cloud", async () => {
    const mac = await device("mac");
    const project = await mac.addProject();
    const request = { projectId: project.id, choices: {} };
    await mac.sync.startProject(request);
    await mac.sync.stopProject({ projectId: project.id, deleteCloud: false });
    expect(cloud.workspaces.size).toBe(1);
    expect(mac.syncs[0].isClosed).toBe(true);
    expect(mac.sync.status().projects).toEqual([]);

    await mac.sync.startProject(request);
    await mac.sync.stopProject({ projectId: project.id, deleteCloud: true });
    expect(cloud.workspaces.size).toBe(1);
  });

  it("gives the workspace of a project only while its sync is on", async () => {
    const mac = await device("mac");
    const project = await mac.addProject();
    expect(mac.sync.projectWorkspace(project.id)).toBeUndefined();
    expect(await mac.sync.syncProject(project.id)).toEqual({
      ok: false,
      problem: "off",
    });
    await mac.sync.startProject({ projectId: project.id, choices: {} });
    expect(mac.sync.projectWorkspace(project.id)).toMatchObject({
      workspaceId: [...cloud.workspaces.keys()][0],
      status: { projectId: project.id },
      cipher: { keyId: "key-1" },
    });

    cloud.workspaces.clear();
    await mac.sync.projectsChanged();
    expect(mac.sync.projectWorkspace(project.id)?.cipher).toBeUndefined();
    expect(await mac.sync.syncProject(project.id)).toEqual({
      ok: false,
      problem: "cloud-deleted",
    });
  });

  it("waits for a round that began after the call", async () => {
    const mac = await device("mac");
    const project = await mac.addProject();
    await mac.sync.startProject({ projectId: project.id, choices: {} });
    const [engine] = mac.syncs;
    let open = () => undefined as void;
    engine.gate = new Promise((resolve) => (open = resolve));
    await vi.waitFor(() => expect(engine.rounds).toBe(1));
    const done = vi.fn();
    const result = mac.sync.syncProject(project.id).finally(done);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(done).not.toHaveBeenCalled();
    open();
    expect(await result).toEqual({ ok: true });
    expect(engine.rounds).toBe(2);
  });

  it("does not call a round done that failed or was cut off", async () => {
    const mac = await device("mac");
    const project = await mac.addProject();
    await mac.sync.startProject({ projectId: project.id, choices: {} });
    const [engine] = mac.syncs;
    engine.failure = new SyncError("offline");
    expect(await mac.sync.syncProject(project.id)).toEqual({
      ok: false,
      problem: "offline",
    });
    engine.failure = undefined;
    engine.phase = { ...engine.phase, phase: "paused" };
    expect(await mac.sync.syncProject(project.id)).toEqual({
      ok: false,
      problem: "many-deletions",
    });
    engine.phase = { ...engine.phase, phase: "idle" };
    let open = () => undefined as void;
    engine.gate = new Promise((resolve) => (open = resolve));
    const before = engine.rounds;
    const result = mac.sync.syncProject(project.id);
    await vi.waitFor(() => expect(engine.rounds).toBe(before + 1));
    const stopped = mac.sync.stopProject({
      projectId: project.id,
      deleteCloud: false,
    });
    await vi.waitFor(() => expect(engine.isClosed).toBe(true));
    open();
    await stopped;
    expect(await result).toEqual({ ok: false, problem: "busy" });
  });

  it("does not show conversations as files", async () => {
    const mac = await device("mac");
    const project = await mac.addProject();
    await mac.sync.startProject({ projectId: project.id, choices: {} });
    const conflict = (id: string, filePath: string) => ({
      id,
      path: filePath,
      kind: "both-changed" as const,
      createdAt: 1,
    });
    mac.syncs[0].found = [
      conflict("talk", "pine/sessions/s1/place.json"),
      conflict("file", `${FOLDER_ID}/pine/notes.md`),
    ];
    const { conflicts } = await mac.sync.files(project.id);
    expect(conflicts.map(({ id }) => id)).toEqual(["file"]);
  });

  it("says when the copy in the cloud was deleted elsewhere", async () => {
    const mac = await device("mac");
    const project = await mac.addProject();
    await mac.sync.startProject({ projectId: project.id, choices: {} });
    cloud.workspaces.clear();
    await mac.sync.projectsChanged();
    expect(mac.sync.status().indicator).toEqual({
      kind: "error",
      message: "cloud-deleted",
      projectId: project.id,
    });
  });

  it("forgets the links, not the folders, in another account", async () => {
    const mac = await device("mac");
    const project = await mac.addProject();
    await mac.sync.setSettings({ enabled: true });
    await mac.sync.startProject({ projectId: project.id, choices: {} });
    mac.session.accountId = "someone else";
    await mac.sync.accountChanged();
    expect(mac.sync.status()).toMatchObject({
      settingsEnabled: true,
      projects: [],
    });
    expect((await mac.repository.get(project.id)).folders[0].isAvailable).toBe(
      true,
    );
  });

  it("is hidden for an account that may not use sync, and quiet offline", async () => {
    cloud.failure = new SyncError("not-allowed");
    const mac = await device("mac");
    expect(mac.sync.status().isAvailable).toBe(false);
    cloud.failure = new SyncError("offline");
    const pc = await device("pc");
    expect(pc.sync.status()).toMatchObject({
      isAvailable: true,
      indicator: { kind: "quiet" },
    });
    expect(await pc.sync.setSettings({ enabled: true })).toEqual({
      ok: false,
      problem: "offline",
    });
  });

  it("moves everything to a new key when turned private", async () => {
    const mac = await device("mac");
    mac.source.values.set("a", "dark");
    const project = await mac.addProject();
    await mac.sync.setSettings({ enabled: true });
    await mac.sync.startProject({ projectId: project.id, choices: {} });
    const [oldId] = cloud.workspaces.keys();

    const code = await mac.sync.newRecoveryCode();
    expect(await mac.sync.makePrivate("nonsense")).toEqual({
      ok: false,
      problem: "wrong-code",
    });
    expect(cloud.keys?.mode).toBe("managed");
    expect(await mac.sync.makePrivate(code.toLowerCase())).toEqual({
      ok: true,
    });
    expect(cloud.settings.items.a.keyId).toBe("key-2");
    expect([...cloud.workspaces.values()].map(({ keyId }) => keyId)).toEqual([
      "key-2",
    ]);
    const [newId] = cloud.workspaces.keys();
    expect(newId).not.toBe(oldId);
    expect(mac.sync.status()).toMatchObject({
      keyMode: "private",
      isLocked: false,
      projects: [{ workspaceId: newId }],
    });
    expect(mac.keys.held.has("key-1")).toBe(false);
  });

  it("follows a workspace that another device moved to a new key", async () => {
    const mac = await device("mac");
    const project = await mac.addProject();
    await mac.sync.startProject({ projectId: project.id, choices: {} });
    const pc = await device("pc");
    const parentPath = path.join(root, "pc-files");
    await mkdir(parentPath);
    const added = await pc.sync.addWorkspace({
      workspaceId: [...cloud.workspaces.keys()][0],
      parentPath,
    });
    if (!added.ok) throw new Error(added.problem);

    await mac.sync.makePrivate(await mac.sync.newRecoveryCode());
    await pc.sync.refresh();
    expect(pc.sync.status()).toMatchObject({
      isLocked: true,
      indicator: { kind: "locked" },
      projects: [{ phase: "locked" }],
    });
    expect(await pc.sync.unlock("wrong")).toEqual({
      ok: false,
      problem: "wrong-code",
    });
    expect(await pc.sync.unlock("ABCD-1234")).toEqual({ ok: true });
    expect(pc.sync.status().projects).toMatchObject([
      { workspaceId: [...cloud.workspaces.keys()][0], phase: "idle" },
    ]);
  });

  it("opens the key once another device types the code", async () => {
    const mac = await device("mac");
    await mac.sync.setSettings({ enabled: true });
    await mac.sync.makePrivate(await mac.sync.newRecoveryCode());
    const pc = await device("pc");
    expect(await pc.sync.requestUnlock()).toEqual({ ok: true });
    expect((await pc.sync.privacy()).waiting?.code).toBe("12345 67890");
    const [asked] = (await mac.sync.privacy()).requests;
    expect(await mac.sync.answerUnlock({ id: asked.id, code: "0" })).toEqual({
      ok: false,
      problem: "wrong-code",
    });
    expect(
      await mac.sync.answerUnlock({ id: asked.id, code: "12345 67890" }),
    ).toEqual({ ok: true });
    await vi.waitFor(
      () => expect(pc.sync.status().isLocked).toBe(false),
      5_000,
    );
  });
});

it("makes folder names every system accepts", () => {
  expect(safeFolderName("Trip: Rome/2026")).toBe("Trip Rome 2026");
  expect(safeFolderName("../../etc")).toBe("etc");
  expect(safeFolderName("..")).toBe("Pine");
  expect(safeFolderName("con")).toBe("Pine con");
  expect(safeFolderName("工作区 1.")).toBe("工作区 1");
});
