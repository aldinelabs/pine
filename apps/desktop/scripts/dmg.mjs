import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** Copies Pine.app out of a DMG into `folder`, as the installer does. */
export function unpackDmg(source, folder) {
  const mount = mkdtempSync(path.join(tmpdir(), "pine-mount-"));
  execFileSync(
    "hdiutil",
    [
      ...["attach", source, "-nobrowse", "-readonly", "-noverify"],
      ...["-mountpoint", mount],
    ],
    { stdio: "ignore" },
  );
  try {
    mkdirSync(folder, { recursive: true });
    const app = path.join(folder, "Pine.app");
    execFileSync("ditto", [path.join(mount, "Pine.app"), app]);
    return app;
  } finally {
    execFileSync("hdiutil", ["detach", mount, "-force"], { stdio: "ignore" });
    rmdirSync(mount);
  }
}
