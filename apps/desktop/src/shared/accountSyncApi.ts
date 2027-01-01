import type { UnlockRequest } from "@pine/account-sync";
import type { PineApprovalMode } from "./agent";
import type {
  AccountSyncStatus,
  SkippedEntry,
  SyncChoice,
  SyncConflict,
  UntrustedKeyReason,
  UploadSummary,
} from "./accountSync";

export const GET_ACCOUNT_SYNC_CHANNEL = "account-sync:get" as const;
export const REFRESH_ACCOUNT_SYNC_CHANNEL = "account-sync:refresh" as const;
export const SET_SETTINGS_SYNC_CHANNEL = "account-sync:set-settings" as const;
export const LIST_CLOUD_WORKSPACES_CHANNEL =
  "account-sync:cloud-workspaces" as const;
export const PREVIEW_WORKSPACE_SYNC_CHANNEL = "account-sync:preview" as const;
export const START_WORKSPACE_SYNC_CHANNEL = "account-sync:start" as const;
export const STOP_WORKSPACE_SYNC_CHANNEL = "account-sync:stop" as const;
export const ADD_CLOUD_WORKSPACE_CHANNEL =
  "account-sync:add-workspace" as const;
export const DELETE_CLOUD_WORKSPACE_CHANNEL =
  "account-sync:delete-workspace" as const;
export const GET_WORKSPACE_SYNC_FILES_CHANNEL = "account-sync:files" as const;
export const CHOOSE_WORKSPACE_SYNC_CHANNEL = "account-sync:choose" as const;
export const RESOLVE_SYNC_CONFLICT_CHANNEL = "account-sync:resolve" as const;
export const MERGE_SYNC_CONFLICT_CHANNEL = "account-sync:merge" as const;
export const CONFIRM_SYNC_DELETIONS_CHANNEL =
  "account-sync:confirm-deletions" as const;
export const GET_SYNC_PRIVACY_CHANNEL = "account-sync:privacy" as const;
export const NEW_RECOVERY_CODE_CHANNEL =
  "account-sync:new-recovery-code" as const;
export const MAKE_SYNC_PRIVATE_CHANNEL = "account-sync:make-private" as const;
export const UNLOCK_SYNC_CHANNEL = "account-sync:unlock" as const;
export const REQUEST_SYNC_UNLOCK_CHANNEL =
  "account-sync:request-unlock" as const;
export const ANSWER_SYNC_UNLOCK_CHANNEL = "account-sync:answer-unlock" as const;
export const OPEN_SYNC_PASSKEY_CHANNEL = "account-sync:open-passkey" as const;
export const REMOVE_SYNC_LOCK_CHANNEL = "account-sync:remove-lock" as const;
export const REMOVE_SYNC_DEVICE_CHANNEL = "account-sync:remove-device" as const;
export const TRUST_SYNC_KEY_CHANNEL = "account-sync:trust-key" as const;

/** Main → renderer: the whole status, on every change. */
export const ACCOUNT_SYNC_CHANGED_CHANNEL = "account-sync:changed" as const;
/** Main → renderer: settings from another device were applied here. */
export const SYNCED_SETTINGS_APPLIED_CHANNEL =
  "account-sync:settings-applied" as const;

/**
 * What can keep sync from working, in `message` of a project's status and of
 * the indicator. Anything else found there is a detail in English.
 */
export const SYNC_PROBLEMS = [
  /** The cloud copy was deleted, on another device or on the web. */
  "cloud-deleted",
  /** Pine stopped before deleting many files at once. */
  "many-deletions",
  /** A folder of the project is not there. */
  "folder-missing",
  /** The person has to say whether a changed account key is right. */
  "key-untrusted",
  /** The account's plan keeps no projects; nothing new goes up. */
  "needs-plan",
  "failed",
] as const;
export type SyncProblem = (typeof SYNC_PROBLEMS)[number];

export function isSyncProblem(value: unknown): value is SyncProblem {
  return (SYNC_PROBLEMS as readonly unknown[]).includes(value);
}

/** Why a request could not be done; shown in plain words. */
export type SyncRequestProblem =
  | "signed-out"
  | "offline"
  | "locked"
  | "full"
  | "not-allowed"
  /** The account's plan keeps no projects. */
  | "needs-plan"
  /** Nor can those in the cloud move to a new key on it. */
  | "plan-to-move"
  | "wrong-code"
  | "key-untrusted"
  /** What an earlier key sealed is still being sealed with the new one. */
  | "unfinished"
  /** The account has no key yet, which only a person's own device makes. */
  | "no-key"
  | "failed";

export type SyncResult<T extends object = object> =
  ({ ok: true } & T) | { ok: false; problem: SyncRequestProblem };

/** Why a project is not in step with the cloud after a round for it. */
export type ProjectSyncProblem =
  | SyncRequestProblem
  | SyncProblem
  /** Sync is not on for the project. */
  | "off"
  /** Files are being written or the key is being replaced; try again soon. */
  | "busy";

export type ProjectSyncResult =
  { ok: true } | { ok: false; problem: ProjectSyncProblem };

export interface SetSettingsSyncRequest {
  enabled: boolean;
  /** Which settings win where the account and this device differ. */
  keep?: "account" | "device";
}

/** A setting by its id in `syncedSettings.ts`. */
export type SyncedSettingId = string;

export type SetSettingsSyncResult = SyncResult<{
  /** Both have settings and they differ; ask, then send `keep`. */
  choice?: { differing: SyncedSettingId[]; accountChangedAt: number };
}>;

export interface CloudWorkspaceView {
  id: string;
  name: string;
  /** The name of its icon, which may be one this version does not have. */
  icon?: string;
  folders: number;
  bytes: number;
  updatedAt: number;
  /** The project on this device that syncs with it. */
  projectId?: string;
}

export interface StartWorkspaceSyncRequest {
  projectId: string;
  /** What the person changed on the summary. */
  choices: Record<string, SyncChoice>;
}

export interface AddCloudWorkspaceRequest {
  workspaceId: string;
  /**
   * Pine makes the project's folder inside this one. Pine Cloud has a place
   * of its own for it.
   */
  parentPath?: string;
}

export interface ProjectSyncFiles {
  skipped: SkippedEntry[];
  choices: Record<string, SyncChoice>;
  conflicts: SyncConflict[];
  /** Files that stay on another device; only their names are here. */
  elsewhere: Array<{ path: string; device: string }>;
}

export interface ResolveSyncConflictRequest {
  projectId: string;
  conflictId: string;
  keep: "this" | "other" | "both";
}

export interface SyncLockView {
  id: string;
  kind: "device" | "passkey" | "recovery";
  name: string;
  createdAt: number;
  isThisDevice: boolean;
}

export type UnlockRequestView = Pick<
  UnlockRequest,
  "id" | "name" | "createdAt"
>;

export type SyncPasskeyPurpose = "add" | "unlock";

export interface RemoveSyncDeviceRequest {
  lockId: string;
  typed: string;
}

export interface SyncPrivacy {
  locks: SyncLockView[];
  /** Other devices waiting to be let in. */
  requests: UnlockRequestView[];
  /**
   * This device's own request, while another device can still answer. The
   * person types `code` there.
   */
  waiting?: { id: string; code?: string };
  /** The last request of this device was refused. */
  isRefused: boolean;
}

export interface AccountSyncApi {
  status(): Promise<AccountSyncStatus>;
  /** Looks for changes now and reads the usage again. */
  refresh(): Promise<AccountSyncStatus>;
  onChanged(listener: (status: AccountSyncStatus) => void): () => void;
  onSettingsApplied(listener: (ids: SyncedSettingId[]) => void): () => void;
  setSettings(request: SetSettingsSyncRequest): Promise<SetSettingsSyncResult>;

  cloudWorkspaces(): Promise<SyncResult<{ workspaces: CloudWorkspaceView[] }>>;
  preview(projectId: string): Promise<SyncResult<{ summary: UploadSummary }>>;
  start(request: StartWorkspaceSyncRequest): Promise<SyncResult>;
  stop(request: {
    projectId: string;
    deleteCloud: boolean;
  }): Promise<SyncResult>;
  addWorkspace(
    request: AddCloudWorkspaceRequest,
  ): Promise<SyncResult<{ projectId: string }>>;
  deleteWorkspace(workspaceId: string): Promise<SyncResult>;
  files(projectId: string): Promise<ProjectSyncFiles>;
  choose(request: {
    projectId: string;
    path: string;
    choice: SyncChoice | null;
  }): Promise<SyncResult>;
  resolve(request: ResolveSyncConflictRequest): Promise<SyncResult>;
  /** Starts a conversation in the project that merges the two versions. */
  mergeWithAgent(request: {
    projectId: string;
    conflictId: string;
    approvalMode: PineApprovalMode;
    locale: "en-US" | "zh-CN";
  }): Promise<SyncResult<{ sessionId: string }>>;
  confirmDeletions(request: {
    projectId: string;
    allow: boolean;
  }): Promise<SyncResult>;

  privacy(): Promise<SyncPrivacy>;
  newRecoveryCode(): Promise<string>;
  /** `typed` must be the code from `newRecoveryCode`. */
  makePrivate(typed: string): Promise<SyncResult>;
  unlock(recoveryCode: string): Promise<SyncResult>;
  requestUnlock(): Promise<SyncResult>;
  /** `code` is what the asking device shows; null refuses. */
  answerUnlock(request: {
    id: string;
    code: string | null;
  }): Promise<SyncResult>;
  /**
   * Opens Aldine Account's passkey page in the browser. To unlock, this device
   * asks as in `requestUnlock`, and the page takes its code.
   */
  /** With `url`, the page is for this browser to open. */
  openPasskeyPage(
    purpose: SyncPasskeyPurpose,
  ): Promise<SyncResult<{ url?: string }>>;
  removeLock(id: string): Promise<SyncResult>;
  /**
   * Shuts a device out with a new key and recovery code. `typed` must be the
   * code from `newRecoveryCode`.
   */
  removeDevice(request: RemoveSyncDeviceRequest): Promise<SyncResult>;
  /** Goes on although the key changed. `reason` is what the person was told. */
  trustKey(reason: UntrustedKeyReason): Promise<SyncResult>;
}
