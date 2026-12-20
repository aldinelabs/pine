import { AccountError } from "./errors";
import { listenForCallback, type CallbackPages } from "./loopback";
import {
  cancelled,
  createPkce,
  randomToken,
  type AccountIdentity,
  type OidcClient,
  type TokenSet,
} from "./oidc";

/** Long enough to create an account and confirm an email address. */
export const SIGN_IN_TIMEOUT_MS = 10 * 60_000;

export interface SignInResult {
  identity: AccountIdentity;
  tokens: TokenSet & { refreshToken: string };
}

/** Signs a person in through the system browser. Nothing is stored here. */
export async function signIn(
  client: OidcClient,
  options: {
    openBrowser: (url: string) => Promise<void>;
    pages: CallbackPages;
    /** Keeps the tokens; the browser is told of success only afterwards. */
    keep: (result: SignInResult) => Promise<void>;
    signal?: AbortSignal;
    timeoutMs?: number;
  },
): Promise<SignInResult> {
  const { signal } = options;
  const discovery = await client.discover(signal);
  const state = randomToken();
  const nonce = randomToken();
  const { verifier, challenge } = createPkce();
  const listener = await listenForCallback({
    state,
    pages: options.pages,
    issuer: discovery.issuer,
    requiresIssuer: discovery.sendsIssuer,
  });
  try {
    if (signal?.aborted) throw cancelled();
    await options.openBrowser(
      client.authorizationUrl(discovery, {
        redirectUri: listener.redirectUri,
        state,
        nonce,
        challenge,
      }),
    );
    const callback = await waitFor(
      listener.result,
      options.timeoutMs ?? SIGN_IN_TIMEOUT_MS,
      signal,
    );
    try {
      // Seen through even when cancelled by now: tokens that were issued but
      // never read could not be revoked.
      const tokens = await client.exchangeCode({
        code: callback.code,
        redirectUri: listener.redirectUri,
        verifier,
      });
      let result: SignInResult;
      try {
        const identity = await client.identify(tokens, nonce, signal);
        if (signal?.aborted) throw cancelled();
        result = { identity, tokens };
        await options.keep(result);
      } catch (error) {
        // Nobody will use these tokens, so they should not stay valid.
        void client.revoke(tokens.refreshToken).catch(() => undefined);
        throw error;
      }
      callback.finish(true);
      return result;
    } finally {
      callback.finish(false);
    }
  } finally {
    listener.close();
  }
}

async function waitFor<T>(
  work: Promise<T>,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let onAbort: (() => void) | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new AccountError("timeout", "The sign-in was not finished."),
            ),
          timeoutMs,
        );
        onAbort = () => reject(cancelled());
        if (signal?.aborted) onAbort();
        signal?.addEventListener("abort", onAbort, { once: true });
      }),
    ]);
  } finally {
    clearTimeout(timer);
    if (onAbort) signal?.removeEventListener("abort", onAbort);
  }
}
