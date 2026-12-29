import type { CloudStatus } from "./pineCloud";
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
  /** The account's settings differ from this device's; one has to be picked. */
  | { kind: "settings" }
  | { kind: "syncing"; percent?: number; projectId?: string }
  /** Nothing to say; the line is not shown. */
  | { kind: "quiet" };

export interface ProjectSyncStatus extends WorkspaceSyncStatus {
  projectId: string;
  workspaceId: string;
  /**
   * While `phase` is `waiting`, `new-key-here` or `new-key-elsewhere` says
   * which device seals the workspace with the account's new key.
   */
  message?: string;
  /** Its files are still arriving here for the first time. */
  isDownloading?: true;
}

/** Another device of the same account, as Pine lists it. */
export interface AccountDeviceView extends AccountDevice {
  isThisDevice: boolean;
  /** Whether both have agreed to connect before. */
  isPaired: boolean;
  isOnline: boolean;
  /** What the machine does, for Pine Cloud. Asleep, it is online as well. */
  cloud?: CloudStatus;
}

/**
 * Why this device does not trust the key the service offers, after it had a
 * private one. `missing`: the service says there is none. `exposed`: it has
 * one that the service can read.
 */
export type UntrustedKeyReason = "missing" | "exposed";

/** What of sync the account has; `isAvailable` says that it is any. */
export interface SyncScope {
  settings: boolean;
  projects: boolean;
}

export interface AccountSyncStatus {
  isAvailable: boolean;
  scope: SyncScope;
  /** This Pine is the account's machine in the cloud. */
  isCloud?: true;
  /** Whether settings follow the account on this device. */
  settingsEnabled: boolean;
  settingsSyncedAt?: number;
  /** Settings wait for the person to say which ones to keep. */
  needsSettingsChoice?: true;
  keyMode?: KeyMode;
  isLocked: boolean;
  /** Nothing is uploaded until the person says that this is right. */
  untrustedKey?: UntrustedKeyReason;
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
