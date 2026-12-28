import type {
  AccountCipher,
  AccountKeyState,
  SyncService,
  UnlockRequest,
} from "@pine/account-sync";
import type { UntrustedKeyReason } from "../../shared/accountSync";
import type { WorkspaceSync, WorkspaceSyncOptions } from "@pine/workspace-sync";

/** The account key as this device has it; without a cipher it is locked. */
export interface OpenedKey {
  state: AccountKeyState;
  cipher?: AccountCipher;
}

/** The service offers a key that this device must not use unasked. */
export class UntrustedKeyError extends Error {
  constructor(readonly reason: UntrustedKeyReason) {
    super(`The account key is not trusted: ${reason}.`);
  }
}

/**
 * Makes, opens and shares the account key. What returns a key rejects with
 * an `UntrustedKeyError` where only the person can say whether it is right.
 */
export interface AccountKeys {
  /** Undefined while the account has no key. */
  load(): Promise<OpenedKey | undefined>;
  /** Makes the first key, or opens the one another device just made. */
  create(): Promise<OpenedKey>;
  newRecoveryCode(): Promise<string>;
  /** Replaces the key; only this device and the code open the new one. */
  makePrivate(recoveryCode: string): Promise<OpenedKey>;
  /** Replaces a private key for every device but those with these locks. */
  replaceKey(recoveryCode: string, withoutLocks: string[]): Promise<OpenedKey>;
  /** Takes what the service offers, because the person said it is right. */
  trustService(): Promise<OpenedKey | undefined>;
  /** Undefined when the code is wrong. */
  unlockWithRecoveryCode(code: string): Promise<OpenedKey | undefined>;
  requestUnlock(): Promise<{ id: string; code?: string }>;
  unlockAnswer(id: string): Promise<"waiting" | "refused" | OpenedKey>;
  /**
   * Gives the key to the asking device. `code` is what that device shows;
   * false when it does not match. Null refuses.
   */
  answerUnlock(request: UnlockRequest, code: string | null): Promise<boolean>;
  /** The lock this device opens the key with. */
  thisDeviceLock(): string | undefined;
  /** A replaced key, which stays here until `forget`. */
  olderCipher(keyId: string): Promise<AccountCipher | undefined>;
  forget(keyId: string): Promise<void>;
}

/** What `WorkspaceSync` may offer beyond the agreed interface. */
export interface WorkspaceSyncExtras {
  /** Answers the pause before many files are deleted. */
  confirmDeletions?(allow: boolean): Promise<void>;
  /** Files that stay on other devices. */
  elsewhere?(): Promise<Array<{ path: string; device: string }>>;
}

export type ProjectSync = WorkspaceSync & WorkspaceSyncExtras;

/** Everything Pine gets from the sync packages, for one account. */
export interface SyncParts {
  service: SyncService;
  keys: AccountKeys;
  createWorkspaceSync(options: WorkspaceSyncOptions): ProjectSync;
  /** Who is signed in, so nobody's sync goes on in another account. */
  accountId(): Promise<string>;
}
