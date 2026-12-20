import { randomUUID } from "node:crypto";
import {
  link,
  readFile,
  rename,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";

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
  const holder = await contents(file);
  if (holder === undefined) return true;
  const pid = Number.parseInt(holder, 10);
  const age = await stat(file).then(
    ({ mtimeMs }) => Date.now() - mtimeMs,
    () => 0,
  );
  // Empty for the moment between being created and written.
  if ((Number.isNaN(pid) || isRunning(pid)) && age < ABANDONED_AFTER_MS)
    return false;
  // Moved rather than deleted, so that of two processes only one removes it,
  // and one that took a newer lock by mistake can put it back.
  const moved = `${file}.${randomUUID()}`;
  try {
    await rename(file, moved);
    if ((await contents(moved)) !== holder) await link(moved, file);
  } catch {
    // Another process was faster.
  } finally {
    await unlink(moved).catch(() => undefined);
  }
  return true;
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
