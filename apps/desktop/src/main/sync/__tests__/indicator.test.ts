import { describe, expect, it } from "vitest";
import type { ProjectSyncStatus } from "../../../shared/accountSync";
import { syncIndicator } from "../indicator";

const project = (
  projectId: string,
  status: Partial<ProjectSyncStatus> = {},
): ProjectSyncStatus => ({
  projectId,
  workspaceId: `w-${projectId}`,
  phase: "idle",
  filesDone: 0,
  filesTotal: 0,
  bytesDone: 0,
  bytesTotal: 0,
  conflicts: 0,
  ...status,
});
const base = {
  isOn: true,
  isLocked: false,
  isUntrusted: false,
  isBusy: false,
  hasSettingsProblem: false,
  needsSettingsChoice: false,
  usage: { bytes: 9, limit: 10 },
};

describe("syncIndicator", () => {
  it("asks for the settings to keep, on or not", () => {
    const input = { ...base, needsSettingsChoice: true, projects: [] };
    expect(syncIndicator(input)).toEqual({ kind: "settings" });
    expect(syncIndicator({ ...input, isOn: false })).toEqual({
      kind: "settings",
    });
    expect(syncIndicator({ ...input, isLocked: true })).toEqual({
      kind: "locked",
    });
  });

  it("names the most urgent thing first", () => {
    const projects = [
      project("syncing", { phase: "syncing", bytesDone: 1, bytesTotal: 4 }),
      project("full", { phase: "full" }),
      project("error", { phase: "error", message: "folder-missing" }),
      project("conflict", { conflicts: 2 }),
    ];
    const input = { ...base, isLocked: true, isBusy: true };
    expect(syncIndicator({ ...input, projects })).toEqual({
      kind: "conflict",
      count: 2,
      projectId: "conflict",
    });
    expect(syncIndicator({ ...input, projects: projects.slice(0, 3) })).toEqual(
      { kind: "error", message: "folder-missing", projectId: "error" },
    );
    expect(syncIndicator({ ...input, projects: projects.slice(0, 2) })).toEqual(
      { kind: "full", usage: base.usage },
    );
    expect(syncIndicator({ ...input, projects: projects.slice(0, 1) })).toEqual(
      { kind: "locked" },
    );
    expect(
      syncIndicator({
        ...input,
        isLocked: false,
        projects: projects.slice(0, 1),
      }),
    ).toEqual({ kind: "syncing", percent: 25, projectId: "syncing" });
  });

  it("says nothing offline, for short work, or while nothing is on", () => {
    expect(
      syncIndicator({
        ...base,
        projects: [project("a", { phase: "offline" })],
      }),
    ).toEqual({ kind: "quiet" });
    expect(
      syncIndicator({
        ...base,
        projects: [project("a", { phase: "syncing" })],
      }),
    ).toEqual({ kind: "quiet" });
    expect(
      syncIndicator({ ...base, isOn: false, isLocked: true, projects: [] }),
    ).toEqual({ kind: "quiet" });
  });

  it("never passes on a message it does not know", () => {
    expect(
      syncIndicator({
        ...base,
        projects: [
          project("a", { phase: "error", message: "/Users/me/file: EACCES" }),
        ],
      }),
    ).toMatchObject({ message: "failed" });
  });
});
