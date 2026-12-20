// Plain JavaScript without other imports: the quit watchdog runs this file's
// text in a process of its own (see quitWatchdog.ts).
import { execFile } from "node:child_process";
import path from "node:path";

const LIST_TIMEOUT_MS = 1_000;
const GRACE_MS = 1_500;
const POLL_MS = 25;

const run = (file, args, options) =>
  new Promise((resolve) => {
    execFile(
      file,
      args,
      { timeout: LIST_TIMEOUT_MS, killSignal: "SIGKILL", ...options },
      (error, stdout) => resolve(error ? "" : stdout),
    );
  });

/** Every process by id. Empty when the system cannot tell in time. */
async function listProcesses() {
  const output = await run(
    "ps",
    ["-axww", "-o", "pid=,ppid=,lstart=,command="],
    {
      env: { PATH: "/bin:/usr/bin", LC_ALL: "C" },
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  const processes = new Map();
  for (const line of output.split("\n")) {
    const match =
      /^\s*(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+[\d:]+\s+\d+)\s+(.*)$/.exec(line);
    if (match)
      processes.set(Number(match[1]), {
        parent: Number(match[2]),
        // With the id, tells a process from a later one that got its number.
        started: match[3],
        command: match[4],
      });
  }
  return processes;
}

/** What `pid` started, and what those started, leaving out spared branches. */
function descendantsOf(pid, processes, spare) {
  const found = [];
  const visit = (parent) => {
    for (const [id, entry] of processes) {
      if (entry.parent !== parent || spare(id, entry.command)) continue;
      found.push(id);
      visit(id);
    }
  };
  visit(pid);
  return found;
}

function signal(pid, name) {
  try {
    process.kill(pid, name);
    return true;
  } catch {
    return false;
  }
}

function taskkill(args) {
  const system = process.env.SystemRoot || "C:\\Windows";
  return run(path.join(system, "System32", "taskkill.exe"), args, {
    windowsHide: true,
  });
}

/**
 * Ends a process with everything it started, also commands that run in a
 * session of their own. Each is asked first, so it can clean up, and ended by
 * force if it is still there after the grace time.
 */
export async function endProcessTree(pid, graceMs = GRACE_MS) {
  if (process.platform === "win32") {
    await taskkill(["/F", "/T", "/PID", String(pid)]);
    return;
  }
  // Read before anything ends: a child whose parent is gone has no link back.
  const before = await listProcesses();
  const targets = [pid, ...descendantsOf(pid, before, () => false)];
  for (const target of targets) signal(target, "SIGTERM");
  const deadline = Date.now() + graceMs;
  while (targets.some((target) => signal(target, 0))) {
    if (Date.now() >= deadline) break;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  if (!targets.some((target) => signal(target, 0))) return;
  const after = await listProcesses();
  for (const target of targets) {
    const entry = after.get(target);
    if (
      entry &&
      before.has(target) &&
      entry.started !== before.get(target).started
    )
      continue;
    for (const late of descendantsOf(target, after, () => false))
      signal(late, "SIGKILL");
    signal(target, "SIGKILL");
  }
}

/**
 * Ends a process that is stuck, and what it started, at once. `spare` keeps
 * what is meant to outlive it. Windows ends only the process itself, as it
 * cannot leave a branch out.
 */
export async function killProcessTree(pid, spare) {
  if (process.platform === "win32") {
    await taskkill(["/F", "/PID", String(pid)]);
    return;
  }
  const children = descendantsOf(pid, await listProcesses(), spare);
  for (const target of [pid, ...children]) signal(target, "SIGKILL");
}
