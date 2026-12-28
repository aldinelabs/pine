import { randomBytes, toBase64Url, utf8 } from "@pine/rc-protocol";
import { ACCOUNT_ORIGIN } from "../accountDevices";
import { deleteRecord, readRecord, writeRecord } from "../store";

/**
 * Signs in with Aldine Account: OAuth authorization code with PKCE, as the
 * public client `pine-rc`, which learns only which account it is, and stays
 * signed in with a refresh token.
 */

const CLIENT_ID = "pine-rc";
export const CALLBACK_PATH = "/callback";
const ATTEMPT_LASTS_MS = 60 * 60_000;
const REQUEST_TIMEOUT_MS = 15_000;

export type SignInFailure =
  /** The person said no, or went back. */
  | "cancelled"
  /** Aldine Account did not answer. */
  | "network"
  /** The refresh token no longer counts. */
  | "refused"
  | "failed";

export class SignInError extends Error {
  constructor(readonly reason: SignInFailure) {
    super(reason);
  }
}

export interface AccountToken {
  value: string;
  expiresAt: number;
}

export interface Tokens {
  access: AccountToken;
  /** Good for one use, which gives the next one. */
  refreshToken: string;
}

export interface SignedIn {
  sub: string;
  tokens: Tokens;
}

/** Kept while the browser is at Aldine Account, and read once. */
interface Attempt {
  state: string;
  nonce: string;
  verifier: string;
  startedAt: number;
  /** The pairing link that led here, for after signing in. */
  pairing?: string;
}

interface Endpoints {
  authorize: string;
  token: string;
  /** Not needed to sign in, so its absence is not a failure. */
  revoke?: string;
}

const random = () => toBase64Url(randomBytes(32));
const redirectUri = () => `${location.origin}${CALLBACK_PATH}`;

async function request(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, {
      ...init,
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new SignInError("network");
  }
}

async function json(response: Response): Promise<Record<string, unknown>> {
  const body: unknown = await response.json().catch(() => undefined);
  if (response.status >= 500 || response.status === 429)
    throw new SignInError("network");
  if (!response.ok || !body || typeof body !== "object")
    throw new SignInError("failed");
  return body as Record<string, unknown>;
}

async function endpoints(): Promise<Endpoints> {
  const metadata = await json(
    await request(`${ACCOUNT_ORIGIN}/.well-known/openid-configuration`, {}),
  );
  const own = (value: unknown) => {
    if (typeof value !== "string" || !URL.canParse(value))
      throw new SignInError("failed");
    if (new URL(value).origin !== ACCOUNT_ORIGIN)
      throw new SignInError("failed");
    return value;
  };
  if (metadata.issuer !== ACCOUNT_ORIGIN) throw new SignInError("failed");
  return {
    authorize: own(metadata.authorization_endpoint),
    token: own(metadata.token_endpoint),
    ...(metadata.revocation_endpoint
      ? { revoke: own(metadata.revocation_endpoint) }
      : {}),
  };
}

/** The address at Aldine Account to go to. */
export async function beginSignIn(pairing?: string): Promise<string> {
  const { authorize } = await endpoints();
  const attempt: Attempt = {
    state: random(),
    nonce: random(),
    verifier: random(),
    startedAt: Date.now(),
    ...(pairing ? { pairing } : {}),
  };
  await writeRecord("sign-in", attempt);
  const challenge = await crypto.subtle.digest(
    "SHA-256",
    utf8(attempt.verifier),
  );
  const url = new URL(authorize);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: CLIENT_ID,
    redirect_uri: redirectUri(),
    scope: "openid offline_access",
    // The directory accepts only tokens made for it.
    resource: ACCOUNT_ORIGIN,
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: toBase64Url(new Uint8Array(challenge)),
    code_challenge_method: "S256",
  }).toString();
  return url.href;
}

/** Takes the sign-in that is under way, so nothing can finish it twice. */
export async function takeAttempt(): Promise<Attempt | undefined> {
  const attempt = await readRecord<Attempt>("sign-in");
  await deleteRecord("sign-in");
  return attempt && Date.now() - attempt.startedAt < ATTEMPT_LASTS_MS
    ? attempt
    : undefined;
}

/** `query` is what Aldine Account added to the callback address. */
export async function finishSignIn(
  query: URLSearchParams,
  attempt: Attempt | undefined,
): Promise<SignedIn> {
  // Only the browser that began it may end it, or a stranger's link could
  // sign someone in. Another issuer's answer is not for here (RFC 9207).
  if (
    !attempt ||
    query.get("state") !== attempt.state ||
    query.get("iss") !== ACCOUNT_ORIGIN
  )
    throw new SignInError("failed");
  if (query.get("error") === "access_denied")
    throw new SignInError("cancelled");
  const code = query.get("code");
  if (!code) throw new SignInError("failed");
  const { answer, tokens } = await askForTokens({
    grant_type: "authorization_code",
    redirect_uri: redirectUri(),
    code,
    code_verifier: attempt.verifier,
  });
  return { sub: readSubject(answer.id_token, attempt.nonce), tokens };
}

async function askForTokens(
  grant: Record<string, string>,
): Promise<{ answer: Record<string, unknown>; tokens: Tokens }> {
  const { token } = await endpoints();
  const askedAt = Date.now();
  const ask = () =>
    request(token, {
      method: "POST",
      body: new URLSearchParams({
        client_id: CLIENT_ID,
        resource: ACCOUNT_ORIGIN,
        ...grant,
      }),
    });
  // When only the answer got lost, the refresh token is spent. Asking again
  // within 30 seconds still gives the next one; later ends the sign-in.
  const response = await ask().catch((error: unknown) => {
    if (grant.grant_type === "refresh_token") return ask();
    throw error;
  });
  if (response.status === 400) {
    const body = (await response.json().catch(() => undefined)) as
      { error?: unknown } | undefined;
    throw new SignInError(
      body?.error === "invalid_grant" ? "refused" : "failed",
    );
  }
  const answer = await json(response);
  const {
    access_token: value,
    expires_in: seconds,
    refresh_token: refreshToken,
  } = answer;
  if (
    typeof value !== "string" ||
    typeof seconds !== "number" ||
    typeof refreshToken !== "string"
  )
    throw new SignInError("failed");
  return {
    answer,
    tokens: {
      access: { value, expiresAt: askedAt + seconds * 1000 },
      refreshToken,
    },
  };
}

/** Only one at a time in the whole browser; see `session.ts`. */
export async function refreshTokens(refreshToken: string): Promise<Tokens> {
  const { tokens } = await askForTokens({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
  return tokens;
}

export async function revoke(refreshToken: string): Promise<void> {
  const address = (await endpoints()).revoke;
  if (!address) return;
  await request(address, {
    method: "POST",
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      token: refreshToken,
      token_type_hint: "refresh_token",
    }),
  });
}

/**
 * Who signed in. The signature is not checked: the token came straight from
 * the issuer over TLS (OpenID Connect Core, 3.1.3.7).
 */
function readSubject(idToken: unknown, nonce: string): string {
  let claims: Record<string, unknown>;
  try {
    const payload = String(idToken).split(".")[1]!;
    const bytes = Uint8Array.from(
      atob(payload.replaceAll("-", "+").replaceAll("_", "/")),
      (character) => character.charCodeAt(0),
    );
    claims = JSON.parse(new TextDecoder().decode(bytes)) as typeof claims;
  } catch {
    throw new SignInError("failed");
  }
  if (
    claims.iss !== ACCOUNT_ORIGIN ||
    ![claims.aud].flat().includes(CLIENT_ID) ||
    claims.nonce !== nonce ||
    typeof claims.sub !== "string" ||
    !claims.sub
  )
    throw new SignInError("failed");
  return claims.sub;
}
