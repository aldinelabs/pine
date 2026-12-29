import { mkdirSync, renameSync } from "node:fs";
import path from "node:path";
import { DatabaseSync, type StatementSync } from "node:sqlite";
import type { SkippedEntry, SkipReason, SyncConflict } from "./types";

/** Content of a file at one moment. `chunks` is a JSON array of chunk ids. */
export interface Version {
  hash: string;
  size: number;
  isExecutable: boolean;
  chunks: string;
}

/** What was the same here and in the cloud when they last met. */
export interface BaseVersion extends Version {
  /** Set until the system has surely written the file to the disk. */
  installedAt: number | null;
  /** Its absence in the cloud says nothing: the cloud's history changed. */
  isCloudUnsure: boolean;
  /** Its absence on this device says nothing: the folder was replaced. */
  isLocalUnsure: boolean;
}

export interface RemoteVersion extends Version {
  key: string;
  mtimeMs: number;
  /** The name of the device that made this version. */
  device?: string;
  /** For names of files that stay on one device. */
  onlyOn?: string;
}

export interface ScannedContent {
  stamp: string;
  hash: string;
  chunks: string;
  readAt: number;
}

export type HeldSide = "cloud" | "device";

export interface DirtyChoice {
  path: string;
  choice: "always" | "never" | null;
  changedAt: number;
}

const SCHEMA = 1;
export const DATABASE_FILE = "sync.sqlite";

/**
 * What this device knows about the workspace. Losing it is safe: the next
 * round then merges as if for the first time and deletes nothing.
 */
export class SyncStore {
  private readonly database: DatabaseSync;
  private readonly statements = new Map<string, StatementSync>();

  constructor(directory: string) {
    mkdirSync(directory, { recursive: true });
    const file = path.join(directory, DATABASE_FILE);
    try {
      this.database = openDatabase(file);
    } catch (error) {
      if (!isDamaged(error)) throw error;
      for (const suffix of ["", "-wal", "-shm"])
        try {
          renameSync(file + suffix, `${file}${suffix}.damaged`);
        } catch {
          // That part does not exist.
        }
      this.database = openDatabase(file);
    }
  }

  close(): void {
    this.statements.clear();
    this.database.close();
  }

  transaction(work: () => void): void {
    this.database.exec("BEGIN IMMEDIATE");
    try {
      work();
      this.database.exec("COMMIT");
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  value(name: string): string | undefined {
    const row = this.prepare("SELECT value FROM facts WHERE name = ?").get(
      name,
    ) as { value: string } | undefined;
    return row?.value;
  }

  setValue(name: string, value: string): void {
    this.prepare(
      "INSERT OR REPLACE INTO facts (name, value) VALUES (?, ?)",
    ).run(name, value);
  }

  get head(): number {
    return Number(this.value("head") ?? 0);
  }

  set head(head: number) {
    this.setValue("head", String(head));
  }

  base(): Map<string, BaseVersion> {
    const rows = this.prepare("SELECT * FROM base").all() as unknown as Array<
      Omit<BaseVersion, "isExecutable" | "isCloudUnsure" | "isLocalUnsure"> & {
        path: string;
        isExecutable: number;
        isCloudUnsure: number;
        isLocalUnsure: number;
      }
    >;
    return new Map(
      rows.map((row) => [
        row.path,
        {
          hash: row.hash,
          size: row.size,
          chunks: row.chunks,
          installedAt: row.installedAt,
          isExecutable: row.isExecutable === 1,
          isCloudUnsure: row.isCloudUnsure === 1,
          isLocalUnsure: row.isLocalUnsure === 1,
        },
      ]),
    );
  }

  setBase(
    path: string,
    version: Version | null,
    installedAt: number | null = null,
  ): void {
    if (!version) this.prepare("DELETE FROM base WHERE path = ?").run(path);
    else
      this.prepare(
        `INSERT OR REPLACE INTO base
         (path, hash, size, isExecutable, chunks, installedAt, isCloudUnsure, isLocalUnsure)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0)`,
      ).run(
        path,
        version.hash,
        version.size,
        version.isExecutable ? 1 : 0,
        version.chunks,
        installedAt,
      );
  }

  /**
   * From now on a file missing in the cloud is not taken as deleted, and the
   * chunks it had there are not looked for.
   */
  doubtCloud(): void {
    this.database.exec("UPDATE base SET isCloudUnsure = 1, chunks = '[]'");
  }

  /** From now on a file missing in this folder is not taken as deleted. */
  doubtFolder(folderId: string): void {
    this.prepare(
      "UPDATE base SET isLocalUnsure = 1 WHERE substr(path, 1, ?) = ?",
    ).run(folderId.length + 1, `${folderId}/`);
  }

  /**
   * From now on no missing file is taken as deleted. With `contentToo`, one
   * that differs is not taken as changed here either.
   */
  doubtFiles(contentToo: boolean): void {
    this.database.exec(
      contentToo
        ? "UPDATE base SET isLocalUnsure = 1, installedAt = 0"
        : "UPDATE base SET isLocalUnsure = 1",
    );
  }

  settle(installedBefore: number): void {
    this.prepare(
      "UPDATE base SET installedAt = NULL WHERE installedAt < ?",
    ).run(installedBefore);
    this.database.exec(
      "UPDATE base SET isCloudUnsure = 0, isLocalUnsure = 0 WHERE isCloudUnsure OR isLocalUnsure",
    );
  }

  remote(): Map<string, RemoteVersion> {
    const rows = this.prepare("SELECT * FROM remote").all() as unknown as Array<
      Omit<RemoteVersion, "isExecutable" | "device" | "onlyOn"> & {
        path: string;
        isExecutable: number;
        device: string | null;
        onlyOn: string | null;
      }
    >;
    return new Map(
      rows.map((row) => [
        row.path,
        {
          key: row.key,
          hash: row.hash,
          size: row.size,
          mtimeMs: row.mtimeMs,
          chunks: row.chunks,
          isExecutable: row.isExecutable === 1,
          ...(row.device === null ? {} : { device: row.device }),
          ...(row.onlyOn === null ? {} : { onlyOn: row.onlyOn }),
        },
      ]),
    );
  }

  clearRemote(): void {
    this.database.exec("DELETE FROM remote");
  }

  removeRemote(key: string): void {
    this.prepare("DELETE FROM remote WHERE key = ?").run(key);
  }

  setRemote(path: string, version: RemoteVersion): void {
    this.prepare(
      `INSERT OR REPLACE INTO remote
       (path, key, hash, size, mtimeMs, isExecutable, chunks, device, onlyOn)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      path,
      version.key,
      version.hash,
      version.size,
      version.mtimeMs,
      version.isExecutable ? 1 : 0,
      version.chunks,
      version.device ?? null,
      version.onlyOn ?? null,
    );
  }

  scanned(): Map<string, ScannedContent> {
    const rows = this.prepare(
      "SELECT * FROM scanned",
    ).all() as unknown as Array<ScannedContent & { path: string }>;
    return new Map(rows.map((row) => [row.path, row]));
  }

  setScanned(path: string, content: ScannedContent): void {
    this.prepare(
      `INSERT OR REPLACE INTO scanned (path, stamp, hash, chunks, readAt)
       VALUES (?, ?, ?, ?, ?)`,
    ).run(path, content.stamp, content.hash, content.chunks, content.readAt);
  }

  removeScanned(path: string): void {
    this.prepare("DELETE FROM scanned WHERE path = ?").run(path);
  }

  /** Chunk ids depend on the account key, so they are read again. */
  clearScanned(): void {
    this.database.exec("DELETE FROM scanned");
  }

  dirtyChoices(): DirtyChoice[] {
    return this.prepare(
      "SELECT path, choice, changedAt FROM choices",
    ).all() as unknown as DirtyChoice[];
  }

  setDirtyChoice(choice: DirtyChoice): void {
    this.prepare(
      "INSERT OR REPLACE INTO choices (path, choice, changedAt) VALUES (?, ?, ?)",
    ).run(choice.path, choice.choice, choice.changedAt);
  }

  /** Forgets it unless the person decided again in the meantime. */
  removeDirtyChoice(choice: DirtyChoice): void {
    this.prepare("DELETE FROM choices WHERE path = ? AND changedAt = ?").run(
      choice.path,
      choice.changedAt,
    );
  }

  conflicts(): SyncConflict[] {
    const rows = this.prepare(
      "SELECT content FROM conflicts ORDER BY createdAt, id",
    ).all() as Array<{ content: string }>;
    return rows.map((row) => JSON.parse(row.content) as SyncConflict);
  }

  conflictCount(): number {
    const row = this.prepare(
      "SELECT COUNT(*) AS count FROM conflicts",
    ).get() as {
      count: number;
    };
    return row.count;
  }

  addConflict(conflict: SyncConflict): void {
    this.prepare(
      "INSERT OR REPLACE INTO conflicts (id, createdAt, content) VALUES (?, ?, ?)",
    ).run(conflict.id, conflict.createdAt, JSON.stringify(conflict));
  }

  removeConflict(id: string): void {
    this.prepare("DELETE FROM conflicts WHERE id = ?").run(id);
  }

  skipped(): SkippedEntry[] {
    const rows = this.prepare(
      "SELECT * FROM skipped ORDER BY path",
    ).all() as unknown as Array<
      Omit<SkippedEntry, "isDirectory"> & { isDirectory: number }
    >;
    return rows.map((row) => ({
      path: row.path,
      reason: row.reason as SkipReason,
      isDirectory: row.isDirectory === 1,
      files: row.files,
      bytes: row.bytes,
    }));
  }

  /** Keeps the measured size of folders that are still left out. */
  setSkipped(entries: Iterable<SkippedEntry>): void {
    const known = new Map(this.skipped().map((entry) => [entry.path, entry]));
    this.database.exec("DELETE FROM skipped");
    const insert = this.prepare(
      "INSERT OR REPLACE INTO skipped (path, reason, isDirectory, files, bytes) VALUES (?, ?, ?, ?, ?)",
    );
    for (const entry of entries) {
      const before = known.get(entry.path);
      const measured =
        entry.files < 0 && before?.isDirectory && before.files >= 0
          ? before
          : entry;
      insert.run(
        entry.path,
        entry.reason,
        entry.isDirectory ? 1 : 0,
        measured.files,
        measured.bytes,
      );
    }
  }

  measureSkipped(path: string, files: number, bytes: number): void {
    this.prepare(
      "UPDATE skipped SET files = ?, bytes = ? WHERE path = ? AND isDirectory = 1",
    ).run(files, bytes, path);
  }

  held(): Map<string, { side: HeldSide; isAllowed: boolean }> {
    const rows = this.prepare("SELECT * FROM held").all() as Array<{
      path: string;
      side: HeldSide;
      isAllowed: number;
    }>;
    return new Map(
      rows.map((row) => [
        row.path,
        { side: row.side, isAllowed: row.isAllowed === 1 },
      ]),
    );
  }

  setHeld(entries: Iterable<[string, HeldSide]>): void {
    this.clearHeld();
    const insert = this.prepare(
      "INSERT OR REPLACE INTO held (path, side, isAllowed) VALUES (?, ?, 0)",
    );
    for (const [path, side] of entries) insert.run(path, side);
  }

  allowHeld(): void {
    this.database.exec("UPDATE held SET isAllowed = 1");
  }

  clearHeld(): void {
    this.database.exec("DELETE FROM held");
  }

  private prepare(sql: string): StatementSync {
    let statement = this.statements.get(sql);
    if (!statement) {
      statement = this.database.prepare(sql);
      this.statements.set(sql, statement);
    }
    return statement;
  }
}

function openDatabase(file: string): DatabaseSync {
  const database = new DatabaseSync(file, { timeout: 2_000 });
  try {
    // One process at a time: two would undo each other's bookkeeping.
    database.exec(`
      PRAGMA locking_mode = EXCLUSIVE;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
    `);
    const { user_version: version } = database
      .prepare("PRAGMA user_version")
      .get() as { user_version: number };
    if (version > SCHEMA)
      throw new Error("This workspace was synced by a newer version of Pine");
    database.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS facts (
        name TEXT PRIMARY KEY, value TEXT NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS base (
        path TEXT PRIMARY KEY, hash TEXT NOT NULL, size INTEGER NOT NULL,
        isExecutable INTEGER NOT NULL, chunks TEXT NOT NULL, installedAt REAL,
        isCloudUnsure INTEGER NOT NULL, isLocalUnsure INTEGER NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS remote (
        path TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, hash TEXT NOT NULL,
        size INTEGER NOT NULL, mtimeMs REAL NOT NULL,
        isExecutable INTEGER NOT NULL, chunks TEXT NOT NULL,
        device TEXT, onlyOn TEXT
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS scanned (
        path TEXT PRIMARY KEY, stamp TEXT NOT NULL, hash TEXT NOT NULL,
        chunks TEXT NOT NULL, readAt REAL NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS choices (
        path TEXT PRIMARY KEY, choice TEXT, changedAt REAL NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS conflicts (
        id TEXT PRIMARY KEY, createdAt REAL NOT NULL, content TEXT NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS skipped (
        path TEXT PRIMARY KEY, reason TEXT NOT NULL,
        isDirectory INTEGER NOT NULL, files INTEGER NOT NULL,
        bytes INTEGER NOT NULL
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS held (
        path TEXT PRIMARY KEY, side TEXT NOT NULL, isAllowed INTEGER NOT NULL
      ) WITHOUT ROWID;
      PRAGMA user_version = ${SCHEMA};
      COMMIT;
    `);
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}

function isDamaged(error: unknown): boolean {
  const code = (error as { errcode?: number }).errcode;
  // SQLITE_CORRUPT and SQLITE_NOTADB.
  return code !== undefined && [11, 26].includes(code & 0xff);
}
