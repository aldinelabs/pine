import type { AccountCipher, SyncService } from "@pine/account-sync";
import type { AccountDeviceView } from "../../shared/accountSync";
import type { MoveDevice } from "../../shared/sessionMoves";

/** A project as the workspace it is in the cloud. */
export interface MoveWorkspace {
  id: string;
  /** The folders on this device by the id they have in the workspace. */
  folders: Array<{ id: string; path: string }>;
  /** False while its files are not up to date, such as offline or paused. */
  isSynced: boolean;
}

/** What moving conversations needs from the account, its devices and sync. */
export interface SessionMovePorts {
  /** Undefined while nobody is signed in. */
  devices(): Promise<AccountDeviceView[] | undefined>;
  /** Pine cloud's address; without one it is not offered. */
  cloudUrl?: string;
  /** Calls a request channel of another device's Pine, like a browser does. */
  invoke(deviceId: string, channel: string, request: unknown): Promise<unknown>;
  /** Shows the other device's Pine in its window, at this path. */
  openDevice(device: MoveDevice, path: string): Promise<void>;
  /** Undefined for a project that is not a cloud workspace. */
  workspace(projectId: string): Promise<MoveWorkspace | undefined>;
  /** One full round of file sync; rejects when it did not finish. */
  syncNow(projectId: string): Promise<void>;
  /** Undefined while signed out or while the account key is locked. */
  cloud(): Promise<
    | { service: SyncService; cipher: AccountCipher; deviceId: string }
    | undefined
  >;
  /** A workspace changed in the cloud; without an id, anything may have. */
  onChange(listener: (workspaceId?: string) => void): () => void;
}

/**
 * The one place where moving conversations meets the other parts:
 * - `devices`, `invoke`, `openDevice`: `core.deviceLinks` in `main/remote`;
 * - `workspace`, `syncNow`, `cloud`, `onChange`: account sync in `main/sync`.
 * Pass it the core once they are there. Until then it returns undefined, and nothing about it shows.
 */
export function createSessionMovePorts(): SessionMovePorts | undefined {
  return undefined;
}
