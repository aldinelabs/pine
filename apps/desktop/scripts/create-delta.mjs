// Creates the patch that updates one released version of Pine to another:
//   node scripts/create-delta.mjs <old> <new> <output.pdelta> [--any-base]
// Old and new are both a .dmg or Pine.app, or both a Squirrel -full.nupkg.
// Prints a JSON line about the patch, or {"skipped": reason} when the old
// version cannot use patches of this format; --any-base makes one anyway, to
// measure it. The patch is applied once here
// before it counts as created. Needs Node 24 and the zstd program; .dmg files
// need macOS.
import { execFile, execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import {
  createDelta,
  installedPathOf,
  readTree,
  sha256Of,
} from "../src/build/createDelta.ts";
import {
  applyDelta,
  DELTA_FORMAT,
  DELTA_WINDOW_LOG,
} from "../src/main/updateDelta.ts";

const LEVEL = process.env.DELTA_LEVEL ?? "12";
const [oldSource, newSource, output, option] = process.argv.slice(2);
if (!oldSource || !newSource || !output) {
  console.error("Usage: create-delta.mjs <old> <new> <output.pdelta>");
  process.exit(2);
}

const work = mkdtempSync(path.join(tmpdir(), "pine-delta-"));

/** The folder that holds the unpacked version. */
function unpack(source, name) {
  if (source.replace(/\/+$/, "").endsWith(".app")) return path.resolve(source);
  const folder = path.join(work, name);
  mkdirSync(folder);
  if (source.endsWith(".nupkg")) {
    execFileSync("unzip", ["-qq", source, "-d", folder]);
    return folder;
  }
  const mount = path.join(work, `${name}-mount`);
  mkdirSync(mount);
  execFileSync(
    "hdiutil",
    ["attach", source, "-nobrowse", "-readonly", "-mountpoint", mount],
    { stdio: "ignore" },
  );
  try {
    const app = path.join(folder, "Pine.app");
    // As the installer copies it.
    execFileSync("ditto", [path.join(mount, "Pine.app"), app]);
    return app;
  } finally {
    execFileSync("hdiutil", ["detach", mount, "-force"], { stdio: "ignore" });
  }
}

/** The package's files in their order; the names stay as they are encoded. */
function readPackage(source, folder) {
  return execFileSync("unzip", ["-Z1", source], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split(/\r?\n/)
    .filter((name) => name && !name.endsWith("/"))
    .map((name) => ({
      basePath: installedPathOf(name) ?? "",
      file: path.join(folder, name),
      mode: 0o644,
      path: name,
      type: "file",
    }));
}

function describe(source, name) {
  const folder = unpack(source, name);
  const isPackage = source.endsWith(".nupkg");
  const target = isPackage ? readPackage(source, folder) : readTree(folder);
  const files = target.filter((entry) => entry.type === "file");
  const installed = isPackage
    ? files.flatMap(({ basePath, file }) =>
        basePath ? [{ file, path: basePath }] : [],
      )
    : files.map(({ file, path: name }) => ({ file, path: name }));
  const find = (name) =>
    installed.find((item) => item.path === name)?.file ?? "";
  const version = isPackage
    ? /<version>([^<]+)<\/version>/.exec(
        readFileSync(
          files.find((entry) => entry.path.endsWith(".nuspec")).file,
          "utf8",
        ),
      )[1]
    : execFileSync(
        "plutil",
        [
          "-extract",
          "CFBundleShortVersionString",
          "raw",
          path.join(folder, "Contents/Info.plist"),
        ],
        { encoding: "utf8" },
      ).trim();
  const settings = find(
    isPackage ? "resources/release.json" : "Contents/Resources/release.json",
  );
  return {
    deltaFormat: settings
      ? JSON.parse(readFileSync(settings, "utf8")).updates?.deltaFormat
      : undefined,
    installed,
    isPackage,
    target,
    version,
  };
}

let counter = 0;
/**
 * zstd's own program: `--patch-from` finds matches across the whole base,
 * which compressing with a dictionary in Node does not.
 */
async function compress(data, dictionary) {
  const name = path.join(work, `segment-${counter++}`);
  writeFileSync(name, data);
  if (dictionary) writeFileSync(`${name}.base`, dictionary);
  try {
    await promisify(execFile)("zstd", [
      `-${LEVEL}`,
      "-q",
      `--long=${DELTA_WINDOW_LOG}`,
      ...(dictionary ? [`--patch-from=${name}.base`] : []),
      name,
      "-o",
      `${name}.zst`,
    ]);
    return readFileSync(`${name}.zst`);
  } finally {
    for (const suffix of ["", ".base", ".zst"])
      rmSync(`${name}${suffix}`, { force: true });
  }
}

try {
  const base = describe(oldSource, "old");
  if (base.deltaFormat !== DELTA_FORMAT && option !== "--any-base") {
    console.log(
      JSON.stringify({
        from: base.version,
        skipped: `Pine ${base.version} does not take patches of format ${DELTA_FORMAT}`,
      }),
    );
  } else {
    const target = describe(newSource, "new");
    if (base.isPackage !== target.isPackage)
      throw new Error("The two versions are packaged differently");
    const header = await createDelta({
      base: base.installed,
      compress,
      from: base.version,
      layout: base.isPackage ? "nupkg" : "app",
      output,
      target: target.target,
      to: target.version,
    });

    // The same code Pine runs, on the files Squirrel or the DMG installs.
    let installed = path.join(work, "old", "Pine.app");
    if (base.isPackage) {
      installed = path.dirname(
        base.installed.find((item) => item.path === "Pine.exe").file,
      );
      // Pine finds the decoded names there.
      for (const { file, path: name } of base.installed) {
        const decoded = path.join(installed, name);
        if (decoded === file) continue;
        mkdirSync(path.dirname(decoded), { recursive: true });
        execFileSync("cp", [file, decoded]);
      }
    } else if (!existsSync(installed)) installed = path.resolve(oldSource);
    const built = path.join(work, base.isPackage ? "built.nupkg" : "Pine.app");
    applyDelta({ baseDirectory: installed, deltaPath: output, output: built });
    if (base.isPackage) execFileSync("unzip", ["-tqq", built]);
    else
      execFileSync("codesign", ["--verify", "--deep", "--strict", built], {
        stdio: "inherit",
      });
    console.log(
      JSON.stringify({
        from: base.version,
        installedSize: header.size,
        sha256: await sha256Of(output),
        size: statSync(output).size,
        to: target.version,
      }),
    );
  }
} finally {
  rmSync(work, { force: true, recursive: true });
}
