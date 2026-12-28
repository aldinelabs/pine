import {
  type Bytes,
  bytesEqual,
  framedFields,
  fromBase64Url,
  toBase64Url,
} from "./encoding";

/** Random bytes each side adds to the digits. */
export const MATCH_NONCE_BYTES = 32;

/**
 * What the digits come from. The one who asks commits to its nonce first, and
 * shows it only once it has the other's. So nobody in between can try nonces
 * or keys until both screens show the same: they get one guess in a million
 * for every question that is asked.
 */
export interface MatchParts {
  session: string;
  hostKey: Uint8Array;
  clientKey: Uint8Array;
  hostNonce: Uint8Array;
  clientNonce: Uint8Array;
}

async function digest(label: string, fields: string[]): Promise<Bytes> {
  return new Uint8Array(
    await crypto.subtle.digest("SHA-256", framedFields(label, fields)),
  );
}

/** Binds the asking side to its nonce, for this one session. */
export function commitTo(session: string, nonce: Uint8Array): Promise<Bytes> {
  return digest("pine-rc/1/commit", [session, toBase64Url(nonce)]);
}

export async function isCommittedTo(
  commitment: Uint8Array,
  session: string,
  nonce: Uint8Array,
): Promise<boolean> {
  return bytesEqual(commitment, await commitTo(session, nonce));
}

/** A nonce from the other side, or nothing when it is not one. */
export function readNonce(value: unknown): Uint8Array | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const nonce = fromBase64Url(value);
    return nonce.length === MATCH_NONCE_BYTES ? nonce : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The six digits both screens show before two devices of an account connect
 * for the first time. They differ when someone put a key of their own in
 * between.
 */
export async function matchCode(parts: MatchParts): Promise<string> {
  const { session, hostKey, clientKey, hostNonce, clientNonce } = parts;
  const bytes = await digest("pine-rc/1/match", [
    session,
    ...[hostKey, clientKey, hostNonce, clientNonce].map(toBase64Url),
  ]);
  const number = new DataView(bytes.buffer).getBigUint64(0) % 1_000_000n;
  return number.toString().padStart(6, "0");
}
