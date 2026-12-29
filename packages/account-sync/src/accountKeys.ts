import {
  accountKeyId,
  createAccountCipher,
  generateAccountKey,
} from "./cipher";
import { createUnlockCode, readRecoveryCode, unlockCodeSecret } from "./codes";
import { fromBase64Url, randomBytes, toBase64Url } from "./encoding";
import {
  createKeyPair,
  createLock,
  type HeldKey,
  isLockAuthentic,
  isSuccessor,
  type KeyPair,
  type LockSecret,
  openLock,
  openOlderKeys,
  readDevicePublicKey,
  readPasskeyCredential,
  sealTo,
  unsealFrom,
} from "./locks";
import {
  deriveMacKey,
  KEY_BYTES,
  mac,
  SealError,
  sealContext,
} from "./primitives";
import {
  type AccountCipher,
  type AccountKeyState,
  type KeyLock,
  type KeyMode,
  SyncError,
  ifAllowed,
  type SyncService,
  type UnlockRequest,
} from "./types";

export const UNLOCK_REQUEST_TTL_MS = 15 * 60_000;

interface StoredKey {
  keyId: string;
  mode: KeyMode;
  key: string;
}

/** What a device remembers. The host seals it with the system's secret storage. */
export interface StoredAccountKeys {
  version: 1;
  /** This device's own lock. */
  device: KeyPair & { id: string };
  current?: StoredKey;
  /** A key on its way to the service; whether it arrived may be unknown. */
  pending?: StoredKey;
  /** Replaced keys, until `forget`: content may not be sealed anew yet. */
  older?: StoredKey[];
  /** The device was unlocked, but its own lock is still to be added. */
  needsLock?: boolean;
}

/**
 * One account's keys on this device; every account needs its own. `read`
 * rejects when there is something that cannot be read.
 */
export interface AccountKeyStore {
  read(): Promise<StoredAccountKeys | undefined>;
  write(keys: StoredAccountKeys): Promise<void>;
}

export interface AccountLock extends Omit<KeyLock, "data"> {
  isThisDevice: boolean;
  /**
   * Whether someone with the account key made it, with this name. Undefined
   * while this device is locked. Do not offer or trust one that is false.
   */
  isAuthentic?: boolean;
}

export type AccountKeyStatus =
  /** The account has no key yet. */
  | { kind: "none" }
  | {
      kind: "open";
      mode: KeyMode;
      locks: AccountLock[];
      cipher: AccountCipher;
    }
  /**
   * Another lock has to be opened. `replaced`: this device had the key
   * before, and it changed in a way the device cannot follow by itself.
   */
  | { kind: "locked"; reason: "new-device" | "replaced"; locks: AccountLock[] }
  /**
   * This device holds a private key and the service offers something it could
   * have made up itself. `missing`: it says there is no key. `exposed`: it
   * has a key it can read. Right only if the person did that elsewhere;
   * `trustService` goes on.
   */
  | { kind: "untrusted"; reason: "missing" | "exposed" };

export type AccountKeyProblem =
  /** The recovery code or passkey opens none of the account's locks. */
  | "wrong-secret"
  /** The code is not the one the asking device shows. */
  | "wrong-code"
  /** The recovery code typed to confirm it is another one. */
  | "not-confirmed"
  /** Only possible while this device is unlocked. */
  | "locked"
  /** Not possible in the mode the account is in. */
  | "wrong-mode"
  /** Content still needs an older key. Seal it anew first. */
  | "unfinished"
  /** Only passkeys can be removed one by one; see `replaceKey`. */
  | "not-removable"
  /** The service answered with a key that is not what it says. */
  | "damaged";

export class AccountKeyError extends Error {
  constructor(readonly problem: AccountKeyProblem) {
    super(`Account key: ${problem}.`);
    this.name = "AccountKeyError";
  }
}

export interface PasskeySecret {
  /** base64url. */
  credentialId: string;
  name: string;
  /** From `readPasskeyPrf`. */
  secret: Uint8Array;
}

export interface NewLocks {
  /** From `createRecoveryCode`, shown to the person before. */
  recoveryCode: string;
  /** What the person typed back to show it is written down. */
  confirmation: string;
  passkeys?: PasskeySecret[];
}

export interface AccountKeysOptions {
  service: SyncService;
  store: AccountKeyStore;
  /** Names this device's lock. */
  deviceName: string;
  /** Names the lock of the recovery code. */
  recoveryName?: string;
  now?: () => number;
}

interface OpenUnlockRequest {
  pair: KeyPair;
  secret: Uint8Array;
}

/**
 * The account's key on one device: making it, opening it, replacing it. All
 * methods may throw a `SyncError` or an `AccountKeyError`, and those that
 * take a recovery code a `RecoveryCodeError`.
 */
export class AccountKeys {
  private readonly now: () => number;
  /** Requests this device made. Lost on restart; the person asks again. */
  private readonly requests = new Map<string, OpenUnlockRequest>();
  private last: Promise<unknown> = Promise.resolve();

  constructor(private readonly options: AccountKeysOptions) {
    this.now = options.now ?? Date.now;
  }

  /** Reads what the service has and follows it as far as that is safe. */
  load(): Promise<AccountKeyStatus> {
    return this.exclusively(() => this.follow());
  }

  /** Makes the first, managed key. If there is one already, opens that. */
  create(): Promise<AccountKeyStatus> {
    return this.exclusively(async () => {
      const status = await this.follow();
      if (status.kind !== "none") return status;
      const next = await newKey();
      const state = await this.propose(
        next,
        {
          keyId: next.keyId,
          mode: "managed",
          key: toBase64Url(next.key),
          locks: [],
        },
        undefined,
      );
      return state ? this.adopt(next, state) : this.follow();
    });
  }

  /**
   * Turns private mode on. The service has seen the key used so far, so
   * there is a new one, and everything has to be sealed anew with it.
   */
  makePrivate(locks: NewLocks): Promise<AccountKeyStatus> {
    return this.exclusively(async () => {
      const { state, held } = await this.opened("managed");
      return this.replace(state, held, locks, []);
    });
  }

  /**
   * Replaces a private key, to shut out a lost device or a recovery code
   * someone saw. Other devices stay unlocked, except those in `withoutLocks`;
   * passkeys stay only when they are given again.
   */
  replaceKey(
    options: NewLocks & { withoutLocks?: string[] },
  ): Promise<AccountKeyStatus> {
    return this.exclusively(async () => {
      const { state, held, stored } = await this.opened("private");
      const devices: KeyLock[] = [];
      for (const lock of state.locks)
        if (
          lock.kind === "device" &&
          lock.id !== stored.device.id &&
          !options.withoutLocks?.includes(lock.id) &&
          // The service could have added a lock of its own.
          (await isLockAuthentic(held, lock))
        )
          devices.push(lock);
      return this.replace(state, held, options, devices);
    });
  }

  /**
   * Turns private mode off: hands the key to the service, which can read
   * everything from then on, so there is nothing to seal anew.
   */
  makeManaged(): Promise<AccountKeyStatus> {
    return this.exclusively(async () => {
      const { state, held } = await this.opened("private");
      // Older keys live in the locks, which go away now.
      const used = await this.usedKeyIds();
      used.delete(state.keyId);
      if (used.size > 0) throw new AccountKeyError("unfinished");
      const next = await this.propose(
        held,
        {
          keyId: held.keyId,
          mode: "managed",
          key: toBase64Url(held.key),
          locks: [],
        },
        state.keyId,
      );
      return next ? this.adopt(held, next) : this.follow();
    });
  }

  async unlockWithRecoveryCode(text: string): Promise<AccountKeyStatus> {
    const code = await readRecoveryCode(text);
    return this.unlock({ kind: "recovery", code });
  }

  unlockWithPasskey(
    passkey: Pick<PasskeySecret, "credentialId" | "secret">,
  ): Promise<AccountKeyStatus> {
    return this.unlock({ kind: "passkey", ...passkey });
  }

  /**
   * Asks the account's other devices. The person types `code` on one of
   * them; it must reach that device through the person only.
   */
  async requestUnlock(): Promise<{
    id: string;
    code: string;
    expiresAt: number;
  }> {
    const pair = await createKeyPair();
    const code = createUnlockCode();
    const secret = await unlockCodeSecret(code, pair.publicKey);
    if (!secret) throw new Error("Invalid unlock code.");
    const name = this.options.deviceName;
    const id = await requestId(secret, pair.publicKey, name);
    const expiresAt = this.now() + UNLOCK_REQUEST_TTL_MS;
    await this.options.service.requestUnlock({
      id,
      name,
      publicKey: pair.publicKey,
    });
    this.requests.set(id, { pair, secret });
    return { id, code, expiresAt };
  }

  /**
   * `invalid`: the answer was not made with the code on this device, or the
   * key changed meanwhile. Nothing of it is used.
   */
  async unlockAnswer(
    id: string,
  ): Promise<"waiting" | "refused" | "expired" | "invalid" | AccountKeyStatus> {
    const request = this.requests.get(id);
    if (!request) return "expired";
    let answer: string | null | undefined;
    try {
      answer = await this.options.service.unlockAnswer(id);
    } catch (error) {
      if (!(error instanceof SyncError) || error.reason !== "rejected")
        throw error;
      this.requests.delete(id);
      return "expired";
    }
    if (answer === undefined) return "waiting";
    if (answer === null) {
      this.requests.delete(id);
      return "refused";
    }
    let key: Uint8Array;
    try {
      key = await unsealFrom(
        request.pair,
        "unlock-answer",
        [id],
        answer,
        request.secret,
      );
    } catch {
      this.requests.delete(id);
      return "invalid";
    }
    const status = await this.exclusively(async () => {
      const state = await this.options.service.keys();
      if (
        state?.mode !== "private" ||
        key.length !== KEY_BYTES ||
        (await accountKeyId(key)) !== state.keyId
      )
        return "invalid" as const;
      return this.enter({ keyId: state.keyId, key }, state);
    });
    this.requests.delete(id);
    return status;
  }

  /**
   * Unlocks the device that asked, once the person typed the code it shows.
   * With a wrong code nothing is sent, so they can type it again.
   */
  allowUnlock(request: UnlockRequest, code: string): Promise<void> {
    return this.exclusively(async () => {
      const { held } = await this.opened("private");
      const secret = await unlockCodeSecret(code, request.publicKey);
      if (
        !secret ||
        (await requestId(secret, request.publicKey, request.name)) !==
          request.id
      )
        throw new AccountKeyError("wrong-code");
      await this.options.service.answerUnlock(
        request.id,
        await sealTo(
          request.publicKey,
          "unlock-answer",
          [request.id],
          held.key,
          secret,
        ),
      );
    });
  }

  async refuseUnlock(request: Pick<UnlockRequest, "id">): Promise<void> {
    await this.options.service.answerUnlock(request.id, null);
  }

  addPasskey(passkey: PasskeySecret): Promise<AccountKeyStatus> {
    return this.exclusively(async () => {
      const { state, held } = await this.opened("private");
      await this.addLock(held, passkey.name, { kind: "passkey", ...passkey });
      for (const lock of state.locks)
        if (readPasskeyCredential(lock) === passkey.credentialId)
          await this.options.service.removeLock(state.keyId, lock.id);
      return this.follow();
    });
  }

  /**
   * The new code works before the old one is removed. Someone who kept a
   * copy of the old lock could still open it; `replaceKey` ends that.
   */
  replaceRecoveryCode(
    codes: Pick<NewLocks, "recoveryCode" | "confirmation">,
  ): Promise<AccountKeyStatus> {
    return this.exclusively(async () => {
      const { state, held } = await this.opened("private");
      const code = await confirmedCode(codes);
      await this.addLock(held, this.recoveryName, { kind: "recovery", code });
      for (const lock of state.locks)
        if (lock.kind === "recovery")
          await this.options.service.removeLock(state.keyId, lock.id);
      return this.follow();
    });
  }

  removePasskey(lockId: string): Promise<AccountKeyStatus> {
    return this.exclusively(async () => {
      const { state } = await this.opened("private");
      const lock = state.locks.find(({ id }) => id === lockId);
      if (lock && lock.kind !== "passkey")
        throw new AccountKeyError("not-removable");
      if (lock) await this.options.service.removeLock(state.keyId, lockId);
      return this.follow();
    });
  }

  /** Goes on after `untrusted`, because the person said it is right. */
  trustService(): Promise<AccountKeyStatus> {
    return this.exclusively(async () => {
      const stored = await this.stored();
      await this.write({
        ...stored,
        current: undefined,
        pending: undefined,
        older: withOlder(stored),
      });
      return this.follow();
    });
  }

  /** Opens content that is still sealed with a key that was replaced. */
  async olderCipher(keyId: string): Promise<AccountCipher | undefined> {
    const older = (await this.stored()).older?.find(
      (key) => key.keyId === keyId,
    );
    return older && createAccountCipher(fromBase64Url(older.key));
  }

  /** Call once nothing is sealed with the older key any more. */
  forget(keyId: string): Promise<void> {
    return this.exclusively(async () => {
      const stored = await this.stored();
      await this.write({
        ...stored,
        older: stored.older?.filter((key) => key.keyId !== keyId),
      });
    });
  }

  private get recoveryName(): string {
    return this.options.recoveryName ?? "Recovery code";
  }

  private async follow(): Promise<AccountKeyStatus> {
    const stored = await this.stored();
    const { current } = stored;
    const wasPrivate = current?.mode === "private";
    const state = await this.options.service.keys();
    if (!state)
      return wasPrivate
        ? { kind: "untrusted", reason: "missing" }
        : { kind: "none" };

    const known = [current, stored.pending].find(
      (key) => key?.keyId === state.keyId,
    );
    if (state.mode === "managed") {
      const key = await readManagedKey(state);
      // The key this device kept to itself can only come from a device that
      // turned private mode off. Any other could be the service's own.
      if (wasPrivate && !known) return { kind: "untrusted", reason: "exposed" };
      return this.adopt({ keyId: state.keyId, key }, state);
    }
    if (known) {
      // The service has had this key, so calling it private is not true.
      if (known.mode === "managed")
        return { kind: "untrusted", reason: "exposed" };
      const held = { keyId: known.keyId, key: fromBase64Url(known.key) };
      return stored.needsLock
        ? this.enter(held, state)
        : this.adopt(held, state);
    }
    if (current && wasPrivate) {
      const held = await openSuccessor(stored, current, state);
      if (held) return this.adopt(held, state);
    }
    return {
      kind: "locked",
      reason: current ? "replaced" : "new-device",
      locks: state.locks.map((lock) => describeLock(lock, stored.device.id)),
    };
  }

  private unlock(
    secret: Exclude<LockSecret, { kind: "device" }>,
  ): Promise<AccountKeyStatus> {
    return this.exclusively(async () => {
      const state = await this.options.service.keys();
      if (state?.mode !== "private") throw new AccountKeyError("wrong-mode");
      for (const lock of state.locks) {
        if (
          lock.kind !== secret.kind ||
          (secret.kind === "passkey" &&
            readPasskeyCredential(lock) !== secret.credentialId)
        )
          continue;
        const held = await openLock(state.keyId, lock, secret).catch(
          ignoreSeal,
        );
        if (held) return this.enter(held, state);
      }
      throw new AccountKeyError("wrong-secret");
    });
  }

  /** Adopts a key the person unlocked, and gives this device its own lock. */
  private async enter(
    held: HeldKey,
    state: AccountKeyState,
  ): Promise<AccountKeyStatus> {
    await this.adopt(held, state, { needsLock: true });
    const { device } = await this.stored();
    const own = state.locks.find(({ id }) => id === device.id);
    if (
      !own ||
      readDevicePublicKey(own) !== device.publicKey ||
      !(await isLockAuthentic(held, own))
    ) {
      let lock: KeyLock;
      try {
        lock = await this.addLock(
          held,
          this.options.deviceName,
          { kind: "device", publicKey: device.publicKey },
          device.id,
        );
      } catch (error) {
        // The key is open all the same; the next `load` tries again.
        if (!(error instanceof SyncError)) throw error;
        return this.describe(held, state, device.id);
      }
      state = {
        ...state,
        locks: [...state.locks.filter(({ id }) => id !== lock.id), lock],
      };
    }
    return this.adopt(held, state, { needsLock: undefined });
  }

  /** Remembers the key, and with it the older ones its locks bring along. */
  private async adopt(
    held: HeldKey,
    state: AccountKeyState,
    extra: Pick<StoredAccountKeys, "needsLock"> = {},
  ): Promise<AccountKeyStatus> {
    const stored = await this.stored();
    const isNew = stored.current?.keyId !== held.keyId;
    const next: StoredAccountKeys = {
      ...stored,
      ...extra,
      current: storedKey(held, state.mode),
    };
    if (stored.pending?.keyId === held.keyId) next.pending = undefined;
    if (isNew) {
      const brought: StoredKey[] = [];
      for (const lock of state.locks)
        if (await isLockAuthentic(held, lock))
          for (const older of await openOlderKeys(held, lock))
            brought.push(storedKey(older, "private"));
      next.older = withOlder(stored, brought).filter(
        ({ keyId }) => keyId !== held.keyId,
      );
    }
    if (JSON.stringify(next) !== JSON.stringify(stored)) await this.write(next);
    return this.describe(held, state, stored.device.id);
  }

  private async describe(
    held: HeldKey,
    state: AccountKeyState,
    deviceId: string,
  ): Promise<AccountKeyStatus> {
    return {
      kind: "open",
      mode: state.mode,
      cipher: await createAccountCipher(held.key),
      locks: await Promise.all(
        state.locks.map(async (lock) => ({
          ...describeLock(lock, deviceId),
          isAuthentic: await isLockAuthentic(held, lock),
        })),
      ),
    };
  }

  /** What changing something needs: the open key and the service's state. */
  private async opened(mode: KeyMode): Promise<{
    state: AccountKeyState;
    held: HeldKey;
    stored: StoredAccountKeys;
  }> {
    const status = await this.follow();
    if (status.kind !== "open") throw new AccountKeyError("locked");
    const [state, stored] = await Promise.all([
      this.options.service.keys(),
      this.stored(),
    ]);
    if (stored.current?.keyId !== state?.keyId || !stored.current || !state)
      throw new SyncError("rejected", "key_changed");
    if (state.mode !== mode) throw new AccountKeyError("wrong-mode");
    const { keyId, key } = stored.current;
    return { state, stored, held: { keyId, key: fromBase64Url(key) } };
  }

  private async replace(
    state: AccountKeyState,
    previous: HeldKey,
    codes: NewLocks,
    devices: KeyLock[],
  ): Promise<AccountKeyStatus> {
    const code = await confirmedCode(codes);
    const stored = await this.stored();
    // Without these a device that starts later could not read what is not
    // sealed anew yet, if this one stops half way.
    const used = await this.usedKeyIds();
    const older = [
      previous,
      ...(stored.older ?? [])
        .filter(({ keyId }) => used.has(keyId) && keyId !== previous.keyId)
        .map(({ keyId, key }) => ({ keyId, key: fromBase64Url(key) })),
    ];
    const next = await newKey();
    const createdAt = this.now();
    const make = (
      name: string,
      secret: LockSecret,
      options: { id?: string; createdAt?: number; previous?: HeldKey } = {},
    ) => createLock(next, { name, secret, older, createdAt, ...options });

    const locks = await Promise.all([
      make(
        this.options.deviceName,
        { kind: "device", publicKey: stored.device.publicKey },
        { id: stored.device.id },
      ),
      make(this.recoveryName, { kind: "recovery", code }),
      ...(codes.passkeys ?? []).map((passkey) =>
        make(passkey.name, { kind: "passkey", ...passkey }),
      ),
      ...devices.flatMap((lock) => {
        const publicKey = readDevicePublicKey(lock);
        return publicKey
          ? make(
              lock.name,
              { kind: "device", publicKey },
              { id: lock.id, createdAt: lock.createdAt, previous },
            )
          : [];
      }),
    ]);
    const outcome = await this.propose(
      next,
      { keyId: next.keyId, mode: "private", locks },
      state.keyId,
    );
    if (!outcome) throw new SyncError("rejected", "key_changed");
    return this.adopt(next, outcome);
  }

  /**
   * Offers a key to the service. It is stored first: if this stops before
   * the reply, `load` finds out whether it became the current one. Undefined
   * when another device was faster.
   */
  private async propose(
    held: HeldKey,
    state: AccountKeyState,
    previous: string | undefined,
  ): Promise<AccountKeyState | undefined> {
    const { service } = this.options;
    const stored = await this.stored();
    await this.write({ ...stored, pending: storedKey(held, state.mode) });
    try {
      await service.setKeys(state, previous);
      return state;
    } catch (error) {
      const now = await service.keys().catch(() => {
        throw error;
      });
      if (now?.keyId === state.keyId && now.mode === state.mode) return state;
      if (now?.keyId !== previous) return undefined;
      throw error;
    }
  }

  private async addLock(
    held: HeldKey,
    name: string,
    secret: LockSecret,
    id?: string,
  ): Promise<KeyLock> {
    const lock = await createLock(held, {
      name,
      secret,
      createdAt: this.now(),
      ...(id ? { id } : {}),
    });
    await this.options.service.addLock(held.keyId, lock);
    return lock;
  }

  private async usedKeyIds(): Promise<Set<string>> {
    const [settings, workspaces, { older = [] }] = await Promise.all([
      ifAllowed(this.options.service.settings()),
      ifAllowed(this.options.service.workspaces()),
      this.stored(),
    ]);
    // What cannot be read now may still need any of the earlier keys.
    const isUnknown = !settings || !workspaces;
    return new Set(
      [
        ...Object.values(settings?.items ?? {}),
        ...(workspaces ?? []),
        ...(isUnknown ? older : []),
      ].map(({ keyId }) => keyId),
    );
  }

  private async stored(): Promise<StoredAccountKeys> {
    const stored = await this.options.store.read();
    if (stored) return stored;
    const made: StoredAccountKeys = {
      version: 1,
      device: { id: toBase64Url(randomBytes(16)), ...(await createKeyPair()) },
    };
    await this.write(made);
    return made;
  }

  private write(keys: StoredAccountKeys): Promise<void> {
    // Without the fields that are undefined, as any JSON store returns it.
    return this.options.store.write(
      JSON.parse(JSON.stringify(keys)) as StoredAccountKeys,
    );
  }

  /** One change at a time, so none works on what another is replacing. */
  private exclusively<T>(work: () => Promise<T>): Promise<T> {
    const result = this.last.then(work);
    this.last = result.catch(() => undefined);
    return result;
  }
}

async function newKey(): Promise<HeldKey> {
  const key = generateAccountKey();
  return { keyId: await accountKeyId(key), key };
}

function storedKey({ keyId, key }: HeldKey, mode: KeyMode): StoredKey {
  return { keyId, mode, key: toBase64Url(key) };
}

function withOlder(
  { current, older = [] }: StoredAccountKeys,
  brought: StoredKey[] = [],
): StoredKey[] {
  const keys = new Map<string, StoredKey>();
  for (const key of [...brought, ...older, ...(current ? [current] : [])])
    keys.set(key.keyId, key);
  return [...keys.values()];
}

/**
 * The key that took the place of this device's private one, if a device that
 * had that one chose it and sealed it to this device. Anyone can seal to a
 * public key, so without that proof the service could slip in its own.
 */
async function openSuccessor(
  { device }: StoredAccountKeys,
  current: StoredKey,
  state: AccountKeyState,
): Promise<HeldKey | undefined> {
  const lock = state.locks.find(({ id }) => id === device.id);
  const previous = { keyId: current.keyId, key: fromBase64Url(current.key) };
  if (!lock || !(await isSuccessor(previous, state.keyId, lock)))
    return undefined;
  return openLock(state.keyId, lock, { kind: "device", pair: device }).catch(
    ignoreSeal,
  );
}

async function readManagedKey(state: AccountKeyState): Promise<Uint8Array> {
  try {
    const key = fromBase64Url(state.key ?? "");
    if ((await accountKeyId(key)) === state.keyId) return key;
  } catch {
    // Falls through: not a key at all.
  }
  throw new AccountKeyError("damaged");
}

async function confirmedCode({
  recoveryCode,
  confirmation,
}: Pick<NewLocks, "recoveryCode" | "confirmation">): Promise<string> {
  const code = await readRecoveryCode(recoveryCode);
  if ((await readRecoveryCode(confirmation)) !== code)
    throw new AccountKeyError("not-confirmed");
  return code;
}

/**
 * Commits a request to the code only the person passes on. If the service
 * swaps the public key or the name, the typed code no longer gives this id.
 */
async function requestId(
  secret: Uint8Array,
  publicKey: string,
  name: string,
): Promise<string> {
  const key = await deriveMacKey(secret, "unlock-request");
  const id = await mac(key, sealContext("unlock-request", [publicKey, name]));
  return toBase64Url(id.subarray(0, 16));
}

function describeLock(
  { id, kind, name, createdAt }: KeyLock,
  deviceId: string,
): AccountLock {
  return { id, kind, name, createdAt, isThisDevice: id === deviceId };
}

function ignoreSeal(error: unknown): undefined {
  if (error instanceof SealError) return undefined;
  throw error;
}
