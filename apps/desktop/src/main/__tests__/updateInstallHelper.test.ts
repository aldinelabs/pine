// @vitest-environment node
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { INSTALL_HELPER } from "../updateInstallHelper";

// Signs and checks real app bundles, which a busy machine does slowly.
const options = { timeout: 30_000 };

describe.runIf(process.platform === "darwin")(
  "macOS install helper",
  options,
  () => {
    let folder: string;
    let target: string;

    function writeApp(app: string, version: string): void {
      mkdirSync(path.join(app, "Contents/MacOS"), { recursive: true });
      writeFileSync(
        path.join(app, "Contents/Info.plist"),
        `<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict><key>CFBundleExecutable</key><string>Pine</string><key>CFBundleIdentifier</key><string>test.pine</string></dict></plist>`,
      );
      writeFileSync(
        path.join(app, "Contents/MacOS/Pine"),
        `#!/bin/sh\necho ${version}\n`,
        { mode: 0o755 },
      );
      execFileSync("codesign", ["--force", "--sign", "-", app], {
        stdio: "ignore",
      });
    }
    const versionOf = (app: string): string =>
      readFileSync(path.join(app, "Contents/MacOS/Pine"), "utf8")
        .split(" ")[1]
        .trim();

    /** Runs the helper as after quitting: the process it waits for is gone. */
    function install(source: string): number | null {
      const helper = path.join(folder, "helper.sh");
      writeFileSync(helper, INSTALL_HELPER, { mode: 0o700 });
      const gone = spawnSync("/usr/bin/true").pid;
      return spawnSync("/bin/sh", [helper, source, String(gone), target, ""])
        .status;
    }

    beforeEach(() => {
      folder = mkdtempSync(path.join(tmpdir(), "pine-helper-"));
      mkdirSync(path.join(folder, "Applications"));
      target = path.join(folder, "Applications/Pine.app");
      writeApp(target, "old");
    });
    afterEach(() => rmSync(folder, { force: true, recursive: true }));

    it("replaces the app and cleans up", () => {
      const source = path.join(folder, "Pine.app");
      writeApp(source, "new");
      expect(install(source)).toBe(0);
      expect(versionOf(target)).toBe("new");
      expect(existsSync(source)).toBe(false);
      expect(readdirSync(path.join(folder, "Applications"))).toEqual([
        "Pine.app",
      ]);
    });

    it("keeps the installed app when the new one is damaged", () => {
      const source = path.join(folder, "Pine.app");
      writeApp(source, "new");
      writeFileSync(path.join(source, "Contents/MacOS/Pine"), "damaged");
      expect(install(source)).not.toBe(0);
      expect(versionOf(target)).toBe("old");
      expect(existsSync(source)).toBe(true);
      expect(readdirSync(path.join(folder, "Applications"))).toEqual([
        "Pine.app",
      ]);
    });

    it("keeps the installed app when the disk image cannot be opened", () => {
      const source = path.join(folder, "update.dmg");
      writeFileSync(source, "not a disk image");
      expect(install(source)).not.toBe(0);
      expect(versionOf(target)).toBe("old");
    });
  },
);
