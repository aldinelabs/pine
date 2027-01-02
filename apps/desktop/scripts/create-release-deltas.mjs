// Creates the patches from recent releases to the one being published, for one
// platform. Runs in the release workflow. A release that cannot be patched is
// left out with a warning, and named in failed-<platform>.json: its users
// download the full version until add-patches.yml has made up for it.
//
// Env: DELTA_PLATFORM (darwin-arm64, darwin-x64 or win32-x64),
// RELEASE_VERSION, ASSETS_DIRECTORY (the new installers), OUTPUT_DIRECTORY,
// RELEASES_FILE (GitHub's releases, as pages of a list), GITHUB_REPOSITORY,
// GH_TOKEN, MAX_DELTAS (default 10), MANIFEST_FILE (optional: a published
// manifest, whose patches are not made again).
import { execFile } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { deltaBases, mapUntil, retry } from "../src/release/deltas.ts";
import { unpackDmg } from "./dmg.mjs";
import { unpackZip } from "./zip.mjs";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

/** A larger patch saves too little to be worth it. */
const MAX_SHARE_OF_FULL = 0.6;
/**
 * Unpacking an old version keeps one core busy for most of the time. Three at
 * once use a runner's four cores and leave room in its memory.
 */
const PARALLEL_DELTAS = 3;
/**
 * GitHub can be out of reach for a few minutes; these pauses, in seconds, and
 * the attempts between them last that long.
 */
const DOWNLOAD_PAUSES = [10, 20, 40, 60];
/** A download takes seconds, but one can hang without an end. */
const DOWNLOAD_TIMEOUT_MS = 2 * 60_000;

const platform = required("DELTA_PLATFORM");
const version = required("RELEASE_VERSION");
const assetsDirectory = required("ASSETS_DIRECTORY");
const outputDirectory = required("OUTPUT_DIRECTORY");
const repository = required("GITHUB_REPOSITORY");
const suffix = platform.startsWith("win32")
  ? "-full.nupkg"
  : `-${platform}.dmg`;
const releases = JSON.parse(readFileSync(required("RELEASES_FILE"), "utf8"));
const createDelta = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "create-delta.mjs",
);

const targetName = readdirSync(assetsDirectory).find((name) =>
  name.endsWith(suffix),
);
if (!targetName) throw new Error(`No new ${suffix} to patch to`);
const target = path.join(assetsDirectory, targetName);
const fullSize = statSync(target).size;
mkdirSync(outputDirectory, { recursive: true });

// Unpacked once here instead of again for every patch.
const unpacked = mkdtempSync(path.join(tmpdir(), "pine-target-"));
let newVersion = target;
const options = [];
if (target.endsWith(".dmg")) newVersion = unpackDmg(target, unpacked);
else {
  unpackZip(target, unpacked);
  options.push(`--unpacked-new=${unpacked}`);
}

/** Its output, with what it reports on the way in the log. */
async function run(program, args, settings) {
  try {
    const { stderr, stdout } = await promisify(execFile)(program, args, {
      encoding: "utf8",
      ...settings,
    });
    process.stderr.write(stderr);
    return stdout;
  } catch (error) {
    process.stderr.write(error.stderr ?? "");
    throw error;
  }
}

/** Puts the release's package into `folder`; returns its path. */
async function downloadBase(base, folder) {
  await retry(
    () =>
      run(
        "gh",
        [
          ...["release", "download", base.tag, "--repo", repository],
          ...["--pattern", `*${suffix}`, "--dir", folder, "--clobber"],
        ],
        { killSignal: "SIGKILL", timeout: DOWNLOAD_TIMEOUT_MS },
      ),
    DOWNLOAD_PAUSES,
    async (_error, pause) => {
      console.log(
        `${base.version}: download failed, trying again in ${pause} s`,
      );
      await sleep(pause * 1000);
    },
  );
  const [asset] = readdirSync(folder);
  if (!asset) throw new Error(`release ${base.tag} has no *${suffix}`);
  return path.join(folder, asset);
}

/** The patch's entry in the manifest, or why there is none. */
async function createFrom(base) {
  const folder = mkdtempSync(path.join(tmpdir(), "pine-base-"));
  try {
    const file = `Pine-${base.version}-to-${version}-${platform}.pdelta`;
    const output = path.join(outputDirectory, file);
    const lines = await run(process.execPath, [
      "--no-warnings",
      createDelta,
      await downloadBase(base, folder),
      newVersion,
      output,
      ...options,
    ]);
    const result = JSON.parse(lines.trim().split("\n").at(-1));
    if (result.skipped) {
      console.log(result.skipped);
      return { skipped: true };
    }
    const share = `${((result.size / fullSize) * 100).toFixed(1)}%`;
    if (result.size > fullSize * MAX_SHARE_OF_FULL) {
      console.log(`${base.version}: left out, ${share} of the full download`);
      return {};
    }
    console.log(
      `${base.version}: ${(result.size / 1e6).toFixed(2)} MB, ${share} of the full download`,
    );
    return {
      delta: {
        file,
        from: base.version,
        installedSize: result.installedSize,
        ...(platform.startsWith("win32") ? { packageName: targetName } : {}),
        sha256: result.sha256,
        size: result.size,
      },
    };
  } catch (error) {
    const reason = String(error?.message ?? error).split("\n")[0];
    console.log(
      `::warning::No ${platform} patch from ${base.version}: ${reason}`,
    );
    return { failed: base.version };
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
}

// Releases before one that takes no patches of this format take none either.
const published = process.env.MANIFEST_FILE
  ? (JSON.parse(readFileSync(process.env.MANIFEST_FILE, "utf8")).deltas?.[
      platform
    ] ?? [])
  : [];
const results = await mapUntil(
  deltaBases(
    releases.flat(),
    version,
    Number(process.env.MAX_DELTAS ?? 10),
  ).filter((base) => !published.some(({ from }) => from === base.version)),
  PARALLEL_DELTAS,
  createFrom,
  (result) => result.skipped === true,
);
const deltas = results.flatMap(({ delta }) => (delta ? [delta] : []));
rmSync(unpacked, { force: true, recursive: true });
// Whatever was made but is not listed: too large, failed, or too old.
for (const name of readdirSync(outputDirectory))
  if (name.endsWith(".pdelta") && !deltas.some(({ file }) => file === name))
    rmSync(path.join(outputDirectory, name));
writeFileSync(
  path.join(outputDirectory, `deltas-${platform}.json`),
  `${JSON.stringify({ [platform]: deltas }, null, 2)}\n`,
);
writeFileSync(
  path.join(outputDirectory, `failed-${platform}.json`),
  `${JSON.stringify(results.flatMap(({ failed }) => failed ?? []))}\n`,
);
