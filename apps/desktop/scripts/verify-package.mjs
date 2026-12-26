// Checks what a packaged Pine carries, and that it still loads:
//   node scripts/verify-package.mjs <packaged app folder or Pine.app> [arch]
//
// Files that nothing uses (see src/build/packageContents.ts) must be absent, no
// large file may be there twice, Pine's own processes must be there, and the
// packages the app loads at runtime must import inside the packaged app itself.
// Run it with Node 24 or later on the platform the app was built for; an app
// for another architecture skips the last check.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import {
  isOmittedFile,
  isOmittedPackage,
} from "../src/build/packageContents.ts";

const MAX_REPEATED_BYTES = 256 * 1024;

const [target, archArgument] = process.argv.slice(2);
if (!target || !existsSync(target)) {
  console.error("Usage: verify-package.mjs <Pine.app or app folder> [arch]");
  process.exit(2);
}
const isMac = target.replace(/[\\/]+$/, "").endsWith(".app");
const resources = path.resolve(
  target,
  isMac ? "Contents/Resources" : "resources",
);
const executable = path.resolve(
  target,
  isMac
    ? "Contents/MacOS/Pine"
    : process.platform === "win32"
      ? "Pine.exe"
      : "Pine",
);
const platform = isMac ? "darwin" : process.platform;
const arch = archArgument ?? process.arch;
const archive = path.join(resources, "app.asar");

const asar = createRequire(import.meta.url)("@electron/asar");
const problems = [];

/** Every file of the archive, packed or not. */
const files = [];
const walk = (node, parent) => {
  for (const [name, entry] of Object.entries(node.files)) {
    const file = `${parent}${name}`;
    if (entry.files) walk(entry, `${file}/`);
    else if (entry.link === undefined)
      files.push({ file, size: entry.size, hash: entry.integrity?.hash });
  }
};
walk(asar.getRawHeader(archive).header, "");

const modulesPrefix = "node_modules/";
const omittedPackages = new Set();
let omittedFiles = 0;
for (const { file } of files) {
  if (!file.startsWith(modulesPrefix)) continue;
  const relative = file.slice(modulesPrefix.length);
  const name = relative.split("/", relative.startsWith("@") ? 2 : 1).join("/");
  if (isOmittedPackage(name)) omittedPackages.add(name);
  if (!isOmittedFile(relative, { platform, arch })) continue;
  omittedFiles += 1;
  if (omittedFiles <= 10) problems.push(`${file} has no use in the app`);
}
if (omittedFiles > 10)
  problems.push(`${omittedFiles - 10} more files have no use in the app`);
for (const name of omittedPackages)
  problems.push(`the package ${name} has no use in the app`);

// Pine's processes are separate entries, which a build could leave out.
for (const entry of [
  "main.js",
  "agent.mjs",
  "image-codec-worker.mjs",
  "updateWorker.js",
])
  if (!files.some(({ file }) => file === `.vite/build/${entry}`))
    problems.push(`.vite/build/${entry} is missing`);

const byHash = new Map();
for (const { file, size, hash } of files) {
  if (!hash || size < MAX_REPEATED_BYTES) continue;
  const first = byHash.get(hash);
  if (first) problems.push(`${file} repeats ${first}`);
  else byHash.set(hash, file);
}

// What the packaged code imports by name must load from inside the archive.
// The app's own executable does it, as Node, so asar and native modules
// behave as they do for the user, and no window opens.
const probe = `
  import { createRequire } from "node:module";
  import { readdirSync } from "node:fs";
  import path from "node:path";
  import { pathToFileURL } from "node:url";
  import { Worker } from "node:worker_threads";
  const root = process.env.PINE_VERIFY_ARCHIVE;
  const entry = path.join(root, ".vite/build/agent.mjs");
  const names = ["@anthropic-ai/sandbox-runtime", "@earendil-works/pi-ai",
    "@earendil-works/pi-coding-agent", "@ff-labs/fff-node", "@napi-rs/keyring",
    "cross-spawn", "node-datachannel", "recheck", "silk-wasm", "yaml"];
  const failed = [];
  const attempt = async (name, run) => {
    try { await run(); } catch (error) { failed.push(name + ": " + error?.message); }
  };
  for (const name of names)
    await attempt(name, () =>
      import(import.meta.resolve(name, pathToFileURL(entry).href)));
  // pi-ai imports each provider only when a model needs it.
  const api = path.join(root, "node_modules/@earendil-works/pi-ai/dist/api");
  for (const file of readdirSync(api))
    if (file.endsWith(".js"))
      await attempt(file, () => import(pathToFileURL(path.join(api, file)).href));
  await attempt("recheck's engine", () => {
    const { checkSync } = createRequire(entry)("recheck");
    const { status } = checkSync("(a+)+$", "i", { timeout: 5000 });
    if (status !== "vulnerable") throw new Error("reported " + status);
  });
  // It reads the codecs' .wasm files, which importing alone would not show.
  await attempt("the image codecs", async () => {
    const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const worker = new Worker(
      pathToFileURL(path.join(root, ".vite/build/image-codec-worker.mjs")),
      // This probe's own --input-type would keep a file from starting.
      { execArgv: [] });
    const { result } = await new Promise((resolve, reject) => {
      worker.once("message", resolve);
      worker.once("error", reject);
      worker.postMessage({ data: png, format: "webp" });
    });
    if (result?.mimeType !== "image/webp") throw new Error("made no WebP");
  });
  process.stdout.write("PINE_PROBE" + JSON.stringify(failed));
  process.exit(0);
`;
if (arch === process.arch) {
  try {
    const output = execFileSync(
      executable,
      [
        "--experimental-import-meta-resolve",
        "--input-type=module",
        "-e",
        probe,
      ],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          ELECTRON_RUN_AS_NODE: "1",
          PINE_VERIFY_ARCHIVE: archive,
        },
        timeout: 60_000,
      },
    );
    for (const failure of JSON.parse(output.split("PINE_PROBE")[1]))
      problems.push(`cannot load ${failure}`);
  } catch (error) {
    problems.push(
      `the packaged app could not load its packages: ${error.message}`,
    );
  }
} else {
  console.log(`Not started: this machine is ${process.arch}, the app ${arch}.`);
}

const unpacked = path.join(resources, "app.asar.unpacked");
if (!existsSync(unpacked) || readdirSync(unpacked).length === 0)
  problems.push("the native modules were not unpacked");

if (problems.length > 0) {
  console.error(`${target} has problems:`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
const megabytes = files.reduce((sum, { size }) => sum + size, 0) / 1024 ** 2;
console.log(
  `${target}: ${files.length} files, ${megabytes.toFixed(1)} MB, all in use.`,
);
