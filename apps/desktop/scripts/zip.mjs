// Reads .zip archives with the program each system has: `unzip`, or on Windows,
// where GitHub's runners have none, the tar that comes with the system.
import { execFileSync } from "node:child_process";
import path from "node:path";

const windowsTar =
  process.platform === "win32"
    ? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe")
    : undefined;

/** Unpacks an archive into an existing folder; names stay as they are. */
export function unpackZip(source, folder) {
  if (windowsTar) execFileSync(windowsTar, ["-xf", source, "-C", folder]);
  else execFileSync("unzip", ["-qq", source, "-d", folder]);
}

/** The names of the archive's files, in their order. */
export function listZip(source) {
  const [program, args] = windowsTar
    ? [windowsTar, ["-tf", source]]
    : ["unzip", ["-Z1", source]];
  return execFileSync(program, args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split(/\r?\n/)
    .filter((name) => name && !name.endsWith("/"));
}

/** Throws unless every file in the archive reads back intact. */
export function testZip(source) {
  if (windowsTar)
    execFileSync(windowsTar, ["-xOf", source], {
      stdio: ["ignore", "ignore", "pipe"],
    });
  else execFileSync("unzip", ["-tqq", source]);
}
