import { DirectoryError } from "../accountDevices";
import { forgetEverything, readRecord, writeRecord } from "../store";
import {
  SignInError,
  refreshTokens,
  revoke,
  type AccountToken,
  type SignedIn,
} from "./signIn";

/** A token about to end would not survive the request. */
const TOKEN_MARGIN_MS = 30_000;

export interface Account {
  sub: string;
  /** Gone once Aldine Account refused it: the sign-in has expired. */
  refreshToken?: string;
}

export type AccountState =
  | { state: "signed-in"; account: Account }
  | { state: "signed-out" | "expired" };

/** Only in memory. The refresh token has to be kept, to stay signed in. */
let token: AccountToken | undefined;

/**
 * Tabs share one refresh token, and each use replaces it. Two that used the
 * same one would look like a theft, which ends the person's sign-in in every
 * browser. So whatever reads and then changes the account holds this lock.
 */
function exclusively<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks.request("pine-rc-account", work) as Promise<T>;
}

export async function accountState(): Promise<AccountState> {
  const account = await readRecord<Account>("account");
  if (!account) return { state: "signed-out" };
  return account.refreshToken
    ? { state: "signed-in", account }
    : { state: "expired" };
}

/**
 * Computers paired before this page knew accounts go to the first account
 * that signs in. Another account later starts without them.
 */
export function adopt({ sub, tokens }: SignedIn): Promise<void> {
  return exclusively(async () => {
    const previous = await readRecord<Account>("account");
    if (previous && previous.sub !== sub) await forgetEverything();
    const { refreshToken, access } = tokens;
    await writeRecord("account", { sub, refreshToken } satisfies Account);
    token = access;
  });
}

function usable(rejected?: string): string | undefined {
  return token &&
    token.value !== rejected &&
    token.expiresAt - TOKEN_MARGIN_MS > Date.now()
    ? token.value
    : undefined;
}

/**
 * For the device directory. `rejected` is a token it just refused. Throws a
 * `DirectoryError`, like the requests that need it.
 */
export async function accessToken(rejected?: string): Promise<string> {
  return (
    usable(rejected) ??
    exclusively(async () => {
      // Another request may have waited for the same thing.
      const renewed = usable(rejected);
      if (renewed) return renewed;
      const account = await readRecord<Account>("account");
      if (!account?.refreshToken) throw new DirectoryError("signed-out");
      try {
        const tokens = await refreshTokens(account.refreshToken);
        // Kept before the access token is used: the old one is spent.
        await writeRecord("account", {
          ...account,
          refreshToken: tokens.refreshToken,
        } satisfies Account);
        token = tokens.access;
        return tokens.access.value;
      } catch (error) {
        if (!(error instanceof SignInError)) throw error;
        if (error.reason !== "refused")
          throw new DirectoryError(
            error.reason === "network" ? "unreachable" : "rejected",
          );
        await writeRecord("account", { sub: account.sub } satisfies Account);
        throw new DirectoryError("signed-out");
      }
    })
  );
}

export function dropToken(): void {
  token = undefined;
}

/** Keeps the paired computers for when the same person signs in again. */
export function expire(): Promise<void> {
  dropToken();
  return exclusively(async () => {
    const account = await readRecord<Account>("account");
    if (account)
      await writeRecord("account", { sub: account.sub } satisfies Account);
  });
}

/** Computers have to agree again to a browser that signed out. */
export function endSession(): Promise<void> {
  dropToken();
  return exclusively(async () => {
    const account = await readRecord<Account>("account");
    await forgetEverything();
    // Best effort: without a network the person still gets signed out here.
    if (account?.refreshToken)
      await revoke(account.refreshToken).catch(() => undefined);
  });
}
