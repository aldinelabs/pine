import { writeFile } from "node:fs/promises";
import path from "node:path";
import { SyncError } from "@pine/account-sync";
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  closeWorld,
  cloudFiles,
  hooked,
  inStep,
  isMoved,
  keyIds,
  openWorld,
  PATIENCE,
  shared,
  world,
  type Method,
} from "./realDevices";

/** Which requests need what, as the service checks it. */
const SETTINGS: Method[] = ["settings", "putSettings"];
const EITHER: Method[] = [
  "keys",
  "setKeys",
  "addLock",
  "removeLock",
  "requestUnlock",
  "unlockRequests",
  "answerUnlock",
  "unlockAnswer",
];

/**
 * Requests that the account may not send. Pine does not even try, except to
 * see which earlier keys are still needed when it replaces the key.
 */
let refused: Method[];

/** A device of the account, with a service that checks each request. */
async function device(name: string) {
  const made = await hooked(name, (method) => {
    if (EITHER.includes(method)) return;
    const part = SETTINGS.includes(method) ? "settings" : "projects";
    if (world.scope[part]) return;
    refused.push(method);
    throw new SyncError("not-allowed");
  });
  return made;
}

async function allow(
  scope: typeof world.scope,
  ...devices: { sync: { accountChanged(): Promise<void> } }[]
) {
  world.scope = scope;
  await Promise.all(devices.map(({ sync }) => sync.accountChanged()));
}

beforeEach(async () => {
  await openWorld();
  refused = [];
});
afterEach(closeWorld);

it("syncs only settings, with private mode and all that belongs to it", async () => {
  world.scope = { settings: true, projects: false };
  const mac = await device("mac");
  mac.source.values.set("a", "dark");
  await mac.sync.refresh();
  const [pc, lost] = [await device("pc"), await device("lost")];

  const first = await mac.sync.newRecoveryCode();
  expect(await mac.sync.makePrivate(first)).toEqual({ ok: true });
  for (const { sync } of [pc, lost]) {
    await sync.refresh();
    expect(sync.status().isLocked).toBe(true);
    expect(await sync.unlock(first)).toEqual({ ok: true });
  }
  await mac.sync.refresh();
  const { locks } = await mac.sync.privacy();
  const lockId = locks.find(({ name }) => name === "lost")!.id;
  const before = await keyIds();
  const typed = await mac.sync.newRecoveryCode();
  expect(await mac.sync.removeDevice({ lockId, typed })).toEqual({ ok: true });
  const after = await keyIds();
  expect(after.current).not.toBe(before.current);
  expect(after.used).toEqual(new Set([after.current]));

  expect(mac.sync.status()).toMatchObject({
    isAvailable: true,
    scope: { settings: true, projects: false },
    settingsEnabled: true,
    projects: [],
  });
  expect(mac.sync.status().usage).toBeUndefined();
  expect(refused).toEqual(["workspaces", "workspaces"]);
});

it("refuses projects without asking the service", async () => {
  world.scope = { settings: true, projects: false };
  const { sync } = await device("mac");
  const no = { ok: false, problem: "not-allowed" };
  const projectId = "6f1f3f0e-6f55-4c1c-9d43-3c1f5a0e8a02";
  expect(await sync.cloudWorkspaces()).toEqual(no);
  expect(await sync.preview(projectId)).toEqual(no);
  expect(await sync.startProject({ projectId, choices: {} })).toEqual(no);
  expect(await sync.addWorkspace({ workspaceId: projectId })).toEqual(no);
  expect(await sync.deleteWorkspace(projectId)).toEqual(no);
  expect(await sync.syncProject(projectId)).toEqual(no);
  expect(sync.accountCloud()).toBeUndefined();
  // It is not known that the project is no cloud project.
  expect(sync.isProjectOff(projectId)).toBe(false);
  expect(refused).toEqual([]);
});

it("syncs only projects, and leaves the settings alone", async () => {
  world.scope = { settings: false, projects: true };
  const [mac, pc] = [await device("mac"), await device("pc")];
  mac.source.values.set("a", "dark");
  const project = await shared(mac, pc);
  const code = await mac.sync.newRecoveryCode();
  expect(await mac.sync.makePrivate(code)).toEqual({ ok: true });
  await inStep(mac, project.macProject);

  expect(await mac.sync.setSettings({ enabled: true })).toEqual({
    ok: false,
    problem: "not-allowed",
  });
  expect(mac.sync.status()).toMatchObject({
    scope: { settings: false, projects: true },
    settingsEnabled: false,
    projects: [{ projectId: project.macProject }],
  });
  expect((await world.server.connect().settings()).items).toEqual({});
  expect(refused).toEqual(["settings"]);
});

it("keeps the projects of an account that has only settings for a while", async () => {
  const [mac, pc] = [await device("mac"), await device("pc")];
  const project = await shared(mac, pc);
  const first = await mac.sync.newRecoveryCode();
  expect(await mac.sync.makePrivate(first)).toEqual({ ok: true });
  await pc.sync.refresh();
  expect(await pc.sync.unlock(first)).toEqual({ ok: true });
  await expect.poll(async () => isMoved({ current: "" }), PATIENCE).toBe(true);
  await inStep(mac, project.macProject);
  const files = await cloudFiles(mac.sync, project.macProject);
  const before = await keyIds();

  await allow({ settings: true, projects: false }, mac, pc);
  expect(mac.sync.status()).toMatchObject({
    settingsEnabled: true,
    projects: [],
    indicator: { kind: "quiet" },
  });
  await writeFile(path.join(project.macFolder, "later.md"), "later");

  // The key is replaced meanwhile, which cannot reach the projects.
  await mac.sync.refresh();
  const { locks } = await mac.sync.privacy();
  const lockId = locks.find(({ name }) => name === "pc")!.id;
  const typed = await mac.sync.newRecoveryCode();
  expect(await mac.sync.removeDevice({ lockId, typed })).toEqual({ ok: true });
  expect((await keyIds()).used).toContain(before.current);
  expect(refused).toEqual(["workspaces"]);
  await pc.sync.stop();

  // Once they are back, they get the new key with everything in them.
  await allow({ settings: true, projects: true }, mac);
  await expect
    .poll(async () => {
      world.ahead += 11 * 60_000;
      await mac.sync.refresh();
      return isMoved(before);
    }, PATIENCE)
    .toBe(true);
  await inStep(mac, project.macProject);
  const now = await cloudFiles(mac.sync, project.macProject);
  expect(now).toMatchObject(files);
  expect(Object.keys(now)).toHaveLength(Object.keys(files).length + 1);
}, 60_000);
