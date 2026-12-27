import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { compareVersions, isValidVersion } from "../shared/semver";
import type {
  PineUpdateEvent,
  PineUpdateState,
  PineVersionNotes,
  UpdateProgress,
} from "../shared/updates";
import type { AppUpdater } from "./appUpdater";
import { DownloadConnectionError } from "./updateDownload";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const CHECK_INTERVAL_MS = HOUR;
/** Coming back to Pine checks again, but not each time windows are switched. */
const FOCUS_CHECK_INTERVAL_MS = 5 * MINUTE;
/** After a check or a download that lost its connection; the last repeats. */
const CONNECTION_RETRY_MS = [1, 5, 15, 30, 60].map((min) => min * MINUTE);
/** After any other failure: each attempt may download all of Pine again. */
const FAILURE_RETRY_MS = [2 * HOUR, 6 * HOUR, 24 * HOUR];
/** Enough for a smooth ring; every chunk would keep the windows busy. */
const PROGRESS_INTERVAL_MS = 100;

/** Kept on this computer, for all its users. */
interface SavedUpdateState {
  automatic: boolean;
  /** Notes of the version last downloaded, to show once it runs. */
  notes?: PineVersionNotes;
  /** The version whose notes need no showing any more. */
  seenVersion?: string;
}

export interface UpdateServiceOptions {
  currentVersion: string;
  emit: (event: PineUpdateEvent) => void;
  /** Where the setting and the notes to show after an update are kept. */
  file: string;
  /** A newer version was found. */
  onAvailable?: () => void;
  updater: Pick<AppUpdater, "check" | "download" | "notesSince"> & {
    install: () => unknown;
  };
}

function nth(delays: readonly number[], failures: number): number {
  return delays[Math.min(failures, delays.length) - 1];
}

/**
 * Keeps Pine up to date in the background: checks at the start, every hour and
 * whenever the user or the network comes back, downloads what it finds and
 * tries again when that fails. Restarting into the update is left to the user;
 * quitting installs it too. The new version then shows what changed.
 */
export class UpdateService {
  private checkFailures = 0;
  private downloadFailures = 0;
  private failedVersion: string | undefined;
  private lastCheckAt = 0;
  /** Whether the last download failed for want of a connection. */
  private lostConnection = false;
  /** When a download that failed may start by itself again. */
  private retryAt = 0;
  private lastProgressAt = 0;
  private nextCheck: NodeJS.Timeout | undefined;
  private pendingCheck: Promise<void> | undefined;
  private saved: SavedUpdateState = { automatic: true };
  private saving: Promise<void> = Promise.resolve();
  private current: PineUpdateState = { automatic: true, phase: "idle" };

  constructor(private readonly options: UpdateServiceOptions) {}

  state(): PineUpdateState {
    return this.current;
  }

  async start(): Promise<void> {
    await this.load();
    await this.check().catch(() => undefined);
  }

  stop(): void {
    clearTimeout(this.nextCheck);
  }

  /** The computer woke up; timers may have slept with it. */
  wake(): void {
    void this.check().catch(() => undefined);
  }

  /** The user came back to one of Pine's windows. */
  focus(): void {
    if (Date.now() - this.lastCheckAt >= FOCUS_CHECK_INTERVAL_MS) this.wake();
  }

  /** The network is back: what failed without it need not wait its turn. */
  online(): void {
    if (this.lostConnection) this.retryAt = 0;
    this.wake();
  }

  /**
   * Looks for a newer version and, unless that is turned off, downloads it.
   * `asked` is a check by the user, which does not wait for a retry's turn.
   */
  async check({ asked = false } = {}): Promise<void> {
    // An update on its way keeps its version.
    if (this.isBusy()) return;
    this.pendingCheck ??= this.runCheck().finally(() => {
      this.pendingCheck = undefined;
    });
    await this.pendingCheck;
    if (asked) this.downloadIfWanted(true);
  }

  async download(): Promise<void> {
    await this.pendingCheck?.catch(() => undefined);
    const { update } = this.current;
    if (this.isBusy() || this.current.phase === "ready" || !update) return;
    clearTimeout(this.nextCheck);
    this.set({ failure: undefined, phase: "downloading", progress: undefined });
    try {
      await this.options.updater.download();
      this.downloadFailures = 0;
      this.lostConnection = false;
      this.retryAt = 0;
      const { changelog, changelogs, releases, version } = update;
      this.save({ notes: { changelog, changelogs, releases, version } });
      this.set({ phase: "ready" });
      this.planCheck(CHECK_INTERVAL_MS);
    } catch (error) {
      console.error("Downloading the update failed.", error);
      if (this.failedVersion !== update.version) this.downloadFailures = 0;
      this.failedVersion = update.version;
      this.downloadFailures += 1;
      this.lostConnection = error instanceof DownloadConnectionError;
      const delay = nth(
        this.lostConnection ? CONNECTION_RETRY_MS : FAILURE_RETRY_MS,
        this.downloadFailures,
      );
      this.retryAt = Date.now() + delay;
      this.set({
        failure: { message: messageOf(error), step: "download" },
        phase: "available",
      });
      this.planCheck(
        this.saved.automatic
          ? Math.min(delay, CHECK_INTERVAL_MS)
          : CHECK_INTERVAL_MS,
      );
    }
  }

  async install(): Promise<void> {
    if (this.current.phase !== "ready") return;
    this.set({ failure: undefined, phase: "installing" });
    try {
      await this.options.updater.install();
    } catch (error) {
      this.set({
        failure: { message: messageOf(error), step: "install" },
        phase: "ready",
      });
      throw error;
    }
  }

  setAutomatic(automatic: boolean): void {
    this.save({ automatic });
    this.set({ automatic });
    this.downloadIfWanted(true);
  }

  /** The user has seen what the running version brought. */
  dismissNotes(): void {
    if (!this.current.updatedNotes) return;
    this.set({ updatedNotes: undefined });
    this.save({ notes: undefined, seenVersion: this.options.currentVersion });
  }

  onProgress(progress: UpdateProgress): void {
    this.current = { ...this.current, progress };
    const now = Date.now();
    if (
      progress.percent < 100 &&
      now - this.lastProgressAt < PROGRESS_INTERVAL_MS
    )
      return;
    this.lastProgressAt = now;
    this.options.emit({ progress, type: "progress" });
  }

  private isBusy(): boolean {
    return ["downloading", "installing"].includes(this.current.phase);
  }

  private async runCheck(): Promise<void> {
    clearTimeout(this.nextCheck);
    this.lastCheckAt = Date.now();
    try {
      const result = await this.options.updater.check();
      this.checkFailures = 0;
      // Restarting into the update may have begun meanwhile.
      if (this.isBusy()) return;
      this.planCheck(CHECK_INTERVAL_MS);
      if (result.status !== "available") {
        this.set({
          failure: undefined,
          phase: "idle",
          progress: undefined,
          update: undefined,
        });
      } else {
        const isNew = result.update.version !== this.current.update?.version;
        this.set({
          update: result.update,
          ...(isNew
            ? { failure: undefined, phase: "available", progress: undefined }
            : {}),
        });
        this.options.onAvailable?.();
      }
    } catch (error) {
      // The last known version stays on offer.
      this.checkFailures += 1;
      this.planCheck(nth(CONNECTION_RETRY_MS, this.checkFailures));
      throw error;
    }
    void this.findUpdatedNotes();
    this.downloadIfWanted(false);
  }

  private downloadIfWanted(now: boolean): void {
    const { phase, update } = this.current;
    if (!this.saved.automatic || phase !== "available" || !update) return;
    if (
      now ||
      update.version !== this.failedVersion ||
      Date.now() >= this.retryAt
    )
      void this.download();
  }

  private planCheck(delay: number): void {
    clearTimeout(this.nextCheck);
    this.nextCheck = setTimeout(() => this.wake(), delay);
    this.nextCheck.unref();
  }

  private async load(): Promise<void> {
    const { currentVersion, file } = this.options;
    try {
      const value = JSON.parse(
        await readFile(file, "utf8"),
      ) as Partial<SavedUpdateState> | null;
      this.saved = {
        automatic: value?.automatic !== false,
        ...(typeof value?.seenVersion === "string" &&
        isValidVersion(value.seenVersion)
          ? { seenVersion: value.seenVersion }
          : {}),
        ...(typeof value?.notes?.version === "string" &&
        typeof value.notes.changelog === "string"
          ? { notes: value.notes }
          : {}),
      };
    } catch {
      // The first start, or a damaged file: the defaults stand.
    }
    const { automatic, notes, seenVersion } = this.saved;
    this.set({ automatic });
    if (!seenVersion || compareVersions(currentVersion, seenVersion) <= 0) {
      // A new installation has nothing to compare with, and neither has an
      // update from a version that did not keep this file.
      if (seenVersion !== currentVersion)
        this.save({ seenVersion: currentVersion });
    } else if (notes?.version === currentVersion) {
      this.set({ updatedNotes: notes });
    }
  }

  /** Updated in some other way, such as by hand: the notes come from online. */
  private async findUpdatedNotes(): Promise<void> {
    const { currentVersion, updater } = this.options;
    const { seenVersion } = this.saved;
    if (
      this.current.updatedNotes ||
      !seenVersion ||
      compareVersions(currentVersion, seenVersion) <= 0
    )
      return;
    try {
      const releases = await updater.notesSince(seenVersion);
      if (releases.length === 0) this.save({ seenVersion: currentVersion });
      else
        this.set({
          updatedNotes: { changelog: "", releases, version: currentVersion },
        });
    } catch {
      // The next check tries again.
    }
  }

  private set(change: Partial<PineUpdateState>): void {
    this.current = { ...this.current, ...change };
    this.options.emit({ state: this.current, type: "state" });
  }

  private save(change: Partial<SavedUpdateState>): void {
    this.saved = { ...this.saved, ...change };
    const content = JSON.stringify(this.saved);
    const { file } = this.options;
    this.saving = this.saving
      .then(async () => {
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(`${file}.tmp`, content);
        await rename(`${file}.tmp`, file);
      })
      .catch((error: unknown) =>
        console.error("Could not save the update settings.", error),
      );
  }

  /** Resolves once everything is on disk. */
  settled(): Promise<void> {
    return this.saving;
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
