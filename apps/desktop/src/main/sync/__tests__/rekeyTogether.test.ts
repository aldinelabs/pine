import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { SyncError } from "@pine/account-sync";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  closeWorld,
  cloudFiles,
  device,
  hasLooked,
  hooked,
  inStep,
  isMoved,
  keyIds,
  openWorld,
  PATIENCE,
  ready,
  shared,
  text,
  world,
  type Method,
} from "./realDevices";

const MINUTE = 60_000;
/** Lets a request go on that a test held up. */
let release = (): void => undefined;

beforeEach(openWorld);
afterEach(async () => {
  release();
  await closeWorld();
});

describe("replacing the key on several devices", () => {
  it.each<[Method, "before" | "after"]>([
    ["createWorkspace", "before"],
    ["changes", "after"],
    ["downloadChunks", "after"],
    ["uploadChunks", "before"],
    ["commit", "before"],
    ["deleteWorkspace", "before"],
  ])(
    "leaves later changes alone when held up at %s (%s)",
    async (method, moment) => {
      const project = await ready();
      const { before, files, mac, oldId, pc } = project;
      let held = () => undefined as void;
      const isHeld = new Promise<void>((resolve) => (held = resolve));
      let isFirst = true;
      mac.line.hook = async (called, args, when) => {
        if (!isFirst || called !== method || when !== moment) return;
        // Of the readings, the one of the new workspace.
        if (method === "changes" && args[0] === oldId) return;
        if ((await keyIds()).current === before.current) return;
        isFirst = false;
        held();
        await new Promise<void>((resolve) => (release = resolve));
      };
      const shuttingOut = project.shutOut();
      await isHeld;

      await pc.sync.refresh();
      await expect
        .poll(() => pc.sync.status().projects[0].phase, PATIENCE)
        .toBe("waiting");
      await hasLooked("pc");
      world.ahead += 11 * MINUTE;
      await pc.sync.refresh();
      await expect.poll(() => isMoved(before), PATIENCE).toBe(true);
      await inStep(pc, project.pcProject);
      await rm(path.join(project.pcFolder, "large-1.bin"));
      await writeFile(path.join(project.pcFolder, "notes.md"), "later\n");
      await inStep(pc, project.pcProject);
      const changed = await cloudFiles(pc.sync, project.pcProject);
      expect(Object.keys(changed)).toHaveLength(Object.keys(files).length - 1);

      release();
      expect(await shuttingOut).toEqual({ ok: true });
      expect(await isMoved(before)).toBe(true);
      expect(await cloudFiles(pc.sync, project.pcProject)).toEqual(changed);
      // This device never saw the deletion, so its own copy comes back only
      // by its own first round, never by the move.
      await inStep(mac, project.macProject);
      const conversation = (all: Record<string, unknown>) =>
        Object.entries(all).filter(([name]) => name.startsWith("pine/"));
      expect(
        conversation(await cloudFiles(mac.sync, project.macProject)),
      ).toEqual(conversation(files));
    },
    60_000,
  );

  it("stays out of it while the first device gets on", async () => {
    const project = await ready();
    const { before, files, mac, pc } = project;
    const moves: Method[] = [];
    pc.line.hook = (method, _args, moment) => {
      if (moment === "before") moves.push(method);
    };
    mac.line.hook = async (method, _args, moment) => {
      if (moment !== "after" || !["createWorkspace", "commit"].includes(method))
        return;
      await pc.sync.refresh();
      await hasLooked("pc");
      world.ahead += 9 * MINUTE;
      await pc.sync.refresh();
      await new Promise((resolve) => setTimeout(resolve, 100));
    };
    expect(await project.shutOut()).toEqual({ ok: true });
    mac.line.hook = undefined;
    expect(await isMoved(before)).toBe(true);
    expect(moves).not.toContain("createWorkspace");
    expect(moves).not.toContain("downloadChunks");
    await inStep(pc, project.pcProject);
    expect(await cloudFiles(pc.sync, project.pcProject)).toEqual(files);
  }, 60_000);

  it("leaves the last step to a device that may delete workspaces", async () => {
    const project = await ready();
    const { before, files, mac, pc } = project;
    mac.line.hook = (method) => {
      if (method === "createWorkspace") throw new SyncError("offline");
    };
    await project.shutOut();
    await mac.sync.stop();
    // As the service answers Pine Cloud.
    let refusals = 0;
    pc.line.hook = (method) => {
      if (method !== "deleteWorkspace") return;
      refusals += 1;
      throw new SyncError("not-allowed");
    };
    await pc.sync.refresh();
    await hasLooked("pc");
    world.ahead += 11 * MINUTE;
    await pc.sync.refresh();
    await expect.poll(() => refusals, PATIENCE).toBe(1);
    await expect
      .poll(() => pc.sync.status(), PATIENCE)
      .toMatchObject({
        indicator: { kind: "quiet" },
        projects: [{ phase: "waiting", message: "new-key-elsewhere" }],
      });
    expect(await isMoved(before)).toBe(false);

    mac.line.hook = undefined;
    const again = await mac.make();
    await expect.poll(() => isMoved(before), PATIENCE).toBe(true);
    await inStep({ sync: again }, project.macProject);
    await inStep(pc, project.pcProject);
    expect(await cloudFiles(pc.sync, project.pcProject)).toEqual(files);
  }, 60_000);

  it("goes on with the key that a recovery code brings along", async () => {
    const mac = await hooked("mac");
    const pc = await hooked("pc");
    const { macProject, pcProject, macFolder } = await shared(mac, pc);
    await pc.sync.stop();
    const files = await cloudFiles(mac.sync, macProject);
    const before = await keyIds();
    mac.line.hook = (method) => {
      if (method === "createWorkspace") throw new SyncError("offline");
    };
    const code = await mac.sync.newRecoveryCode();
    await mac.sync.makePrivate(code);
    await mac.sync.stop();

    // One that never had the old key itself, and has no project.
    const fresh = await device("new");
    expect(await fresh.sync.unlock(code)).toEqual({ ok: true });
    await expect
      .poll(async () => {
        world.ahead += 11 * MINUTE;
        await fresh.sync.refresh();
        return isMoved(before);
      }, PATIENCE)
      .toBe(true);
    const again = await pc.make();
    expect(await again.unlock(code)).toEqual({ ok: true });
    await inStep({ sync: again }, pcProject);
    expect(await cloudFiles(again, pcProject)).toEqual(files);
    expect(await text(macFolder, "notes.md")).toBe("one\ntwo\nthree\n");
  }, 60_000);

  it("finds a workspace again that moved twice meanwhile", async () => {
    const project = await ready();
    const { files, mac, pc, pcProject } = project;
    await pc.sync.stop();
    expect(await project.shutOut()).toEqual({ ok: true });
    const before = await keyIds();
    mac.line.hook = (method) => {
      if (method === "createWorkspace") throw new SyncError("offline");
    };
    const lockId =
      (await mac.sync.privacy()).locks.find(({ name }) => name === "pc")?.id ??
      "";
    const typed = await mac.sync.newRecoveryCode();
    await mac.sync.removeDevice({ lockId, typed });
    await mac.sync.stop();

    const again = await pc.make();
    expect(await again.unlock(typed)).toEqual({ ok: true });
    await hasLooked("pc");
    expect(again.status().projects).toMatchObject([
      { phase: "waiting", message: "new-key-elsewhere" },
    ]);
    world.ahead += 11 * MINUTE;
    await again.refresh();
    await expect.poll(() => isMoved(before), PATIENCE).toBe(true);
    await inStep({ sync: again }, pcProject);
    expect(await cloudFiles(again, pcProject)).toEqual(files);
  }, 60_000);

  it("deletes both copies when sync is stopped in between", async () => {
    const project = await ready();
    const { mac, pc, pcProject } = project;
    let commits = 0;
    mac.line.hook = (method, _args, moment) => {
      if (method === "commit" && moment === "after") commits += 1;
      if (commits) throw new SyncError("offline");
    };
    await project.shutOut();
    await mac.sync.stop();
    await pc.sync.refresh();
    expect(await world.server.connect().workspaces()).toHaveLength(2);
    expect(
      await pc.sync.stopProject({ projectId: pcProject, deleteCloud: true }),
    ).toEqual({ ok: true });
    expect(await world.server.connect().workspaces()).toEqual([]);
  }, 60_000);
});
