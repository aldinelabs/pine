// @vitest-environment node
import { mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  attachedProjectsNotice,
  canonicalFolderGrants,
} from "../attached-projects";

const directories: string[] = [];

afterEach(async () => {
  for (const directory of directories.splice(0))
    await rm(directory, { recursive: true, force: true });
});

describe("canonicalFolderGrants", () => {
  it("follows links and leaves out folders that are gone", async () => {
    const root = await realpath(
      await mkdtemp(path.join(os.tmpdir(), "pine-attached-")),
    );
    directories.push(root);
    await mkdir(path.join(root, "real"));
    await symlink(path.join(root, "real"), path.join(root, "link"));

    await expect(
      canonicalFolderGrants([
        {
          id: "p2",
          name: "Library",
          folders: [
            { access: "read-only", path: path.join(root, "link") },
            { access: "read-write", path: path.join(root, "gone") },
          ],
        },
      ]),
    ).resolves.toEqual([
      { access: "read-only", path: path.join(root, "real") },
    ]);
  });
});

describe("attachedProjectsNotice", () => {
  it("does not apply without an attached project", () => {
    expect(attachedProjectsNotice(new Map(), [])).toBeUndefined();
  });

  it("lists each folder with its access, and projects that share nothing", () => {
    const notice = attachedProjectsNotice(
      new Map([
        ["p2", "Old name"],
        ["p3", "Elsewhere"],
        ["p4", "Unplugged"],
      ]),
      [
        {
          id: "p2",
          name: "Library",
          folders: [
            { access: "read-write", path: "/work/library" },
            { access: "read-only", path: "/work/fonts" },
          ],
        },
        { id: "p4", name: "Unplugged", folders: [] },
      ],
    );
    expect(notice).toContain('- "Library" (project id: p2)');
    expect(notice).toContain('  - "/work/library" (read-write)');
    expect(notice).toContain('  - "/work/fonts" (read-only)');
    expect(notice).toContain(
      '"Elsewhere" (project id: p3): not on this device',
    );
    expect(notice).toContain(
      '"Unplugged" (project id: p4): none of its folders is available',
    );
  });
});
