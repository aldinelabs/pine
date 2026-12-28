import { framedFields, randomBytes } from "./encoding";
import type { Bytes } from "./encoding";
import { KEY_BYTES } from "./primitives";

/** Crockford's base32: no I, L, O or U, so nothing looks like a digit. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
/** 125 random bits, which need no slow hashing. */
const RECOVERY_SYMBOLS = 25;
const CHECK_SYMBOLS = 3;
const RECOVERY_GROUP = 4;
/** 50 random bits, short enough to type; hashed slowly below. */
const UNLOCK_SYMBOLS = 10;
const UNLOCK_GROUP = 5;
const UNLOCK_ITERATIONS = 300_000;

export type RecoveryCodeProblem =
  /** Not as long as a recovery code. */
  | "incomplete"
  /** Written down or typed wrong. */
  | "mistyped";

export class RecoveryCodeError extends Error {
  constructor(readonly problem: RecoveryCodeProblem) {
    super(`The recovery code is ${problem}.`);
    this.name = "RecoveryCodeError";
  }
}

/** Seven groups of four: 25 random symbols and three that check them. */
export async function createRecoveryCode(): Promise<string> {
  const symbols = randomSymbols(RECOVERY_SYMBOLS);
  return grouped(symbols + (await checkSymbols(symbols)), RECOVERY_GROUP);
}

/**
 * The code without its check, in the one form keys are derived from. Case,
 * spaces and dashes do not matter, nor do O for 0 and I or L for 1.
 */
export async function readRecoveryCode(text: string): Promise<string> {
  const code = normalized(text);
  if (code.length !== RECOVERY_SYMBOLS + CHECK_SYMBOLS)
    throw new RecoveryCodeError("incomplete");
  const symbols = code.slice(0, RECOVERY_SYMBOLS);
  if (
    !isSymbols(code) ||
    (await checkSymbols(symbols)) !== code.slice(RECOVERY_SYMBOLS)
  )
    throw new RecoveryCodeError("mistyped");
  return symbols;
}

/** What a new device shows, to be typed on one that is already unlocked. */
export function createUnlockCode(): string {
  return grouped(randomSymbols(UNLOCK_SYMBOLS), UNLOCK_GROUP);
}

/**
 * A secret both devices share through the person. Bound to the public key,
 * and slow to compute, because the service can try codes against a request.
 * Undefined when the text cannot be such a code.
 */
export async function unlockCodeSecret(
  text: string,
  publicKey: string,
): Promise<Bytes | undefined> {
  const code = normalized(text);
  if (code.length !== UNLOCK_SYMBOLS || !isSymbols(code)) return undefined;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(code),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return new Uint8Array(
    await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        hash: "SHA-256",
        salt: framedFields("pine-sync/1/unlock-code", [publicKey]),
        iterations: UNLOCK_ITERATIONS,
      },
      key,
      KEY_BYTES * 8,
    ),
  );
}

function randomSymbols(length: number): string {
  return Array.from(
    randomBytes(length),
    (byte) => ALPHABET[byte % ALPHABET.length]!,
  ).join("");
}

async function checkSymbols(symbols: string): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      framedFields("pine-sync/1/recovery-check", [symbols]),
    ),
  );
  return Array.from(
    digest.subarray(0, CHECK_SYMBOLS),
    (byte) => ALPHABET[byte % ALPHABET.length]!,
  ).join("");
}

function normalized(text: string): string {
  return text
    .normalize("NFKC")
    .toUpperCase()
    .replace(/[\s\p{Dash}]/gu, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
}

function isSymbols(code: string): boolean {
  return [...code].every((symbol) => ALPHABET.includes(symbol));
}

function grouped(symbols: string, size: number): string {
  return symbols.match(new RegExp(`.{${size}}`, "g"))!.join("-");
}
