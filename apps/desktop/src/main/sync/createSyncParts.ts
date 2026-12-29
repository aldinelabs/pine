import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  AccountKeyError,
  AccountKeys as DeviceKeys,
  createRecoveryCode,
  createSyncService,
  type SyncServiceOptions,
  RecoveryCodeError,
  type AccountKeyStatus,
  type AccountKeyStore,
  type StoredAccountKeys,
  SyncError,
  type SyncService,
} from "@pine/account-sync";
import { createWorkspaceSync } from "@pine/workspace-sync";
import { writePrivateFile, type CredentialStorage } from "../webCredentials";
import {
  UntrustedKeyError,
  type AccountKeys,
  type OpenedKey,
  type SyncParts,
} from "./ports";

/** Gives an access token for one service, a new one if `rejected` is not valid. */
export type AccessTokenFor = (
  resource: string,
  rejected?: string,
) => Promise<string>;

export interface SyncPartsOptions {
  /** Also the resource its tokens are for. */
  url: string;
  /** Whoever runs this machine answers at `url`, not the network. */
  isInternal?: boolean;
  accessTokenFor: AccessTokenFor;
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  /** Node's own WebSocket when absent. */
  openSocket?: SyncServiceOptions["openSocket"];
  storage: CredentialStorage;
  /** Pine's data folder. */
  directory: string;
  device: { id: string; name: string };
  /** Whose sync it is, where the token does not say. */
  accountId?: string;
}

/** Makes the parts of `@pine/account-sync` and `@pine/workspace-sync`. */
export function createSyncParts(options: SyncPartsOptions): SyncParts {
  const { url, accessTokenFor } = options;
  const service = createSyncService({
    url,
    ...(options.isInternal ? { isInternal: true } : {}),
    token: (rejected) => accessTokenFor(url, rejected),
    fetch: (address, init) =>
      options.fetch(
        address instanceof Request ? address.url : String(address),
        init,
      ),
    openSocket:
      options.openSocket ??
      ((address, headers) =>
        // Node's WebSocket takes headers, which the type of the web's lacks.
        new WebSocket(address, { headers } as unknown as string[])),
  });
  return joinSyncParts(service, {
    ...options,
    accountId: async () =>
      options.accountId ?? accountOfToken(await accessTokenFor(url)),
  });
}

export function joinSyncParts(
  service: SyncService,
  options: Pick<SyncPartsOptions, "storage" | "directory" | "device"> &
    Pick<SyncParts, "accountId">,
): SyncParts {
  return {
    service,
    keys: accountKeys(service, options),
    createWorkspaceSync,
    accountId: options.accountId,
  };
}

/** The account key as sync uses it, for whoever is signed in. */
function accountKeys(
  service: SyncService,
  {
    storage,
    directory,
    device,
    accountId,
  }: Parameters<typeof joinSyncParts>[1],
): AccountKeys {
  let current: { account: string; keys: DeviceKeys } | undefined;
  let ownLock: string | undefined;

  async function deviceKeys(): Promise<DeviceKeys> {
    const account = await accountId();
    if (current?.account !== account) {
      ownLock = undefined;
      const store = keyStore(storage, keyFile(directory, account));
      current = {
        account,
        keys: new DeviceKeys({ service, store, deviceName: device.name }),
      };
    }
    return current.keys;
  }

  async function opened(status: AccountKeyStatus): Promise<OpenedKey> {
    // Neither locked nor without a key: going on could hand the service
    // content under a key it chose.
    if (status.kind === "untrusted") throw new UntrustedKeyError(status.reason);
    const offered = await service.keys();
    // The service could name a device that nobody let in.
    const isForged = new Set(
      status.kind === "none"
        ? []
        : status.locks
            .filter(({ isAuthentic }) => isAuthentic === false)
            .map(({ id }) => id),
    );
    const state = offered && {
      ...offered,
      locks: offered.locks.filter(({ id }) => !isForged.has(id)),
    };
    if (
      !state ||
      status.kind === "none" ||
      (status.kind === "open" && status.cipher.keyId !== state.keyId)
    )
      throw new SyncError("rejected", "key_changed");
    ownLock = status.locks.find(({ isThisDevice }) => isThisDevice)?.id;
    return status.kind === "open"
      ? { state, cipher: status.cipher }
      : { state };
  }

  const openedIfAny = async (status: AccountKeyStatus) =>
    status.kind === "none" ? undefined : opened(status);

  return {
    async load() {
      return openedIfAny(await (await deviceKeys()).load());
    },
    async trustService() {
      return openedIfAny(await (await deviceKeys()).trustService());
    },
    async create() {
      return opened(await (await deviceKeys()).create());
    },
    newRecoveryCode: createRecoveryCode,
    async makePrivate(recoveryCode) {
      const keys = await deviceKeys();
      // `AccountSync` compared it with what the person typed.
      const confirmation = recoveryCode;
      return opened(await keys.makePrivate({ recoveryCode, confirmation }));
    },
    async replaceKey(recoveryCode, withoutLocks) {
      const keys = await deviceKeys();
      const confirmation = recoveryCode;
      return opened(
        await keys.replaceKey({ recoveryCode, confirmation, withoutLocks }),
      );
    },
    async unlockWithRecoveryCode(code) {
      const keys = await deviceKeys();
      try {
        return await opened(await keys.unlockWithRecoveryCode(code));
      } catch (error) {
        if (
          error instanceof RecoveryCodeError ||
          isProblem(error, "wrong-secret")
        )
          return undefined;
        throw error;
      }
    },
    async requestUnlock() {
      return (await deviceKeys()).requestUnlock();
    },
    async unlockAnswer(id) {
      const answer = await (await deviceKeys()).unlockAnswer(id);
      if (answer === "waiting" || answer === "refused") return answer;
      // Nothing more comes for this request, so the person asks again.
      if (typeof answer === "string") throw new SyncError("rejected", answer);
      return opened(answer);
    },
    async answerUnlock(request, code) {
      const keys = await deviceKeys();
      if (code === null) {
        await keys.refuseUnlock(request);
        return true;
      }
      try {
        await keys.allowUnlock(request, code);
        return true;
      } catch (error) {
        if (isProblem(error, "wrong-code")) return false;
        throw error;
      }
    },
    thisDeviceLock: () => ownLock,
    async olderCipher(keyId) {
      return (await deviceKeys()).olderCipher(keyId);
    },
    async forget(keyId) {
      await (await deviceKeys()).forget(keyId);
    },
  };
}

function isProblem(error: unknown, problem: AccountKeyError["problem"]) {
  return error instanceof AccountKeyError && error.problem === problem;
}

function keyFile(directory: string, account: string): string {
  const name = createHash("sha256").update(account).digest("hex").slice(0, 32);
  return path.join(directory, "account-keys", `${name}.bin`);
}

/**
 * Rejects when the keys cannot be read. Starting over with new ones would
 * throw away the only thing that opens a private account on this device.
 */
function keyStore(storage: CredentialStorage, file: string): AccountKeyStore {
  const requireStorage = () => {
    if (!storage.isEncryptionAvailable())
      throw new Error("The system's secret storage is not available.");
  };
  return {
    async read() {
      let sealed: string;
      try {
        sealed = await readFile(file, "utf8");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT")
          return undefined;
        throw error;
      }
      requireStorage();
      return JSON.parse(
        storage.decryptString(Buffer.from(sealed, "base64")),
      ) as StoredAccountKeys;
    },
    async write(keys) {
      requireStorage();
      const sealed = storage.encryptString(JSON.stringify(keys));
      await writePrivateFile(file, sealed.toString("base64"));
    },
  };
}

/**
 * Where the sync service is. Pine shows nothing of sync without it. A
 * developer names a local one with PINE_SYNC_URL.
 */
export function syncServiceUrl(env: NodeJS.ProcessEnv): string | undefined {
  const named = env.PINE_SYNC_URL;
  if (!named) return undefined;
  try {
    const url = new URL(named);
    const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return url.protocol === "https:" || (isLocal && url.protocol === "http:")
      ? named.replace(/\/+$/, "")
      : undefined;
  } catch {
    return undefined;
  }
}

/** The account that a token is for. The service checks the token itself. */
export function accountOfToken(token: string): string {
  const payload: unknown = JSON.parse(
    Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"),
  );
  const sub = (payload as { sub?: unknown } | null)?.sub;
  if (typeof sub !== "string" || !sub)
    throw new Error("The access token names no account.");
  return sub;
}
