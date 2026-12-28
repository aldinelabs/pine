import { forgetEverything, readRecord, writeRecord } from "../store";
import type { AccountToken, SignedIn } from "./signIn";

/** As long as Aldine Account itself keeps someone signed in. */
const SIGN_IN_LASTS_MS = 30 * 24 * 60 * 60_000;
/** A token about to end would not survive the request. */
const TOKEN_MARGIN_MS = 30_000;

export interface Account {
  sub: string;
  signedInAt: number;
}

export type AccountState =
  | { state: "signed-in"; account: Account }
  | { state: "signed-out" | "expired" };

/**
 * Only in memory, and only until Pine is shown: the computer's Pine runs in
 * this page's origin and could read anything that is kept here.
 */
let token: AccountToken | undefined;

export async function accountState(): Promise<AccountState> {
  const account = await readRecord<Account>("account");
  if (!account) return { state: "signed-out" };
  return Date.now() - account.signedInAt < SIGN_IN_LASTS_MS
    ? { state: "signed-in", account }
    : { state: "expired" };
}

/**
 * Computers paired before this page knew accounts go to the first account
 * that signs in. Another account later starts without them.
 */
export async function adopt(signedIn: SignedIn): Promise<Account> {
  const previous = await readRecord<Account>("account");
  if (previous && previous.sub !== signedIn.sub) await forgetEverything();
  const account: Account = { sub: signedIn.sub, signedInAt: Date.now() };
  await writeRecord("account", account);
  token = signedIn.token;
  return account;
}

export function currentToken(): string | undefined {
  return token && token.expiresAt - TOKEN_MARGIN_MS > Date.now()
    ? token.value
    : undefined;
}

export function dropToken(): void {
  token = undefined;
}

/** Computers have to agree again to a browser that signed out. */
export async function endSession(): Promise<void> {
  dropToken();
  await forgetEverything();
}
