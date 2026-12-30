// @vitest-environment node
import { mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  PINE_FOLDER_ACCESS_ENTRY,
  answeredFolders,
  folderAccessEntryData,
  folderAccessFromEntries,
  type FolderAccessState,
  type FolderGrant,
} from "../../shared/folderAccess";
import {
  PINE_SESSION_MOVED_ENTRY,
  type SessionMove,
} from "../../shared/movedSessions";
import {
  afterFolderAnswer,
  afterFolderRevoked,
  coversFolder,
  distinctFolders,
  folderProblem,
  grantedFoldersNotice,
  isRefused,
  resolveFolder,
  usableFolderGrants,
} from "../folderAccess";

const read = (folder: string): FolderGrant => ({
  path: folder,
  access: "read-only",
});
const write = (folder: string): FolderGrant => ({
  path: folder,
  access: "read-write",
});
const nothing: FolderAccessState = { granted: [], refused: [] };

describe("places that cannot be requested", () => {
  let root: string;
  let home: string;
  let agentDir: string;
  const problem = (folder: string) => folderProblem(folder, { agentDir, home });

  beforeEach(async () => {
    root = await realpath(
      await mkdtemp(path.join(os.tmpdir(), "pine-folder-access-")),
    );
    home = path.join(root, "users", "me");
    agentDir = path.join(root, "pine", "agent");
    for (const folder of [
      agentDir,
      path.join(home, ".ssh"),
      path.join(home, ".config", "gh"),
      path.join(home, "work", "site"),
    ])
      await mkdir(folder, { recursive: true });
  });
  afterEach(() => rm(root, { recursive: true, force: true }));

  it("are the disk, the home folder and what is around it", () => {
    expect(problem(path.parse(root).root)).toBe("disk");
    expect(problem(home)).toBe("home");
    expect(problem(path.dirname(home))).toBe("home");
    expect(problem(root)).toBe("home");
    expect(problem(path.join(home, "work"))).toBeUndefined();
  });

  it("are Pine's own data, from inside and around", () => {
    expect(problem(agentDir)).toBe("pine-data");
    expect(problem(path.join(root, "pine"))).toBe("pine-data");
    expect(problem(path.join(root, "pine", "projects", "x"))).toBe("pine-data");
    expect(problem(path.join(root, "pine-notes"))).toBeUndefined();
  });

  it("are places with keys, from inside and around, copies included", () => {
    expect(problem(path.join(home, ".ssh"))).toBe("keys");
    expect(problem(path.join(home, ".ssh", "old"))).toBe("keys");
    expect(problem(path.join(home, ".config"))).toBe("keys");
    expect(problem(path.join(root, "backup", ".ssh"))).toBe("keys");
    expect(problem(path.join(home, ".config", "nvim"))).toBeUndefined();
  });

  it("are paths the sandbox cannot express", () => {
    expect(problem(path.join(root, "a*b"))).toBe("unsupported-name");
    expect(problem(path.join(root, "a[1]"))).toBe("unsupported-name");
  });

  it("are recognised in any case and on the data volume on macOS", () => {
    const onMac = (folder: string) =>
      folderProblem(folder, {
        agentDir: "/Users/me/Library/Application Support/Pine/agent",
        home: "/Users/me",
        platform: "darwin",
      });
    expect(onMac("/Users/ME/.SSH")).toBe("keys");
    expect(onMac("/System/Volumes/Data/Users/me")).toBe("home");
    expect(onMac("/System/Volumes/Data")).toBe("disk");
    expect(onMac("/Volumes/Backup")).toBe("disk");
    expect(onMac("/Users/me/Library")).toBe("pine-data");
    expect(onMac("/Users/me/Library/Keychains")).toBe("keys");
    expect(onMac("/Volumes/Backup/photos")).toBeUndefined();
  });

  it("cannot be reached through a link or ..", async () => {
    const link = path.join(home, "work", "innocent");
    await symlink(path.join(home, ".ssh"), link);
    const cwd = path.join(home, "work", "site");
    for (const requested of [
      link,
      "../innocent",
      "../../.ssh",
      `${home}/work/../.ssh`,
      "~/.ssh",
      "~/work/innocent/",
    ]) {
      const folder = resolveFolder(requested, cwd, home);
      expect(folder).toBe(path.join(home, ".ssh"));
      expect(problem(folder!)).toBe("keys");
    }
    expect(problem(resolveFolder("~", cwd, home)!)).toBe("home");
    expect(resolveFolder("~/missing", cwd, home)).toBeNull();
  });

  it("recognises a protected place that is itself a link", async () => {
    const real = path.join(root, "elsewhere");
    await mkdir(real);
    await symlink(real, path.join(home, ".aws"));
    expect(problem(real)).toBe("keys");
  });

  it("closes a grant whose folder became a link", async () => {
    const folder = path.join(home, "work", "site");
    const places = { agentDir, home };
    expect(usableFolderGrants([write(folder)], places)).toHaveLength(1);
    await rm(folder, { recursive: true });
    expect(usableFolderGrants([write(folder)], places)).toEqual([]);
    await symlink(path.join(home, ".ssh"), folder);
    expect(usableFolderGrants([write(folder)], places)).toEqual([]);
  });
});

describe("what the user decided", () => {
  it("opens no more than was asked", () => {
    const asked = [read("/a"), write("/b"), write("/c")];
    expect(answeredFolders(asked)).toEqual(asked);
    expect(
      answeredFolders(asked, [write("/a"), read("/b"), write("/other")]),
    ).toEqual([read("/a"), read("/b")]);
  });

  it("remembers what was left out, lowered or taken back", () => {
    const state = afterFolderAnswer(
      nothing,
      [write("/a"), write("/b"), read("/c")],
      [read("/a"), read("/c")],
    );
    expect(state.granted).toEqual([read("/a"), read("/c")]);
    expect(isRefused(state.refused, write("/a"))).toBe(true);
    expect(isRefused(state.refused, read("/a"))).toBe(false);
    expect(isRefused(state.refused, read("/b"))).toBe(true);

    const after = afterFolderRevoked(state, "/c");
    expect(after.granted).toEqual([read("/a")]);
    expect(isRefused(after.refused, read("/c"))).toBe(true);
  });

  it("covers wider requests, not narrower ones", () => {
    const refused = [read("/work/a")];
    expect(isRefused(refused, read("/work"))).toBe(true);
    expect(isRefused(refused, read("/work/a/b"))).toBe(false);
    expect(coversFolder([write("/work")], read("/work/a"))).toBe(true);
    expect(coversFolder([read("/work")], write("/work/a"))).toBe(false);
    expect(coversFolder([read("/work")], read("/workshop"))).toBe(false);
  });

  it("drops folders another one covers", () => {
    expect(
      distinctFolders([read("/a/b"), read("/a"), write("/a/c"), read("/a")]),
    ).toEqual([read("/a"), write("/a/c")]);
  });

  it("tells the agent which folders are open, and nothing without any", () => {
    expect(grantedFoldersNotice([])).toBeUndefined();
    expect(grantedFoldersNotice([read("/a")])).toContain('- "/a" (read-only)');
  });
});

describe("the record in the session's file", () => {
  const entry = (data: unknown) => ({
    type: "custom",
    customType: PINE_FOLDER_ACCESS_ENTRY,
    data,
  });
  const granting = (folder: string): FolderAccessState => ({
    granted: [write(folder)],
    refused: [],
  });

  const move = {
    type: "custom",
    customType: PINE_SESSION_MOVED_ENTRY,
    data: {
      since: 1,
      from: { name: "Mac", platform: "darwin" },
      to: { name: "PC", platform: "win32" },
      cwd: "/work",
      places: [],
    } satisfies SessionMove,
  };

  it("goes by the newest decision, wherever it stands", () => {
    const first = entry(folderAccessEntryData([], "s", granting("/a")));
    const second = entry(folderAccessEntryData([first], "s", nothing));
    expect(folderAccessFromEntries([first], "s").granted).toHaveLength(1);
    expect(folderAccessFromEntries([second, first], "s").granted).toEqual([]);
  });

  it("does not follow a copy of the conversation", () => {
    const entries = [entry(folderAccessEntryData([], "s", granting("/a")))];
    expect(folderAccessFromEntries(entries, "copy")).toEqual(nothing);
  });

  it("does not follow the conversation to another device", () => {
    const entries = [entry(folderAccessEntryData([], "s", granting("/a")))];
    const moved = [...entries, move];
    expect(folderAccessFromEntries(moved, "s")).toEqual(nothing);
    const again = entry(folderAccessEntryData(moved, "s", granting("/b")));
    expect(folderAccessFromEntries([...moved, again], "s").granted).toEqual([
      write("/b"),
    ]);
  });
});
