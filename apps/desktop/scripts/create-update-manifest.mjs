import { createHash } from "node:crypto";
import {
  createReadStream,
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { formatBilingualChangelog } from "../src/release/changelog.ts";

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}

async function sha256(filePath) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(filePath)) hash.update(chunk);
  return hash.digest("hex");
}

const assetsDirectory = required("ASSETS_DIRECTORY");
const version = required("RELEASE_VERSION");
const internalVersion = required("INTERNAL_VERSION");
const manifestBaseUrl = required("R2_MANIFEST_BASE_URL").replace(/\/$/, "");
const prefix = process.env.R2_PREFIX ?? "";
const changelogs = JSON.parse(readFileSync(required("CHANGELOG_FILE"), "utf8"));
// Earlier versions' notes, so a client several versions behind sees them all.
const history = JSON.parse(readFileSync(required("HISTORY_FILE"), "utf8"));
const files = readdirSync(assetsDirectory);
const assets = {};

for (const arch of ["arm64", "x64"]) {
  const name = files.find((candidate) =>
    candidate.endsWith(`-darwin-${arch}.dmg`),
  );
  if (!name) throw new Error(`Missing darwin-${arch} installer`);
  const filePath = path.join(assetsDirectory, name);
  const objectKey = `${prefix}releases/v${version}/${name}`;
  assets[`darwin-${arch}`] = {
    sha256: await sha256(filePath),
    size: statSync(filePath).size,
    url: `${manifestBaseUrl}/${objectKey}`,
  };
}

const windowsName = files.find((candidate) =>
  candidate.endsWith("-win32-x64.exe"),
);
if (!windowsName) throw new Error("Missing win32-x64 installer");
const windowsPath = path.join(assetsDirectory, windowsName);
assets["win32-x64"] = {
  sha256: await sha256(windowsPath),
  size: statSync(windowsPath).size,
  url: `${manifestBaseUrl}/${prefix}releases/v${version}/${windowsName}`,
};

// Patches from earlier versions; without them Pine downloads the installer.
const deltas = {};
const deltasDirectory = process.env.DELTAS_DIRECTORY;
if (deltasDirectory && existsSync(deltasDirectory)) {
  for (const name of readdirSync(deltasDirectory)) {
    if (!/^deltas-.*\.json$/.test(name)) continue;
    const created = JSON.parse(
      readFileSync(path.join(deltasDirectory, name), "utf8"),
    );
    for (const [platform, entries] of Object.entries(created)) {
      deltas[platform] = entries.map(({ file, ...entry }) => ({
        ...entry,
        url: `${manifestBaseUrl}/${prefix}releases/v${version}/${file}`,
      }));
    }
  }
}

const manifest = {
  schemaVersion: 1,
  version,
  internalVersion,
  publishedAt: new Date().toISOString(),
  // Versions before per-language changelogs read only this field.
  changelog: formatBilingualChangelog(changelogs),
  changelogs,
  history,
  assets,
  // Versions before patches ignore this field.
  deltas,
};
writeFileSync(
  path.join(assetsDirectory, "update.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
