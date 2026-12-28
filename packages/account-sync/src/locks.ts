import { z } from "zod";
import { accountKeyId } from "./cipher";
import {
  type Bytes,
  concatBytes,
  fromBase64Url,
  randomBytes,
  toBase64Url,
  utf8,
} from "./encoding";
import {
  deriveMacKey,
  deriveSealKey,
  KEY_BYTES,
  mac,
  SealError,
  sealBytes,
  sealContext,
  unsealBytes,
} from "./primitives";
import type { KeyLock } from "./types";

const AGREEMENT = { name: "ECDH", namedCurve: "P-256" } as const;
const PUBLIC_KEY_BYTES = 65;
const NO_SECRET = new Uint8Array();

export interface KeyPair {
  publicKey: string;
  /** PKCS #8, base64url. */
  privateKey: string;
}

export async function createKeyPair(): Promise<KeyPair> {
  const pair = await crypto.subtle.generateKey(AGREEMENT, true, ["deriveBits"]);
  const [publicKey, privateKey] = await Promise.all([
    crypto.subtle.exportKey("raw", pair.publicKey),
    crypto.subtle.exportKey("pkcs8", pair.privateKey),
  ]);
  return {
    publicKey: toBase64Url(new Uint8Array(publicKey)),
    privateKey: toBase64Url(new Uint8Array(privateKey)),
  };
}

/**
 * Seals to whoever holds the private key: an ephemeral P-256 key, then the
 * seal. With `secret` it takes both, and only someone who knows the secret
 * could have made it.
 */
export async function sealTo(
  publicKey: string,
  purpose: string,
  fields: string[],
  content: Uint8Array,
  secret: Uint8Array = NO_SECRET,
): Promise<string> {
  const ephemeral = await createKeyPair();
  const shared = await agree(ephemeral.privateKey, publicKey);
  const names = [ephemeral.publicKey, publicKey, ...fields];
  const key = await deriveSealKey(concatBytes(shared, secret), purpose, names);
  return toBase64Url(
    concatBytes(
      fromBase64Url(ephemeral.publicKey),
      await sealBytes(key, sealContext(purpose, names), content),
    ),
  );
}

export async function unsealFrom(
  pair: KeyPair,
  purpose: string,
  fields: string[],
  sealed: string,
  secret: Uint8Array = NO_SECRET,
): Promise<Bytes> {
  try {
    const bytes = fromBase64Url(sealed);
    const ephemeral = toBase64Url(bytes.subarray(0, PUBLIC_KEY_BYTES));
    const shared = await agree(pair.privateKey, ephemeral);
    const names = [ephemeral, pair.publicKey, ...fields];
    return await unsealBytes(
      await deriveSealKey(concatBytes(shared, secret), purpose, names),
      sealContext(purpose, names),
      bytes.subarray(PUBLIC_KEY_BYTES),
    );
  } catch {
    throw new SealError();
  }
}

async function agree(privateKey: string, publicKey: string): Promise<Bytes> {
  const [own, other] = await Promise.all([
    crypto.subtle.importKey(
      "pkcs8",
      fromBase64Url(privateKey),
      AGREEMENT,
      false,
      ["deriveBits"],
    ),
    crypto.subtle.importKey(
      "raw",
      fromBase64Url(publicKey),
      AGREEMENT,
      false,
      [],
    ),
  ]);
  return new Uint8Array(
    await crypto.subtle.deriveBits({ name: "ECDH", public: other }, own, 256),
  );
}

export interface HeldKey {
  keyId: string;
  key: Uint8Array;
}

/** What makes a lock openable, by its kind. */
export type LockSecret =
  | { kind: "device"; publicKey: string }
  /** `secret` is what the PRF extension gave for this passkey. */
  | { kind: "passkey"; credentialId: string; secret: Uint8Array }
  /** `code` as `readRecoveryCode` returns it. */
  | { kind: "recovery"; code: string };

const text = z.string().min(1);
const lockBody = z.object({
  v: z.literal(1),
  sealed: text,
  publicKey: text.optional(),
  credentialId: text.optional(),
  /** Older keys that content may still need, sealed with this one. */
  older: z.array(z.object({ keyId: text, sealed: text })).optional(),
  /** Says that a holder of the key before this one chose this one. */
  from: z.object({ keyId: text, proof: text }).optional(),
});
type LockBody = z.infer<typeof lockBody>;
/** The tag shows that a holder of the account key made the lock. */
const lockData = z.object({ body: z.string(), tag: z.string() });

export async function createLock(
  account: HeldKey,
  options: {
    id?: string;
    name: string;
    createdAt: number;
    secret: LockSecret;
    older?: HeldKey[];
    previous?: HeldKey;
  },
): Promise<KeyLock> {
  const { secret, name, createdAt } = options;
  const id = options.id ?? toBase64Url(randomBytes(16));
  const place = [account.keyId, id];
  const body: LockBody = { v: 1, sealed: "" };
  if (secret.kind === "device") {
    body.publicKey = secret.publicKey;
    body.sealed = await sealTo(
      secret.publicKey,
      "lock-device",
      place,
      account.key,
    );
  } else {
    if (secret.kind === "passkey") body.credentialId = secret.credentialId;
    const { key, context } = await secretSeal(secret, place);
    body.sealed = toBase64Url(await sealBytes(key, context, account.key));
  }
  if (options.older?.length) {
    const key = await deriveSealKey(account.key, "older-key");
    body.older = await Promise.all(
      options.older.map(async (older) => ({
        keyId: older.keyId,
        sealed: toBase64Url(
          await sealBytes(
            key,
            sealContext("older-key", [account.keyId, older.keyId]),
            older.key,
          ),
        ),
      })),
    );
  }
  if (options.previous)
    body.from = {
      keyId: options.previous.keyId,
      proof: toBase64Url(await successionMac(options.previous, account.keyId)),
    };
  const lock = { id, kind: secret.kind, name, createdAt };
  const content = JSON.stringify(body);
  const tag = toBase64Url(await lockMac(account, lock, content));
  return {
    ...lock,
    data: toBase64Url(utf8(JSON.stringify({ body: content, tag }))),
  };
}

/** Opens a lock; throws a `SealError` when it is not for this secret. */
export async function openLock(
  keyId: string,
  lock: KeyLock,
  secret:
    Exclude<LockSecret, { kind: "device" }> | { kind: "device"; pair: KeyPair },
): Promise<HeldKey> {
  const body = readBody(lock);
  if (!body || lock.kind !== secret.kind) throw new SealError();
  const place = [keyId, lock.id];
  let key: Uint8Array;
  if (secret.kind === "device")
    key = await unsealFrom(secret.pair, "lock-device", place, body.sealed);
  else {
    const seal = await secretSeal(secret, place);
    let sealed: Uint8Array;
    try {
      sealed = fromBase64Url(body.sealed);
    } catch {
      throw new SealError();
    }
    key = await unsealBytes(seal.key, seal.context, sealed);
  }
  if (key.length !== KEY_BYTES || (await accountKeyId(key)) !== keyId)
    throw new SealError();
  return { keyId, key };
}

/** Whether a holder of the account key made this lock, and as it is now. */
export async function isLockAuthentic(
  account: HeldKey,
  lock: KeyLock,
): Promise<boolean> {
  const data = readData(lock);
  if (!data) return false;
  return toBase64Url(await lockMac(account, lock, data.body)) === data.tag;
}

/** Whether a holder of `previous` chose the key this lock holds. */
export async function isSuccessor(
  previous: HeldKey,
  keyId: string,
  lock: KeyLock,
): Promise<boolean> {
  const from = readBody(lock)?.from;
  return (
    from?.keyId === previous.keyId &&
    from.proof === toBase64Url(await successionMac(previous, keyId))
  );
}

/** The older keys in a lock. Those that do not open are left out. */
export async function openOlderKeys(
  account: HeldKey,
  lock: KeyLock,
): Promise<HeldKey[]> {
  const sealKey = await deriveSealKey(account.key, "older-key");
  const opened: HeldKey[] = [];
  for (const { keyId, sealed } of readBody(lock)?.older ?? [])
    try {
      const key = await unsealBytes(
        sealKey,
        sealContext("older-key", [account.keyId, keyId]),
        fromBase64Url(sealed),
      );
      if ((await accountKeyId(key)) === keyId) opened.push({ keyId, key });
    } catch {
      continue;
    }
  return opened;
}

export function readDevicePublicKey(lock: KeyLock): string | undefined {
  return lock.kind === "device" ? readBody(lock)?.publicKey : undefined;
}

export function readPasskeyCredential(lock: KeyLock): string | undefined {
  return lock.kind === "passkey" ? readBody(lock)?.credentialId : undefined;
}

async function secretSeal(
  secret: Exclude<LockSecret, { kind: "device" }>,
  place: string[],
) {
  const purpose = `lock-${secret.kind}`;
  const bytes = secret.kind === "recovery" ? utf8(secret.code) : secret.secret;
  return {
    key: await deriveSealKey(bytes, purpose, place),
    context: sealContext(purpose, place),
  };
}

async function lockMac(
  account: HeldKey,
  // `createdAt` is left out because a service may set it itself.
  { id, kind, name }: Pick<KeyLock, "id" | "kind" | "name">,
  body: string,
): Promise<Bytes> {
  return mac(
    await deriveMacKey(account.key, "lock"),
    sealContext("lock", [account.keyId, id, kind, name, body]),
  );
}

async function successionMac(previous: HeldKey, keyId: string): Promise<Bytes> {
  return mac(
    await deriveMacKey(previous.key, "succession"),
    sealContext("succession", [previous.keyId, keyId]),
  );
}

function readData(lock: KeyLock): z.infer<typeof lockData> | undefined {
  try {
    const json = new TextDecoder().decode(fromBase64Url(lock.data));
    return lockData.parse(JSON.parse(json));
  } catch {
    return undefined;
  }
}

function readBody(lock: KeyLock): LockBody | undefined {
  try {
    return lockBody.parse(JSON.parse(readData(lock)?.body ?? ""));
  } catch {
    return undefined;
  }
}
