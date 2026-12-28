import {
  type Bytes,
  concatBytes,
  framedFields,
  randomBytes,
  utf8,
} from "./encoding";

/** Every derivation and seal of this format starts from this label. */
const FORMAT = "pine-sync/1";
const SEAL_VERSION = 1;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
export const KEY_BYTES = 32;
/** What a seal adds to its content. */
export const SEAL_OVERHEAD_BYTES = 1 + NONCE_BYTES + TAG_BYTES;

/** The content was changed, is not meant for this place, or the key is wrong. */
export class SealError extends Error {
  constructor(message = "The sealed content cannot be opened.") {
    super(message);
    this.name = "SealError";
  }
}

/** HKDF-SHA-256 with the purpose and its fields as the info. */
export async function deriveBytes(
  secret: Uint8Array,
  purpose: string,
  fields: string[] = [],
  length = KEY_BYTES,
): Promise<Bytes> {
  const key = await crypto.subtle.importKey(
    "raw",
    secret as Bytes,
    "HKDF",
    false,
    ["deriveBits"],
  );
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: "HKDF",
        hash: "SHA-256",
        salt: utf8(FORMAT),
        info: framedFields(purpose, fields),
      },
      key,
      length * 8,
    ),
  );
}

export async function deriveSealKey(
  secret: Uint8Array,
  purpose: string,
  fields: string[] = [],
): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    await deriveBytes(secret, purpose, fields),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
}

export async function deriveMacKey(
  secret: Uint8Array,
  purpose: string,
  fields: string[] = [],
): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    await deriveBytes(secret, purpose, fields),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function mac(key: CryptoKey, content: Uint8Array): Promise<Bytes> {
  return new Uint8Array(
    await crypto.subtle.sign("HMAC", key, content as Bytes),
  );
}

/** Names the place a seal belongs to. */
export function sealContext(purpose: string, fields: string[]): Bytes {
  return framedFields(`${FORMAT}/${purpose}`, fields);
}

/** Version, nonce, then the AES-256-GCM ciphertext with its tag. */
export async function sealBytes(
  key: CryptoKey,
  context: Bytes,
  content: Uint8Array,
): Promise<Bytes> {
  const nonce = randomBytes(NONCE_BYTES);
  const sealed = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: nonce, additionalData: context },
    key,
    content as Bytes,
  );
  return concatBytes(
    new Uint8Array([SEAL_VERSION]),
    nonce,
    new Uint8Array(sealed),
  );
}

export async function unsealBytes(
  key: CryptoKey,
  context: Bytes,
  sealed: Uint8Array,
): Promise<Bytes> {
  if (sealed.length < SEAL_OVERHEAD_BYTES || sealed[0] !== SEAL_VERSION)
    throw new SealError();
  try {
    return new Uint8Array(
      await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: sealed.subarray(1, 1 + NONCE_BYTES) as Bytes,
          additionalData: context,
        },
        key,
        sealed.subarray(1 + NONCE_BYTES) as Bytes,
      ),
    );
  } catch {
    throw new SealError();
  }
}
