// Adds newly created patches to a published update manifest, in place. Patches
// it names already stay as they are, and their new files are removed from
// DELTAS_DIRECTORY, so that only what is left there needs uploading.
//
// Env: MANIFEST_FILE, DELTAS_DIRECTORY (as create-release-deltas.mjs leaves it),
// RELEASE_VERSION.
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { addDeltas } from "../src/release/deltas.ts";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

const manifestFile = required("MANIFEST_FILE");
const directory = required("DELTAS_DIRECTORY");
const version = required("RELEASE_VERSION");
const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
if (manifest.version !== version)
  throw new Error(`The manifest is for ${manifest.version}, not ${version}`);

for (const name of readdirSync(directory)) {
  if (!/^deltas-.*\.json$/.test(name)) continue;
  const created = JSON.parse(readFileSync(path.join(directory, name), "utf8"));
  for (const [platform, entries] of Object.entries(created)) {
    const added = addDeltas(manifest, platform, entries);
    for (const { file, from } of entries) {
      if (!added.includes(from)) rmSync(path.join(directory, file));
    }
    console.log(`${platform}: added ${added.join(", ") || "nothing"}`);
  }
}
writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
