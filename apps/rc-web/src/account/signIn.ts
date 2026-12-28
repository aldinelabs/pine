import { randomBytes, toBase64Url, utf8 } from "@pine/rc-protocol";
import { ACCOUNT_ORIGIN } from "../accountDevices";
import { deleteRecord, readRecord, writeRecord } from "../store";

/**
 * Signs in with Aldine Account: OAuth authorization code with PKCE, as the
 * public client `pine-rc`, which learns only which account it is.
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

export interface SignedIn {
  sub: string;
  token: AccountToken;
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
    scope: "openid",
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
  const { token } = await endpoints();
  const askedAt = Date.now();
  const answer = await json(
    await request(token, {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: CLIENT_ID,
        redirect_uri: redirectUri(),
        resource: ACCOUNT_ORIGIN,
        code,
        code_verifier: attempt.verifier,
      }),
    }),
  );
  const { access_token: value, expires_in: seconds } = answer;
  if (typeof value !== "string" || typeof seconds !== "number")
    throw new SignInError("failed");
  return {
    sub: readSubject(answer.id_token, attempt.nonce),
    token: { value, expiresAt: askedAt + seconds * 1000 },
  };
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
