// @vitest-environment node
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  chmodSync,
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

    const adminPrompt = '/usr/bin/osascript "$APPLE_SCRIPT"';
    const adminLog = (): string => path.join(folder, "asked-for-password");

    /**
     * Runs the helper as after quitting: the process it waits for is gone.
     * No password is ever asked for here. `admin` stands in for it: it is
     * what an administrator's rights would allow, or a cancelled prompt.
     */
    function install(
      source: string,
      admin = "exit 1",
      mode = "",
    ): number | null {
      const helper = path.join(folder, "helper.sh");
      const administrator = path.join(folder, "administrator.sh");
      writeFileSync(administrator, `echo asked >> "${adminLog()}"\n${admin}\n`);
      expect(INSTALL_HELPER.split(adminPrompt)).toHaveLength(2);
      writeFileSync(
        helper,
        INSTALL_HELPER.replace(adminPrompt, `/bin/sh "${administrator}"`),
        { mode: 0o700 },
      );
      const gone = spawnSync("/usr/bin/true").pid;
      return spawnSync("/bin/sh", [helper, source, String(gone), target, mode])
        .status;
    }

    beforeEach(() => {
      folder = mkdtempSync(path.join(tmpdir(), "pine-helper-"));
      mkdirSync(path.join(folder, "Applications"));
      target = path.join(folder, "Applications/Pine.app");
      writeApp(target, "old");
    });
    afterEach(() => {
      execFileSync("chmod", ["-RN", path.dirname(target)]);
      chmodSync(path.dirname(target), 0o755);
      rmSync(folder, { force: true, recursive: true });
    });

    it("replaces the app and cleans up", () => {
      const source = path.join(folder, "Pine.app");
      writeApp(source, "new");
      expect(install(source)).toBe(0);
      expect(versionOf(target)).toBe("new");
      expect(existsSync(source)).toBe(false);
      expect(existsSync(adminLog())).toBe(false);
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
      // A password would not repair it.
      expect(existsSync(adminLog())).toBe(false);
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

    const lock = (): void => chmodSync(path.dirname(target), 0o555);
    const unlocked = `chmod 755 "$(dirname "$3")"\nexec /bin/sh "$@"`;

    it("asks for an administrator once when the folder is not writable", () => {
      const source = path.join(folder, "Pine.app");
      writeApp(source, "new");
      lock();
      expect(install(source, unlocked)).toBe(0);
      expect(versionOf(target)).toBe("new");
      expect(readFileSync(adminLog(), "utf8")).toBe("asked\n");
      expect(readdirSync(path.dirname(target))).toEqual(["Pine.app"]);
    });

    it("also asks when macOS refuses only once it tries", () => {
      const source = path.join(folder, "Pine.app");
      writeApp(source, "new");
      // The folder looks writable, but no folder may be made in it.
      execFileSync("chmod", [
        "+a",
        "everyone deny add_subdirectory",
        path.dirname(target),
      ]);
      expect(install(source)).not.toBe(0);
      expect(existsSync(adminLog())).toBe(true);
      expect(versionOf(target)).toBe("old");
    });

    it("keeps the installed app when the password prompt is cancelled", () => {
      const source = path.join(folder, "Pine.app");
      writeApp(source, "new");
      lock();
      expect(install(source)).not.toBe(0);
      expect(versionOf(target)).toBe("old");
      expect(existsSync(source)).toBe(true);
      expect(readdirSync(path.dirname(target))).toEqual(["Pine.app"]);
    });

    it("installs on quitting without ever asking for a password", () => {
      const source = path.join(folder, "Pine.app");
      writeApp(source, "new");
      lock();
      expect(install(source, unlocked, "quiet")).not.toBe(0);
      expect(existsSync(adminLog())).toBe(false);
      expect(versionOf(target)).toBe("old");
      expect(existsSync(source)).toBe(true);

      chmodSync(path.dirname(target), 0o755);
      expect(install(source, unlocked, "quiet")).toBe(0);
      expect(versionOf(target)).toBe("new");
    });

    it("leaves a Pine that was opened again alone", async () => {
      const source = path.join(folder, "Pine.app");
      writeApp(source, "new");
      const reopened = spawn("/bin/sleep", ["60"], {
        argv0: path.join(target, "Contents/MacOS/Pine"),
        stdio: "ignore",
      });
      const ended = once(reopened, "exit");
      await once(reopened, "spawn");
      expect(install(source, undefined, "quiet")).not.toBe(0);
      expect(versionOf(target)).toBe("old");
      expect(existsSync(source)).toBe(true);
      reopened.kill();
      await ended;
      expect(install(source, undefined, "quiet")).toBe(0);
      expect(versionOf(target)).toBe("new");
    });

    it("clears what a stopped installation left", () => {
      const source = path.join(folder, "Pine.app");
      writeApp(source, "new");
      for (const name of [".Pine.update-new.app", ".Pine.update-new.abc123"])
        writeApp(path.join(path.dirname(target), name), "half");
      expect(install(source)).toBe(0);
      expect(readdirSync(path.dirname(target))).toEqual(["Pine.app"]);
    });

    it("does not ask for a password when the disk is full", () => {
      const source = path.join(folder, "Pine.app");
      writeApp(source, "new");
      writeFileSync(
        path.join(source, "Contents/MacOS/large"),
        Buffer.alloc(24 * 1024 ** 2, 1),
      );
      execFileSync("codesign", ["--force", "--deep", "--sign", "-", source], {
        stdio: "ignore",
      });
      const image = path.join(folder, "small.dmg");
      const volume = path.join(folder, "small");
      mkdirSync(volume);
      execFileSync(
        "hdiutil",
        ["create", "-size", "12m", "-fs", "HFS+", "-volname", "small", image],
        { stdio: "ignore" },
      );
      execFileSync(
        "hdiutil",
        ["attach", image, "-nobrowse", "-owners", "on", "-mountpoint", volume],
        { stdio: "ignore" },
      );
      try {
        const applications = target;
        target = path.join(volume, "Pine.app");
        writeApp(target, "old");
        expect(install(source)).not.toBe(0);
        expect(versionOf(target)).toBe("old");
        expect(existsSync(adminLog())).toBe(false);
        expect(
          readdirSync(volume).filter((name) => name.includes("update")),
        ).toEqual([]);
        target = applications;
      } finally {
        execFileSync("hdiutil", ["detach", volume, "-force"], {
          stdio: "ignore",
        });
      }
    });
  },
);
