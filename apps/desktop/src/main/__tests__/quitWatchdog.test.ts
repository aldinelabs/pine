// @vitest-environment node
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import processTreeSource from "../processTree.mjs?raw";
import { watchQuit } from "../quitWatchdog";
import watchdogSource from "../quitWatchdogProcess.mjs?raw";

/** Stands in for Pine: starts its watchdog the same way, then gets stuck. */
const PINE = `
const { spawn } = require("node:child_process");
const { writeFileSync } = require("node:fs");
const directory = __dirname;
const [source, timeoutMs, mode] = JSON.parse(process.env.TEST_PINE);
const stay = "setInterval(()=>{},1000)";
const tool = spawn(process.execPath, ["-e", stay], { detached: true, stdio: "ignore" });
const installer = spawn(process.execPath, ["-e", stay, "pine-update-helper-1.sh"], { detached: true, stdio: "ignore" });
const watchdog = spawn(process.execPath, ["--input-type=module", "-e", source, String(process.pid), String(timeoutMs)],
  { detached: true, stdio: ["pipe", "ignore", "ignore"] });
writeFileSync(directory + "/pids", JSON.stringify({ tool: tool.pid, installer: installer.pid, watchdog: watchdog.pid }));
if (mode === "exits") setTimeout(() => process.exit(0), 300);
else setTimeout(() => { for (;;); }, 300);
`;

let directory: string;
let pine: ChildProcess | undefined;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "pine-quit-watchdog-"));
});

afterEach(async () => {
  pine?.kill("SIGKILL");
  const started = Object.values(await readPids().catch(() => ({})));
  for (const pid of started) if (isRunning(pid)) process.kill(pid, "SIGKILL");
  await rm(directory, { recursive: true, force: true });
});

async function readPids(): Promise<Record<string, number>> {
  return JSON.parse(
    await readFile(path.join(directory, "pids"), "utf8"),
  ) as Record<string, number>;
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function start(mode: "stuck" | "exits", timeoutMs = 800) {
  const file = path.join(directory, "pine.cjs");
  await writeFile(file, PINE);
  const source = `${processTreeSource}\n${watchdogSource}`;
  pine = spawn(process.execPath, [file], {
    env: {
      ...process.env,
      TEST_PINE: JSON.stringify([source, timeoutMs, mode]),
    },
    stdio: "ignore",
  });
  const ended = vi.fn();
  pine.once("exit", (code, signal) => ended(signal ?? code));
  const pids = await vi.waitFor(readPids, { timeout: 5_000 });
  return { ended, pids };
}

describe.skipIf(process.platform === "win32")("the quit watchdog", () => {
  it("ends a Pine whose main thread is stuck, with its children", async () => {
    const { ended, pids } = await start("stuck");
    await vi.waitFor(() => expect(ended).toHaveBeenCalledWith("SIGKILL"), {
      timeout: 5_000,
    });
    await vi.waitFor(() => {
      expect(isRunning(pids.tool)).toBe(false);
      expect(isRunning(pids.watchdog)).toBe(false);
    });
    // The installer of an update has yet to do its work.
    expect(isRunning(pids.installer)).toBe(true);
  }, 15_000);

  it("starts for the process that asks", async () => {
    const watchdogs = () =>
      execFileSync("ps", ["-axww", "-o", "pid=,ppid=,command="], {
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024,
      })
        .split("\n")
        .map((line) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line))
        .filter(
          (match) =>
            Number(match?.[2]) === process.pid &&
            match?.[3].includes("--input-type=module"),
        )
        .map((match) => Number(match?.[1]));
    watchQuit(60_000);
    await vi.waitFor(() => expect(watchdogs()).toHaveLength(1), {
      timeout: 5_000,
    });
    for (const pid of watchdogs()) process.kill(pid, "SIGKILL");
  }, 15_000);

  it("goes away with a Pine that exits by itself", async () => {
    const { ended, pids } = await start("exits", 60_000);
    await vi.waitFor(() => expect(ended).toHaveBeenCalledWith(0), {
      timeout: 5_000,
    });
    await vi.waitFor(() => expect(isRunning(pids.watchdog)).toBe(false), {
      timeout: 5_000,
    });
  }, 15_000);
});
