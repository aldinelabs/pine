// Updates one packaged version of Pine to another for real, on this computer:
//   node scripts/verify-update.mjs <old> <new>
// macOS takes two .dmg files (old and new, of different versions) and installs
// into a temporary folder. Windows takes two folders with Squirrel's Setup.exe,
// RELEASES and .nupkg, and installs into %LOCALAPPDATA%\Pine: it refuses to run
// when Pine is there already.
//
// No window opens. The packaged app runs as plain Node with Pine's own updater,
// so everything but the dialog is real: the patch process inside app.asar, the
// files on disk, the macOS install helper (without the administrator prompt,
// which only /Applications needs) and Squirrel's Update.exe. A server on this
// computer drops connections on purpose. Needs Node 24, Bun and zstd.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync,
  createReadStream,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { sha256Of } from "../src/build/createDelta.ts";
import { unpackZip } from "./zip.mjs";

const isWindows = process.platform === "win32";
const [oldSource, newSource] = process.argv
  .slice(2)
  .map((source) => path.resolve(source));
if (!oldSource || !newSource) {
  console.error("Usage: verify-update.mjs <old> <new>");
  process.exit(2);
}
const desktop = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const work = realpathSync(
  mkdtempSync(path.join(tmpdir(), "pine-verify-update-")),
);
const key = `${process.platform}-${process.arch}`;
const windowsRoot = path.join(process.env.LOCALAPPDATA ?? work, "Pine");
if (isWindows && existsSync(windowsRoot))
  throw new Error(`Pine is already installed in ${windowsRoot}`);

const log = (message) => console.log(`[verify-update] ${message}`);
function check(condition, message) {
  if (!condition) throw new Error(`Failed: ${message}`);
  log(`ok: ${message}`);
}

const findIn = (folder, suffix) => {
  const name = readdirSync(folder).find((entry) => entry.endsWith(suffix));
  if (!name) throw new Error(`${folder} has no *${suffix}`);
  return path.join(folder, name);
};
const packageOf = (source) =>
  isWindows ? findIn(source, "-full.nupkg") : source;

/** Every file below a folder with its content, mode and links. */
async function snapshot(root) {
  const entries = {};
  const walk = async (folder, parent) => {
    for (const name of readdirSync(folder).sort()) {
      const file = path.join(folder, name);
      const stats = lstatSync(file);
      const relative = `${parent}${name}`;
      if (stats.isSymbolicLink())
        entries[relative] = `link ${readlinkSync(file)}`;
      else if (stats.isDirectory()) await walk(file, `${relative}/`);
      else
        entries[relative] =
          `${isWindows ? "" : (stats.mode & 0o777).toString(8)} ${await sha256Of(file)}`;
    }
  };
  await walk(root, "");
  return JSON.stringify(entries, null, 1);
}

const applications = path.join(work, "Applications");
const macApp = path.join(applications, "Pine.app");

function extractMac(image, folder) {
  const mount = mkdtempSync(path.join(work, "mount-"));
  execFileSync(
    "hdiutil",
    ["attach", image, "-nobrowse", "-readonly", "-mountpoint", mount],
    { stdio: "ignore" },
  );
  try {
    rmSync(path.join(folder, "Pine.app"), { force: true, recursive: true });
    mkdirSync(folder, { recursive: true });
    execFileSync("ditto", [
      path.join(mount, "Pine.app"),
      path.join(folder, "Pine.app"),
    ]);
  } finally {
    execFileSync("hdiutil", ["detach", mount, "-force"], { stdio: "ignore" });
  }
}

async function removeWindowsInstall() {
  for (let attempt = 0; existsSync(windowsRoot); attempt += 1) {
    try {
      execFileSync("taskkill", ["/F", "/IM", "Pine.exe", "/T"], {
        stdio: "ignore",
      });
    } catch {
      // Not running.
    }
    await sleep(1_000);
    try {
      rmSync(windowsRoot, { force: true, recursive: true });
    } catch (error) {
      if (attempt > 20) throw error;
    }
  }
}

/** Installs the old version; returns its executable. */
async function installOld() {
  if (!isWindows) {
    extractMac(oldSource, applications);
    return path.join(macApp, "Contents/MacOS/Pine");
  }
  await removeWindowsInstall();
  execFileSync(findIn(oldSource, ".exe"), ["--silent"], { timeout: 180_000 });
  // The installer starts Pine once it is done; only the files matter here.
  await sleep(5_000);
  try {
    execFileSync("taskkill", ["/F", "/IM", "Pine.exe", "/T"], {
      stdio: "ignore",
    });
  } catch {
    // Not started.
  }
  await sleep(2_000);
  const folder = readdirSync(windowsRoot).find((name) =>
    name.startsWith("app-"),
  );
  return path.join(windowsRoot, folder, "Pine.exe");
}

const oldPackage = packageOf(oldSource);
const newPackage = packageOf(newSource);
const patch = path.join(work, "update.pdelta");
log("creating the patch");
const created = JSON.parse(
  execFileSync(
    process.execPath,
    [
      "--no-warnings",
      path.join(desktop, "scripts/create-delta.mjs"),
      oldPackage,
      newPackage,
      patch,
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  )
    .trim()
    .split("\n")
    .at(-1),
);
if (created.skipped) throw new Error(created.skipped);
const fullSize = statSync(newPackage).size;
log(
  `${created.from} -> ${created.to}: ${created.size} bytes, full ${fullSize} bytes`,
);

/*
 * The release server. Each file has a budget of bytes per connection; when it
 * runs out, the connection drops.
 */
const root = "/pine/releases/v-new/";
const requests = [];
let budget = Infinity;
let onBytes = () => undefined;
const fileFor = (name) => {
  if (name === `${root}update.pdelta`) return patch;
  if (name === `${root}full`) return newPackage;
  const feed = "/pine/latest/win32-x64/";
  if (isWindows && name.startsWith(feed))
    return path.join(newSource, path.basename(name));
  return undefined;
};
async function hash(file, algorithm) {
  const digest = createHash(algorithm);
  for await (const chunk of createReadStream(file)) digest.update(chunk);
  return digest.digest("hex");
}
const manifest = {
  assets: {
    [key]: {
      sha256: await hash(newPackage, "sha256"),
      size: fullSize,
      url: `https://updates.test${root}full`,
    },
  },
  changelog: "- Test",
  deltas: {
    [key]: [
      {
        ...created,
        ...(isWindows ? { packageName: path.basename(newPackage) } : {}),
        url: `https://updates.test${root}update.pdelta`,
      },
    ],
  },
  internalVersion: "test",
  publishedAt: new Date().toISOString(),
  schemaVersion: 1,
  version: created.to,
};
/** Sends a file from `start` on, in pieces small enough to stop within it. */
async function send(file, start, size, response) {
  const highWaterMark = Math.min(64 * 1024, Math.ceil(budget / 2));
  let sent = 0;
  for await (const chunk of createReadStream(file, { highWaterMark, start })) {
    await new Promise((resolve) => response.write(chunk, resolve));
    if (response.destroyed) return;
    sent += chunk.length;
    onBytes(file, start + sent);
    if (sent >= budget && start + sent < size) {
      // What was sent has to arrive before the connection drops.
      await sleep(50);
      response.destroy();
      return;
    }
  }
  response.end();
}
const server = createServer((request, response) => {
  const { pathname } = new URL(request.url, "http://localhost");
  if (pathname === "/pine/latest/update.json") {
    response.end(JSON.stringify(manifest));
    return;
  }
  const file = fileFor(pathname);
  if (!file || !existsSync(file)) {
    response.writeHead(404).end();
    return;
  }
  const { size } = statSync(file);
  const start = Number(
    /^bytes=(\d+)-$/.exec(request.headers.range ?? "")?.[1] ?? 0,
  );
  requests.push({ file, start });
  response.writeHead(start > 0 ? 206 : 200, {
    "content-length": size - start,
    ...(start > 0
      ? { "content-range": `bytes ${start}-${size - 1}/${size}` }
      : {}),
  });
  void send(file, start, size, response).catch(() => response.destroy());
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

/* Pine's updater as the packaged app runs it, without Electron's window. */
const driver = path.join(work, "driver.cjs");
writeFileSync(
  path.join(work, "driver.ts"),
  `
import { execFile } from "node:child_process";
import { EventEmitter } from "node:events";
import path from "node:path";
import { AppUpdater } from ${JSON.stringify(path.join(desktop, "src/main/appUpdater.ts"))};
import { applyDeltaInWorker } from ${JSON.stringify(path.join(desktop, "src/main/updateWorker.ts"))};

const { currentVersion, installPath, origin, resources, workDirectory } =
  JSON.parse(process.argv[2]);
const updateExe = path.resolve(path.dirname(process.execPath), "../Update.exe");

/** Electron's Windows updater: the same Update.exe calls, in the same order. */
class SquirrelUpdater extends EventEmitter {
  private feed = "";
  setFeedURL({ url }: { url: string }) {
    this.feed = url;
  }
  private run(...args: string[]): Promise<string> {
    return new Promise((resolve, reject) =>
      execFile(updateExe, args, (error, stdout, stderr) =>
        error ? reject(new Error(\`\${error.message} \${stderr}\`)) : resolve(stdout),
      ),
    );
  }
  checkForUpdates() {
    void (async () => {
      const lines = (await this.run("--checkForUpdate", this.feed)).trim().split("\\n");
      const { releasesToApply } = JSON.parse(lines.at(-1) ?? "{}");
      if (!releasesToApply?.length) return void this.emit("update-not-available");
      await this.run("--update", this.feed);
      this.emit("update-downloaded");
    })().catch((error) => this.emit("error", error));
  }
  quitAndInstall() {
    setTimeout(() => process.exit(0), 500);
  }
}

const events: unknown[] = [];
const updater = new AppUpdater({
  applyDelta: (request) =>
    applyDeltaInWorker(
      path.join(resources, "app.asar/.vite/build/updateWorker.js"),
      request,
    ),
  arch: process.arch,
  currentExecutable: process.execPath,
  currentVersion,
  emit: (event) => {
    if (event.type !== "download-progress") events.push(event);
    else events[0] = event;
  },
  fetch: (url, init) =>
    fetch(String(url).replace("https://updates.test", origin), init),
  installPath,
  manifestUrl: "https://updates.test/pine/latest/update.json",
  platform: process.platform,
  quit: () => process.exit(0),
  reopen: false,
  windowsUpdater: (process.platform === "win32"
    ? new SquirrelUpdater()
    : undefined) as never,
  workDirectory,
});
(async () => {
  const found = await updater.check();
  if (found.status !== "available") throw new Error("No update: " + found.status);
  await updater.download();
  console.log("READY " + JSON.stringify(events[0]));
  await updater.install();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
`,
);
execFileSync(
  "bun",
  [
    ...["build", path.join(work, "driver.ts"), "--target=node"],
    ...["--format=cjs", `--outfile=${driver}`],
  ],
  { cwd: desktop, stdio: ["ignore", "ignore", "inherit"] },
);

const workDirectory = path.join(work, "updates");
let output = "";
/** Runs the updater inside the installed old version until it quits. */
function runUpdater(executable) {
  output = "";
  const resources = isWindows
    ? path.join(path.dirname(executable), "resources")
    : path.join(macApp, "Contents/Resources");
  const child = spawn(
    executable,
    [
      driver,
      JSON.stringify({
        currentVersion: created.from,
        installPath: isWindows ? undefined : macApp,
        origin,
        resources,
        workDirectory,
      }),
    ],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } },
  );
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => {
      output += chunk;
    });
  const exited = new Promise((resolve) => child.once("exit", resolve));
  return { child, exited };
}

const isPatch = (request) => request.file === patch;
const installerIsRunning = () =>
  !isWindows && readdirSync(workDirectory).some((name) => name.endsWith(".sh"));

/** The folder with the installed version's files, once updating is over. */
async function installedFolder() {
  if (isWindows) return path.join(windowsRoot, `app-${created.to}`);
  while (installerIsRunning()) await sleep(200);
  return path.join(applications, "Pine.app");
}

async function verifyUpdated(expected) {
  const folder = await installedFolder();
  check(existsSync(folder), `${created.to} is installed`);
  if (isWindows) {
    const installed = JSON.parse(await snapshot(folder));
    const missing = Object.entries(JSON.parse(expected)).filter(
      ([name, value]) => installed[name] !== value,
    );
    check(
      missing.length === 0,
      `every file is the released one ${missing.map(([name]) => name).slice(0, 5)}`,
    );
  } else {
    check(
      (await snapshot(folder)) === expected,
      "every file is the released one",
    );
    execFileSync("codesign", ["--verify", "--deep", "--strict", folder]);
    check(
      readdirSync(applications).join() === "Pine.app",
      "nothing else is left beside the app",
    );
  }
}

try {
  // What a fresh installation of the new version looks like.
  const fresh = path.join(work, "fresh");
  let expected;
  if (isWindows) {
    execFileSync(
      process.execPath,
      [
        "--no-warnings",
        "--input-type=module",
        "-e",
        `import { installedPathOf } from ${JSON.stringify(new URL("../src/build/createDelta.ts", import.meta.url).href)};
import { cpSync, mkdirSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
const [from, to] = process.argv.slice(1);
for (const name of readdirSync(from, { recursive: true })) {
  const file = path.join(from, name);
  if (!statSync(file).isFile()) continue;
  const installed = installedPathOf(name.replaceAll(path.sep, "/"));
  if (!installed) continue;
  mkdirSync(path.dirname(path.join(to, installed)), { recursive: true });
  cpSync(file, path.join(to, installed));
}`,
        unzip(newPackage, path.join(work, "package")),
        fresh,
      ],
      { stdio: "inherit" },
    );
    expected = await snapshot(fresh);
    rmSync(path.join(work, "package"), { force: true, recursive: true });
  } else {
    extractMac(newSource, fresh);
    expected = await snapshot(path.join(fresh, "Pine.app"));
  }
  rmSync(fresh, { force: true, recursive: true });

  log("1. an update from the patch, over a connection that keeps dropping");
  let executable = await installOld();
  budget = Math.ceil(created.size / 4);
  await runUpdater(executable).exited;
  console.log(output.trim());
  check(output.includes("READY"), "the update was downloaded");
  check(requests.every(isPatch), "only the patch was downloaded");
  check(
    requests.some((request) => request.start > 0),
    "the download continued after a lost connection",
  );
  await verifyUpdated(expected);

  log("2. a changed installation: the full download, across a restart");
  executable = await installOld();
  appendFileSync(
    path.join(
      path.dirname(executable),
      isWindows ? "resources/release.json" : "../Resources/release.json",
    ),
    "\n",
  );
  requests.length = 0;
  budget = Math.ceil(fullSize / 3);
  const stopped = runUpdater(executable);
  onBytes = (file, position) => {
    if (file !== patch && position > fullSize / 2)
      stopped.child.kill("SIGKILL");
  };
  await stopped.exited;
  onBytes = () => undefined;
  check(!output.includes("READY"), "Pine was stopped in the middle");
  const before = requests.length;
  await runUpdater(executable).exited;
  console.log(output.trim());
  check(output.includes("READY"), "the update was downloaded");
  // Windows also reads the small RELEASES file first.
  const full = requests
    .slice(before)
    .filter((request) => request.file === newPackage);
  check(
    full.length > 0 && full[0].start > fullSize / 3,
    `the full download went on from byte ${full[0]?.start}`,
  );
  await verifyUpdated(expected);

  if (!isWindows) {
    log("3. the installer stopped at different moments");
    await installOld();
    const old = await snapshot(macApp);
    for (const delay of [100, 400, 1_000, 2_000, 4_000]) {
      await installOld();
      budget = Infinity;
      await runUpdater(path.join(macApp, "Contents/MacOS/Pine")).exited;
      await sleep(delay);
      // Everything the helper started, as a power cut would.
      try {
        execFileSync("pkill", ["-9", "-f", work], { stdio: "ignore" });
      } catch {
        // It was done already.
      }
      const now = await snapshot(macApp);
      check(
        now === old || now === expected,
        `after ${delay} ms the app is complete (${now === old ? "old" : "new"})`,
      );
      rmSync(applications, { force: true, recursive: true });
      rmSync(workDirectory, { force: true, recursive: true });
    }
  }
  log("all good");
} finally {
  server.close();
  server.closeAllConnections();
  if (isWindows) await removeWindowsInstall();
  rmSync(work, { force: true, recursive: true });
}

function unzip(source, folder) {
  mkdirSync(folder);
  unpackZip(source, folder);
  return folder;
}
