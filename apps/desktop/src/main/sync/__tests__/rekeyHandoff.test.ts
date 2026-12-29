import { readdir } from "node:fs/promises";
import { SyncError } from "@pine/account-sync";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  closeWorld,
  cloudFiles,
  hasLooked,
  inStep,
  isMoved,
  openWorld,
  PATIENCE,
  ready,
  world,
  type Method,
} from "./realDevices";

const MINUTE = 60_000;
const names = ["large-1.bin", "large-2.bin", "notes.md"];

beforeEach(openWorld);
afterEach(closeWorld);

describe("the device that replaces the key stops", () => {
  it.each<[string, Method, "before" | "after", number]>([
    ["with only the key replaced", "setKeys", "after", 1],
    ["before the settings", "putSettings", "before", 1],
    ["after the settings", "putSettings", "after", 1],
    ["before the new workspace", "createWorkspace", "before", 1],
    ["with an empty new workspace", "createWorkspace", "after", 1],
    ["with content that no file uses", "uploadChunks", "after", 1],
    ["with some of the files", "commit", "after", 1],
    ["with all but the last files", "commit", "before", 2],
    ["with two complete workspaces", "deleteWorkspace", "before", 1],
    ["with the old workspace gone", "deleteWorkspace", "after", 1],
  ])(
    "another device goes on %s",
    async (_, method, moment, count) => {
      const project = await ready();
      const { before, files, mac, oldId, pc } = project;
      let calls = 0;
      let isDown = false;
      mac.line.hook = (called, _args, when) => {
        if (!isDown && called === method && when === moment)
          isDown = ++calls === count;
        if (isDown) throw new SyncError("offline");
      };
      await project.shutOut();
      expect(isDown).toBe(true);
      await mac.sync.stop();

      await pc.sync.refresh();
      if (method !== "deleteWorkspace" || moment === "before") {
        expect(await isMoved(before)).toBe(false);
        await expect
          .poll(() => pc.sync.status().projects, PATIENCE)
          .toMatchObject([
            {
              phase: "waiting",
              message: "new-key-elsewhere",
              workspaceId: oldId,
            },
          ]);
        // What is only half there is not offered.
        expect(await pc.sync.cloudWorkspaces()).toEqual({
          ok: true,
          workspaces: [],
        });
        await hasLooked("pc");
        world.ahead += 9 * MINUTE;
        await pc.sync.refresh();
        await new Promise((resolve) => setTimeout(resolve, 100));
        expect(await isMoved(before)).toBe(false);
        world.ahead += 2 * MINUTE;
        await pc.sync.refresh();
      }
      await expect.poll(() => isMoved(before), PATIENCE).toBe(true);
      await inStep(pc, project.pcProject);
      expect(await cloudFiles(pc.sync, project.pcProject)).toEqual(files);

      // The device that began comes back and has nothing left to do.
      mac.line.hook = undefined;
      const again = await mac.make();
      await inStep({ sync: again }, project.macProject);
      await inStep(pc, project.pcProject);
      expect(await cloudFiles(again, project.macProject)).toEqual(files);
      for (const folder of [project.macFolder, project.pcFolder])
        expect(
          (await readdir(folder)).filter((name) => name !== "node_modules"),
        ).toEqual(names);
      expect(again.projectWorkspace(project.macProject)?.status.conflicts).toBe(
        0,
      );
      const service = world.server.connect();
      expect(Object.keys((await service.settings()).items)).toContain("a");
    },
    60_000,
  );
});
