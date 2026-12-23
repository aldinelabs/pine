import { randomUUID } from "node:crypto";
import { readFile, stat, unlink, writeFile } from "node:fs/promises";

const POLL_MS = 100;
/** Only for a lock whose process id now belongs to another program. */
const ABANDONED_AFTER_MS = 10 * 60_000;

/**
 * Runs the work while no other Pine process runs any under the same lock
 * file. A lock left by a process that ended is taken over. Rejects without
 * running the work when the lock stays taken.
 */
export async function withFileLock<T>(
  file: string,
  timeoutMs: number,
  work: () => Promise<T>,
): Promise<T> {
  const mine = `${process.pid} ${randomUUID()}`;
  const deadline = Date.now() + timeoutMs;
  while (!(await create(file, mine))) {
    if (Date.now() >= deadline)
      throw new Error("Another process kept the lock.");
    if (!(await removeAbandoned(file)))
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  try {
    return await work();
  } finally {
    if ((await contents(file)) === mine)
      await unlink(file).catch(() => undefined);
  }
}

async function create(file: string, mine: string): Promise<boolean> {
  try {
    await writeFile(file, mine, { flag: "wx", mode: 0o600 });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw error;
  }
}

/** Resolves to whether there is a reason to try again at once. */
async function removeAbandoned(file: string): Promise<boolean> {
  if (!(await isAbandoned(file))) return false;
  // Only the process that has this second lock may remove the first, and it
  // looks again once it has it: by then another may have taken over, and the
  // newer lock has to stay. A second lock can be left behind as well, and is
  // removed the same way.
  const takeover = `${file}.takeover`;
  if (!(await create(takeover, `${process.pid} ${randomUUID()}`)))
    return removeAbandoned(takeover);
  try {
    if (await isAbandoned(file)) await unlink(file).catch(() => undefined);
  } finally {
    await unlink(takeover).catch(() => undefined);
  }
  return true;
}

async function isAbandoned(file: string): Promise<boolean> {
  const holder = await contents(file);
  if (holder === undefined) return false;
  const pid = Number.parseInt(holder, 10);
  // Empty for the moment between being created and written.
  if (!Number.isNaN(pid) && !isRunning(pid)) return true;
  const age = await stat(file).then(
    ({ mtimeMs }) => Date.now() - mtimeMs,
    () => 0,
  );
  return age >= ABANDONED_AFTER_MS;
}

function contents(file: string): Promise<string | undefined> {
  return readFile(file, "utf8").catch(() => undefined);
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== "ESRCH";
  }
}
