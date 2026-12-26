// Creates the patches from recent releases to the one being published, for one
// platform. Runs in the release workflow. A release that cannot be patched is
// left out with a warning: its users download the full version, as before.
//
// Env: DELTA_PLATFORM (darwin-arm64, darwin-x64 or win32-x64),
// RELEASE_VERSION, ASSETS_DIRECTORY (the new installers), OUTPUT_DIRECTORY,
// RELEASES_FILE (GitHub's releases, as pages of a list), GITHUB_REPOSITORY,
// GH_TOKEN, MAX_DELTAS (default 10).
import { execFileSync } from "node:child_process";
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
import { fileURLToPath } from "node:url";
import { deltaBases } from "../src/release/deltas.ts";
import { unpackDmg } from "./dmg.mjs";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

/** A larger patch saves too little to be worth it. */
const MAX_SHARE_OF_FULL = 0.6;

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
const unpacked = target.endsWith(".dmg")
  ? mkdtempSync(path.join(tmpdir(), "pine-target-"))
  : undefined;
const newVersion = unpacked ? unpackDmg(target, unpacked) : target;

const deltas = [];
for (const base of deltaBases(
  releases.flat(),
  version,
  Number(process.env.MAX_DELTAS ?? 10),
)) {
  const folder = mkdtempSync(path.join(tmpdir(), "pine-base-"));
  try {
    execFileSync(
      "gh",
      [
        ...["release", "download", base.tag, "--repo", repository],
        ...["--pattern", `*${suffix}`, "--dir", folder],
      ],
      { stdio: "inherit" },
    );
    const [asset] = readdirSync(folder);
    if (!asset) throw new Error(`release ${base.tag} has no *${suffix}`);
    const file = `Pine-${base.version}-to-${version}-${platform}.pdelta`;
    const output = path.join(outputDirectory, file);
    const result = JSON.parse(
      execFileSync(
        process.execPath,
        [
          "--no-warnings",
          createDelta,
          path.join(folder, asset),
          newVersion,
          output,
        ],
        { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
      )
        .trim()
        .split("\n")
        .at(-1),
    );
    if (result.skipped) {
      console.log(result.skipped);
      // Releases before it take no patches either.
      break;
    }
    const share = `${((result.size / fullSize) * 100).toFixed(1)}%`;
    if (result.size > fullSize * MAX_SHARE_OF_FULL) {
      rmSync(output);
      console.log(`${base.version}: left out, ${share} of the full download`);
      continue;
    }
    console.log(
      `${base.version}: ${(result.size / 1e6).toFixed(2)} MB, ${share} of the full download`,
    );
    deltas.push({
      file,
      from: base.version,
      installedSize: result.installedSize,
      ...(platform.startsWith("win32") ? { packageName: targetName } : {}),
      sha256: result.sha256,
      size: result.size,
    });
  } catch (error) {
    const reason = String(error?.message ?? error).split("\n")[0];
    console.log(
      `::warning::No ${platform} patch from ${base.version}: ${reason}`,
    );
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
}
if (unpacked) rmSync(unpacked, { force: true, recursive: true });
writeFileSync(
  path.join(outputDirectory, `deltas-${platform}.json`),
  `${JSON.stringify({ [platform]: deltas }, null, 2)}\n`,
);
