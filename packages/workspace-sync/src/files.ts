import { randomBytes } from "node:crypto";
import { constants, type BigIntStats } from "node:fs";
import {
  chmod,
  copyFile,
  link,
  lstat,
  mkdir,
  open,
  readdir,
  rename,
  rm,
  rmdir,
  unlink,
  utimes,
} from "node:fs/promises";
import path from "node:path";
import { TEMPORARY_PREFIX } from "./rules";

export interface FileState {
  /** Changes with everything that can happen to a file. */
  stamp: string;
  /** Like `stamp`, but the same after adding a hard link. */
  contentStamp: string;
  size: number;
  mtimeMs: number;
  isExecutable: boolean;
  mode: number;
  /** The content is in the system's own cloud and not on the disk. */
  isAway: boolean;
}

export type InstallOutcome =
  | { kind: "installed"; state: FileState; lateEdit?: string }
  /** Someone changed the file in the meantime; nothing was touched. */
  | { kind: "changed" };

const NO_LINKS = constants.O_NOFOLLOW ?? 0;
export const READ_FLAGS = constants.O_RDONLY | NO_LINKS;
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
const STAGED_MS = 24 * 60 * 60 * 1000;

export function errorCode(error: unknown): string | undefined {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return typeof code === "string" && /^E[A-Z0-9]+$/.test(code)
    ? code
    : undefined;
}

export function isMissing(error: unknown): boolean {
  const code = errorCode(error);
  return code === "ENOENT" || code === "ENOTDIR";
}

export function describeFile(stats: BigIntStats): FileState {
  const contentStamp = `${stats.size}:${stats.mtimeNs}:${stats.ino}`;
  return {
    stamp: `${contentStamp}:${stats.ctimeNs}`,
    contentStamp,
    size: Number(stats.size),
    mtimeMs: Number(stats.mtimeNs / 1000n) / 1000,
    mode: Number(stats.mode) & 0o777,
    isExecutable: (Number(stats.mode) & 0o100) !== 0,
    isAway:
      process.platform === "darwin" && stats.size > 0n && stats.blocks === 0n,
  };
}

/** Undefined when nothing is there; "other" when it is not a plain file. */
export async function stateOf(
  absolute: string,
): Promise<FileState | "other" | undefined> {
  try {
    const stats = await lstat(absolute, { bigint: true });
    return stats.isFile() ? describeFile(stats) : "other";
  } catch (error) {
    if (isMissing(error)) return undefined;
    throw error;
  }
}

/**
 * Every change to the person's files goes through here. A version that is
 * replaced or removed is kept in Pine's own data first, and nothing is touched
 * that is not in the state the caller last read.
 */
export class LocalFiles {
  readonly staging: string;
  private readonly kept: string;
  /** What this system gives new files. */
  private newFileMode = 0o600;

  constructor(
    statePath: string,
    private readonly now: () => number,
    private readonly checkpoint: (name: string) => Promise<void>,
  ) {
    this.staging = path.join(statePath, "incoming");
    this.kept = path.join(statePath, "replaced");
  }

  async prepare(): Promise<void> {
    await mkdir(this.staging, { recursive: true });
    await mkdir(this.kept, { recursive: true });
    this.newFileMode =
      (Number((await lstat(this.staging)).mode) & 0o666) | 0o600;
    const oldest = this.now() - KEEP_MS;
    for (const name of await readdir(this.kept)) {
      const time = Number(name.split("-")[0]);
      if (time < oldest) await rm(path.join(this.kept, name), { force: true });
    }
    for (const name of await readdir(this.staging)) {
      const file = path.join(this.staging, name);
      const stats = await lstat(file).catch(() => undefined);
      if (stats && Date.now() - stats.ctimeMs > STAGED_MS)
        await rm(file, { force: true });
    }
  }

  keptPath(): string {
    return path.join(
      this.kept,
      `${Math.round(this.now())}-${randomBytes(8).toString("hex")}`,
    );
  }

  /**
   * Puts a complete file from Pine's data in place. `expected` is the state
   * the target was last seen in, undefined when nothing may be there.
   */
  async install(options: {
    staged: string;
    target: string;
    expected: string | undefined;
    isExecutable: boolean;
    mtimeMs: number;
  }): Promise<InstallOutcome> {
    const { staged, target, expected } = options;
    const before = await stateOf(target);
    if (before === "other" || before?.stamp !== expected)
      return { kind: "changed" };
    const mode = before
      ? options.isExecutable
        ? before.mode | 0o100 | ((before.mode & 0o444) >> 2)
        : before.mode & ~0o111
      : options.isExecutable
        ? this.newFileMode | ((this.newFileMode & 0o444) >> 2)
        : this.newFileMode;
    await chmod(staged, mode);
    if (Number.isFinite(options.mtimeMs) && options.mtimeMs > 0) {
      const time = new Date(options.mtimeMs);
      if (!Number.isNaN(time.getTime())) await utimes(staged, time, time);
    }
    await this.checkpoint("staged");
    const beside = path.join(
      path.dirname(target),
      `${TEMPORARY_PREFIX}${randomBytes(8).toString("hex")}.tmp`,
    );
    try {
      return before
        ? await this.replace(staged, beside, target, before)
        : await this.add(staged, beside, target);
    } catch (error) {
      if (isMissing(error)) return { kind: "changed" };
      throw error;
    }
  }

  private async add(
    staged: string,
    beside: string,
    target: string,
  ): Promise<InstallOutcome> {
    if (!(await linkIfPossible(staged, target))) {
      if (await stateOf(target)) return { kind: "changed" };
      try {
        await copyAcross(staged, beside);
        if (!(await linkIfPossible(beside, target))) {
          // This disk has no hard links, so look once more and rename.
          if (await stateOf(target)) return { kind: "changed" };
          await rename(beside, target);
        }
      } finally {
        await rm(beside, { force: true });
      }
    }
    await rm(staged, { force: true });
    return this.installed(target);
  }

  private async replace(
    staged: string,
    beside: string,
    target: string,
    before: FileState,
  ): Promise<InstallOutcome> {
    await flush(staged);
    const kept = this.keptPath();
    let source = staged;
    try {
      const isLinked = await linkIfPossible(target, kept);
      if (!isLinked) await copyAcross(target, kept);
      if (!(await isSameDisk(staged, target))) {
        await copyAcross(staged, beside);
        source = beside;
      }
      await this.checkpoint("kept");
      const latest = await stateOf(target);
      if (
        latest === undefined ||
        latest === "other" ||
        latest.contentStamp !== before.contentStamp
      ) {
        await rm(kept, { force: true });
        return { kind: "changed" };
      }
      try {
        await rename(source, target);
      } catch (error) {
        await rm(kept, { force: true });
        // Windows refuses while another program has the file open.
        if (["EPERM", "EBUSY", "EACCES"].includes(errorCode(error) ?? ""))
          return { kind: "changed" };
        throw error;
      }
      await rm(staged, { force: true });
      await this.checkpoint("renamed");
      const old = isLinked ? await stateOf(kept) : undefined;
      const outcome = await this.installed(target);
      // A program that still had the old file open wrote into it just now.
      if (
        outcome.kind === "installed" &&
        old &&
        old !== "other" &&
        old.contentStamp !== before.contentStamp
      )
        outcome.lateEdit = kept;
      return outcome;
    } finally {
      await rm(beside, { force: true });
    }
  }

  private async installed(target: string): Promise<InstallOutcome> {
    await this.checkpoint("installed");
    const state = await stateOf(target);
    return state === undefined || state === "other"
      ? { kind: "changed" }
      : { kind: "installed", state };
  }

  /**
   * Moves a file to Pine's own data and returns its new place, or undefined
   * when it is not in the expected state any more.
   */
  async remove(target: string, expected: string): Promise<string | undefined> {
    await this.checkpoint("before-remove");
    const before = await stateOf(target);
    if (!before || before === "other" || before.stamp !== expected)
      return undefined;
    const kept = this.keptPath();
    try {
      await rename(target, kept);
    } catch (error) {
      const code = errorCode(error);
      if (["EPERM", "EBUSY", "EACCES"].includes(code ?? "")) return undefined;
      if (code !== "EXDEV") throw error;
      await copyAcross(target, kept);
      const latest = await stateOf(target);
      if (!latest || latest === "other" || latest.stamp !== before.stamp) {
        await rm(kept, { force: true });
        return undefined;
      }
      await unlink(target);
      return kept;
    }
    const moved = await stateOf(kept);
    if (
      moved &&
      moved !== "other" &&
      moved.contentStamp !== before.contentStamp
    ) {
      // It changed at the last moment: put it back. If something newer took its
      // place already, this version stays with the replaced ones.
      if (await linkIfPossible(kept, target)) await rm(kept, { force: true });
      else if (!(await stateOf(target))) await rename(kept, target);
      return undefined;
    }
    return kept;
  }

  /** False when the file is not in the expected state any more. */
  async setExecutable(
    target: string,
    expected: string,
    isExecutable: boolean,
  ): Promise<boolean> {
    const before = await stateOf(target);
    if (!before || before === "other" || before.stamp !== expected)
      return false;
    await chmod(
      target,
      isExecutable
        ? before.mode | ((before.mode & 0o444) >> 2)
        : before.mode & ~0o111,
    );
    return true;
  }

  /**
   * Makes room for a file where a folder without any files is left over.
   * False when the folder holds something.
   */
  async clearEmptyFolder(target: string): Promise<boolean> {
    const stats = await lstat(target).catch(() => undefined);
    if (!stats?.isDirectory()) return true;
    try {
      for (const entry of await readdir(target, { withFileTypes: true }))
        if (
          !entry.isDirectory() ||
          !(await this.clearEmptyFolder(path.join(target, entry.name)))
        )
          return false;
      await rmdir(target);
      return true;
    } catch (error) {
      if (errorCode(error)) return false;
      throw error;
    }
  }

  /** Removes folders that became empty, up to but without `root`. */
  async removeEmptyParents(root: string, target: string): Promise<string[]> {
    const removed: string[] = [];
    for (
      let directory = path.dirname(target);
      directory.length > root.length && directory.startsWith(root);
      directory = path.dirname(directory)
    ) {
      try {
        await rmdir(directory);
        removed.push(directory);
      } catch {
        break;
      }
    }
    return removed;
  }
}

/** False when something is there already or this disk cannot link the two. */
async function linkIfPossible(from: string, to: string): Promise<boolean> {
  try {
    await link(from, to);
    return true;
  } catch (error) {
    const code = errorCode(error);
    if (
      code &&
      [
        "EEXIST",
        "EXDEV",
        "EPERM",
        "EACCES",
        "ENOTSUP",
        "EOPNOTSUPP",
        "ENOSYS",
        "EMLINK",
        "EINVAL",
      ].includes(code)
    )
      return false;
    throw error;
  }
}

async function isSameDisk(a: string, b: string): Promise<boolean> {
  const [first, second] = await Promise.all([lstat(a), lstat(b)]);
  return first.dev === second.dev;
}

export async function copyAcross(from: string, to: string): Promise<void> {
  await copyFile(
    from,
    to,
    constants.COPYFILE_EXCL | constants.COPYFILE_FICLONE,
  );
  const stats = await lstat(from);
  await utimes(to, stats.atime, stats.mtime);
  await flush(to);
}

async function flush(file: string): Promise<void> {
  const handle = await open(file, "r+")
    .catch(() => open(file, "r"))
    .catch(() => undefined);
  try {
    await handle?.sync();
  } finally {
    await handle?.close();
  }
}
