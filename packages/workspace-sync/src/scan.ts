import { createHash } from "node:crypto";
import type { Dirent } from "node:fs";
import { lstat, open, readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { CHUNK_BYTES } from "@pine/account-sync";
import ignore, { type Ignore } from "ignore";
import {
  describeFile,
  errorCode,
  isMissing,
  READ_FLAGS,
  stateOf,
  type FileState,
} from "./files";
import { ancestorsOf } from "./paths";
import { createLimiter, forEachLimited } from "./pool";
import {
  CACHE_TAG,
  CACHE_TAG_CONTENT,
  directoryRule,
  fileRule,
  holdsSecret,
  LARGE_FILE_BYTES,
  OWN_TEMPORARY,
  PYTHON_ENVIRONMENT,
} from "./rules";
import type { ScannedContent } from "./store";
import type { SkippedEntry, SkipReason, SyncChoice } from "./types";

const DISK_TASKS = 16;
const READ_TASKS = 8;
const MOST_IGNORE_BYTES = 1024 * 1024;
const LOOK_INSIDE_BYTES = 64 * 1024;
/** Some disks record changes only every two seconds. */
const COARSE_CLOCK_MS = 2_500;
const RETRY_DELAYS_MS = [200, 800];

export interface FoundFile {
  path: string;
  /** Where it is on this device, with the names the disk uses. */
  absolute: string;
  state: FileState;
}

export interface LocalFile extends FoundFile {
  hash: string;
  chunks: string;
}

export interface ScanFolder {
  id: string;
  path: string;
}

export interface FolderWalk {
  /** The real place of each folder that could be read. */
  roots: Map<string, { absolute: string; identity: string }>;
  unavailable: Set<string>;
  files: Map<string, FoundFile>;
  /** Files the person left out although the cloud has them. */
  leftOut: Map<string, FoundFile>;
  /** Nothing is known about these paths and everything below them. */
  unknown: Set<string>;
  skipped: Map<string, SkippedEntry>;
  /** Every folder that was entered, with its place on the disk. */
  directories: Map<string, string>;
  /** Every name that was seen, skipped ones included. */
  names: Set<string>;
  leftovers: string[];
}

export interface WalkOptions {
  folders: ScanFolder[];
  choices: ReadonlyMap<string, SyncChoice>;
  /** Files that are already synced stay synced, whatever the rules say. */
  isTracked(path: string): boolean;
  trackedPaths: Iterable<string>;
}

interface Context {
  ignores: Array<{ directory: string; rules: Ignore }>;
  choice: SyncChoice | undefined;
  /** Set inside a skipped folder that is entered for a few of its files. */
  inherited: SkipReason | undefined;
}

export function choiceFor(
  path: string,
  choices: ReadonlyMap<string, SyncChoice>,
): SyncChoice | undefined {
  if (choices.size === 0) return undefined;
  const own = choices.get(path);
  if (own) return own;
  for (const ancestor of ancestorsOf(path)) {
    const choice = choices.get(ancestor);
    if (choice) return choice;
  }
  return undefined;
}

/** Looks at every folder without reading files. Follows no links. */
export async function walkFolders(options: WalkOptions): Promise<FolderWalk> {
  const { choices, isTracked } = options;
  const walk: FolderWalk = {
    roots: new Map(),
    unavailable: new Set(),
    files: new Map(),
    leftOut: new Map(),
    unknown: new Set(),
    skipped: new Map(),
    directories: new Map(),
    names: new Set(),
    leftovers: [],
  };
  const onDisk = createLimiter(DISK_TASKS);

  // Folders to enter even when a rule leaves them out.
  const wanted = new Set<string>();
  for (const source of [options.trackedPaths, choices.keys()])
    for (const path of source)
      for (const ancestor of ancestorsOf(path)) {
        if (wanted.has(ancestor)) break;
        wanted.add(ancestor);
      }

  const skip = (
    path: string,
    reason: SkipReason,
    isDirectory: boolean,
    bytes = 0,
  ) =>
    walk.skipped.set(path, {
      path,
      reason,
      isDirectory,
      files: isDirectory ? -1 : 1,
      bytes: isDirectory ? 0 : bytes,
    });

  const visit = async (
    absolute: string,
    directory: string,
    context: Context,
    isRoot: boolean,
  ): Promise<void> => {
    let entries: Dirent[];
    try {
      entries = await onDisk(() => readdir(absolute, { withFileTypes: true }));
    } catch (error) {
      if (isRoot) throw error;
      walk.unknown.add(directory);
      if (!isMissing(error)) skip(directory, "unreadable", true);
      return;
    }
    const names = entries.map((entry) => entry.name);
    let inherited = context.inherited;
    if (!isRoot && !inherited && context.choice !== "always")
      if (await isCacheFolder(absolute, names)) {
        inherited = "rebuildable";
        skip(directory, inherited, true);
        if (!wanted.has(directory)) return;
      }
    walk.directories.set(directory, absolute);

    let ignores = context.ignores;
    if (
      entries.some((entry) => entry.name === ".gitignore" && entry.isFile())
    ) {
      const text = await onDisk(() =>
        readBeginning(path.join(absolute, ".gitignore"), MOST_IGNORE_BYTES),
      );
      if (text)
        ignores = [...ignores, { directory, rules: ignore().add(text) }];
    }

    const seen = new Set<string>();
    await Promise.all(
      entries.map(async (entry) => {
        const child = `${directory}/${entry.name.normalize("NFC")}`;
        const childAbsolute = path.join(absolute, entry.name);
        if (OWN_TEMPORARY.test(entry.name)) {
          walk.leftovers.push(childAbsolute);
          return;
        }
        if (seen.has(child) || entry.name.includes("\ufffd")) {
          // Two spellings of one name, or a name that is not valid text.
          skip(child, "unsupported", entry.isDirectory());
          return;
        }
        seen.add(child);
        walk.names.add(child);

        // A file that iCloud took off this disk leaves only a note behind.
        const away = /^\.(.+)\.icloud$/.exec(entry.name)?.[1];
        if (away && process.platform === "darwin") {
          const awayPath = `${directory}/${away.normalize("NFC")}`;
          walk.unknown.add(awayPath);
          skip(awayPath, "unreadable", false);
          return;
        }

        let isDirectory = entry.isDirectory();
        let isFile = entry.isFile();
        let state: FileState | undefined;
        if (!isDirectory)
          try {
            const stats = await onDisk(() =>
              lstat(childAbsolute, { bigint: true }),
            );
            isDirectory = stats.isDirectory();
            isFile = stats.isFile();
            state = describeFile(stats);
          } catch (error) {
            walk.unknown.add(child);
            if (!isMissing(error)) skip(child, "unreadable", false);
            return;
          }
        const choice = choices.get(child) ?? context.choice;
        if (!isDirectory && !isFile) {
          walk.unknown.add(child);
          if (!inherited) skip(child, "unsupported", false);
          return;
        }

        let reason: SkipReason | undefined;
        if (choice === "never") reason = "chosen";
        else if (choice !== "always")
          reason =
            inherited ??
            (await ruleFor(child, childAbsolute, entry.name, isDirectory, {
              names,
              ignores,
              size: state?.size ?? 0,
            }));

        if (isDirectory) {
          if (reason && reason !== inherited) skip(child, reason, true);
          if (!reason || wanted.has(child))
            await visit(
              childAbsolute,
              child,
              { ignores, choice, inherited: reason },
              false,
            );
          return;
        }
        const file = { path: child, absolute: childAbsolute, state: state! };
        if (!reason) walk.files.set(child, file);
        else if (choice === "never") {
          if (isTracked(child)) walk.leftOut.set(child, file);
          if (reason !== inherited) skip(child, reason, false, file.state.size);
        } else if (isTracked(child)) walk.files.set(child, file);
        else if (reason !== inherited)
          skip(child, reason, false, file.state.size);
      }),
    );
  };

  for (const folder of options.folders)
    try {
      const absolute = await realpath(folder.path);
      const stats = await lstat(absolute, { bigint: true });
      if (!stats.isDirectory()) throw new Error("not a folder");
      const choice = choices.get(folder.id);
      if (choice === "never") skip(folder.id, "chosen", true);
      await visit(
        absolute,
        folder.id,
        {
          ignores: [],
          choice,
          inherited: choice === "never" ? "chosen" : undefined,
        },
        true,
      );
      walk.roots.set(folder.id, {
        absolute,
        identity: `${stats.ino}|${absolute}`,
      });
    } catch (error) {
      if (!errorCode(error) && (error as Error).message !== "not a folder")
        throw error;
      walk.unavailable.add(folder.id);
    }
  return walk;
}

async function ruleFor(
  child: string,
  absolute: string,
  name: string,
  isDirectory: boolean,
  around: {
    names: readonly string[];
    ignores: Context["ignores"];
    size: number;
  },
): Promise<SkipReason | undefined> {
  const rule = isDirectory ? directoryRule(name, around.names) : fileRule(name);
  if (rule && rule !== "look-inside") return rule;
  if (rule === "look-inside") {
    const beginning = await readBeginning(absolute, LOOK_INSIDE_BYTES);
    // Better to ask about a file than to upload a key unseen.
    if (beginning === undefined || holdsSecret(beginning)) return "secret";
  }
  // The rules of the nearest folder have the last word.
  for (let index = around.ignores.length - 1; index >= 0; index--) {
    const { directory, rules } = around.ignores[index]!;
    const relative = child.slice(directory.length + 1);
    const result = rules.test(isDirectory ? `${relative}/` : relative);
    if (result.unignored) break;
    if (result.ignored) return "project";
  }
  return !isDirectory && around.size > LARGE_FILE_BYTES ? "large" : undefined;
}

async function isCacheFolder(
  absolute: string,
  names: readonly string[],
): Promise<boolean> {
  if (names.includes(PYTHON_ENVIRONMENT)) return true;
  if (!names.includes(CACHE_TAG)) return false;
  const beginning = await readBeginning(path.join(absolute, CACHE_TAG), 128);
  return beginning?.startsWith(CACHE_TAG_CONTENT) ?? false;
}

async function readBeginning(
  absolute: string,
  most: number,
): Promise<string | undefined> {
  try {
    const handle = await open(absolute, READ_FLAGS);
    try {
      const { size } = await handle.stat();
      const buffer = Buffer.alloc(Math.min(size, most));
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
      return buffer.toString("utf8", 0, bytesRead);
    } finally {
      await handle.close();
    }
  } catch {
    return undefined;
  }
}

/** Whether the path or a folder above it is in the set. */
export function isCovered(path: string, set: ReadonlySet<string>): boolean {
  if (set.size === 0) return false;
  if (set.has(path)) return true;
  for (const ancestor of ancestorsOf(path)) if (set.has(ancestor)) return true;
  return false;
}

export type ContentReading =
  | { kind: "read"; state: FileState; hash: string; chunks: string[] }
  | { kind: "changing" }
  | { kind: "gone" }
  | { kind: "unreadable" };

export type ChunkId = (content: Uint8Array) => Promise<string>;

/** Reads a whole file in pieces and notices when it changes underneath. */
export async function readContent(
  absolute: string,
  chunkId: ChunkId,
): Promise<ContentReading> {
  try {
    const handle = await open(absolute, READ_FLAGS);
    try {
      const stats = await handle.stat({ bigint: true });
      if (!stats.isFile()) return { kind: "unreadable" };
      const before = describeFile(stats);
      const whole = createHash("sha256");
      const chunks: string[] = [];
      for (let position = 0; position < before.size; position += CHUNK_BYTES) {
        const content = await readFully(
          handle,
          position,
          Math.min(CHUNK_BYTES, before.size - position),
        );
        if (!content) return { kind: "changing" };
        whole.update(content);
        chunks.push(await chunkId(content));
      }
      // The name may lead to another file by now.
      const after = await stateOf(absolute);
      if (after === undefined) return { kind: "gone" };
      if (after === "other") return { kind: "unreadable" };
      if (
        after.contentStamp !== before.contentStamp ||
        (after.stamp !== before.stamp && !after.isAway && !before.isAway)
      )
        return { kind: "changing" };
      return {
        kind: "read",
        state: after,
        hash: whole.digest("base64url"),
        chunks,
      };
    } finally {
      await handle.close();
    }
  } catch (error) {
    if (isMissing(error)) return { kind: "gone" };
    if (errorCode(error)) return { kind: "unreadable" };
    throw error;
  }
}

/** Exactly `length` bytes, or undefined when the file ends before that. */
export async function readFully(
  handle: { read: Awaited<ReturnType<typeof open>>["read"] },
  position: number,
  length: number,
): Promise<Buffer | undefined> {
  const buffer = Buffer.allocUnsafe(length);
  let filled = 0;
  while (filled < length) {
    const { bytesRead } = await handle.read(
      buffer,
      filled,
      length - filled,
      position + filled,
    );
    if (bytesRead === 0) return undefined;
    filled += bytesRead;
  }
  return buffer;
}

export function isStillRead(
  state: FileState,
  known: ScannedContent | undefined,
): known is ScannedContent {
  if (!known || known.readAt < state.mtimeMs + COARSE_CLOCK_MS) return false;
  return (
    known.stamp === state.stamp ||
    // The system moved the content to its own cloud; reading would fetch it.
    (state.isAway &&
      known.stamp.slice(0, known.stamp.lastIndexOf(":")) === state.contentStamp)
  );
}

/**
 * The content of every file, reading only what changed. Files that keep
 * changing or cannot be read end up in `unknown`, so nothing is concluded
 * about them.
 */
export async function readFiles(options: {
  files: Iterable<FoundFile>;
  known: ReadonlyMap<string, ScannedContent>;
  chunkId: ChunkId;
  remember(entries: Array<[string, ScannedContent]>): void;
  onUnknown(path: string, reason: "changing" | "gone" | "unreadable"): void;
  assertOpen(): void;
}): Promise<Map<string, LocalFile>> {
  const result = new Map<string, LocalFile>();
  let pending: FoundFile[] = [];
  for (const file of options.files) {
    const known = options.known.get(file.path);
    if (isStillRead(file.state, known))
      result.set(file.path, {
        ...file,
        hash: known.hash,
        chunks: known.chunks,
      });
    else pending.push(file);
  }
  for (let attempt = 0; pending.length > 0; attempt++) {
    const later: FoundFile[] = [];
    let remembered: Array<[string, ScannedContent]> = [];
    const flush = () => {
      options.remember(remembered);
      remembered = [];
    };
    try {
      await forEachLimited(pending, READ_TASKS, async (file) => {
        options.assertOpen();
        const readAt = Date.now();
        const reading = await readContent(file.absolute, options.chunkId);
        if (reading.kind === "changing") {
          later.push(file);
          return;
        }
        if (reading.kind !== "read") {
          options.onUnknown(file.path, reading.kind);
          return;
        }
        const chunks = JSON.stringify(reading.chunks);
        const { state, hash } = reading;
        result.set(file.path, { ...file, state, hash, chunks });
        remembered.push([
          file.path,
          { stamp: state.stamp, hash, chunks, readAt },
        ]);
        if (remembered.length >= 500) flush();
      });
    } finally {
      flush();
    }
    const delay = RETRY_DELAYS_MS[attempt];
    if (delay === undefined) {
      for (const file of later) options.onUnknown(file.path, "changing");
      break;
    }
    if (later.length > 0)
      await new Promise((resolve) => setTimeout(resolve, delay));
    pending = later;
  }
  return result;
}

/** How much a skipped folder holds, for showing it to the person. */
export async function measureFolder(
  absolute: string,
): Promise<{ files: number; bytes: number }> {
  const total = { files: 0, bytes: 0 };
  const onDisk = createLimiter(DISK_TASKS);
  const visit = async (directory: string): Promise<void> => {
    const entries = await onDisk(() =>
      readdir(directory, { withFileTypes: true }),
    ).catch(() => []);
    await Promise.all(
      entries.map(async (entry) => {
        const child = path.join(directory, entry.name);
        if (entry.isDirectory()) return visit(child);
        const stats = await onDisk(() => lstat(child)).catch(() => undefined);
        if (!stats?.isFile()) return;
        total.files++;
        total.bytes += stats.size;
      }),
    );
  };
  await visit(absolute);
  return total;
}
