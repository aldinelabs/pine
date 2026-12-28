import { type Bytes, fromBase64Url, randomBytes, utf8 } from "./encoding";
import { readPasskeyCredential } from "./locks";
import { KEY_BYTES } from "./primitives";
import type { KeyLock } from "./types";

/**
 * A passkey opens the account key through the WebAuthn PRF extension: the
 * authenticator turns a fixed input into 32 secret bytes that only this
 * passkey can make. The same input is used everywhere, so any page of the
 * passkey's site can ask before it has seen the account's locks.
 */
const PRF_INPUT = "pine-sync/1/passkey";

export function passkeyPrfInput(): Bytes {
  return utf8(PRF_INPUT);
}

/**
 * For `navigator.credentials.create`. `userVerification` must be "required"
 * there and in every later request: authenticators give another result
 * without it.
 */
export function passkeyCreationExtensions(): AuthenticationExtensionsClientInputs {
  return { prf: { eval: { first: passkeyPrfInput() } } };
}

/**
 * For `navigator.credentials.get`, to open one of `locks` or, right after a
 * passkey was made, to ask the new one for its secret. The answer never goes
 * to a server for signing in, so the challenge only has to be random.
 */
export function passkeyRequestOptions(options: {
  rpId: string;
  locks?: KeyLock[];
  credentialIds?: string[];
}): PublicKeyCredentialRequestOptions {
  const ids = new Set(options.credentialIds);
  for (const lock of options.locks ?? []) {
    const id = readPasskeyCredential(lock);
    if (id) ids.add(id);
  }
  return {
    challenge: randomBytes(KEY_BYTES),
    rpId: options.rpId,
    userVerification: "required",
    allowCredentials: [...ids].map((id) => ({
      type: "public-key",
      id: fromBase64Url(id),
    })),
    extensions: passkeyCreationExtensions(),
  };
}

export type PasskeyPrf =
  | { kind: "ready"; secret: Bytes }
  /** Supported, but only told by a `get` with this passkey: ask once more. */
  | { kind: "ask-again" }
  /**
   * The browser, the system or the authenticator cannot do it. The passkey
   * still signs in; it cannot be a lock, and another way has to be offered.
   */
  | { kind: "unavailable" };

/** Reads `credential.getClientExtensionResults()`. */
export function readPasskeyPrf(
  results: AuthenticationExtensionsClientOutputs,
): PasskeyPrf {
  const first = results.prf?.results?.first;
  if (first) {
    const bytes = ArrayBuffer.isView(first)
      ? new Uint8Array(first.buffer, first.byteOffset, first.byteLength)
      : new Uint8Array(first);
    return bytes.length === KEY_BYTES
      ? { kind: "ready", secret: bytes.slice() }
      : { kind: "unavailable" };
  }
  return { kind: results.prf?.enabled ? "ask-again" : "unavailable" };
}
