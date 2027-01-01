/**
 * What Pine and the services of an account exchange. `docs/account-sync.md`
 * describes the endpoints; the services keep their own copy of these shapes.
 * All binary values are base64url without padding.
 */

/** A device of the account. The service that signs people in keeps the list. */
export interface AccountDevice {
  /** The device's P-256 public key from `@pine/rc-protocol`, base64url. */
  id: string;
  name: string;
  kind: "desktop" | "server" | "cloud" | "web";
  /** Present while the device can be connected to. */
  host?: {
    /** The signaling room for devices that are not paired yet. */
    room: string;
    signaling: string;
  };
  createdAt: number;
  lastSeenAt: number;
}

/** What a device says about itself; everything else is set by the service. */
export type DeviceRegistration = Pick<
  AccountDevice,
  "id" | "name" | "kind" | "host"
> & {
  /** The person turned Remote Control on again after removing this device. */
  rejoin?: true;
};

/**
 * Who can open the account's key. `managed`: the service keeps it for the
 * person. `private`: only the person's own locks open it.
 */
export type KeyMode = "managed" | "private";

/** One way to open the account key. The service cannot open any of them. */
export interface KeyLock {
  id: string;
  kind: "device" | "passkey" | "recovery";
  name: string;
  /** The sealed account key with what its kind needs to open it. */
  data: string;
  createdAt: number;
}

export interface AccountKeyState {
  /** Changes whenever the account key itself is replaced. */
  keyId: string;
  mode: KeyMode;
  /** The key itself, only in managed mode. */
  key?: string;
  locks: KeyLock[];
}

/** A signed-in device that asks another one to unlock the key for it. */
export interface UnlockRequest {
  id: string;
  name: string;
  /** An ephemeral P-256 ECDH public key. */
  publicKey: string;
  createdAt: number;
}

export interface SyncedSetting {
  /** Sealed JSON; null once the setting went back to its default. */
  value: string | null;
  changedAt: number;
  deviceId: string;
  keyId: string;
}

export interface SettingsState {
  revision: number;
  items: Record<string, SyncedSetting>;
}

export interface CloudWorkspace {
  id: string;
  keyId: string;
  /** Sealed `WorkspaceInfo`. */
  info: string;
  head: number;
  bytes: number;
  createdAt: number;
  updatedAt: number;
}

/** The plain content of `CloudWorkspace.info`. */
export interface WorkspaceInfo {
  name: string;
  /** The name of the project's icon. Devices ignore one they do not know. */
  icon?: string;
  folders: Array<{ id: string; name: string }>;
}

/** The folder id that holds conversations. No folder of a person has it. */
export const SESSIONS_FOLDER = "pine";

interface SessionContent {
  /**
   * Which version of the conversation lies beside this. It stays the same
   * while only the device changes.
   */
  content?: number;
}

/** Where a conversation can go on. Kept beside it in the workspace. */
export type SessionPlace = SessionContent &
  (
    | {
        state: "here";
        deviceId: string;
        since: number;
        /** What that device is called, for devices that cannot look it up. */
        name?: string;
        /**
         * The device works on it, as of this time by its clock. What it
         * writes meanwhile is not beside this yet.
         */
        running?: number;
        /** Background tasks go on there, and end when it goes elsewhere. */
        tasks?: true;
      }
    /** Handed over, and not taken yet. `from` may still take it back. */
    | { state: "moving"; from: string; to: string; since: number }
  );

/** A file as the service sees it: no name, no content. */
export interface RemoteFile {
  /** Keyed hash of the path. */
  key: string;
  /** Sealed `FileMeta`. */
  meta: string;
  /** Ids of the chunks, in the order of the file. */
  chunks: string[];
}

/** The plain content of `RemoteFile.meta`. */
export interface FileMeta {
  /** `<folder id>/<path>`, with forward slashes, in Unicode NFC. */
  path: string;
  size: number;
  mtimeMs: number;
  /** SHA-256 of the whole file. */
  hash: string;
  isExecutable?: boolean;
  /** The file stays on this device; only its name is known elsewhere. */
  onlyOn?: string;
}

export interface FileChange {
  key: string;
  /** Null when the file was deleted. */
  file: RemoteFile | null;
}

export interface WorkspaceChanges {
  head: number;
  /** True when `changes` is the whole workspace, not only what is new. */
  isComplete: boolean;
  changes: FileChange[];
}

export type CommitResult =
  | { kind: "committed"; head: number }
  /** Someone else committed first. Read the changes, merge, and try again. */
  | { kind: "behind"; head: number }
  | { kind: "missing-chunks"; chunks: string[] }
  | { kind: "full"; bytes: number; limit: number };

/** Sealed content on its way to or from the service. */
export interface SealedChunk {
  id: string;
  data: Uint8Array;
}

export type SyncEvent =
  | { type: "settings"; revision: number }
  | { type: "workspace"; id: string; head: number }
  | { type: "workspaces" }
  | { type: "keys" };

export interface StorageUsage {
  bytes: number;
  limit: number;
}

/** `needs-plan`: the account's plan does not have what was tried. */
export type SyncFailure =
  | "signed-out"
  | "offline"
  | "unavailable"
  | "not-allowed"
  | "needs-plan"
  | "rejected";

export class SyncError extends Error {
  constructor(
    readonly reason: SyncFailure,
    message: string = reason,
  ) {
    super(message);
  }
}

/** The sync service, as the rest of Pine uses it. Every method may throw a `SyncError`. */
export interface SyncService {
  keys(): Promise<AccountKeyState | undefined>;
  /** Makes the first key, or replaces it. Fails if `previous` is not current. */
  setKeys(
    state: AccountKeyState,
    previous: string | undefined,
  ): Promise<AccountKeyState>;
  addLock(keyId: string, lock: KeyLock): Promise<void>;
  removeLock(keyId: string, lockId: string): Promise<void>;
  requestUnlock(request: Omit<UnlockRequest, "createdAt">): Promise<void>;
  unlockRequests(): Promise<UnlockRequest[]>;
  /** Answers with the key sealed to the request's public key; null refuses. */
  answerUnlock(requestId: string, sealedKey: string | null): Promise<void>;
  /** Undefined while nobody has answered; null when refused. */
  unlockAnswer(requestId: string): Promise<string | null | undefined>;

  settings(): Promise<SettingsState>;
  /** Merges item by item: the later `changedAt` wins. Returns the outcome. */
  putSettings(items: Record<string, SyncedSetting>): Promise<SettingsState>;

  workspaces(): Promise<CloudWorkspace[]>;
  createWorkspace(
    workspace: Pick<CloudWorkspace, "id" | "keyId" | "info">,
  ): Promise<CloudWorkspace>;
  updateWorkspace(id: string, info: string): Promise<void>;
  /** The files can be brought back for 30 days. */
  deleteWorkspace(id: string): Promise<void>;
  changes(id: string, since: number): Promise<WorkspaceChanges>;
  missingChunks(id: string, chunks: string[]): Promise<string[]>;
  uploadChunks(id: string, chunks: SealedChunk[]): Promise<void>;
  downloadChunks(id: string, chunks: string[]): Promise<SealedChunk[]>;
  commit(
    id: string,
    base: number,
    changes: FileChange[],
  ): Promise<CommitResult>;
  usage(): Promise<StorageUsage>;

  /** Calls back until the returned function is called; reconnects by itself. */
  listen(onEvent: (event: SyncEvent) => void): () => void;
}

/** Seals what leaves the device. Made from the opened account key. */
export interface AccountCipher {
  readonly keyId: string;
  seal(purpose: SealPurpose, content: Uint8Array): Promise<string>;
  unseal(purpose: SealPurpose, sealed: string): Promise<Uint8Array>;
  /** The same content gives the same id within one workspace, and only there. */
  chunkId(workspaceId: string, content: Uint8Array): Promise<string>;
  sealChunk(
    workspaceId: string,
    id: string,
    content: Uint8Array,
  ): Promise<Uint8Array>;
  /** Throws when the content does not belong to `id`. */
  unsealChunk(
    workspaceId: string,
    id: string,
    sealed: Uint8Array,
  ): Promise<Uint8Array>;
  fileKey(workspaceId: string, path: string): Promise<string>;
}

/** Bound into the seal, so nothing can be moved to another place. */
export type SealPurpose =
  | `setting/${string}`
  | `workspace/${string}/info`
  | `workspace/${string}/file/${string}`;

export const CHUNK_BYTES = 4 * 1024 * 1024;
/** One upload or download request carries at most this much sealed content. */
export const MOST_TRANSFER_BYTES = 16 * 1024 * 1024;
export const MOST_CHANGES_PER_COMMIT = 2_000;

/**
 * Undefined when the account may not have what is read. Settings and
 * workspaces are switched one by one, and one goes on without the other.
 */
export async function ifAllowed<T>(
  reading: Promise<T>,
): Promise<T | undefined> {
  try {
    return await reading;
  } catch (error) {
    if (error instanceof SyncError && error.reason === "not-allowed")
      return undefined;
    throw error;
  }
}
