import type { AccountDevice, KeyMode, StorageUsage } from "@pine/account-sync";
import type {
  SkippedEntry,
  SyncChoice,
  SyncConflict,
  UploadSummary,
  WorkspaceSyncStatus,
} from "@pine/workspace-sync";

/** What the sidebar's line above the account says, most urgent first. */
export type SyncIndicator =
  | { kind: "conflict"; count: number; projectId: string }
  | { kind: "error"; message: string; projectId?: string }
  | { kind: "full"; usage: StorageUsage }
  | { kind: "locked" }
  | { kind: "syncing"; percent?: number; projectId?: string }
  /** Nothing to say; the line is not shown. */
  | { kind: "quiet" };

export interface ProjectSyncStatus extends WorkspaceSyncStatus {
  projectId: string;
  workspaceId: string;
}

/** Another device of the same account, as Pine lists it. */
export interface AccountDeviceView extends AccountDevice {
  isThisDevice: boolean;
  /** Whether both have agreed to connect before. */
  isPaired: boolean;
  isOnline: boolean;
}

export interface AccountSyncStatus {
  isAvailable: boolean;
  /** Whether settings follow the account on this device. */
  settingsEnabled: boolean;
  settingsSyncedAt?: number;
  keyMode?: KeyMode;
  isLocked: boolean;
  usage?: StorageUsage;
  projects: ProjectSyncStatus[];
  indicator: SyncIndicator;
}

export type {
  SkippedEntry,
  SyncChoice,
  SyncConflict,
  UploadSummary,
  WorkspaceSyncStatus,
};
