// Checks that a packaged Pine.app can run on one architecture:
//   node scripts/verify-mac-arch.mjs <Pine.app> <arm64|x64>
//
// Every Mach-O file, inside app.asar too, must contain the target
// architecture; no bundled package may be for another one; and a package's
// binaries for the target must be there. Packaging succeeds without any of
// this, and the app would only fail once someone opens it.
import { execFileSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const [appPath, arch] = process.argv.slice(2);
if (!appPath || !existsSync(appPath) || !["arm64", "x64"].includes(arch)) {
  console.error("Usage: verify-mac-arch.mjs <Pine.app> <arm64|x64>");
  process.exit(2);
}
const slice = arch === "x64" ? "x86_64" : "arm64";
const otherArch = arch === "x64" ? "arm64" : "x64";

const require = createRequire(import.meta.url);
const asar = require("@electron/asar");

const MACH_O_MAGICS = new Set([
  0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe, 0xcafebabe, 0xcafebabf,
]);

/** Every file of the app: its path, and how to read it. */
const files = new Map();
const problems = [];

function readAt(file, position, length) {
  const buffer = Buffer.alloc(length);
  const descriptor = openSync(file, "r");
  try {
    const read = readSync(descriptor, buffer, 0, length, position);
    return buffer.subarray(0, read);
  } finally {
    closeSync(descriptor);
  }
}

function collectFolder(folder, prefix) {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    const name = `${prefix}${entry.name}`;
    if (entry.isDirectory()) collectFolder(file, `${name}/`);
    else if (entry.isFile())
      files.set(name, {
        file,
        read: (length) => readAt(file, 0, length),
      });
  }
}

function collectArchive(archive, prefix) {
  const { header, headerSize } = asar.getRawHeader(archive);
  const walk = (node, parent) => {
    for (const [entryName, entry] of Object.entries(node.files)) {
      const name = `${parent}${entryName}`;
      if (entry.files) walk(entry, `${name}/`);
      // Unpacked files were collected from the folder beside the archive.
      else if (entry.offset !== undefined)
        files.set(name, {
          size: entry.size,
          read: (length) =>
            readAt(
              archive,
              8 + headerSize + Number(entry.offset),
              Math.min(length, entry.size),
            ),
        });
    }
  };
  walk(header, prefix);
}

const resources = path.join(appPath, "Contents/Resources");
collectFolder(appPath, "");
const unpackedPrefix = "Contents/Resources/app.asar.unpacked/";
for (const [name, entry] of [...files]) {
  if (!name.startsWith(unpackedPrefix)) continue;
  files.delete(name);
  files.set(`app.asar/${name.slice(unpackedPrefix.length)}`, entry);
}
collectArchive(path.join(resources, "app.asar"), "app.asar/");

const scratch = mkdtempSync(path.join(os.tmpdir(), "pine-arch-"));
let binaries = 0;
let packages = 0;
try {
  for (const [name, entry] of files) {
    const head = entry.read(8);
    if (head.length < 8 || !MACH_O_MAGICS.has(head.readUInt32BE(0))) continue;
    // Java class files share the universal binary's magic; their next word is
    // a version of 45 or more, a universal binary's is its few slices.
    if (head.readUInt32BE(0) === 0xcafebabe && head.readUInt32BE(4) > 20)
      continue;
    binaries += 1;
    let file = entry.file;
    if (!file) {
      file = path.join(scratch, "binary");
      writeFileSync(file, entry.read(entry.size));
    }
    const archs = execFileSync("lipo", ["-archs", file], { encoding: "utf8" })
      .trim()
      .split(/\s+/);
    if (archs.includes(slice)) continue;
    // Some packages carry every architecture side by side and pick one when
    // they load; that is fine as long as the target's is among them.
    // Only the folder is compared: the files in it may be named differently.
    const folder = path.posix.dirname(name);
    const counterpart = folder.replaceAll(otherArch, arch);
    if (
      counterpart !== folder &&
      [...files.keys()].some((candidate) =>
        candidate.startsWith(`${counterpart}/`),
      )
    )
      continue;
    problems.push(`${name} is ${archs.join(", ")} only`);
  }

  for (const [name, entry] of files) {
    if (!/\/node_modules\/(@[^/]+\/)?[^/]+\/package\.json$/.test(name))
      continue;
    packages += 1;
    const manifest = JSON.parse(
      entry.read(entry.size ?? 4 * 1024 * 1024).toString("utf8"),
    );
    const cpu = [manifest.cpu ?? []].flat();
    if (cpu.length > 0 && !cpu.includes(arch))
      problems.push(`${name} is for ${cpu.join(", ")}`);
    for (const dependency of Object.keys(manifest.optionalDependencies ?? {})) {
      if (!dependency.endsWith(`darwin-${arch}`)) continue;
      const suffix = `/node_modules/${dependency}/package.json`;
      if (![...files.keys()].some((candidate) => candidate.endsWith(suffix)))
        problems.push(`${manifest.name} is missing ${dependency}`);
    }
  }
} finally {
  rmSync(scratch, { force: true, recursive: true });
}

if (binaries === 0) problems.push("no Mach-O files were found");
if (packages === 0) problems.push("no bundled packages were found");
if (problems.length > 0) {
  console.error(`${appPath} is not a complete ${arch} app:`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log(
  `${appPath}: ${binaries} binaries and ${packages} packages fit ${arch}.`,
);
