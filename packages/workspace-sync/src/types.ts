import type { AccountCipher, SyncService } from "@pine/account-sync";

/** Why Pine leaves a file on this device. Shown to people in plain words. */
export type SkipReason =
  /** Can be made again: dependencies, caches, build results. */
  | "rebuildable"
  /** Belongs to the system or to an unfinished save or download. */
  | "temporary"
  /** May hold passwords or keys. */
  | "secret"
  /** Larger than what is uploaded without asking. */
  | "large"
  /** The project's own .gitignore leaves it out. */
  | "project"
  /** The person said so. */
  | "chosen"
  /** Links, sockets and other things that are not files. */
  | "unsupported"
  /** Changing too often to read, or not readable. */
  | "unreadable";

export interface SkippedEntry {
  /** `<folder id>/<path>`; a skipped folder is named once. */
  path: string;
  reason: SkipReason;
  isDirectory: boolean;
  files: number;
  bytes: number;
}

/** What the person decided for a file or folder. It wins over every rule. */
export type SyncChoice = "always" | "never";

export interface UploadSummary {
  files: number;
  bytes: number;
  skipped: SkippedEntry[];
}

export interface SyncConflict {
  id: string;
  path: string;
  kind: "both-changed" | "deleted-here" | "deleted-there";
  /** Where the other version was put, beside the file. */
  copyPath?: string;
  /** The device whose version it is. */
  otherDevice?: string;
  createdAt: number;
}

export interface WorkspaceSyncStatus {
  phase:
    | "idle"
    | "scanning"
    | "syncing"
    | "waiting"
    | "paused"
    | "offline"
    | "locked"
    | "full"
    | "error";
  filesDone: number;
  filesTotal: number;
  bytesDone: number;
  bytesTotal: number;
  conflicts: number;
  lastSyncedAt?: number;
  message?: string;
}

export interface WorkspaceSyncOptions {
  workspaceId: string;
  /** The folders on this device by the id they have in the workspace. */
  folders: Array<{ id: string; path: string; isReadOnly?: boolean }>;
  /** Holds what was synced last. Never inside the person's folders. */
  statePath: string;
  deviceId: string;
  deviceName: string;
  service: SyncService;
  cipher: AccountCipher;
  onStatus(status: WorkspaceSyncStatus): void;
  /**
   * The folders were put back from an archive that may lack what the record
   * of the last sync knows. `missing`: files can be missing that nobody
   * deleted. `older`: their content can be from before the last sync too.
   */
  mayLack?: "missing" | "older";
  now?: () => number;
}

/** Keeps one workspace the same on this device and in the cloud. */
export interface WorkspaceSync {
  /** What a first upload would do. Changes nothing. */
  preview(): Promise<UploadSummary>;
  /** One full round: scan, download, merge, upload. Rounds never overlap. */
  sync(): Promise<void>;
  /** The person's choices are synced too, so every device shares them. */
  choices(): Promise<Record<string, SyncChoice>>;
  choose(path: string, choice: SyncChoice | null): Promise<void>;
  skipped(): Promise<SkippedEntry[]>;
  conflicts(): Promise<SyncConflict[]>;
  resolve(id: string, keep: "this" | "other" | "both"): Promise<void>;
  status(): WorkspaceSyncStatus;
  /** Finishes the file at hand and stops. */
  close(): Promise<void>;
}
