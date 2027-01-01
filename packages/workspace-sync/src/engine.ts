import { createHash, randomUUID } from "node:crypto";
import {
  copyFile,
  lstat,
  mkdir,
  open,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  CHUNK_BYTES,
  MOST_CHANGES_PER_COMMIT,
  SESSIONS_FOLDER,
  SyncError,
  type FileChange,
  type FileMeta,
} from "@pine/account-sync";
import { errorCode, isMissing, LocalFiles, READ_FLAGS } from "./files";
import { decodeText, mergeText, MOST_MERGE_BYTES } from "./merge";
import {
  ancestorsOf,
  CHOICE_PREFIX,
  copyPathFor,
  foldCase,
  folderOf,
  isSafePath,
  isWritablePath,
  nameOf,
  ONLY_PREFIX,
  parentOf,
  PRIVATE_ROOT,
} from "./paths";
import { decide, trustedBase, type Step } from "./plan";
import { batchesOf, forEachLimited } from "./pool";
import { isInsideGit } from "./rules";
import {
  choiceFor,
  isCovered,
  measureFolder,
  readFiles,
  readFully,
  walkFolders,
  type FolderWalk,
  type FoundFile,
  type LocalFile,
} from "./scan";
import {
  SyncStore,
  type BaseVersion,
  type HeldSide,
  type RemoteVersion,
  type Version,
} from "./store";
import { Transfer, type Uploadable, type Wanted } from "./transfer";
import type {
  SkippedEntry,
  SkipReason,
  SyncChoice,
  SyncConflict,
  UploadSummary,
  WorkspaceSync,
  WorkspaceSyncOptions,
  WorkspaceSyncStatus,
} from "./types";

/** What `status().message` says; the interface puts it in plain words. */
export type SyncMessage =
  /** `paused`: many files would be deleted. Answer with `confirmDeletions`. */
  | "confirm-deletions"
  /** `waiting`: a folder is missing or cannot be read. */
  | "folder-unavailable"
  /** `waiting`: files kept changing. The next round takes care of them. */
  | "files-in-use"
  /** `error`: this device has no space left. */
  | "disk-full"
  /** `error`: the cloud's content of some files is missing or damaged. */
  | "damaged-files"
  /** `error`: the account's plan keeps no more. Downloads and removals go on. */
  | "needs-plan";

/** How sending a round's changes to the cloud ended. */
type PushOutcome = "done" | "behind" | "full" | "needs-plan";

/** A file or folder that only exists on another device. */
export interface ElsewhereEntry {
  path: string;
  /** The name of that device. */
  device: string;
  isDirectory: boolean;
  bytes: number;
}

/** What the engine offers beyond `WorkspaceSync`. */
export interface WorkspaceSyncEngine extends WorkspaceSync {
  /** What stays on another device because it is not uploaded there. */
  elsewhere(): Promise<ElsewhereEntry[]>;
  /**
   * Answers `confirm-deletions`. `true` deletes on both sides, `false` brings
   * the files back. The next `sync()` acts on it.
   */
  confirmDeletions(allow: boolean): Promise<void>;
}

/** Lets tests stop or interfere at every point that matters. */
export interface EngineHooks {
  checkpoint?(name: string): Promise<void>;
  platform?: NodeJS.Platform;
  startedAt?: number;
}

const MOST_PASSES = 8;
const MOST_BEHIND = 40;
const MOST_HELD_FILES = 20;
const COMMIT_CHANGES = Math.min(1_000, MOST_CHANGES_PER_COMMIT);
const COMMIT_BYTES = 256 * 1024 * 1024;
const UNSEAL_BATCH = 256;
const MOST_NAMES_ONLY = 1_000;
const PROGRESS_MS = 100;
/** By then the system has written everything to the disk. */
const FLUSHED_MS = 5 * 60 * 1000;
const NAMED_ELSEWHERE = new Set<SkipReason>([
  "secret",
  "large",
  "chosen",
  "project",
]);

class ClosedError extends Error {}
class LockedError extends Error {}

/** The sealed JSON. Unknown fields are ignored, so more can be added. */
type StoredMeta = FileMeta & {
  /** The name of the device that made this version. */
  device?: string;
};

interface Scan {
  walk: FolderWalk;
  files: Map<string, LocalFile>;
  leftOut: Map<string, LocalFile>;
  /** Some files changed while they were read. */
  isInUse: boolean;
}

interface Planned {
  path: string;
  step: Step;
  base?: BaseVersion;
  local?: LocalFile;
  remote?: RemoteVersion;
}

/** One entry of a commit, and what to remember once it is accepted. */
interface CommitItem {
  path: string;
  version: Omit<RemoteVersion, "key"> | null;
  upload?: Uploadable;
  after?(): void;
}

/** Places the pass could not finish; `isAgain` asks for another pass. */
interface Pass {
  scan: Scan;
  remote: Map<string, RemoteVersion>;
  choices: Map<string, SyncChoice>;
  live: Set<string>;
  folded: Map<string, Map<string, string>>;
  contentPlaces: Map<string, string[]>;
  unwritable: Map<string, SkipReason>;
  isAgain: boolean;
  isInUse: boolean;
}

export function createWorkspaceSync(
  options: WorkspaceSyncOptions,
  hooks: EngineHooks = {},
): WorkspaceSyncEngine {
  return new Engine(options, hooks);
}

class Engine implements WorkspaceSyncEngine {
  private readonly store: SyncStore;
  private readonly files: LocalFiles;
  private readonly transfer: Transfer;
  private readonly now: () => number;
  private readonly platform: NodeJS.Platform;
  /** When this computer was started, for telling a power failure. */
  private readonly startedAt: number;
  private current: WorkspaceSyncStatus;
  private lastEmitted = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private queuedSync: Promise<void> | undefined;
  private isClosing = false;
  private closed: Promise<void> | undefined;
  private contentPlaces = new Map<string, string[]>();
  private damaged = new Set<string>();

  constructor(
    private readonly options: WorkspaceSyncOptions,
    private readonly hooks: EngineHooks,
  ) {
    const state = path.resolve(options.statePath);
    const ids = new Set<string>();
    for (const folder of options.folders) {
      if (
        !folder.id ||
        folder.id.includes("/") ||
        folder.id === PRIVATE_ROOT ||
        folder.id === SESSIONS_FOLDER ||
        folder.id !== folder.id.normalize("NFC") ||
        ids.has(folder.id)
      )
        throw new Error("Every folder needs its own valid id");
      ids.add(folder.id);
      const place = path.resolve(folder.path);
      if (contains(place, state) || contains(state, place))
        throw new Error("Sync data must be kept outside the synced folders");
    }
    this.now = options.now ?? Date.now;
    this.platform = hooks.platform ?? process.platform;
    this.startedAt = hooks.startedAt ?? Date.now() - os.uptime() * 1000;
    this.store = new SyncStore(state);
    this.files = new LocalFiles(state, this.now, (name) =>
      this.checkpoint(name),
    );
    this.transfer = new Transfer({
      workspaceId: options.workspaceId,
      service: options.service,
      cipher: options.cipher,
      staging: this.files.staging,
      localCopies: (hash) => this.contentPlaces.get(hash) ?? [],
      onBytes: (bytes) =>
        this.report({ bytesDone: this.current.bytesDone + bytes }, true),
      assertOpen: () => this.assertOpen(),
    });
    const origin = `${options.workspaceId}|${options.cipher.keyId}`;
    if (this.store.value("origin") !== origin)
      this.store.transaction(() => {
        this.store.doubtCloud();
        this.store.clearRemote();
        this.store.clearScanned();
        this.store.clearHeld();
        this.store.head = 0;
        this.store.setValue("origin", origin);
      });
    const { mayLack } = options;
    if (mayLack)
      this.store.transaction(() => {
        this.store.doubtFiles(mayLack === "older");
        if (mayLack === "older") this.store.clearScanned();
      });
    const lastSyncedAt = Number(this.store.value("lastSyncedAt"));
    this.current = {
      phase: "idle",
      filesDone: 0,
      filesTotal: 0,
      bytesDone: 0,
      bytesTotal: 0,
      conflicts: this.store.conflictCount(),
      ...(lastSyncedAt ? { lastSyncedAt } : {}),
    };
  }

  // What the rest of Pine calls ------------------------------------------

  status(): WorkspaceSyncStatus {
    return this.current;
  }

  async preview(): Promise<UploadSummary> {
    this.assertOpen();
    const walk = await this.walk();
    this.assertOpen();
    let files = 0;
    let bytes = 0;
    for (const file of walk.files.values()) {
      files++;
      bytes += file.state.size;
    }
    const skipped = await this.measured([...walk.skipped.values()]);
    return { files, bytes, skipped };
  }

  sync(): Promise<void> {
    if (this.queuedSync) return this.queuedSync;
    const queued = this.enqueue(async () => {
      this.queuedSync = undefined;
      await this.round();
    });
    this.queuedSync = queued;
    return queued;
  }

  async choices(): Promise<Record<string, SyncChoice>> {
    this.assertOpen();
    return Object.fromEntries(this.currentChoices(this.store.remote()));
  }

  async choose(target: string, choice: SyncChoice | null): Promise<void> {
    this.assertOpen();
    const normalized = target.normalize("NFC").replace(/\/+$/, "");
    if (
      !this.options.folders.some((folder) => folder.id === folderOf(normalized))
    )
      throw new Error("This path is not in the workspace");
    if (normalized.includes("/") && !isSafePath(normalized))
      throw new Error("This path is not valid");
    this.store.setDirtyChoice({
      path: normalized,
      choice,
      changedAt: this.now(),
    });
  }

  async skipped(): Promise<SkippedEntry[]> {
    this.assertOpen();
    return this.measured(this.store.skipped(), (entry) =>
      this.store.measureSkipped(entry.path, entry.files, entry.bytes),
    );
  }

  async elsewhere(): Promise<ElsewhereEntry[]> {
    this.assertOpen();
    const here = new Set(this.store.skipped().map((entry) => entry.path));
    const own = `${ONLY_PREFIX}${this.options.deviceId}/`;
    const entries: ElsewhereEntry[] = [];
    for (const [key, version] of this.store.remote()) {
      if (!key.startsWith(ONLY_PREFIX) || key.startsWith(own)) continue;
      const rest = key.slice(ONLY_PREFIX.length);
      const place = rest.slice(rest.indexOf("/") + 1);
      if (here.has(place)) continue;
      entries.push({
        path: place,
        device: version.onlyOn ?? "",
        isDirectory: version.hash === "directory",
        bytes: version.size,
      });
    }
    return entries.sort((a, b) => (a.path < b.path ? -1 : 1));
  }

  async conflicts(): Promise<SyncConflict[]> {
    this.assertOpen();
    return this.store.conflicts();
  }

  confirmDeletions(allow: boolean): Promise<void> {
    return this.enqueue(async () => {
      this.store.transaction(() => {
        if (allow) this.store.allowHeld();
        else {
          // Without a common ancestor the side that has the file wins.
          for (const path of this.store.held().keys())
            this.store.setBase(path, null);
          this.store.clearHeld();
        }
      });
    });
  }

  resolve(id: string, keep: "this" | "other" | "both"): Promise<void> {
    return this.enqueue(async () => {
      const conflict = this.store.conflicts().find((entry) => entry.id === id);
      if (!conflict) return;
      if (keep !== "both") await this.settleConflict(conflict, keep);
      this.store.removeConflict(id);
      this.report({ conflicts: this.store.conflictCount() });
    });
  }

  close(): Promise<void> {
    this.isClosing = true;
    this.closed ??= this.queue.then(() => this.store.close());
    return this.closed;
  }

  // A round ---------------------------------------------------------------

  private async round(): Promise<void> {
    this.damaged = new Set();
    this.report({
      phase: "scanning",
      filesDone: 0,
      filesTotal: 0,
      bytesDone: 0,
      bytesTotal: 0,
      message: undefined,
    });
    try {
      await this.files.prepare();
      const outcome = await this.passes();
      this.report({ conflicts: this.store.conflictCount(), ...outcome });
    } catch (error) {
      this.report({
        conflicts: this.store.conflictCount(),
        ...describeFailure(error),
      });
      // A failure nobody foresaw must not disappear.
      if (!isExpected(error)) throw error;
    } finally {
      this.contentPlaces = new Map();
    }
  }

  private async passes(): Promise<Partial<WorkspaceSyncStatus>> {
    let passes = 0;
    let behind = 0;
    for (;;) {
      this.assertOpen();
      await this.pull();
      const scan = await this.scan();
      const pass = this.startPass(scan);
      const planned = this.plan(pass);

      const held = this.deletionsToHold(planned, scan);
      if (held.length > 0) {
        this.store.transaction(() => this.store.setHeld(held));
        return {
          phase: "paused",
          message: "confirm-deletions" satisfies SyncMessage,
          filesDone: 0,
          filesTotal: held.length,
        };
      }

      this.expect(planned);
      const outcome = await this.carryOut(pass, planned);
      this.store.transaction(() => {
        const skipped = new Map(scan.walk.skipped);
        for (const [path, reason] of pass.unwritable)
          skipped.set(path, {
            path,
            reason,
            isDirectory: false,
            files: 1,
            bytes: pass.remote.get(path)?.size ?? 0,
          });
        this.store.setSkipped(skipped.values());
      });
      if (outcome === "full") return { phase: "full" };
      if (outcome === "needs-plan")
        return { phase: "error", message: "needs-plan" satisfies SyncMessage };
      if (outcome === "behind") {
        if (++behind > MOST_BEHIND)
          throw new SyncError("unavailable", "The workspace keeps changing");
        await delay(Math.random() * Math.min(1_000, 20 * behind));
        continue;
      }
      if (pass.isAgain && ++passes < MOST_PASSES) continue;

      const { unavailable, unknown } = scan.walk;
      if (this.damaged.size > 0)
        return {
          phase: "error",
          message: "damaged-files" satisfies SyncMessage,
        };
      if (unavailable.size > 0)
        return {
          phase: "waiting",
          message: "folder-unavailable" satisfies SyncMessage,
        };
      if (pass.isAgain || pass.isInUse)
        return {
          phase: "waiting",
          message: "files-in-use" satisfies SyncMessage,
        };
      const lastSyncedAt = this.now();
      this.store.transaction(() => {
        this.store.clearHeld();
        if (unknown.size === 0) this.store.settle(Date.now() - FLUSHED_MS);
        this.store.setValue("lastSyncedAt", String(lastSyncedAt));
      });
      return { phase: "idle", lastSyncedAt };
    }
  }

  /**
   * Brings the picture of the cloud up to date. False when nothing changed
   * that concerns files; conversations are moved by someone else.
   */
  private async pull(): Promise<boolean> {
    const { service, cipher, workspaceId } = this.options;
    const head = this.store.head;
    let changes = await service.changes(workspaceId, head);
    if (!changes.isComplete && changes.head < head)
      changes = await service.changes(workspaceId, 0);
    if (changes.head === head) return false;

    const updates: Array<{
      key: string;
      path?: string;
      version?: RemoteVersion;
    }> = [];
    for (const batch of batchesOf(changes.changes, UNSEAL_BATCH)) {
      this.assertOpen();
      updates.push(
        ...(await Promise.all(
          batch.map(async ({ key, file }) => {
            if (!file) return { key };
            let content: Uint8Array;
            try {
              content = await cipher.unseal(
                `workspace/${workspaceId}/file/${key}`,
                file.meta,
              );
            } catch {
              throw await this.unsealFailure();
            }
            const meta = parseMeta(content, file.chunks);
            if (!meta || (await cipher.fileKey(workspaceId, meta.path)) !== key)
              return { key, version: undefined, isInvalid: true };
            if (folderOf(meta.path) === SESSIONS_FOLDER)
              return { key, isConversation: true };
            return {
              key,
              path: meta.path,
              version: {
                key,
                hash: meta.hash,
                size: meta.size,
                mtimeMs: meta.mtimeMs,
                isExecutable: meta.isExecutable === true,
                chunks: JSON.stringify(file.chunks),
                ...(meta.device === undefined ? {} : { device: meta.device }),
                ...(meta.onlyOn === undefined ? {} : { onlyOn: meta.onlyOn }),
              },
            };
          }),
        )),
      );
    }

    const pathsByKey = new Map(
      [...this.store.remote()].map(([path, version]) => [version.key, path]),
    );
    let isConcerned = changes.isComplete;
    this.store.transaction(() => {
      if (changes.isComplete) {
        // An older history than the one seen before proves no deletion.
        if (changes.head < head) this.store.doubtCloud();
        this.store.clearRemote();
      }
      for (const update of updates) {
        if ("isConversation" in update) continue;
        // Something deleted that was never a file here is a conversation too.
        if (update.version || pathsByKey.has(update.key)) isConcerned = true;
        if (update.path && update.version) {
          this.store.setRemote(update.path, update.version);
          continue;
        }
        if ("isInvalid" in update) {
          // Not a deletion, so the file here must stay.
          const known = pathsByKey.get(update.key);
          if (known) this.store.setBase(known, null);
        }
        this.store.removeRemote(update.key);
      }
      this.store.head = changes.head;
    });
    return isConcerned;
  }

  private async unsealFailure(): Promise<Error> {
    const { service, cipher, workspaceId } = this.options;
    const workspace = (await service.workspaces()).find(
      (entry) => entry.id === workspaceId,
    );
    return workspace && workspace.keyId !== cipher.keyId
      ? new LockedError("The account key was replaced")
      : new SyncError("rejected", "The workspace cannot be read");
  }

  private async walk(): Promise<FolderWalk> {
    const base = this.store.base();
    const remote = this.store.remote();
    const copies = new Set(
      this.store.conflicts().flatMap(({ copyPath }) => copyPath ?? []),
    );
    return walkFolders({
      folders: this.options.folders,
      choices: this.currentChoices(remote),
      isTracked: (path) =>
        base.has(path) || remote.has(path) || copies.has(path),
      trackedPaths: (function* () {
        yield* base.keys();
        yield* remote.keys();
        yield* copies;
      })(),
    });
  }

  private async scan(): Promise<Scan> {
    if (this.current.filesTotal === 0) this.report({ phase: "scanning" });
    const { cipher, workspaceId } = this.options;
    const walk = await this.walk();
    this.assertOpen();
    this.store.transaction(() => {
      for (const [id, { identity }] of walk.roots) {
        const known = this.store.value(`root:${id}`);
        if (known === identity) continue;
        // Another folder took its place, so missing files prove nothing.
        if (known !== undefined) this.store.doubtFolder(id);
        this.store.setValue(`root:${id}`, identity);
      }
    });
    for (const leftover of walk.leftovers) {
      const stats = await lstat(leftover).catch(() => undefined);
      if (stats?.isFile() && Date.now() - stats.ctimeMs > 86_400_000)
        await rm(leftover, { force: true }).catch(() => {});
    }
    const known = this.store.scanned();
    let isInUse = false;
    const read = (files: Iterable<FoundFile>) =>
      readFiles({
        files,
        known,
        chunkId: (content) => cipher.chunkId(workspaceId, content),
        remember: (entries) =>
          this.store.transaction(() => {
            for (const [path, content] of entries)
              this.store.setScanned(path, content);
          }),
        onUnknown: (path, reason) => {
          walk.unknown.add(path);
          if (reason !== "unreadable") isInUse = true;
          if (reason !== "gone")
            walk.skipped.set(path, {
              path,
              reason: "unreadable",
              isDirectory: false,
              files: 1,
              bytes: 0,
            });
        },
        assertOpen: () => this.assertOpen(),
      });
    const files = await read(walk.files.values());
    const leftOut = await read(walk.leftOut.values());
    this.store.transaction(() => {
      for (const path of known.keys())
        if (
          !files.has(path) &&
          !leftOut.has(path) &&
          !walk.unavailable.has(folderOf(path)) &&
          !isCovered(path, walk.unknown)
        )
          this.store.removeScanned(path);
      // Someone took care of these in the folder itself.
      for (const conflict of this.store.conflicts()) {
        const place = conflict.copyPath ?? conflict.path;
        if (
          !files.has(place) &&
          walk.roots.has(folderOf(place)) &&
          !isCovered(place, walk.unknown)
        )
          this.store.removeConflict(conflict.id);
      }
    });
    await this.checkpoint("scanned");
    return { walk, files, leftOut, isInUse };
  }

  private startPass(scan: Scan): Pass {
    const remote = this.store.remote();
    const contentPlaces = new Map<string, string[]>();
    for (const file of scan.files.values()) {
      const places = contentPlaces.get(file.hash);
      if (!places) contentPlaces.set(file.hash, [file.absolute]);
      else if (places.length < 3) places.push(file.absolute);
    }
    this.contentPlaces = contentPlaces;
    return {
      scan,
      remote,
      choices: this.currentChoices(remote),
      live: new Set(),
      folded: new Map(),
      contentPlaces,
      unwritable: new Map(),
      isAgain: false,
      isInUse: scan.isInUse,
    };
  }

  private plan(pass: Pass): Planned[] {
    const { walk, files, leftOut } = pass.scan;
    const base = this.store.base();
    const folders = new Map(
      this.options.folders.map((folder) => [folder.id, folder]),
    );
    const paths = new Set<string>();
    for (const source of [base, files, pass.remote])
      for (const path of source.keys()) paths.add(path);

    const planned: Planned[] = [];
    const leftOutNow: string[] = [];
    for (const path of [...paths].sort()) {
      const folder = folders.get(folderOf(path));
      if (
        !folder ||
        !walk.roots.has(folder.id) ||
        isCovered(path, walk.unknown)
      )
        continue;
      const remote = pass.remote.get(path);
      if (choiceFor(path, pass.choices) === "never") {
        // The copy in the cloud goes once the file is surely safe here.
        const kept = leftOut.get(path);
        if (kept && remote && kept.hash === remote.hash)
          planned.push({
            path,
            step: { kind: "retract" },
            local: kept,
            remote,
          });
        else if (base.has(path)) leftOutNow.push(path);
        continue;
      }
      let local = files.get(path);
      if (local && !this.hasExecutableBit(folder.id)) {
        const isExecutable = (remote ?? base.get(path))?.isExecutable ?? false;
        local = { ...local, state: { ...local.state, isExecutable } };
      }
      const version = local && versionOf(local);
      const trusted = trustedBase(
        base.get(path),
        version,
        remote,
        this.startedAt,
      );
      let step = decide(trusted, version, remote, folder.isReadOnly === true);
      if (
        step.kind === "nothing" &&
        local &&
        remote &&
        trusted &&
        trusted.chunks !== remote.chunks &&
        trusted.hash === remote.hash
      )
        step = { kind: "agree" };
      if (
        step.kind !== "retract" &&
        step.kind !== "remove" &&
        (local || remote)
      )
        pass.live.add(path);
      if (step.kind === "nothing") continue;
      planned.push({
        path,
        step,
        ...(trusted ? { base: trusted } : {}),
        ...(local ? { local } : {}),
        ...(remote ? { remote } : {}),
      });
    }
    this.store.transaction(() => {
      for (const path of leftOutNow) this.store.setBase(path, null);
    });
    return planned;
  }

  /** Deletions a person has to confirm before anything else happens. */
  private deletionsToHold(
    planned: Planned[],
    scan: Scan,
  ): Array<[string, HeldSide]> {
    const allowed = this.store.held();
    const totals = new Map<string, number>();
    let total = 0;
    for (const path of this.store.base().keys()) {
      const folder = folderOf(path);
      if (!scan.walk.roots.has(folder)) continue;
      total++;
      totals.set(folder, (totals.get(folder) ?? 0) + 1);
    }
    const filled = new Set<string>();
    for (const path of scan.files.keys()) filled.add(folderOf(path));
    for (const path of scan.walk.unknown) filled.add(folderOf(path));

    // Files that only moved are not gone.
    const arriving = new Set<string>();
    for (const { step, local, remote } of planned) {
      if (step.kind === "upload" && local && !remote) arriving.add(local.hash);
      if (step.kind === "write" && remote && !local) arriving.add(remote.hash);
    }
    const held: Array<[string, HeldSide]> = [];
    for (const [kind, side] of [
      ["retract", "cloud"],
      ["remove", "device"],
    ] as const) {
      const byFolder = new Map<string, string[]>();
      let count = 0;
      for (const { path, step, local, remote } of planned) {
        // Leaving a file out on purpose keeps it on this device.
        if (step.kind !== kind || (kind === "retract" && local)) continue;
        const known = allowed.get(path);
        if (known?.isAllowed && known.side === side) continue;
        const hash = (local ?? remote)?.hash;
        const folder = folderOf(path);
        const isEmptied = side === "cloud" && !filled.has(folder);
        if (!isEmptied && hash && arriving.has(hash)) continue;
        count++;
        byFolder.set(folder, [...(byFolder.get(folder) ?? []), path]);
      }
      const isTooMany = (deleted: number, of: number) =>
        deleted > MOST_HELD_FILES && deleted > of / 2;
      for (const [folder, paths] of byFolder)
        if (
          isTooMany(count, total) ||
          isTooMany(paths.length, totals.get(folder) ?? 0) ||
          (side === "cloud" && !filled.has(folder))
        )
          held.push(...paths.map((path) => [path, side] as [string, HeldSide]));
    }
    return held;
  }

  private expect(planned: Planned[]): void {
    let files = 0;
    let bytes = 0;
    for (const { step, local, remote } of planned) {
      if (step.kind === "agree") continue;
      files++;
      if (step.kind === "write" || step.kind === "merge")
        bytes += remote?.size ?? 0;
      if (step.kind === "upload") bytes += local?.state.size ?? 0;
    }
    if (files === 0) return;
    this.report({
      phase: "syncing",
      filesTotal: this.current.filesDone + files,
      bytesTotal: this.current.bytesDone + bytes,
    });
  }

  private async carryOut(pass: Pass, planned: Planned[]): Promise<PushOutcome> {
    this.store.transaction(() => {
      for (const { path, step, remote } of planned)
        if (step.kind === "agree") this.store.setBase(path, remote ?? null);
    });
    const open = await this.untangle(
      pass,
      planned.filter(({ step }) => step.kind !== "agree"),
    );
    const of = (kind: Step["kind"]) =>
      open.filter(({ step }) => step.kind === kind);

    const isReadOnly = (path: string) =>
      this.options.folders.some(
        (folder) => folder.id === folderOf(path) && folder.isReadOnly,
      );
    const merges = of("merge");
    await this.merge(
      pass,
      merges.filter(({ path }) => !isReadOnly(path)),
    );
    const removes = of("remove");
    // Where a new file needs the place of a removed one, the removal is first.
    const [free, taken] = splitByPlace(of("write"), removes);
    await this.write(pass, free);
    await forEachLimited(removes, 4, (item) => this.remove(pass, item));
    await this.write(pass, taken);
    await this.checkpoint("written");

    return this.push(pass, {
      uploads: of("upload"),
      retracts: of("retract"),
      sources: merges.filter(({ path }) => isReadOnly(path)),
    });
  }

  // On this device --------------------------------------------------------

  /** A file and a folder of the same name: the file gets another name. */
  private async untangle(pass: Pass, planned: Planned[]): Promise<Planned[]> {
    const parents = new Set<string>();
    for (const path of pass.live)
      for (const ancestor of ancestorsOf(path)) {
        if (parents.has(ancestor)) break;
        parents.add(ancestor);
      }
    const tangled = [...pass.live].filter((path) => parents.has(path));
    if (tangled.length === 0) return planned;

    const isReadOnly = new Set(
      this.options.folders.flatMap(({ id, isReadOnly }) =>
        isReadOnly ? [id] : [],
      ),
    );
    const steps = new Map(planned.map((item) => [item.path, item]));
    const handled = new Set<string>();
    for (const path of tangled) {
      if (isReadOnly.has(folderOf(path))) continue;
      const local = pass.scan.files.get(path);
      const remote = pass.remote.get(path);
      const step = steps.get(path)?.step.kind;
      // The two versions meet first; the name is dealt with afterwards.
      if (local && (step === "write" || step === "merge")) continue;
      handled.add(path);
      pass.isAgain = true;
      if (local) {
        const staged = await this.stageCopy(local.absolute, local.hash);
        if (!staged) continue;
        await this.keepCopy(pass, path, staged, {
          version: { ...versionOf(local), mtimeMs: local.state.mtimeMs },
          device: remote?.device ?? this.options.deviceName,
          prepare: async () =>
            (await this.files.remove(local.absolute, local.state.stamp)) !==
            undefined,
          remember: () => {
            if (remote) this.store.setBase(path, remote);
          },
        });
      } else if (remote) {
        await this.fetch([wantedOf(path, remote)], async (_, staged) => {
          await this.keepCopy(pass, path, staged, {
            version: remote,
            device: remote.device ?? "",
            remember: () => this.store.setBase(path, remote),
          });
        });
      }
    }
    const files = new Set(tangled);
    return planned.filter(
      ({ path, step }) =>
        !handled.has(path) &&
        !(step.kind === "write" && isCovered(parentOf(path), files)),
    );
  }

  private async write(pass: Pass, items: Planned[]): Promise<void> {
    const wanted: Array<Wanted & { item: Planned }> = [];
    for (const item of items) {
      const outcome = await this.checkPlace(pass, item.path);
      if (outcome === "again") pass.isAgain = true;
      else if (outcome) pass.unwritable.set(item.path, outcome);
      else wanted.push({ ...wantedOf(item.path, item.remote!), item });
    }
    await this.fetch(wanted, async ({ item }, staged) => {
      const { path, local, remote, step } = item;
      await this.install(pass, {
        path,
        staged,
        local,
        version: remote!,
        remember: (installedAt) => {
          this.store.setBase(path, remote!, installedAt);
          if (step.kind === "write" && step.conflict)
            this.addConflict({
              path,
              kind: step.conflict,
              otherDevice: remote!.device,
            });
        },
      });
      this.fileDone();
    });
  }

  private async remove(pass: Pass, item: Planned): Promise<void> {
    this.assertOpen();
    const { path, local } = item;
    const root = pass.scan.walk.roots.get(folderOf(path))!.absolute;
    let kept: string | undefined;
    try {
      kept = await this.files.remove(local!.absolute, local!.state.stamp);
    } catch (error) {
      if (!errorCode(error) || errorCode(error) === "ENOSPC") throw error;
    }
    if (!kept) {
      pass.isAgain = true;
      return;
    }
    await this.checkpoint("removed");
    this.store.transaction(() => {
      this.store.setBase(path, null);
      this.store.removeScanned(path);
    });
    // A file that was renamed elsewhere comes back from here.
    const places = pass.contentPlaces.get(local!.hash) ?? [];
    pass.contentPlaces.set(local!.hash, [kept, ...places]);
    const parents = [...ancestorsOf(path)];
    const removed = await this.files.removeEmptyParents(root, local!.absolute);
    pass.scan.walk.names.delete(path);
    parents.slice(0, removed.length).forEach((parent) => {
      pass.scan.walk.names.delete(parent);
      pass.scan.walk.directories.delete(parent);
    });
    pass.folded.delete(folderOf(path));
    this.fileDone();
  }

  /** Brings two versions of a file together, or keeps both. */
  private async merge(pass: Pass, items: Planned[]): Promise<void> {
    const wanted: Array<Wanted & { item: Planned }> = [];
    for (const item of items) {
      const { path, base, local, remote } = item;
      pass.isAgain = true;
      if (local!.hash !== remote!.hash && base?.hash !== remote!.hash) {
        wanted.push({ ...wantedOf(path, remote!), item });
        continue;
      }
      // The content is settled; only the permission to run it differs.
      const isExecutable = mergeExecutable(base, versionOf(local!), remote!);
      const isDone =
        isExecutable === local!.state.isExecutable ||
        (await this.files.setExecutable(
          local!.absolute,
          local!.state.stamp,
          isExecutable,
        ));
      if (isDone) this.store.setBase(path, remote!);
      this.fileDone();
    }
    await this.fetch(wanted, async ({ item }, staged) => {
      const { path, base, local, remote } = item;
      const isExecutable = mergeExecutable(base, versionOf(local!), remote!);
      if (base && local!.hash === base.hash) {
        await this.install(pass, {
          path,
          staged,
          local,
          version: { ...remote!, isExecutable },
          remember: (installedAt) =>
            this.store.setBase(path, remote!, installedAt),
        });
        return this.fileDone();
      }
      const merged = base && (await this.mergeContent(item, staged));
      if (merged) {
        const content = Buffer.from(merged);
        const result = besideStaged(staged);
        await rm(result, { force: true });
        await writeFile(result, content, { flag: "wx" });
        await rm(staged, { force: true });
        await this.install(pass, {
          path,
          staged: result,
          local,
          version: {
            hash: createHash("sha256").update(content).digest("base64url"),
            size: content.byteLength,
            isExecutable,
            chunks: JSON.stringify(
              content.byteLength > 0
                ? [
                    await this.options.cipher.chunkId(
                      this.options.workspaceId,
                      content,
                    ),
                  ]
                : [],
            ),
            mtimeMs: this.now(),
          },
          remember: () => this.store.setBase(path, remote!),
        });
        return this.fileDone();
      }
      await this.keepCopy(pass, path, staged, {
        version: remote!,
        device: remote!.device ?? "",
        remember: () => this.store.setBase(path, remote!),
      });
      this.fileDone();
    });
  }

  private async mergeContent(
    { path, base, local, remote }: Planned,
    staged: string,
  ): Promise<string | undefined> {
    if (
      Math.max(base!.size, local!.state.size, remote!.size) > MOST_MERGE_BYTES
    )
      return undefined;
    const theirs = decodeText(await readWhole(staged, remote!.size));
    if (theirs === undefined) return undefined;
    const mineContent = await readWhole(
      local!.absolute,
      local!.state.size,
    ).catch(() => undefined);
    if (
      !mineContent ||
      createHash("sha256").update(mineContent).digest("base64url") !==
        local!.hash
    )
      return undefined;
    const mine = decodeText(mineContent);
    if (mine === undefined) return undefined;
    let baseContent: Buffer | undefined;
    try {
      baseContent = await this.transfer.readSmall(wantedOf(path, base!));
    } catch (error) {
      // The service no longer has that version.
      if (!(error instanceof SyncError) || error.reason !== "rejected")
        throw error;
    }
    const before = baseContent && decodeText(baseContent);
    return before === undefined ? undefined : mergeText(before, mine, theirs);
  }

  /** Puts a version beside the file and tells the person about it. */
  private async keepCopy(
    pass: Pass,
    path: string,
    staged: string,
    copy: {
      version: Version & { mtimeMs: number };
      device: string;
      /** The last step before it counts; false calls it off. */
      prepare?(): Promise<boolean>;
      remember(): void;
    },
  ): Promise<void> {
    for (let attempt = 1; attempt < 100; attempt++) {
      const copyPath = copyPathFor(path, copy.device, this.now(), attempt);
      const finish = async () => {
        if (copy.prepare && !(await copy.prepare())) return;
        this.store.transaction(() => {
          copy.remember();
          this.addConflict({
            path,
            kind: "both-changed",
            copyPath,
            otherDevice: copy.device || undefined,
          });
        });
      };
      // The same copy from before an interruption, or from another device.
      if (pass.scan.files.get(copyPath)?.hash === copy.version.hash) {
        await rm(staged, { force: true });
        return finish();
      }
      if (
        pass.remote.has(copyPath) ||
        pass.scan.walk.names.has(copyPath) ||
        (await this.checkPlace(pass, copyPath))
      )
        continue;
      const outcome = await this.install(pass, {
        path: copyPath,
        staged,
        local: undefined,
        version: copy.version,
        remember: () => {},
      });
      if (outcome === "installed") return finish();
      if (pass.unwritable.has(copyPath)) return;
      if (!(await exists(staged))) return;
    }
  }

  private async install(
    pass: Pass,
    file: {
      path: string;
      staged: string;
      local: LocalFile | undefined;
      version: Version & { mtimeMs: number };
      remember(installedAt: number): void;
    },
  ): Promise<"installed" | "changed"> {
    this.assertOpen();
    const { path, staged, local, version } = file;
    const directory = await this.enterDirectory(pass, path);
    if (!directory) return "changed";
    const target = local?.absolute ?? joinPath(directory, nameOf(path));
    if (!local && !(await this.files.clearEmptyFolder(target))) {
      pass.unwritable.set(path, "unsupported");
      return "changed";
    }
    let outcome;
    try {
      outcome = await this.files.install({
        staged,
        target,
        expected: local?.state.stamp,
        isExecutable: version.isExecutable,
        mtimeMs: version.mtimeMs,
      });
    } catch (error) {
      const code = errorCode(error);
      if (!code || code === "ENOSPC") throw error;
      pass.unwritable.set(path, "unreadable");
      return "changed";
    }
    if (outcome.kind === "changed") {
      pass.isAgain = true;
      return "changed";
    }
    const { state, lateEdit } = outcome;
    pass.scan.walk.names.add(path);
    pass.folded.get(folderOf(path))?.set(foldCase(path), path);
    const readAt = Date.now();
    this.store.transaction(() => {
      if (state.isExecutable && !version.isExecutable)
        this.store.setValue(`plain:${folderOf(path)}`, "1");
      if (version.hash)
        this.store.setScanned(path, {
          stamp: state.stamp,
          hash: version.hash,
          chunks: version.chunks,
          readAt,
        });
      file.remember(readAt);
    });
    if (lateEdit) {
      const saved = besideStaged(staged);
      await copyFile(lateEdit, saved);
      const content = await lstat(saved);
      await this.keepCopy(pass, path, saved, {
        version: {
          hash: "",
          size: content.size,
          chunks: "[]",
          isExecutable: version.isExecutable,
          mtimeMs: content.mtimeMs,
        },
        device: this.options.deviceName,
        remember: () => {},
      });
      pass.isAgain = true;
    }
    return "installed";
  }

  /** Why a path cannot be written here; undefined when it can. */
  private async checkPlace(
    pass: Pass,
    path: string,
  ): Promise<SkipReason | "again" | undefined> {
    if (
      !isWritablePath(path, this.platform) ||
      (isInsideGit(path) && choiceFor(path, pass.choices) !== "always")
    )
      return "unsupported";
    const folder = folderOf(path);
    let folded = pass.folded.get(folder);
    if (!folded) {
      folded = new Map();
      if (await this.ignoresCase(pass, folder))
        for (const name of [...pass.scan.walk.names].sort())
          if (folderOf(name) === folder) folded.set(foldCase(name), name);
      pass.folded.set(folder, folded);
    }
    if (folded.size === 0) return undefined;
    for (const place of [...ancestorsOf(path)].reverse().slice(1)) {
      const other = folded.get(foldCase(place));
      if (!other || other === place) continue;
      return (await this.respell(pass, other, place)) ? "again" : "unsupported";
    }
    const other = folded.get(foldCase(path));
    return other && other !== path ? "unsupported" : undefined;
  }

  /** Follows a folder that was renamed elsewhere only in its letter case. */
  private async respell(
    pass: Pass,
    from: string,
    to: string,
  ): Promise<boolean> {
    const { directories, unknown } = pass.scan.walk;
    const absolute = directories.get(from);
    if (!absolute || parentOf(from) !== parentOf(to)) return false;
    for (const set of [pass.live, unknown])
      for (const path of set)
        if (path === from || path.startsWith(`${from}/`)) return false;
    try {
      await rename(absolute, joinPath(path.dirname(absolute), nameOf(to)));
      return true;
    } catch (error) {
      if (!errorCode(error)) throw error;
      return false;
    }
  }

  private async ignoresCase(pass: Pass, folder: string): Promise<boolean> {
    const { directories, names, roots } = pass.scan.walk;
    const root = roots.get(folder)?.absolute ?? "";
    const samples = [root];
    for (const name of names)
      if (parentOf(name) === folder) {
        samples.unshift(
          joinPath(directories.get(folder) ?? root, nameOf(name)),
        );
        if (samples.length > 8) break;
      }
    for (const sample of samples) {
      const name = path.basename(sample);
      const other =
        name === name.toLowerCase() ? name.toUpperCase() : name.toLowerCase();
      if (other === name) continue;
      try {
        const known = await lstat(sample);
        const swapped = await lstat(joinPath(path.dirname(sample), other));
        return known.ino === swapped.ino;
      } catch (error) {
        if (!isMissing(error)) break;
        if (await exists(sample)) return false;
      }
    }
    return this.platform !== "linux";
  }

  /**
   * The folder a file belongs in, made if necessary. Every step from the top
   * is a real folder and no link, so nothing is ever written outside.
   */
  private async enterDirectory(
    pass: Pass,
    path: string,
  ): Promise<string | undefined> {
    const { roots, directories, names } = pass.scan.walk;
    const folder = folderOf(path);
    const root = roots.get(folder)!;
    const top = await lstat(root.absolute, { bigint: true }).catch(
      () => undefined,
    );
    if (
      !top?.isDirectory() ||
      `${top.ino}|${root.absolute}` !== root.identity
    ) {
      pass.isAgain = true;
      return undefined;
    }
    let place = folder;
    let absolute = root.absolute;
    for (const name of parentOf(path).split("/").slice(1)) {
      place = `${place}/${name}`;
      absolute = directories.get(place) ?? joinPath(absolute, name);
      try {
        await mkdir(absolute);
      } catch (error) {
        const code = errorCode(error);
        if (!code || code === "ENOSPC") throw error;
        if (isMissing(error)) pass.isAgain = true;
        else if (code !== "EEXIST") pass.unwritable.set(path, "unreadable");
        if (code !== "EEXIST") return undefined;
      }
      const stats = await lstat(absolute).catch(() => undefined);
      if (!stats?.isDirectory()) {
        if (stats) pass.unwritable.set(path, "unsupported");
        else pass.isAgain = true;
        return undefined;
      }
      if (!directories.has(place)) {
        directories.set(place, absolute);
        names.add(place);
        pass.folded.get(folder)?.set(foldCase(place), place);
      }
    }
    return absolute;
  }

  private async fetch<T extends Wanted>(
    items: T[],
    onReady: (item: T, staged: string) => Promise<void>,
  ): Promise<void> {
    if (items.length === 0) return;
    await this.transfer.download(items, onReady, (item) => {
      this.damaged.add(item.path);
    });
  }

  private async stageCopy(
    absolute: string,
    hash: string,
  ): Promise<string | undefined> {
    const staged = path.join(this.files.staging, `copy-${randomUUID()}`);
    try {
      await copyFile(absolute, staged);
      const { size } = await lstat(staged);
      const whole = createHash("sha256");
      const handle = await open(staged, READ_FLAGS);
      try {
        for (let position = 0; position < size; position += CHUNK_BYTES)
          whole.update(
            (await readFully(
              handle,
              position,
              Math.min(CHUNK_BYTES, size - position),
            )) ?? "",
          );
      } finally {
        await handle.close();
      }
      if (whole.digest("base64url") === hash) return staged;
    } catch (error) {
      if (!errorCode(error) || errorCode(error) === "ENOSPC") throw error;
    }
    await rm(staged, { force: true });
    return undefined;
  }

  private async settleConflict(
    conflict: SyncConflict,
    keep: "this" | "other",
  ): Promise<void> {
    const changed = () =>
      new Error("The file changed in the meantime. Please try again.");
    const walk = await this.walk();
    const folder = this.options.folders.find(
      ({ id }) => id === folderOf(conflict.path),
    );
    if (!folder || folder.isReadOnly || !walk.roots.has(folder.id))
      throw new Error("The folder is not available");
    const main = walk.files.get(conflict.path);
    if (conflict.kind !== "both-changed") {
      const isDeletion =
        (conflict.kind === "deleted-here") === (keep === "this");
      if (!isDeletion || !main) return;
      if (!(await this.files.remove(main.absolute, main.state.stamp)))
        throw changed();
      return;
    }
    const copy = conflict.copyPath && walk.files.get(conflict.copyPath);
    if (!copy) return;
    if (keep === "other" && !walk.directories.has(conflict.path)) {
      await this.files.prepare();
      const staged = path.join(this.files.staging, `copy-${randomUUID()}`);
      await copyFile(copy.absolute, staged);
      const latest = await lstat(copy.absolute, { bigint: true });
      if (latest.mtimeNs.toString() !== copy.state.stamp.split(":")[1])
        throw changed();
      const outcome = await this.files.install({
        staged,
        target:
          main?.absolute ??
          joinPath(path.dirname(copy.absolute), nameOf(conflict.path)),
        expected: main?.state.stamp,
        isExecutable: copy.state.isExecutable,
        mtimeMs: copy.state.mtimeMs,
      });
      if (outcome.kind === "changed") throw changed();
    }
    if (!(await this.files.remove(copy.absolute, copy.state.stamp)))
      throw changed();
  }

  // To the cloud ----------------------------------------------------------

  private async push(
    pass: Pass,
    work: { uploads: Planned[]; retracts: Planned[]; sources: Planned[] },
  ): Promise<PushOutcome> {
    const [free, taken] = splitByPlace(work.uploads, work.retracts);
    const add = ({ path, local, step }: Planned): CommitItem => {
      const version = {
        ...versionOf(local!),
        mtimeMs: local!.state.mtimeMs,
        device: this.options.deviceName,
      };
      return {
        path,
        version,
        upload: {
          path,
          absolute: local!.absolute,
          size: version.size,
          chunks: JSON.parse(version.chunks) as string[],
        },
        after: () => {
          this.store.setBase(path, version);
          if (step.kind === "upload" && step.conflict)
            this.addConflict({ path, kind: step.conflict });
        },
      };
    };
    const items: CommitItem[] = [
      ...this.choiceItems(pass),
      ...this.nameItems(pass),
      ...free.map(add),
      ...work.sources.flatMap((item) => [
        ...this.cloudCopy(pass, item),
        add(item),
      ]),
      ...work.retracts.map(({ path }) => ({
        path,
        version: null,
        after: () => this.store.setBase(path, null),
      })),
      ...taken.map(add),
    ];

    let start = 0;
    while (start < items.length) {
      this.assertOpen();
      const group: CommitItem[] = [];
      let bytes = 0;
      while (start < items.length && group.length < COMMIT_CHANGES) {
        const size = items[start]!.upload?.size ?? 0;
        if (group.length > 0 && bytes + size > COMMIT_BYTES) break;
        bytes += size;
        group.push(items[start++]!);
      }
      const outcome = await this.commit(pass, group).catch(refusalOf);
      if (outcome === "full" || outcome === "needs-plan") {
        // Deleting files is how space is made, so that still goes through,
        // also on a plan that keeps no more.
        const waiting = new Set(
          [...group, ...items.slice(start)].flatMap(({ version }) =>
            version ? [version.hash] : [],
          ),
        );
        const deletions = [...group, ...items.slice(start)].filter(
          ({ path, version }) =>
            !version && !waiting.has(pass.remote.get(path)?.hash ?? ""),
        );
        for (const batch of batchesOf(deletions, COMMIT_CHANGES))
          if ((await this.commit(pass, batch)) !== "done") break;
        return outcome;
      }
      if (outcome === "behind") return "behind";
    }
    return "done";
  }

  private async commit(pass: Pass, group: CommitItem[]): Promise<PushOutcome> {
    const { service, cipher, workspaceId } = this.options;
    const uploads = group.flatMap(({ upload }) => (upload ? [upload] : []));
    const changed = await this.transfer.upload(uploads);
    const ready = group.filter(({ path }) => !changed.has(path));
    if (changed.size > 0) pass.isAgain = true;
    if (ready.length === 0) return "done";

    const keys = new Map<string, string>();
    const changes: FileChange[] = [];
    await forEachLimited(ready, 32, async ({ path, version }) => {
      const key =
        pass.remote.get(path)?.key ?? (await cipher.fileKey(workspaceId, path));
      keys.set(path, key);
      if (!version) {
        changes.push({ key, file: null });
        return;
      }
      const meta: StoredMeta = {
        path,
        size: version.size,
        mtimeMs: version.mtimeMs,
        hash: version.hash,
        ...(version.isExecutable ? { isExecutable: true } : {}),
        ...(version.onlyOn === undefined ? {} : { onlyOn: version.onlyOn }),
        ...(version.device === undefined ? {} : { device: version.device }),
      };
      const sealed = await cipher.seal(
        `workspace/${workspaceId}/file/${key}`,
        Buffer.from(JSON.stringify(meta)),
      );
      changes.push({
        key,
        file: {
          key,
          meta: sealed,
          chunks: JSON.parse(version.chunks) as string[],
        },
      });
    });

    let lost = 0;
    let behind = 0;
    while (lost < 3) {
      this.assertOpen();
      await this.checkpoint("before-commit");
      const result = await service.commit(
        workspaceId,
        this.store.head,
        changes,
      );
      await this.checkpoint("committed");
      if (result.kind === "full") return "full";
      if (result.kind === "behind") {
        // After a change to a conversation the plan still holds. Scanning
        // again each time would never catch up with a busy one.
        if (++behind > MOST_BEHIND || (await this.pull())) return "behind";
        continue;
      }
      if (result.kind === "missing-chunks") {
        const late = await this.transfer.upload(uploads, result.chunks);
        if (late.size > 0) {
          pass.isAgain = true;
          return "done";
        }
        lost++;
        continue;
      }
      this.store.transaction(() => {
        for (const { path, version, after } of ready) {
          const key = keys.get(path)!;
          if (version) this.store.setRemote(path, { ...version, key });
          else this.store.removeRemote(key);
          after?.();
        }
        this.store.head = result.head;
      });
      for (const { path } of ready)
        if (!path.startsWith(`${PRIVATE_ROOT}/`)) this.fileDone();
      return "done";
    }
    throw new SyncError("unavailable", "The service keeps losing content");
  }

  private choiceItems(pass: Pass): CommitItem[] {
    return this.store.dirtyChoices().flatMap((dirty) => {
      const path = `${CHOICE_PREFIX}${dirty.path}`;
      const after = () => this.store.removeDirtyChoice(dirty);
      const known = pass.remote.get(path);
      if (known ? !isLater(dirty, known) : !dirty.choice) {
        after();
        return [];
      }
      return [
        {
          path,
          after,
          version: dirty.choice
            ? {
                hash: dirty.choice,
                size: 0,
                mtimeMs: dirty.changedAt,
                isExecutable: false,
                chunks: "[]",
              }
            : null,
        },
      ];
    });
  }

  /** Tells the other devices what exists here without being uploaded. */
  private nameItems(pass: Pass): CommitItem[] {
    const { walk } = pass.scan;
    const own = `${ONLY_PREFIX}${this.options.deviceId}/`;
    const names = [...walk.skipped.values()]
      .filter(({ reason }) => NAMED_ELSEWHERE.has(reason))
      .sort((a, b) => (a.path < b.path ? -1 : 1))
      .slice(0, MOST_NAMES_ONLY);
    const items: CommitItem[] = [];
    const current = new Set<string>();
    for (const entry of names) {
      const path = `${own}${entry.path}`;
      const hash = entry.isDirectory ? "directory" : "file";
      current.add(path);
      const known = pass.remote.get(path);
      if (known?.hash === hash && known.onlyOn === this.options.deviceName)
        continue;
      items.push({
        path,
        version: {
          hash,
          size: entry.bytes,
          mtimeMs: 0,
          isExecutable: false,
          chunks: "[]",
          onlyOn: this.options.deviceName,
        },
      });
    }
    for (const path of pass.remote.keys()) {
      if (!path.startsWith(own) || current.has(path)) continue;
      const place = path.slice(own.length);
      if (walk.roots.has(folderOf(place)) && !isCovered(place, walk.unknown))
        items.push({ path, version: null });
    }
    return items;
  }

  /**
   * Nothing is written into a read-only folder, so the version it replaces in
   * the cloud gets its copy there. Its content is already stored.
   */
  private cloudCopy(
    pass: Pass,
    { path, local, remote }: Planned,
  ): CommitItem[] {
    if (local!.hash === remote!.hash) return [];
    for (let attempt = 1; ; attempt++) {
      const copyPath = copyPathFor(
        path,
        remote!.device ?? "",
        this.now(),
        attempt,
      );
      const known = pass.remote.get(copyPath);
      if (known?.hash === remote!.hash) return [];
      if (known || pass.scan.walk.names.has(copyPath)) continue;
      const { key: _key, ...version } = remote!;
      return [{ path: copyPath, version }];
    }
  }

  // Small things ----------------------------------------------------------

  private currentChoices(
    remote: ReadonlyMap<string, RemoteVersion>,
  ): Map<string, SyncChoice> {
    const choices = new Map<string, SyncChoice>();
    for (const [path, version] of remote)
      if (
        path.startsWith(CHOICE_PREFIX) &&
        (version.hash === "always" || version.hash === "never")
      )
        choices.set(path.slice(CHOICE_PREFIX.length), version.hash);
    for (const dirty of this.store.dirtyChoices()) {
      const known = remote.get(`${CHOICE_PREFIX}${dirty.path}`);
      if (known && !isLater(dirty, known)) continue;
      if (dirty.choice) choices.set(dirty.path, dirty.choice);
      else choices.delete(dirty.path);
    }
    return choices;
  }

  private hasExecutableBit(folder: string): boolean {
    return (
      this.platform !== "win32" &&
      this.store.value(`plain:${folder}`) === undefined
    );
  }

  private addConflict(
    conflict: Pick<SyncConflict, "path" | "kind"> & {
      copyPath?: string;
      otherDevice?: string | undefined;
    },
  ): void {
    const { path, kind, copyPath, otherDevice } = conflict;
    this.store.addConflict({
      id: randomUUID(),
      path,
      kind,
      createdAt: this.now(),
      ...(copyPath ? { copyPath } : {}),
      ...(otherDevice ? { otherDevice } : {}),
    });
  }

  private async measured(
    entries: SkippedEntry[],
    onMeasured?: (entry: SkippedEntry) => void,
  ): Promise<SkippedEntry[]> {
    const roots = new Map(
      this.options.folders.map((folder) => [folder.id, folder.path]),
    );
    const result = [...entries].sort((a, b) => (a.path < b.path ? -1 : 1));
    await forEachLimited(result.entries(), 4, async ([index, entry]) => {
      if (entry.files >= 0) return;
      const root = roots.get(folderOf(entry.path));
      const size = root
        ? await measureFolder(
            path.join(root, ...entry.path.split("/").slice(1)),
          )
        : { files: 0, bytes: 0 };
      this.assertOpen();
      result[index] = { ...entry, ...size };
      onMeasured?.(result[index]!);
    });
    return result;
  }

  private fileDone(): void {
    this.report(
      {
        filesDone: Math.min(
          this.current.filesDone + 1,
          this.current.filesTotal,
        ),
      },
      true,
    );
  }

  private report(
    change: Partial<WorkspaceSyncStatus>,
    isProgress = false,
  ): void {
    const next = { ...this.current, ...change };
    if (next.message === undefined) delete next.message;
    if (next.phase !== this.current.phase && !("message" in change))
      delete next.message;
    this.current = next;
    const time = Date.now();
    if (isProgress && time - this.lastEmitted < PROGRESS_MS) return;
    this.lastEmitted = time;
    this.options.onStatus(next);
  }

  private enqueue(work: () => Promise<void>): Promise<void> {
    const result = this.queue.then(() => {
      this.assertOpen();
      return work();
    });
    this.queue = result.catch(() => {});
    return result.catch((error: unknown) => {
      if (!(error instanceof ClosedError)) throw error;
    });
  }

  private assertOpen(): void {
    if (this.isClosing) throw new ClosedError("Sync has stopped");
  }

  private async checkpoint(name: string): Promise<void> {
    await this.hooks.checkpoint?.(name);
  }
}

/** Splits off the items whose place is only free after the removals. */
function splitByPlace(
  items: Planned[],
  removals: Planned[],
): [free: Planned[], taken: Planned[]] {
  if (removals.length === 0) return [items, []];
  const files = new Set<string>();
  const parents = new Set<string>();
  const spelledParents = new Set<string>();
  for (const { path } of removals) {
    const folded = foldCase(path);
    files.add(folded);
    for (const ancestor of ancestorsOf(folded)) parents.add(ancestor);
    for (const ancestor of ancestorsOf(path)) spelledParents.add(ancestor);
  }
  const free: Planned[] = [];
  const taken: Planned[] = [];
  for (const item of items) {
    const folded = foldCase(item.path);
    const isTaken =
      parents.has(folded) ||
      isCovered(folded, files) ||
      // A folder whose name only changed its letter case.
      [...ancestorsOf(item.path)].some(
        (ancestor) =>
          !spelledParents.has(ancestor) && parents.has(foldCase(ancestor)),
      );
    (isTaken ? taken : free).push(item);
  }
  return [free, taken];
}

function parseMeta(
  content: Uint8Array,
  chunks: string[],
): StoredMeta | undefined {
  let meta: Partial<StoredMeta>;
  try {
    meta = JSON.parse(Buffer.from(content).toString("utf8")) as StoredMeta;
  } catch {
    return undefined;
  }
  const isText = (value: unknown) =>
    value === undefined || (typeof value === "string" && value.length <= 1_000);
  if (
    typeof meta !== "object" ||
    meta === null ||
    typeof meta.path !== "string" ||
    !isSafePath(meta.path) ||
    typeof meta.hash !== "string" ||
    !/^[\w-]{1,128}$/.test(meta.hash) ||
    !Number.isSafeInteger(meta.size) ||
    meta.size! < 0 ||
    !Number.isFinite(meta.mtimeMs) ||
    !isText(meta.device) ||
    !isText(meta.onlyOn)
  )
    return undefined;
  if (
    folderOf(meta.path) !== PRIVATE_ROOT &&
    chunks.length !== Math.ceil(meta.size! / CHUNK_BYTES)
  )
    return undefined;
  return meta as StoredMeta;
}

function versionOf(file: LocalFile): Version {
  return {
    hash: file.hash,
    size: file.state.size,
    isExecutable: file.state.isExecutable,
    chunks: file.chunks,
  };
}

function wantedOf(path: string, version: Version): Wanted {
  return {
    path,
    hash: version.hash,
    size: version.size,
    chunks: JSON.parse(version.chunks) as string[],
  };
}

function mergeExecutable(
  base: Version | undefined,
  local: Version,
  remote: Version,
): boolean {
  if (!base) return local.isExecutable || remote.isExecutable;
  return local.isExecutable === base.isExecutable
    ? remote.isExecutable
    : local.isExecutable;
}

function isLater(
  dirty: { changedAt: number; choice: string | null },
  known: RemoteVersion,
): boolean {
  return dirty.choice !== known.hash && dirty.changedAt >= known.mtimeMs;
}

/** A refusal to keep more, which still lets files be removed. */
function refusalOf(error: unknown): "full" | "needs-plan" {
  if (error instanceof SyncError) {
    if (error.reason === "needs-plan") return "needs-plan";
    // Uploads say so with an error, commits with their answer.
    if (error.message === "storage_full") return "full";
  }
  throw error;
}

function describeFailure(error: unknown): Partial<WorkspaceSyncStatus> {
  if (error instanceof ClosedError) return { phase: "idle" };
  if (error instanceof LockedError) return { phase: "locked" };
  if (error instanceof SyncError)
    return error.reason === "offline" || error.reason === "unavailable"
      ? { phase: "offline" }
      : { phase: "error", message: error.reason };
  if (errorCode(error) === "ENOSPC")
    return { phase: "error", message: "disk-full" satisfies SyncMessage };
  return {
    phase: "error",
    message: error instanceof Error ? error.message : String(error),
  };
}

function isExpected(error: unknown): boolean {
  return (
    error instanceof ClosedError ||
    error instanceof LockedError ||
    error instanceof SyncError ||
    errorCode(error) !== undefined
  );
}

async function readWhole(absolute: string, size: number): Promise<Buffer> {
  const handle = await open(absolute, READ_FLAGS);
  try {
    return (await readFully(handle, 0, size)) ?? Buffer.alloc(0);
  } finally {
    await handle.close();
  }
}

async function exists(absolute: string): Promise<boolean> {
  return lstat(absolute).then(
    () => true,
    () => false,
  );
}

function contains(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return (
    relative === "" ||
    (relative !== ".." &&
      !relative.startsWith(`..${path.sep}`) &&
      !path.isAbsolute(relative))
  );
}

function joinPath(directory: string, name: string): string {
  return path.join(directory, name);
}

/** A second name in Pine's own folder, next to a staged file. */
function besideStaged(staged: string): string {
  return `${staged}.new`;
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
