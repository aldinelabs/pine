import { randomUUID } from "node:crypto";
import { mkdir, readdir, realpath, rm } from "node:fs/promises";
import path from "node:path";
import {
  SESSIONS_FOLDER,
  SyncError,
  successorWorkspaceId,
  type AccountCipher,
  type CloudWorkspace,
  type StorageUsage,
  type SyncEvent,
  type SyncService,
  type WorkspaceInfo,
} from "@pine/account-sync";
import type { UploadSummary, WorkspaceSyncStatus } from "@pine/workspace-sync";
import { z } from "zod";
import type {
  AccountSyncStatus,
  ProjectSyncStatus,
  UntrustedKeyReason,
} from "../../shared/accountSync";
import {
  isSyncProblem,
  type AddCloudWorkspaceRequest,
  type CloudWorkspaceView,
  type ProjectSyncFiles,
  type ProjectSyncProblem,
  type ProjectSyncResult,
  type RemoveSyncDeviceRequest,
  type ResolveSyncConflictRequest,
  type SetSettingsSyncRequest,
  type SetSettingsSyncResult,
  type StartWorkspaceSyncRequest,
  type SyncPasskeyPurpose,
  type SyncPrivacy,
  type SyncProblem,
  type SyncRequestProblem,
  type SyncResult,
} from "../../shared/accountSyncApi";
import { CLOUD_MESSAGE_PROBLEMS, PINE_CLOUD_ID } from "../../shared/pineCloud";
import type { SyncChoice, SyncScope } from "../../shared/accountSync";
import {
  isTemporaryWorkspace,
  PROJECT_ICONS,
  type PineProject,
  type ProjectIcon,
  type ProjectMutationInput,
} from "../../shared/projects";
import { syncIndicator } from "./indicator";
import {
  UntrustedKeyError,
  type OpenedKey,
  type ProjectSync,
  type SyncParts,
} from "./ports";
import {
  pathOnDevice,
  ProjectRunner,
  type SyncedFolder,
} from "./projectRunner";
import {
  CloudFullError,
  findUnfinished,
  moveWorkspace,
  rekeySettings,
  unfinishedSuccessors,
} from "./rekey";
import { SettingsSync } from "./settingsSync";
import type { SettingsSource } from "./settingsSource";
import { emptySyncState, SyncStateStore } from "./syncState";

/** A change here is sent once it has rested this long. */
const SETTINGS_SETTLE_MS = 1_500;
/** News that got lost while the connection was down is found this way. */
const ROUTINE_MS = 5 * 60_000;
const RECONNECT_MS = 60_000;
/** Another device that replaces the key gets this long between two steps. */
const TAKE_OVER_MS = 10 * 60_000;
const TAKE_OVER_CHECK_MS = 60_000;
/** Shorter work is not worth a line in the sidebar. */
const BUSY_NOTICE_MS = 2_000;
const PUBLISH_MS = 250;
const UNLOCK_POLL_MS = 3_000;
const USAGE_MS = 60_000;
/** Settings may fail this often in a row before Pine says so. */
const QUIET_FAILURES = 3;
/** A message waits no longer than this for the first round after a start. */
const FIRST_ROUND_MS = 30_000;
const DOWNLOAD_ATTEMPTS = 4;
const DOWNLOAD_RETRY_MS = 2_000;

/** What the cloud says a workspace is, which nothing here may trust. */
const WorkspaceInfoSchema = z.object({
  name: z.string().trim().min(1).max(100),
  // A name of a newer version is kept; anything else counts as none.
  icon: z.string().max(100).optional().catch(undefined),
  folders: z
    .array(z.object({ id: z.uuid(), name: z.string().trim().min(1).max(100) }))
    .min(1)
    .max(100),
});

export interface AccountSyncProjects {
  list(): Promise<PineProject[]>;
  get(id: string): Promise<PineProject>;
  create(input: ProjectMutationInput): Promise<PineProject>;
  setIcon(id: string, icon: ProjectIcon): Promise<void>;
  /** Pine's own data of the project, never in the person's folders. */
  dataRoot(id: string): string;
  /** Tells every interface that there is a new project. */
  changed(): void;
  isBusy(id: string): boolean;
}

export interface AccountSyncOptions {
  parts: SyncParts;
  /** Pine's data folder. */
  directory: string;
  device: { id: string; name: string };
  isSignedIn(): boolean;
  /** What of it the account has; both unless this says otherwise. */
  allows?(): SyncScope;
  source: SettingsSource;
  /** Reports that a setting may have changed here. */
  watchSettings(onChange: () => void): () => void;
  watchFolders(paths: readonly string[], onChange: () => void): () => void;
  /** Opens the account's passkey page, to answer `request` or to add one. */
  /** Gives the address instead where the person's browser has to open it. */
  openPasskeyPage(request?: string): Promise<string | void>;
  projects: AccountSyncProjects;
  onChanged(status: AccountSyncStatus): void;
  onSettingsApplied(ids: string[]): void;
  now?(): number;
  /**
   * Set on the account's machine in the cloud. All workspaces of the account
   * count as being there, settings sync is on by itself, and an archive
   * brings its files back after a stop.
   */
  cloud?: {
    /** Workspaces are put here without asking. */
    projectsDirectory: string;
    firstRoundMs?: number;
    downloadRetryMs?: number;
  };
}

/** The cloud side of a project that syncs, for moving its conversations. */
export interface ProjectWorkspace {
  /** Changes when the account key is replaced. */
  workspaceId: string;
  status: ProjectSyncStatus;
  service: SyncService;
  /** Missing while this device cannot read or write the workspace. */
  cipher?: AccountCipher;
}

/** Conversations are kept in the workspace too, but are nobody's files. */
const isPersonsFile = ({ path: filePath }: { path: string }) =>
  filePath.split("/", 1)[0] !== SESSIONS_FOLDER;

/** `service`, with these two asked for in another way. */
function reachable(
  service: SyncService,
  parts: {
    [Name in "settings" | "workspaces"]: (
      read: SyncService[Name],
    ) => ReturnType<SyncService[Name]>;
  },
): SyncService {
  return new Proxy(service, {
    get(target, name) {
      if (name === "settings")
        return () => parts.settings(() => target.settings());
      if (name === "workspaces")
        return () => parts.workspaces(() => target.workspaces());
      const value: unknown = Reflect.get(target, name, target);
      return typeof value === "function"
        ? (value.bind(target) as unknown)
        : value;
    },
  });
}

/** A message cannot start, as the files it is about did not arrive. */
export class FilesNotHereError extends Error {
  constructor(readonly problem: SyncRequestProblem | SyncProblem) {
    super(
      problem === "locked"
        ? CLOUD_MESSAGE_PROBLEMS.locked
        : CLOUD_MESSAGE_PROBLEMS.files,
    );
  }
}

class SyncProblemError extends Error {
  constructor(readonly problem: SyncRequestProblem) {
    super(problem);
  }
}

function problemOf(error: unknown): SyncRequestProblem {
  if (error instanceof SyncProblemError) return error.problem;
  if (error instanceof CloudFullError) return "full";
  if (error instanceof SyncError) {
    if (
      error.reason === "signed-out" ||
      error.reason === "not-allowed" ||
      error.reason === "needs-plan"
    )
      return error.reason;
    if (error.reason === "offline" || error.reason === "unavailable")
      return "offline";
  }
  return "failed";
}

const isOffline = (error: unknown) => problemOf(error) === "offline";

/** A name from the cloud as a folder name that every system accepts. */
export function safeFolderName(name: string): string {
  const cleaned = name
    .normalize("NFC")

    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[. ]+/, "")
    .replace(/[. ]+$/, "")
    .slice(0, 80)
    .trim();
  return !cleaned || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(cleaned)
    ? `Pine ${cleaned}`.trim()
    : cleaned;
}

/** Makes `<parent>/<name>`, or "<name> 2" when that one is in use. */
async function makeFolder(parent: string, name: string): Promise<string> {
  for (let attempt = 1; attempt < 100; attempt += 1) {
    const folder = path.join(
      parent,
      attempt === 1 ? name : `${name} ${attempt}`,
    );
    try {
      await mkdir(folder);
      return folder;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const entries = await readdir(folder).catch(() => ["in use"]);
      if (entries.length === 0) return folder;
    }
  }
  throw new Error("No free folder name was found.");
}

const foldersOf = (project: PineProject): SyncedFolder[] =>
  project.folders.map(({ id, path: folderPath, access }) => ({
    id,
    path: folderPath,
    ...(access === "read-only" ? { isReadOnly: true } : {}),
  }));

const knownIcon = (icon: string | undefined): ProjectIcon | undefined =>
  PROJECT_ICONS.find((known) => known === icon);

const iconOf = ({ projectIcon }: PineProject): ProjectIcon =>
  projectIcon ?? PROJECT_ICONS[0];

const infoOf = (project: PineProject): WorkspaceInfo => ({
  name: project.name,
  icon: iconOf(project),
  folders: project.folders.map(({ id, name }) => ({ id, name })),
});

/** What tells that a person renamed something; icons are compared apart. */
const describedAs = ({ name, folders }: WorkspaceInfo): string =>
  JSON.stringify({ name, folders });

interface Prepared {
  workspaceId: string;
  folders: SyncedFolder[];
  sync: ProjectSync;
}

/**
 * Everything of an account that Pine keeps the same between devices: the
 * settings and each project that was turned on. Runs in the main process of
 * the desktop app and of the server alike.
 */
export class AccountSync {
  private readonly store: SyncStateStore;
  private key: OpenedKey | undefined;
  private untrusted: UntrustedKeyReason | undefined;
  private usage: StorageUsage | undefined;
  private usageReadAt = 0;
  private settingsSync: SettingsSync | undefined;
  /** The account's settings differ from those here, and none were replaced. */
  private needsSettingsChoice = false;
  private readonly runners = new Map<string, ProjectRunner>();
  /** Previews whose dialog is open, so starting does not scan again. */
  private readonly prepared = new Map<string, Prepared>();
  private stopListening: (() => void) | undefined;
  private stopWatchingSettings: (() => void) | undefined;
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private isAllowed = true;
  private isConnected = false;
  private readonly listeners = new Set<() => void>();
  private isStopped = false;
  private isWorking = 0;
  private busySince: number | undefined;
  private settingsFailures = 0;
  /** The service does not sync settings for this account, which it may later. */
  private isSettingsRefused = false;
  private waitingUnlock: { id: string; code?: string } | undefined;
  private isRefused = false;
  private recoveryCode: string | undefined;
  /** Workspaces that the account's earlier key still seals. */
  private oldWorkspaces: ReadonlySet<string> = new Set();
  /** Sealing content anew. Requests do not wait for it. */
  private moving: Promise<void> | undefined;
  /** Projects whose files a message need not wait for any more. */
  private readonly ready = new Set<string>();
  private readonly downloads = new Map<string, Promise<void>>();
  /** Projects that sync began anew since Pine started; see `makeSync`. */
  private readonly reopened = new Set<string>();
  private wasStopped = false;
  private starting: Promise<void> | undefined;
  /** Work on the account and its key runs one after the other. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly options: AccountSyncOptions) {
    this.store = new SyncStateStore(
      path.join(options.directory, "account-sync.json"),
    );
    this.rekeyService = reachable(options.parts.service, {
      settings: async (read) => {
        if (!this.can("settings")) return { revision: 0, items: {} };
        try {
          return await read();
        } catch (error) {
          if (!this.isRefusal(error)) throw error;
          this.settingsRefused();
          return { revision: 0, items: {} };
        }
      },
      workspaces: async (read) => (this.can("projects") ? read() : []),
    });
  }

  private get service() {
    return this.options.parts.service;
  }
  /**
   * The settings and the projects are switched one by one for an account.
   * They share its key, private mode and the ways to unlock.
   */
  private can(part: keyof SyncScope): boolean {
    return (
      this.options.isSignedIn() &&
      (this.options.allows?.()[part] ?? true) &&
      !(part === "settings" && this.isSettingsRefused)
    );
  }
  private need(part: keyof SyncScope): void {
    if (!this.can(part)) throw new SyncProblemError("not-allowed");
  }
  /**
   * The service for replacing the key. What the account may not use now is
   * as good as empty there. It keeps its earlier key, which is not forgotten
   * then, and moves to the new one once it may be used again.
   */
  private readonly rekeyService: SyncService;
  private get state() {
    return this.store.value;
  }
  private get isLocked(): boolean {
    return Boolean(this.key && !this.key.cipher);
  }
  private get isOn(): boolean {
    return (
      this.options.isSignedIn() &&
      ((this.can("settings") && this.state.settingsEnabled) ||
        (this.can("projects") && Object.keys(this.state.projects).length > 0))
    );
  }

  start(): Promise<void> {
    this.starting ??= (async () => {
      await this.store.load();
      if (this.options.cloud) {
        this.wasStopped = this.state.wasStopped === true;
        delete this.state.wasStopped;
        // Before the first round, so that a crash is told from a stop.
        await this.store.save();
        await this.restoreFolders().catch((error: unknown) =>
          console.error("A project folder could not be made again.", error),
        );
      }
      await this.accountChanged();
    })();
    return this.starting;
  }

  /** Someone signed in or out. */
  accountChanged(): Promise<void> {
    return this.exclusive(async () => {
      await this.disconnect();
      if (this.options.isSignedIn()) await this.connect();
      this.publish();
    });
  }

  async stop(): Promise<void> {
    this.isStopped = true;
    await this.disconnect();
    await this.queue;
    await this.moving;
    if (this.options.cloud && this.starting) {
      await this.starting.catch(() => undefined);
      this.state.wasStopped = true;
      void this.store.save();
    }
    await this.store.settled();
  }

  // ---- Connection -------------------------------------------------------

  private async connect(): Promise<void> {
    if (this.isStopped || this.isConnected) return;
    try {
      const accountId = await this.options.parts.accountId();
      if (this.state.accountId !== accountId) {
        // The folders stay; only what they were synced with is forgotten.
        await this.forgetProjects();
        this.store.value = { ...emptySyncState(), accountId };
        await this.store.save();
      }
      try {
        this.key = await this.trusted(() => this.options.parts.keys.load());
      } catch (error) {
        if (!this.untrusted) throw error;
      }
      this.isAllowed = true;
      this.isConnected = true;
    } catch (error) {
      if (problemOf(error) === "not-allowed") {
        this.isAllowed = false;
        return;
      }
      if (problemOf(error) !== "signed-out")
        this.later("connect", RECONNECT_MS, () => this.accountChanged());
      return;
    }
    await this.follow();
  }

  /** Starts whatever is on, with the key as it is now. */
  private async follow(): Promise<void> {
    if (this.isStopped || !this.isConnected) return;
    await this.makeFirstKey();
    // Another device makes the account's key, which this one then hears of.
    if (this.key || this.untrusted || this.options.cloud)
      this.stopListening ??= this.service.listen(this.onEvent);
    // The service may offer the right key again.
    if (this.untrusted || (this.options.cloud && !this.key?.cipher))
      this.scheduleRoutine();
    const cipher = this.key?.cipher;
    if (!cipher) return;
    if (!this.timers.has("rekey")) this.resumeRekey();
    await this.beginSettings();
    await this.followProjects();
    if (this.isOn || this.options.cloud) {
      this.scheduleRoutine();
      void this.readUsage();
    }
  }

  /**
   * Every key from the service comes through here: one that this device must
   * not use unasked stops everything before anything is sealed with it.
   */
  private async trusted<T>(request: () => Promise<T>): Promise<T> {
    try {
      const result = await request();
      this.untrusted = undefined;
      return result;
    } catch (error) {
      if (!(error instanceof UntrustedKeyError)) throw error;
      this.key = undefined;
      this.untrusted = error.reason;
      this.waitingUnlock = undefined;
      await this.pause();
      await this.follow();
      throw new SyncProblemError("key-untrusted");
    }
  }

  private async disconnect(): Promise<void> {
    this.isConnected = false;
    this.stopListening?.();
    this.stopListening = undefined;
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    this.key = undefined;
    this.untrusted = undefined;
    this.usage = undefined;
    this.waitingUnlock = undefined;
    this.isRefused = false;
    this.recoveryCode = undefined;
    this.settingsFailures = 0;
    this.isSettingsRefused = false;
    this.needsSettingsChoice = false;
    this.oldWorkspaces = new Set();
    await this.pause();
  }

  /** Stops syncing, and keeps what is on. */
  private async pause(): Promise<void> {
    this.stopWatchingSettings?.();
    this.stopWatchingSettings = undefined;
    this.settingsSync = undefined;
    const closing = [...this.runners.values()].map((runner) => runner.close());
    this.runners.clear();
    for (const { sync } of this.prepared.values()) closing.push(sync.close());
    this.prepared.clear();
    await Promise.allSettled(closing);
  }

  private readonly onEvent = (event: SyncEvent): void => {
    switch (event.type) {
      case "settings":
        this.later("settings", 0, () => this.syncSettings());
        return;
      case "workspace":
        for (const runner of this.runners.values())
          if (runner.options.workspaceId === event.id) runner.request();
        return;
      case "workspaces":
        this.later("workspaces", 500, () => this.projectsChanged());
        return;
      case "keys":
        this.later("keys", 0, () => this.reloadKey());
    }
  };

  private scheduleRoutine(): void {
    this.later("routine", ROUTINE_MS, async () => {
      await this.reloadKey();
      if (this.isSettingsRefused) await this.retrySettings();
      await this.syncSettings();
      await this.projectsChanged();
      this.scheduleRoutine();
    });
  }

  private reloadKey(): Promise<void> {
    return this.exclusive(async () => {
      if (!this.isConnected) return;
      try {
        const wasUntrusted = this.untrusted !== undefined;
        const key = await this.trusted(() => this.options.parts.keys.load());
        const isSame =
          !wasUntrusted &&
          key?.state.keyId === this.key?.state.keyId &&
          Boolean(key?.cipher) === Boolean(this.key?.cipher);
        this.key = key;
        if (!isSame) {
          await this.pause();
          await this.follow();
        } else if (key?.cipher) this.resumeRekey();
      } catch (error) {
        if (!isOffline(error) && !this.untrusted)
          console.error("The account key did not load.");
      }
      this.publish();
    });
  }

  private later(name: string, delay: number, run: () => unknown): void {
    if (this.isStopped) return;
    clearTimeout(this.timers.get(name));
    const timer = setTimeout(() => {
      this.timers.delete(name);
      void Promise.resolve(run()).catch(() => undefined);
    }, delay);
    timer.unref?.();
    this.timers.set(name, timer);
  }

  private exclusive<T>(run: () => Promise<T>): Promise<T> {
    const result = this.queue.then(run, run);
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async answer<T extends object>(
    run: () => Promise<T>,
    options: { isAboutTrust?: boolean } = {},
  ): Promise<SyncResult<T>> {
    try {
      if (!this.options.isSignedIn()) throw new SyncProblemError("signed-out");
      const value = await this.exclusive(async () => {
        if (!this.isConnected) await this.connect();
        if (!this.isAllowed) throw new SyncProblemError("not-allowed");
        if (!this.isConnected) throw new SyncProblemError("offline");
        if (this.untrusted && !options.isAboutTrust)
          throw new SyncProblemError("key-untrusted");
        return run();
      });
      return { ok: true, ...value };
    } catch (error) {
      return { ok: false, problem: problemOf(error) };
    } finally {
      this.publish();
    }
  }

  /** The open key; makes the account's first one when there is none. */
  private async cipher(): Promise<AccountCipher> {
    if (!this.key && this.options.cloud) {
      this.key = await this.trusted(() => this.options.parts.keys.load());
      if (!this.key) throw new SyncProblemError("no-key");
      await this.follow();
    }
    if (!this.key) {
      this.key = await this.trusted(() => this.options.parts.keys.create());
      this.stopListening ??= this.service.listen(this.onEvent);
    }
    if (!this.key.cipher) throw new SyncProblemError("locked");
    return this.key.cipher;
  }

  // ---- Status -----------------------------------------------------------

  status(): AccountSyncStatus {
    const isAvailable = this.isAllowed && this.options.isSignedIn();
    const scope = {
      settings: this.can("settings"),
      projects: this.can("projects"),
    };
    const projects = scope.projects
      ? Object.entries(this.state.projects).map(
          ([projectId, { workspaceId, isDownloading }]) => ({
            ...(this.runners.get(projectId)?.status() ?? {
              ...IDLE_STATUS,
              ...this.idleReason(),
              projectId,
              workspaceId,
            }),
            ...(isDownloading ? { isDownloading } : {}),
          }),
        )
      : [];
    const isBusy =
      this.isWorking > 0 ||
      projects.some(({ phase }) => phase === "scanning" || phase === "syncing");
    if (!isBusy) this.busySince = undefined;
    else if (this.busySince === undefined) {
      this.busySince = Date.now();
      this.later("busy", BUSY_NOTICE_MS, () => this.publish());
    }
    return {
      isAvailable,
      ...(this.options.cloud ? { isCloud: true as const } : {}),
      scope,
      settingsEnabled: scope.settings && this.state.settingsEnabled,
      ...(this.state.settingsSyncedAt === undefined
        ? {}
        : { settingsSyncedAt: this.state.settingsSyncedAt }),
      ...(this.needsSettingsChoice
        ? { needsSettingsChoice: true as const }
        : {}),
      ...(this.key ? { keyMode: this.key.state.mode } : {}),
      isLocked: this.isLocked,
      ...(this.untrusted ? { untrustedKey: this.untrusted } : {}),
      ...(this.usage ? { usage: this.usage } : {}),
      projects,
      indicator: isAvailable
        ? syncIndicator({
            isOn: this.isOn,
            isLocked: this.isLocked,
            isUntrusted: this.untrusted !== undefined,
            isBusy:
              this.busySince !== undefined &&
              Date.now() - this.busySince >= BUSY_NOTICE_MS,
            hasSettingsProblem: this.settingsFailures >= QUIET_FAILURES,
            needsSettingsChoice: this.needsSettingsChoice,
            usage: this.usage,
            projects,
          })
        : { kind: "quiet" },
    };
  }

  /** Why nothing runs for a project. */
  private idleReason(): Pick<WorkspaceSyncStatus, "phase" | "message"> {
    if (this.untrusted) return { phase: "paused" };
    if (this.isLocked) return { phase: "locked" };
    if (this.oldWorkspaces.size === 0) return { phase: "offline" };
    return {
      phase: "waiting",
      message: this.state.rekey ? "new-key-here" : "new-key-elsewhere",
    };
  }

  private publish(): void {
    if (this.isStopped || this.timers.has("publish")) return;
    this.later("publish", PUBLISH_MS, () => {
      this.options.onChanged(this.status());
      for (const listener of [...this.listeners]) listener();
    });
  }

  /** Tells other parts of Pine whenever the interface hears of a change. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  async refresh(): Promise<AccountSyncStatus> {
    if (this.options.isSignedIn()) {
      if (!this.isConnected) await this.accountChanged();
      else await this.reloadKey();
      this.later("settings", 0, () => this.syncSettings());
      for (const runner of this.runners.values()) runner.request();
      if (this.isConnected && this.key) await this.readUsage(true);
    }
    return this.status();
  }

  private async readUsage(isAsked = false): Promise<void> {
    // Only projects take up the room.
    if (!this.can("projects")) return;
    if (!isAsked && Date.now() - this.usageReadAt < USAGE_MS) return;
    this.usageReadAt = Date.now();
    this.usage = await this.service.usage().catch(() => this.usage);
    this.publish();
  }

  // ---- Settings ---------------------------------------------------------

  private makeSettingsSync(): SettingsSync {
    return new SettingsSync({
      deviceId: this.options.device.id,
      service: this.service,
      source: this.options.source,
      cipherFor: async (keyId) => {
        const current = this.key?.cipher;
        return !keyId || current?.keyId === keyId
          ? current
          : this.options.parts.keys.olderCipher(keyId);
      },
      state: this.state.settings,
      save: () => this.store.save(),
      onApplied: (ids) => this.options.onSettingsApplied(ids),
    });
  }

  private followSettings(): void {
    this.settingsSync ??= this.makeSettingsSync();
    this.stopWatchingSettings ??= this.options.watchSettings(() => {
      // At once, so the time of the change is right even without a network.
      void this.settingsSync?.noteChanges().then((hasChanges) => {
        if (hasChanges)
          this.later("settings", SETTINGS_SETTLE_MS, () => this.syncSettings());
      });
    });
    this.later("settings", 0, () => this.syncSettings());
  }

  /** Whatever is on goes on by itself, unless the account may not have it. */
  private async beginSettings(): Promise<void> {
    if (!this.can("settings")) return;
    await this.takeSettings();
    if (this.state.settingsEnabled) this.followSettings();
  }

  private isRefusal(error: unknown): boolean {
    return problemOf(error) === "not-allowed";
  }

  /** Quietly: it was switched off for the account, and is no problem. */
  private settingsRefused(): void {
    this.isSettingsRefused = true;
    this.stopWatchingSettings?.();
    this.stopWatchingSettings = undefined;
    this.settingsSync = undefined;
    this.settingsFailures = 0;
    this.needsSettingsChoice = false;
    this.publish();
  }

  private retrySettings(): Promise<void> {
    return this.exclusive(async () => {
      if (!this.isConnected || !this.key?.cipher) return;
      this.isSettingsRefused = false;
      await this.beginSettings();
      this.publish();
    });
  }

  private syncSettings(): Promise<void> {
    return this.exclusive(async () => {
      if (!this.settingsSync) return;
      try {
        await this.settingsSync.sync();
        this.settingsSynced();
      } catch (error) {
        if (this.isRefusal(error)) return this.settingsRefused();
        if (!isOffline(error)) this.settingsFailures += 1;
        this.later("settings", RECONNECT_MS, () => this.syncSettings());
      }
      this.publish();
    });
  }

  private settingsSynced(): void {
    this.settingsFailures = 0;
    this.state.settingsSyncedAt = Date.now();
    void this.store.save();
  }

  setSettings(request: SetSettingsSyncRequest): Promise<SetSettingsSyncResult> {
    if (!request.enabled)
      return this.exclusive(async () => {
        this.stopWatchingSettings?.();
        this.stopWatchingSettings = undefined;
        this.settingsSync = undefined;
        this.settingsFailures = 0;
        this.state.settingsEnabled = false;
        this.state.settingsDeclined = true;
        this.needsSettingsChoice = false;
        this.state.settings.items = {};
        delete this.state.settingsSyncedAt;
        await this.store.save();
        this.publish();
        return { ok: true as const };
      });
    return this.answer(async () => {
      this.need("settings");
      if (this.state.settingsEnabled) return {};
      await this.cipher();
      const sync = this.makeSettingsSync();
      if (!request.keep) {
        const choice = await sync.compare();
        if (choice) return { choice };
      }
      await sync.begin(request.keep ?? "account");
      this.state.settingsEnabled = true;
      delete this.state.settingsDeclined;
      this.needsSettingsChoice = false;
      this.settingsSynced();
      this.followSettings();
      this.scheduleRoutine();
      return {};
    });
  }

  /**
   * Settings follow the account by themselves, so its first device makes the
   * key they need. The machine in the cloud waits for one instead.
   */
  private async makeFirstKey(): Promise<void> {
    if (this.key || this.untrusted || this.options.cloud) return;
    if (!this.can("settings")) return;
    if (this.state.settingsEnabled || this.state.settingsDeclined) return;
    try {
      this.key = await this.trusted(() => this.options.parts.keys.create());
    } catch (error) {
      if (this.untrusted) return;
      if (!isOffline(error)) console.error("The account key was not made.");
      this.later("first-key", RECONNECT_MS, () =>
        this.exclusive(async () => {
          if (!this.key) await this.follow();
          this.publish();
        }),
      );
    }
  }

  /**
   * Settings follow the account unless turned off here. On a person's own
   * device, settings chosen there are never replaced without asking.
   */
  private async takeSettings(): Promise<void> {
    if (this.state.settingsEnabled || this.state.settingsDeclined) return;
    try {
      const sync = this.makeSettingsSync();
      this.needsSettingsChoice =
        !this.options.cloud && (await sync.compare()) !== undefined;
      if (this.needsSettingsChoice) return;
      await sync.begin("account");
      this.state.settingsEnabled = true;
      this.settingsSynced();
    } catch (error) {
      if (this.isRefusal(error)) return this.settingsRefused();
      if (!isOffline(error)) console.error("The settings did not load.");
      this.later("take-settings", RECONNECT_MS, () =>
        this.exclusive(async () => {
          if (!this.isConnected || !this.key?.cipher) return;
          await this.beginSettings();
          this.publish();
        }),
      );
    }
  }

  // ---- Projects ---------------------------------------------------------

  private statePath(projectId: string, workspaceId: string): string {
    return path.join(
      this.options.projects.dataRoot(projectId),
      "sync",
      workspaceId,
    );
  }

  private makeSync(
    project: PineProject,
    workspaceId: string,
    cipher: AccountCipher,
  ): ProjectSync {
    const { parts, device, cloud } = this.options;
    // The record of the last sync is saved more often than the files, and
    // some files not at all. Only a round since then makes it certain again.
    const mayLack =
      cloud && !this.reopened.has(project.id)
        ? this.wasStopped
          ? ("missing" as const)
          : ("older" as const)
        : undefined;
    this.reopened.add(project.id);
    return parts.createWorkspaceSync({
      ...(mayLack ? { mayLack } : {}),
      workspaceId,
      folders: foldersOf(project),
      statePath: this.statePath(project.id, workspaceId),
      deviceId: device.id,
      deviceName: device.name,
      service: this.service,
      cipher,
      onStatus: () => this.publish(),
    });
  }

  private run(
    project: PineProject,
    workspaceId: string,
    sync: ProjectSync,
  ): ProjectRunner {
    const runner = new ProjectRunner({
      projectId: project.id,
      workspaceId,
      folders: foldersOf(project),
      sync,
      isBusy: () => this.options.projects.isBusy(project.id),
      watch: (paths, onChange) => this.options.watchFolders(paths, onChange),
      onStatus: () => this.publish(),
      onRound: () => {
        this.roundEnded(project.id, workspaceId);
        void this.readUsage();
      },
    });
    this.runners.set(project.id, runner);
    runner.request();
    return runner;
  }

  /** The projects or the workspaces are not what they were. */
  projectsChanged(): Promise<void> {
    if (!this.isConnected || !Object.keys(this.state.projects).length)
      return Promise.resolve();
    return this.exclusive(async () => {
      await this.followProjects();
      this.publish();
    });
  }

  private async followProjects(): Promise<void> {
    const cipher = this.key?.cipher;
    if (!cipher || !this.can("projects")) return;
    if (!Object.keys(this.state.projects).length) return;
    const projects = new Map(
      (await this.options.projects.list()).map((project) => [
        project.id,
        project,
      ]),
    );
    let cloud: CloudWorkspace[] | undefined;
    try {
      cloud = await this.service.workspaces();
    } catch (error) {
      if (!isOffline(error)) console.error("The workspaces did not load.");
    }
    // Which of them can be used with the new key is not known now.
    if (!cloud && this.state.rekey) return;
    const filling = await unfinishedSuccessors(cloud ?? [], cipher.keyId);
    if (cloud)
      this.oldWorkspaces = new Set(
        cloud.flatMap(({ id, keyId }) => (keyId === cipher.keyId ? [] : [id])),
      );
    for (const [projectId, link] of Object.entries(this.state.projects)) {
      const project = projects.get(projectId);
      const runner = this.runners.get(projectId);
      if (!project) {
        // Its data went with it. The copy in the cloud stays.
        await runner?.close();
        this.runners.delete(projectId);
        delete this.state.projects[projectId];
        await this.store.save();
        continue;
      }
      let workspace = cloud?.find(({ id }) => id === link.workspaceId);
      if (cloud && !workspace) {
        // Replacing the key moves a workspace to a new id.
        workspace = await this.successorOf(
          project,
          link.workspaceId,
          cloud.filter(({ id }) => !filling.has(id)),
          cipher,
        );
        if (!workspace && filling.size) {
          // What takes its place may be among those.
          await runner?.close();
          this.runners.delete(projectId);
          continue;
        }
        if (!workspace) {
          const gone =
            runner ??
            this.run(
              project,
              link.workspaceId,
              this.makeSync(project, link.workspaceId, cipher),
            );
          await gone.fail("cloud-deleted");
          continue;
        }
        await rm(this.statePath(projectId, link.workspaceId), {
          recursive: true,
          force: true,
        });
        link.workspaceId = workspace.id;
        await this.store.save();
      }
      if (workspace && workspace.keyId !== cipher.keyId) {
        // It cannot be read with the new key until it was moved.
        await runner?.close();
        this.runners.delete(projectId);
        continue;
      }
      const folders = JSON.stringify(foldersOf(project));
      if (
        runner &&
        runner.options.workspaceId === link.workspaceId &&
        JSON.stringify(runner.options.folders) === folders
      ) {
        if (workspace) await this.describe(project, workspace, cipher);
        continue;
      }
      await runner?.close();
      if (workspace) await this.describe(project, workspace, cipher);
      this.run(
        project,
        link.workspaceId,
        this.makeSync(project, link.workspaceId, cipher),
      );
    }
  }

  private async successorOf(
    project: PineProject,
    workspaceId: string,
    cloud: CloudWorkspace[],
    cipher: AccountCipher,
  ): Promise<CloudWorkspace | undefined> {
    const nextId = await successorWorkspaceId(cipher.keyId, workspaceId);
    const next = cloud.find(({ id }) => id === nextId);
    if (next) return next;
    // The key was replaced more than once since.
    const linked = new Set(
      Object.values(this.state.projects).map((link) => link.workspaceId),
    );
    const ids = new Set(project.folders.map(({ id }) => id));
    for (const workspace of cloud) {
      if (linked.has(workspace.id)) continue;
      const info = await this.readInfo(workspace, cipher);
      if (info?.folders.some(({ id }) => ids.has(id))) return workspace;
    }
    return undefined;
  }

  private async readInfo(
    workspace: CloudWorkspace,
    cipher: AccountCipher,
  ): Promise<WorkspaceInfo | undefined> {
    if (workspace.keyId !== cipher.keyId) return undefined;
    try {
      return WorkspaceInfoSchema.parse(
        JSON.parse(
          new TextDecoder().decode(
            await cipher.unseal(
              `workspace/${workspace.id}/info`,
              workspace.info,
            ),
          ),
        ),
      );
    } catch {
      return undefined;
    }
  }

  private sealInfo(
    cipher: AccountCipher,
    workspaceId: string,
    info: WorkspaceInfo,
  ): Promise<string> {
    return cipher.seal(
      `workspace/${workspaceId}/info`,
      new TextEncoder().encode(JSON.stringify(info)),
    );
  }

  private readonly described = new Map<string, string>();

  /**
   * Makes the icon the same here and in the cloud: the side that changed it
   * since they last were the same wins. Returns the one to send, if any.
   */
  private async alignIcon(
    project: PineProject,
    info: WorkspaceInfo,
  ): Promise<string | undefined> {
    const link = this.state.projects[project.id];
    const own = iconOf(project);
    const isChangedHere = link.icon !== undefined && link.icon !== own;
    // The default says nothing where the workspace has no icon yet.
    if (isChangedHere || (info.icon === undefined && own !== PROJECT_ICONS[0]))
      return own;
    const theirs = knownIcon(info.icon);
    if (theirs === undefined || link.icon === theirs) return undefined;
    if (theirs !== own) await this.options.projects.setIcon(project.id, theirs);
    link.icon = theirs;
    await this.store.save();
    return undefined;
  }

  /** Sends the project's name, icon and folders when they changed here. */
  private async describe(
    project: PineProject,
    workspace: CloudWorkspace,
    cipher: AccountCipher,
  ): Promise<void> {
    const own = infoOf(project);
    const text = describedAs(own);
    const known = this.described.get(workspace.id);
    this.described.set(workspace.id, text);
    const info = await this.readInfo(workspace, cipher);
    const icon = info && (await this.alignIcon(project, info));
    // The first look after a start only learns what is here: the name may
    // have changed on another device.
    const isRenamed = known !== undefined && known !== text;
    if (!isRenamed && icon === undefined) return;
    const ids = new Set(own.folders.map(({ id }) => id));
    // Folders that only other devices have stay in the workspace.
    const others = info?.folders.filter(({ id }) => !ids.has(id)) ?? [];
    await this.service
      .updateWorkspace(
        workspace.id,
        await this.sealInfo(cipher, workspace.id, {
          name: isRenamed ? own.name : (info?.name ?? own.name),
          icon: icon ?? info?.icon ?? own.icon,
          folders: isRenamed
            ? [...own.folders, ...others]
            : (info?.folders ?? own.folders),
        }),
      )
      .then(async () => {
        if (icon === undefined) return;
        this.state.projects[project.id].icon = icon;
        await this.store.save();
      })
      .catch(() => this.described.delete(workspace.id));
  }

  private async forgetProjects(): Promise<void> {
    for (const projectId of Object.keys(this.state.projects))
      await rm(path.join(this.options.projects.dataRoot(projectId), "sync"), {
        recursive: true,
        force: true,
      }).catch(() => undefined);
  }

  /** Without those that still get their files from an earlier one. */
  private async completeWorkspaces(
    cipher: AccountCipher,
  ): Promise<CloudWorkspace[]> {
    const workspaces = await this.service.workspaces();
    const filling = await unfinishedSuccessors(workspaces, cipher.keyId);
    return workspaces.filter(({ id }) => !filling.has(id));
  }

  cloudWorkspaces(): Promise<SyncResult<{ workspaces: CloudWorkspaceView[] }>> {
    return this.answer(async () => {
      this.need("projects");
      // Another device may have made the key since this one connected.
      if (!this.key) {
        this.key = await this.trusted(() => this.options.parts.keys.load());
        if (!this.key) return { workspaces: [] };
        await this.follow();
      }
      const cipher = await this.cipher();
      const workspaces: CloudWorkspaceView[] = [];
      for (const workspace of await this.completeWorkspaces(cipher)) {
        const info = await this.readInfo(workspace, cipher);
        if (!info) continue;
        const projectId = Object.entries(this.state.projects).find(
          ([, link]) => link.workspaceId === workspace.id,
        )?.[0];
        workspaces.push({
          id: workspace.id,
          name: info.name,
          ...(info.icon ? { icon: info.icon } : {}),
          folders: info.folders.length,
          bytes: workspace.bytes,
          updatedAt: workspace.updatedAt,
          ...(projectId ? { projectId } : {}),
        });
      }
      return { workspaces };
    });
  }

  private async prepare(projectId: string): Promise<Prepared> {
    if (isTemporaryWorkspace(projectId) || this.state.projects[projectId])
      throw new Error("This project cannot be turned on.");
    const cipher = await this.cipher();
    const project = await this.options.projects.get(projectId);
    const workspaceId = randomUUID();
    return {
      workspaceId,
      folders: foldersOf(project),
      sync: this.makeSync(project, workspaceId, cipher),
    };
  }

  private async dropPrepared(projectId: string): Promise<void> {
    const prepared = this.prepared.get(projectId);
    if (!prepared) return;
    this.prepared.delete(projectId);
    await prepared.sync.close();
    await rm(this.statePath(projectId, prepared.workspaceId), {
      recursive: true,
      force: true,
    });
  }

  async preview(
    projectId: string,
  ): Promise<SyncResult<{ summary: UploadSummary }>> {
    const result = await this.answer(async () => {
      this.need("projects");
      await this.dropPrepared(projectId);
      const prepared = await this.prepare(projectId);
      this.prepared.set(projectId, prepared);
      return { prepared };
    });
    if (!result.ok) return result;
    // A large project takes a while to read; nothing else waits for it.
    try {
      return { ok: true, summary: await result.prepared.sync.preview() };
    } catch (error) {
      return { ok: false, problem: problemOf(error) };
    }
  }

  startProject(request: StartWorkspaceSyncRequest): Promise<SyncResult> {
    const { projectId, choices } = request;
    return this.answer(async () => {
      this.need("projects");
      const cipher = await this.cipher();
      const project = await this.options.projects.get(projectId);
      let prepared = this.prepared.get(projectId);
      if (
        !prepared ||
        JSON.stringify(prepared.folders) !== JSON.stringify(foldersOf(project))
      ) {
        await this.dropPrepared(projectId);
        prepared = await this.prepare(projectId);
      }
      this.prepared.delete(projectId);
      const { sync, workspaceId } = prepared;
      await this.service.createWorkspace({
        id: workspaceId,
        keyId: cipher.keyId,
        info: await this.sealInfo(cipher, workspaceId, infoOf(project)),
      });
      try {
        for (const [filePath, choice] of Object.entries(choices))
          await sync.choose(filePath, choice);
        this.state.projects[projectId] = {
          workspaceId,
          icon: iconOf(project),
        };
        await this.store.save();
      } catch (error) {
        delete this.state.projects[projectId];
        await sync.close();
        await this.service.deleteWorkspace(workspaceId).catch(() => undefined);
        throw error;
      }
      this.described.set(workspaceId, describedAs(infoOf(project)));
      this.run(project, workspaceId, sync);
      this.scheduleRoutine();
      return {};
    });
  }

  /** While the key is replaced, a workspace can be in the cloud twice. */
  private async deleteWithSuccessor(workspaceId: string): Promise<void> {
    const keyId = this.key?.state.keyId;
    const nextId = keyId && (await successorWorkspaceId(keyId, workspaceId));
    const there = await this.service.workspaces();
    // The old one first: without it nobody fills the new one again.
    for (const id of [workspaceId, nextId])
      if (id && there.some((workspace) => workspace.id === id))
        await this.service.deleteWorkspace(id);
  }

  stopProject(request: {
    projectId: string;
    deleteCloud: boolean;
  }): Promise<SyncResult> {
    const { projectId, deleteCloud } = request;
    const unlink = async () => {
      const link = this.state.projects[projectId];
      if (!link) return {};
      // First the cloud: if that fails, everything stays as it was.
      if (deleteCloud) {
        this.need("projects");
        await this.deleteWithSuccessor(link.workspaceId);
      }
      await this.runners.get(projectId)?.close();
      this.runners.delete(projectId);
      delete this.state.projects[projectId];
      await this.store.save();
      await rm(this.statePath(projectId, link.workspaceId), {
        recursive: true,
        force: true,
      });
      if (deleteCloud) await this.readUsage(true);
      return {};
    };
    if (deleteCloud) return this.answer(unlink);
    // Stopping works without a network.
    return this.exclusive(unlink).then(
      () => {
        this.publish();
        return { ok: true };
      },
      (error: unknown) => ({ ok: false, problem: problemOf(error) }),
    );
  }

  addWorkspace(
    request: AddCloudWorkspaceRequest,
  ): Promise<SyncResult<{ projectId: string }>> {
    return this.answer(async () => {
      this.need("projects");
      const cipher = await this.cipher();
      const workspace = (await this.completeWorkspaces(cipher)).find(
        ({ id }) => id === request.workspaceId,
      );
      const info = workspace && (await this.readInfo(workspace, cipher));
      if (!workspace || !info) throw new SyncProblemError("failed");
      const linked = Object.entries(this.state.projects).find(
        ([, link]) => link.workspaceId === workspace.id,
      );
      if (linked) return { projectId: linked[0] };

      const { cloud } = this.options;
      const parentPath = request.parentPath ?? cloud?.projectsDirectory;
      if (!parentPath) throw new SyncProblemError("failed");
      if (!request.parentPath) await mkdir(parentPath, { recursive: true });
      const root = await makeFolder(parentPath, safeFolderName(info.name));
      const folders = [];
      for (const { id, name } of info.folders)
        folders.push({
          id,
          name,
          access: "read-write" as const,
          path:
            info.folders.length === 1
              ? root
              : await makeFolder(root, safeFolderName(name)),
        });
      const icon = knownIcon(info.icon);
      const project = await this.options.projects.create({
        name: info.name,
        ...(icon ? { projectIcon: icon } : {}),
        folders,
        defaultFolderId: folders[0].id,
      });
      this.state.projects[project.id] = {
        workspaceId: workspace.id,
        ...(icon ? { icon } : {}),
        ...(cloud ? { isDownloading: true } : {}),
      };
      await this.store.save();
      this.described.set(workspace.id, describedAs(infoOf(project)));
      this.run(
        project,
        workspace.id,
        this.makeSync(project, workspace.id, cipher),
      );
      this.scheduleRoutine();
      this.options.projects.changed();
      return { projectId: project.id };
    });
  }

  deleteWorkspace(workspaceId: string): Promise<SyncResult> {
    const linked = Object.entries(this.state.projects).find(
      ([, link]) => link.workspaceId === workspaceId,
    );
    if (linked)
      return this.stopProject({ projectId: linked[0], deleteCloud: true });
    return this.answer(async () => {
      this.need("projects");
      await this.service.deleteWorkspace(workspaceId);
      await this.readUsage(true);
      return {};
    });
  }

  // ---- On the machine in the cloud --------------------------------------

  /** The project of a workspace, which is put here on its first use. */
  async openWorkspace(workspaceId: string): Promise<string> {
    const result = await this.addWorkspace({ workspaceId });
    if (!result.ok) throw new FilesNotHereError(result.problem);
    return result.projectId;
  }

  /** Whether the workspace is here or can be put here. */
  async hasWorkspace(workspaceId: string): Promise<boolean> {
    if (
      Object.values(this.state.projects).some(
        (link) => link.workspaceId === workspaceId,
      )
    )
      return true;
    const result = await this.cloudWorkspaces();
    return result.ok && result.workspaces.some(({ id }) => id === workspaceId);
  }

  /** The service and the key, for workspaces that are not here yet. */
  accountCloud(): { service: SyncService; cipher: AccountCipher } | undefined {
    const cipher = this.key?.cipher;
    return this.isConnected &&
      this.can("projects") &&
      cipher &&
      !this.state.rekey
      ? { service: this.service, cipher }
      : undefined;
  }

  /**
   * Resolves once work in a project can start: when its files have arrived,
   * or soon after a start even if they are not up to date. Rejects with a
   * `FilesNotHereError` when they cannot be downloaded.
   */
  async filesReady(projectId: string): Promise<void> {
    const { cloud } = this.options;
    if (!cloud || this.ready.has(projectId)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const isLate = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, cloud.firstRoundMs ?? FIRST_ROUND_MS);
      timer.unref?.();
    });
    try {
      // Only what was read from the disk tells whether there are files at all.
      await Promise.race([isLate, this.starting]);
      const link = this.state.projects[projectId];
      if (!link) return;
      if (link.isDownloading) {
        let download = this.downloads.get(projectId);
        if (!download) {
          download = this.download(projectId).finally(() =>
            this.downloads.delete(projectId),
          );
          this.downloads.set(projectId, download);
        }
        await download;
      } else
        await Promise.race([
          isLate,
          this.queue.then(() => this.runners.get(projectId)?.tried()),
        ]);
      this.ready.add(projectId);
    } finally {
      clearTimeout(timer);
    }
  }

  private async download(projectId: string): Promise<void> {
    const wait = this.options.cloud?.downloadRetryMs ?? DOWNLOAD_RETRY_MS;
    for (let attempt = 1; ; attempt += 1) {
      await this.queue;
      const isHere = () => !this.state.projects[projectId]?.isDownloading;
      if (isHere()) return;
      if (this.isLocked) throw new FilesNotHereError("locked");
      if (this.untrusted) throw new FilesNotHereError("key-untrusted");
      const runner = this.runners.get(projectId);
      await runner?.runNow(true);
      if (isHere()) return;
      const status = runner?.status();
      if (this.isStopped || attempt >= DOWNLOAD_ATTEMPTS)
        throw new FilesNotHereError(runner ? "failed" : "offline");
      if (status?.message === "cloud-deleted")
        throw new FilesNotHereError("cloud-deleted");
      await new Promise((resolve) => setTimeout(resolve, wait * attempt));
    }
  }

  private roundEnded(projectId: string, workspaceId: string): void {
    const link = this.state.projects[projectId];
    const runner = this.runners.get(projectId);
    const status = runner?.sync.status();
    if (
      !link?.isDownloading ||
      // A round that was cut off looks like one that is done.
      runner?.isClosed !== false ||
      link.workspaceId !== workspaceId ||
      // Downloads come before what a full or a smaller plan turns away.
      (status?.phase !== "idle" &&
        status?.phase !== "full" &&
        status?.message !== "needs-plan")
    )
      return;
    delete link.isDownloading;
    this.ready.add(projectId);
    void this.store.save();
    this.publish();
  }

  /** Whether files or settings are on their way right now. */
  get isBusy(): boolean {
    return (
      this.isWorking > 0 ||
      this.downloads.size > 0 ||
      [...this.runners].some(
        ([projectId, runner]) =>
          runner.isRunning ||
          // Its first round is about to begin.
          (this.state.projects[projectId]?.isDownloading &&
            runner.status().phase === "idle"),
      )
    );
  }

  /** A last round for everything, also where the agent still works. */
  async settle(): Promise<void> {
    await this.syncSettings();
    await Promise.all(
      [...this.runners.values()].map((runner) => runner.runNow(true)),
    );
    await this.store.settled();
  }

  /** The archive may have the projects but not their folders yet. */
  private async restoreFolders(): Promise<void> {
    const { cloud, projects } = this.options;
    if (!cloud || !Object.keys(this.state.projects).length) return;
    await mkdir(cloud.projectsDirectory, { recursive: true });
    // Projects have their folders without links on the way.
    const parent = await realpath(cloud.projectsDirectory);
    for (const project of await projects.list())
      if (this.state.projects[project.id])
        for (const { path: folder } of project.folders) {
          const relative = path.relative(parent, folder);
          if (
            relative &&
            !relative.startsWith("..") &&
            !path.isAbsolute(relative)
          )
            await mkdir(folder, { recursive: true }).catch(() => undefined);
        }
  }

  // ---- For moving conversations -----------------------------------------

  /** Whether a project is no cloud project, once that is known for sure. */
  isProjectOff(projectId: string): boolean {
    return (
      this.isConnected &&
      this.can("projects") &&
      this.state.projects[projectId] === undefined
    );
  }

  /**
   * Undefined while sync is off for the project. Ask again before each use
   * instead of keeping it: the key and the workspace can be replaced.
   */
  projectWorkspace(projectId: string): ProjectWorkspace | undefined {
    const status = this.status().projects.find(
      (project) => project.projectId === projectId,
    );
    if (!status) return undefined;
    const runner = this.runners.get(projectId);
    const cipher = runner?.isClosed === false ? this.key?.cipher : undefined;
    return {
      workspaceId: status.workspaceId,
      status,
      service: this.service,
      ...(cipher ? { cipher } : {}),
    };
  }

  /**
   * Runs a whole round and waits for it. `ok` means that everything written
   * before the call is in the cloud; conflicts may still be open.
   */
  async syncProject(projectId: string): Promise<ProjectSyncResult> {
    const no = (problem: ProjectSyncProblem): ProjectSyncResult => ({
      ok: false,
      problem,
    });
    if (!this.options.isSignedIn()) return no("signed-out");
    if (!this.isConnected) await this.accountChanged();
    // Work on the key or the projects may be about to replace the runner.
    else await this.queue;
    if (!this.isAllowed || !this.can("projects")) return no("not-allowed");
    if (!this.state.projects[projectId]) return no("off");
    if (this.untrusted) return no("key-untrusted");
    if (this.isLocked) return no("locked");
    if (!this.isConnected) return no("offline");
    const runner = this.runners.get(projectId);
    if (!runner) return no("busy");
    await runner.runNow();
    const { phase, message } = runner.status();
    if (phase === "error")
      return no(isSyncProblem(message) ? message : "failed");
    // A round that was cut off looks like one that is done.
    if (runner.isClosed) return no("busy");
    if (phase === "idle") return { ok: true };
    return no(
      phase === "offline" || phase === "locked" || phase === "full"
        ? phase
        : "busy",
    );
  }

  // ---- Files and conflicts ----------------------------------------------

  async files(projectId: string): Promise<ProjectSyncFiles> {
    const sync = this.runners.get(projectId)?.sync;
    if (!sync)
      return { skipped: [], choices: {}, conflicts: [], elsewhere: [] };
    const [skipped, choices, conflicts, elsewhere] = await Promise.all([
      sync.skipped(),
      sync.choices(),
      sync.conflicts(),
      sync.elsewhere?.() ?? [],
    ]);
    return {
      skipped: skipped.filter(isPersonsFile),
      choices,
      conflicts: conflicts.filter(isPersonsFile),
      elsewhere: elsewhere.filter(isPersonsFile),
    };
  }

  private async withRunner(
    projectId: string,
    run: (runner: ProjectRunner) => Promise<void>,
  ): Promise<SyncResult> {
    const runner = this.runners.get(projectId);
    if (!runner)
      return { ok: false, problem: this.isLocked ? "locked" : "offline" };
    try {
      await run(runner);
      runner.request();
      return { ok: true };
    } catch (error) {
      return { ok: false, problem: problemOf(error) };
    } finally {
      this.publish();
    }
  }

  choose(request: {
    projectId: string;
    path: string;
    choice: SyncChoice | null;
  }): Promise<SyncResult> {
    return this.withRunner(request.projectId, ({ sync }) =>
      sync.choose(request.path, request.choice),
    );
  }

  resolve(request: ResolveSyncConflictRequest): Promise<SyncResult> {
    return this.withRunner(request.projectId, ({ sync }) =>
      sync.resolve(request.conflictId, request.keep),
    );
  }

  confirmDeletions(request: {
    projectId: string;
    allow: boolean;
  }): Promise<SyncResult> {
    return this.withRunner(request.projectId, async ({ sync }) => {
      if (!sync.confirmDeletions) throw new SyncProblemError("failed");
      await sync.confirmDeletions(request.allow);
    });
  }

  /** Both files of a conflict on this device, for the agent to merge. */
  async mergePaths(
    projectId: string,
    conflictId: string,
  ): Promise<{ file: string; copy: string; device?: string } | undefined> {
    const runner = this.runners.get(projectId);
    const conflict = (await runner?.sync.conflicts())?.find(
      ({ id }) => id === conflictId,
    );
    if (!runner || !conflict) return undefined;
    const file = pathOnDevice(runner.options.folders, conflict.path);
    const copy = runner.copyOf(conflict);
    return file && copy
      ? {
          file,
          copy,
          ...(conflict.otherDevice ? { device: conflict.otherDevice } : {}),
        }
      : undefined;
  }

  // ---- The key ----------------------------------------------------------

  async privacy(): Promise<SyncPrivacy> {
    const { keys } = this.options.parts;
    const state = this.key?.state;
    const own = keys.thisDeviceLock();
    // Without the cloud features there is no Pine Cloud that could unlock.
    const locks = (state?.locks ?? []).filter(
      ({ id }) => id !== PINE_CLOUD_ID || this.can("projects"),
    );
    const requests =
      this.key?.cipher && state?.mode === "private"
        ? await this.service.unlockRequests().catch(() => [])
        : [];
    return {
      locks: locks.map(({ id, kind, name, createdAt }) => ({
        id,
        kind,
        name,
        createdAt,
        isThisDevice: id === own,
      })),
      requests: requests.map(({ id, name, createdAt }) => ({
        id,
        name,
        createdAt,
      })),
      ...(this.waitingUnlock ? { waiting: this.waitingUnlock } : {}),
      isRefused: this.isRefused,
    };
  }

  async newRecoveryCode(): Promise<string> {
    this.recoveryCode = await this.options.parts.keys.newRecoveryCode();
    return this.recoveryCode;
  }

  makePrivate(typed: string): Promise<SyncResult> {
    return this.replaceKey(typed, (code) =>
      this.options.parts.keys.makePrivate(code),
    );
  }

  /**
   * Shuts a device out. It keeps the key it has, so there is a new one that
   * it does not get, and everything is sealed anew.
   */
  removeDevice({
    lockId,
    typed,
  }: RemoveSyncDeviceRequest): Promise<SyncResult> {
    return this.replaceKey(
      typed,
      (code) => this.options.parts.keys.replaceKey(code, [lockId]),
      async (before) => {
        const { keys } = this.options.parts;
        const lock = this.key?.state.locks.find(({ id }) => id === lockId);
        if (lock?.kind !== "device" || lockId === keys.thisDeviceLock())
          throw new SyncProblemError("failed");
        const [{ items }, workspaces] = await Promise.all([
          this.rekeyService.settings(),
          this.rekeyService.workspaces(),
        ]);
        // Only one key at a time is moved away from.
        if (
          this.state.rekey ||
          [...Object.values(items), ...workspaces].some(
            ({ keyId }) => keyId !== before.keyId,
          )
        )
          throw new SyncProblemError("unfinished");
      },
    );
  }

  private async replaceKey(
    typed: string,
    replace: (recoveryCode: string) => Promise<OpenedKey>,
    check?: (before: AccountCipher) => Promise<void>,
  ): Promise<SyncResult> {
    // The way from the cloud to the service does not let a key be replaced.
    if (this.options.cloud) return { ok: false, problem: "not-allowed" };
    const code = this.recoveryCode;
    const plain = (text: string) =>
      text.replace(/[^0-9a-z]/gi, "").toLowerCase();
    if (!code || plain(typed) !== plain(code))
      return { ok: false, problem: "wrong-code" };
    return this.answer(async () => {
      const before = await this.cipher();
      await check?.(before);
      await this.requireRoomToMove();
      await this.pause();
      // Before the key changes, so a crash right after is noticed.
      this.state.rekey = { from: before.keyId };
      await this.store.save();
      try {
        this.key = await this.trusted(() => replace(code));
        this.recoveryCode = undefined;
      } catch (error) {
        await this.reloadAfterFailure();
        throw error;
      }
      if (this.key.cipher) await this.finishRekey(this.key.cipher);
      await this.follow();
      return {};
    });
  }

  /** A workspace is in the cloud twice while it moves to a new key. */
  private async requireRoomToMove(): Promise<void> {
    if (!this.can("projects")) return;
    const [usage, workspaces] = await Promise.all([
      this.service.usage(),
      this.service.workspaces(),
    ]);
    // A plan without projects takes no copy of one, not even an empty one.
    if (!usage.limit && workspaces.length > 0)
      throw new SyncProblemError("plan-to-move");
    const largest = Math.max(0, ...workspaces.map(({ bytes }) => bytes));
    if (largest > 0 && usage.bytes + largest > usage.limit)
      throw new SyncProblemError("full");
  }

  /** The new key may be in place all the same, with only the reply lost. */
  private async reloadAfterFailure(): Promise<void> {
    if (this.untrusted) return;
    try {
      this.key = await this.trusted(() => this.options.parts.keys.load());
      await this.follow();
    } catch {
      if (this.untrusted) return;
      // Going on with the old key would forget what is left to move.
      await this.disconnect();
      this.later("connect", RECONNECT_MS, () => this.accountChanged());
    }
  }

  /**
   * Goes on with what the service offers. Where the account has no key any
   * more, sync is turned off here, so confirming uploads nothing by itself.
   */
  trustKey(reason: UntrustedKeyReason): Promise<SyncResult> {
    const { keys } = this.options.parts;
    return this.answer(
      async () => {
        try {
          // It must still be what the person was told.
          this.key = await this.trusted(() => keys.load());
        } catch (error) {
          if (this.untrusted !== reason) throw error;
          if (reason === "missing") {
            await this.forgetProjects();
            const { accountId } = this.state;
            this.store.value = {
              ...emptySyncState(),
              accountId,
              // Agreeing that the old key is gone does not ask for a new one.
              settingsDeclined: true,
            };
            await this.store.save();
          }
          this.key = await this.trusted(() => keys.trustService());
        }
        await this.pause();
        await this.follow();
        return {};
      },
      { isAboutTrust: true },
    );
  }

  /**
   * Goes on with replacing the key, or looks whether another device that
   * does it has stopped. Everything else goes on meanwhile.
   */
  private resumeRekey(delay = 0): void {
    this.later("rekey", delay, async () => {
      const wasUnfinished = this.oldWorkspaces.size > 0;
      const cipher = await this.exclusive(async () => {
        const current = this.isConnected ? this.key?.cipher : undefined;
        if (current && !this.state.rekey) await this.takeOverIfStopped(current);
        return this.state.rekey && current;
      });
      this.publish();
      if (cipher) await this.finishRekey(cipher);
      else if (!wasUnfinished) return;
      await this.projectsChanged();
      this.publish();
    });
  }

  /** Sets `state.rekey` once it is this device's turn. */
  private async takeOverIfStopped(cipher: AccountCipher): Promise<void> {
    try {
      const unfinished = await findUnfinished(this.rekeyService, cipher.keyId);
      this.oldWorkspaces = new Set(unfinished?.workspaceIds);
      const { rekeyWait } = this.state;
      if (!unfinished) {
        if (!rekeyWait) return;
        delete this.state.rekeyWait;
        return await this.store.save();
      }
      const now = this.options.now?.() ?? Date.now();
      const { progress } = unfinished;
      if (rekeyWait?.progress !== progress || rekeyWait.since > now) {
        this.state.rekeyWait = { progress, since: now };
        await this.store.save();
      } else if (now - rekeyWait.since >= TAKE_OVER_MS)
        for (const keyId of unfinished.keyIds) {
          if (!(await this.options.parts.keys.olderCipher(keyId))) continue;
          this.state.rekey = { from: keyId };
          delete this.state.rekeyWait;
          return await this.store.save();
        }
      this.resumeRekey(TAKE_OVER_CHECK_MS);
    } catch {
      this.resumeRekey(RECONNECT_MS);
    }
  }

  /** Moves what the old key sealed to the new one, from where it stopped. */
  private async finishRekey(cipher: AccountCipher): Promise<void> {
    // One for an earlier key or account stops by itself.
    while (this.moving) await this.moving;
    this.moving = this.moveToKey(cipher).finally(() => {
      this.moving = undefined;
    });
    await this.moving;
  }

  private async moveToKey(cipher: AccountCipher): Promise<void> {
    const { rekey } = this.state;
    if (!rekey) return;
    const { keys } = this.options.parts;
    const check = () => {
      if (
        this.isStopped ||
        this.key?.cipher?.keyId !== cipher.keyId ||
        this.state.rekey !== rekey
      )
        throw new SyncError("offline");
    };
    this.isWorking += 1;
    this.publish();
    try {
      const before =
        rekey.from === cipher.keyId
          ? undefined
          : await keys.olderCipher(rekey.from);
      let isFinished = true;
      if (before) {
        await rekeySettings(this.rekeyService, before, cipher);
        const old = (await this.rekeyService.workspaces()).filter(
          ({ keyId }) => keyId === before.keyId,
        );
        check();
        this.oldWorkspaces = new Set(old.map(({ id }) => id));
        this.publish();
        for (const workspace of old)
          if (
            !(await moveWorkspace(workspace, {
              service: this.service,
              before,
              after: cipher,
              check,
            }))
          )
            isFinished = false;
      }
      check();
      // Otherwise the key was never replaced, the old one is gone for good,
      // or only another device may delete the old workspaces.
      delete this.state.rekey;
      await this.store.save();
      // What was left out still needs it.
      const isComplete = this.can("settings") && this.can("projects");
      if (before && isFinished && isComplete) await keys.forget(before.keyId);
      if (!isFinished) this.resumeRekey(TAKE_OVER_CHECK_MS);
    } catch (error) {
      if (this.isStopped || this.state.rekey !== rekey) return;
      // Projects that have not moved yet cannot sync until this is done.
      if (!isOffline(error)) this.settingsFailures = QUIET_FAILURES;
      this.resumeRekey(RECONNECT_MS);
    } finally {
      this.isWorking -= 1;
    }
  }

  private async opened(key: OpenedKey): Promise<void> {
    this.key = key;
    this.waitingUnlock = undefined;
    this.isRefused = false;
    clearTimeout(this.timers.get("unlock"));
    this.timers.delete("unlock");
    await this.pause();
    await this.follow();
  }

  unlock(recoveryCode: string): Promise<SyncResult> {
    return this.answer(async () => {
      const key =
        await this.options.parts.keys.unlockWithRecoveryCode(recoveryCode);
      if (!key?.cipher) throw new SyncProblemError("wrong-code");
      await this.opened(key);
      return {};
    });
  }

  requestUnlock(): Promise<SyncResult> {
    return this.answer(async () => {
      await this.askToUnlock();
      return {};
    });
  }

  private async askToUnlock(): Promise<{ id: string }> {
    this.isRefused = false;
    const waiting = await this.options.parts.keys.requestUnlock();
    this.waitingUnlock = waiting;
    this.pollUnlock();
    return waiting;
  }

  /**
   * Passkeys belong to the account's website, so a page there does the rest.
   * It is a device that unlocks this one, or asks this one to be unlocked.
   */
  openPasskeyPage(
    purpose: SyncPasskeyPurpose,
  ): Promise<SyncResult<{ url?: string }>> {
    return this.answer(async () => {
      if (this.key?.state.mode !== "private")
        throw new SyncProblemError("failed");
      if (purpose === "add") {
        await this.cipher();
        await this.options.openPasskeyPage();
      } else if (!this.key.cipher) {
        const { id } = this.waitingUnlock ?? (await this.askToUnlock());
        const url = await this.options.openPasskeyPage(id);
        if (url) return { url };
      }
      return {};
    });
  }

  private pollUnlock(): void {
    this.later("unlock", UNLOCK_POLL_MS, async () => {
      const waiting = this.waitingUnlock;
      if (!waiting) return;
      try {
        const answer = await this.options.parts.keys.unlockAnswer(waiting.id);
        if (answer !== "waiting") {
          this.waitingUnlock = undefined;
          if (answer === "refused") this.isRefused = true;
          else await this.exclusive(() => this.opened(answer));
          this.publish();
          return;
        }
      } catch (error) {
        if (!isOffline(error)) {
          // It ran out; the person can ask again.
          this.waitingUnlock = undefined;
          this.publish();
          return;
        }
      }
      this.pollUnlock();
    });
  }

  answerUnlock(request: {
    id: string;
    code: string | null;
  }): Promise<SyncResult> {
    return this.answer(async () => {
      await this.cipher();
      const asked = (await this.service.unlockRequests()).find(
        ({ id }) => id === request.id,
      );
      if (!asked) throw new SyncProblemError("failed");
      if (
        !(await this.options.parts.keys.answerUnlock(asked, request.code)) &&
        request.code !== null
      )
        throw new SyncProblemError("wrong-code");
      return {};
    });
  }

  removeLock(id: string): Promise<SyncResult> {
    return this.answer(async () => {
      await this.cipher();
      const { keyId, locks = [] } = this.key?.state ?? {};
      // A device keeps the key it has, so removing its lock shuts out nobody.
      if (!keyId || locks.find((lock) => lock.id === id)?.kind !== "passkey")
        throw new SyncProblemError("failed");
      await this.service.removeLock(keyId, id);
      this.key = (await this.options.parts.keys.load()) ?? this.key;
      return {};
    });
  }
}

const IDLE_STATUS: WorkspaceSyncStatus = {
  phase: "idle",
  filesDone: 0,
  filesTotal: 0,
  bytesDone: 0,
  bytesTotal: 0,
  conflicts: 0,
};
