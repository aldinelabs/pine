import { stat } from "node:fs/promises";
import path from "node:path";
import { SyncError } from "@pine/account-sync";
import type { SyncConflict } from "@pine/workspace-sync";
import type { ProjectSyncStatus } from "../../shared/accountSync";
import { isSyncProblem, type SyncProblem } from "../../shared/accountSyncApi";
import { CAN_WATCH_TREES } from "./folderWatch";
import type { ProjectSync } from "./ports";

/** Several saves in a row become one round. */
const SETTLE_MS = 3_000;
/** A round without any sign of a change, for signs that got lost. */
const ROUTINE_MS = CAN_WATCH_TREES ? 10 * 60_000 : 60_000;
/** The agent counts as writing until its files rest this long. */
const QUIET_MS = 30_000;
const BUSY_RETRY_MS = 5_000;
/** Work that never rests does not hold sync up for longer than this. */
const MOST_WAIT_MS = 10 * 60_000;
const FIRST_RETRY_MS = 30_000;
const MOST_RETRY_MS = 10 * 60_000;

export interface SyncedFolder {
  id: string;
  path: string;
  isReadOnly?: boolean;
}

export interface ProjectRunnerOptions {
  projectId: string;
  workspaceId: string;
  folders: SyncedFolder[];
  sync: ProjectSync;
  /** Whether the agent works in the project now. */
  isBusy(): boolean;
  watch(paths: readonly string[], onChange: () => void): () => void;
  onStatus(): void;
  /** A round went through, so the space used may have changed. */
  onRound(): void;
  now?(): number;
}

/** Where a workspace path is on this device; undefined if it leaves its folder. */
export function pathOnDevice(
  folders: readonly SyncedFolder[],
  workspacePath: string,
): string | undefined {
  const slash = workspacePath.indexOf("/");
  const folder = folders.find(({ id }) => id === workspacePath.slice(0, slash));
  if (slash < 0 || !folder) return undefined;
  const resolved = path.resolve(folder.path, workspacePath.slice(slash + 1));
  const relative = path.relative(folder.path, resolved);
  return relative === "" ||
    relative === ".." ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
    ? undefined
    : resolved;
}

const exists = (filePath: string) =>
  stat(filePath).then(
    () => true,
    (error: NodeJS.ErrnoException) => error.code !== "ENOENT",
  );

/** Decides when one project's rounds run, and what its status is. */
export class ProjectRunner {
  readonly sync: ProjectSync;
  private override: Partial<ProjectSyncStatus> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private dueAt = Infinity;
  private round: Promise<void> | undefined;
  private isAskedAgain = false;
  private changedAt = 0;
  private waitingSince: number | undefined;
  private failures = 0;
  private hasClosed = false;
  private hasTried = false;
  private stopWatching: () => void;

  constructor(readonly options: ProjectRunnerOptions) {
    this.sync = options.sync;
    this.stopWatching = options.watch(
      options.folders.map((folder) => folder.path),
      () => {
        // Pine's own writes during a round are found to be the same.
        this.changedAt = this.now();
        this.request(SETTLE_MS);
      },
    );
  }

  get isClosed(): boolean {
    return this.hasClosed;
  }

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }

  status(): ProjectSyncStatus {
    const own = this.sync.status();
    const status = {
      ...own,
      projectId: this.options.projectId,
      workspaceId: this.options.workspaceId,
      ...this.override,
    };
    // The engine's own words for what the person has to see to.
    if (status.phase === "paused") {
      status.phase = "error";
      status.message = "many-deletions";
    } else if (status.message === "folder-unavailable") {
      status.phase = "error";
      status.message = "folder-missing";
    } else if (status.phase === "error" && !isSyncProblem(status.message))
      status.message = "failed";
    return status;
  }

  /** Asks for a round, no later than `delay` from now. */
  request(delay = 0): void {
    if (this.isClosed) return;
    if (this.round) {
      this.isAskedAgain = true;
      return;
    }
    const dueAt = this.now() + delay;
    if (this.timer && dueAt >= this.dueAt) return;
    clearTimeout(this.timer);
    this.dueAt = dueAt;
    this.timer = setTimeout(() => void this.run(), delay);
    this.timer.unref?.();
  }

  /**
   * Runs a round now, after the one under way. `isForced` does not wait for
   * the agent to rest.
   */
  async runNow(isForced = false): Promise<void> {
    await this.round;
    await this.run(isForced);
  }

  /** Waits for the first round since Pine started, however it ends. */
  async tried(): Promise<void> {
    while (!this.hasTried && !this.isClosed)
      await (this.round ?? this.run(true));
  }

  get isRunning(): boolean {
    return this.round !== undefined;
  }

  /** What a round finds. Why it stopped for good outlasts one under way. */
  private setOverride(override: Partial<ProjectSyncStatus> | undefined): void {
    if (this.isClosed) return;
    this.override = override;
    this.options.onStatus();
  }

  private run(isForced = false): Promise<void> {
    if (this.isClosed) return Promise.resolve();
    clearTimeout(this.timer);
    this.timer = undefined;
    this.dueAt = Infinity;
    this.round ??= this.attempt(isForced).finally(() => {
      this.round = undefined;
      // Not when it only waited for the agent to rest.
      this.hasTried ||= this.waitingSince === undefined;
      const next = this.nextDelay;
      const isAskedAgain = this.isAskedAgain;
      this.isAskedAgain = false;
      this.request(isAskedAgain ? Math.min(next, SETTLE_MS) : next);
    });
    return this.round;
  }

  private nextDelay = ROUTINE_MS;

  private async attempt(isForced: boolean): Promise<void> {
    const now = this.now();
    this.nextDelay = ROUTINE_MS;
    const mayBeWriting = !CAN_WATCH_TREES || now - this.changedAt < QUIET_MS;
    if (!isForced && mayBeWriting && this.options.isBusy()) {
      this.waitingSince ??= now;
      if (now - this.waitingSince < MOST_WAIT_MS) {
        this.nextDelay = BUSY_RETRY_MS;
        this.setOverride({ phase: "waiting" });
        return;
      }
    }
    this.waitingSince = undefined;
    for (const folder of this.options.folders)
      if (!(await exists(folder.path))) {
        this.nextDelay = 60_000;
        this.setOverride({ phase: "error", message: "folder-missing" });
        return;
      }
    if (this.override) this.setOverride(undefined);
    try {
      await this.settleMerged();
      await this.sync.sync();
      this.options.onRound();
      // A round that could not finish says so here instead of throwing.
      const { phase } = this.sync.status();
      if (phase === "error" || phase === "offline") this.retryLater();
      else {
        this.failures = 0;
        if (phase === "waiting") this.nextDelay = FIRST_RETRY_MS;
      }
    } catch (error) {
      this.retryLater();
      const reason = error instanceof SyncError ? error.reason : undefined;
      this.setOverride(
        reason === "offline" ||
          reason === "unavailable" ||
          reason === "signed-out"
          ? { phase: "offline" }
          : { phase: "error", message: "failed" },
      );
    }
    this.options.onStatus();
  }

  private retryLater(): void {
    this.nextDelay = Math.min(
      FIRST_RETRY_MS * 2 ** this.failures,
      MOST_RETRY_MS,
    );
    this.failures += 1;
  }

  /**
   * A copy of the other version that is gone was merged by the agent or by
   * hand: the file as it is now settles the conflict.
   */
  private async settleMerged(): Promise<void> {
    if (this.sync.status().conflicts === 0 || this.options.isBusy()) return;
    for (const conflict of await this.sync.conflicts()) {
      const copy = this.copyOf(conflict);
      const file = pathOnDevice(this.options.folders, conflict.path);
      if (copy && file && !(await exists(copy)) && (await exists(file)))
        await this.sync.resolve(conflict.id, "this");
    }
  }

  copyOf(conflict: SyncConflict): string | undefined {
    return conflict.copyPath
      ? pathOnDevice(this.options.folders, conflict.copyPath)
      : undefined;
  }

  /** Stops with a problem only the person can solve. */
  async fail(problem: SyncProblem): Promise<void> {
    this.override = { phase: "error", message: problem };
    this.options.onStatus();
    await this.close();
  }

  async close(): Promise<void> {
    if (this.isClosed) return;
    this.hasClosed = true;
    clearTimeout(this.timer);
    this.stopWatching();
    await this.sync.close();
    await this.round;
  }
}
