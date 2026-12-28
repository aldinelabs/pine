import { createHash, randomBytes } from "node:crypto";
import {
  ACCOUNT_SCOPES,
  isSecureUrl,
  PINE_CLIENT_ID,
  type Fetch,
  type TesseraConfig,
} from "./config";
import { AccountError } from "./errors";
import { isRecord, readJson, text } from "./json";

const REQUEST_TIMEOUT_MS = 20_000;
/**
 * A refresh whose answer was lost may be sent again for 30 seconds and gets
 * the same answer. Later it would end all of the person's sign-ins, so both
 * attempts have to fit in that time.
 */
const REFRESH_TIMEOUT_MS = 12_000;
const REFRESH_RETRY_DELAY_MS = 500;
/** How far this computer's clock may be off. */
const CLOCK_SKEW_MS = 5 * 60_000;

/** What the issuer says about itself, as far as it is needed here. */
export interface Discovery {
  issuer: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  revocationEndpoint?: string;
  userinfoEndpoint?: string;
  /** The issuer names itself in the callback (RFC 9207). */
  sendsIssuer: boolean;
}

export interface AccountIdentity {
  /** The stable user id. */
  sub: string;
  name?: string;
  email?: string;
  /** Where the person's picture is; anyone may load it, without a token. */
  picture?: string;
}

export interface TokenSet {
  accessToken: string;
  /** When the access token stops working, in milliseconds since the epoch. */
  expiresAt: number;
  refreshToken?: string;
  idToken?: string;
}

export interface Pkce {
  verifier: string;
  challenge: string;
}

export function createPkce(): Pkce {
  const verifier = randomToken();
  return {
    verifier,
    challenge: createHash("sha256").update(verifier).digest("base64url"),
  };
}

/** 256 random bits, safe in a URL. */
export function randomToken(): string {
  return randomBytes(32).toString("base64url");
}

/** The server did answer, so asking again at once brings nothing new. */
class RefusedError extends AccountError {}

/** The public OAuth client of Aldine Account. It keeps no tokens. */
export class OidcClient {
  private discovery: Promise<Discovery> | undefined;

  constructor(
    readonly config: TesseraConfig,
    private readonly fetch: Fetch,
    private readonly now: () => number = Date.now,
  ) {}

  /** Read once; a failure is not remembered. */
  discover(signal?: AbortSignal): Promise<Discovery> {
    // Not tied to one caller's signal: others may be waiting for it as well.
    this.discovery ??= this.readDiscovery().catch((error: unknown) => {
      this.discovery = undefined;
      throw error;
    });
    return withSignal(this.discovery, signal);
  }

  authorizationUrl(
    discovery: Discovery,
    request: {
      redirectUri: string;
      state: string;
      nonce: string;
      challenge: string;
    },
  ): string {
    const url = new URL(discovery.authorizationEndpoint);
    const parameters = {
      response_type: "code",
      client_id: PINE_CLIENT_ID,
      redirect_uri: request.redirectUri,
      scope: ACCOUNT_SCOPES.join(" "),
      state: request.state,
      nonce: request.nonce,
      code_challenge: request.challenge,
      code_challenge_method: "S256",
      resource: this.config.octavoResource,
    };
    for (const [name, value] of Object.entries(parameters))
      url.searchParams.set(name, value);
    return url.toString();
  }

  async exchangeCode(request: {
    code: string;
    redirectUri: string;
    verifier: string;
  }): Promise<TokenSet & { refreshToken: string }> {
    const tokens = await this.requestTokens({
      grant_type: "authorization_code",
      code: request.code,
      redirect_uri: request.redirectUri,
      code_verifier: request.verifier,
    });
    if (!tokens.refreshToken)
      throw new AccountError(
        "invalid-response",
        "Aldine Account sent no refresh token.",
      );
    return { ...tokens, refreshToken: tokens.refreshToken };
  }

  /**
   * Trades a refresh token for new tokens. `signed-out` means the token is
   * no longer good; any other failure leaves open whether it still is. The
   * access token is for the service that `resource` names.
   */
  async refresh(
    refreshToken: string,
    resource = this.config.octavoResource,
  ): Promise<TokenSet> {
    const attempt = () =>
      this.requestTokens(
        { grant_type: "refresh_token", refresh_token: refreshToken, resource },
        REFRESH_TIMEOUT_MS,
      );
    try {
      return await attempt();
    } catch (error) {
      if (error instanceof RefusedError) throw error;
      await new Promise((resolve) =>
        setTimeout(resolve, REFRESH_RETRY_DELAY_MS),
      );
      return attempt();
    }
  }

  /** Ends the sign-in on the server; false when the server has no such thing. */
  async revoke(refreshToken: string): Promise<boolean> {
    const { revocationEndpoint } = await this.discover();
    if (!revocationEndpoint) return false;
    const response = await this.post(revocationEndpoint, {
      token: refreshToken,
      token_type_hint: "refresh_token",
    });
    await response.body?.cancel().catch(() => undefined);
    if (!response.ok)
      throw new AccountError(
        "unreachable",
        `Aldine Account returned HTTP ${response.status}.`,
      );
    return true;
  }

  /**
   * Who signed in. The ID token came straight from the token endpoint over a
   * protected connection, which OpenID Connect Core 3.1.3.7 accepts in place
   * of checking its signature; every other check applies.
   */
  async identify(
    tokens: TokenSet,
    nonce: string,
    signal?: AbortSignal,
  ): Promise<AccountIdentity> {
    const discovery = await this.discover(signal);
    const claims = idTokenClaims(tokens.idToken);
    const audience = claims?.aud;
    const isForPine =
      audience === PINE_CLIENT_ID ||
      (Array.isArray(audience) &&
        audience.includes(PINE_CLIENT_ID) &&
        (audience.length === 1 || claims?.azp === PINE_CLIENT_ID));
    const sub = text(claims?.sub);
    if (
      !claims ||
      !sub ||
      claims.iss !== discovery.issuer ||
      !isForPine ||
      claims.nonce !== nonce ||
      typeof claims.exp !== "number" ||
      claims.exp * 1000 < this.now() - CLOCK_SKEW_MS
    )
      throw new AccountError(
        "invalid-response",
        "Aldine Account's answer does not belong to this sign-in.",
      );
    const identity = identityOf(sub, claims);
    return this.profile(identity, tokens.accessToken, signal).catch(
      () => identity,
    );
  }

  /**
   * The person as the server describes them now. The ID token tells neither
   * their name nor their picture, and both can change while signed in.
   */
  async profile(
    known: AccountIdentity,
    accessToken: string,
    signal?: AbortSignal,
  ): Promise<AccountIdentity> {
    const { userinfoEndpoint } = await this.discover(signal);
    if (!userinfoEndpoint) return known;
    const response = await this.send(
      userinfoEndpoint,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      signal,
    );
    const claims = await readJson(response);
    if (!response.ok || !isRecord(claims) || claims.sub !== known.sub)
      throw new AccountError(
        "invalid-response",
        "Aldine Account did not describe the person.",
      );
    // No picture in the answer means that there is none any more.
    const { picture: _former, ...rest } = known;
    return { ...rest, ...identityOf(known.sub, claims) };
  }

  private async readDiscovery(): Promise<Discovery> {
    const response = await this.send(
      `${this.config.issuer}/.well-known/openid-configuration`,
      { headers: { Accept: "application/json" } },
    );
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw new AccountError(
        "unreachable",
        `Aldine Account returned HTTP ${response.status}.`,
      );
    }
    const body = await readJson(response);
    const document = isRecord(body) ? body : {};
    const issuer = text(document.issuer);
    const authorizationEndpoint = document.authorization_endpoint;
    const tokenEndpoint = document.token_endpoint;
    const methods = document.code_challenge_methods_supported;
    if (
      issuer?.replace(/\/+$/, "") !== this.config.issuer ||
      !isSecureUrl(authorizationEndpoint) ||
      !isSecureUrl(tokenEndpoint) ||
      (Array.isArray(methods) && !methods.includes("S256"))
    )
      throw new AccountError(
        "invalid-response",
        "Aldine Account's configuration is not valid.",
      );
    const revocationEndpoint = document.revocation_endpoint;
    const userinfoEndpoint = document.userinfo_endpoint;
    return {
      issuer,
      authorizationEndpoint,
      tokenEndpoint,
      ...(isSecureUrl(revocationEndpoint) ? { revocationEndpoint } : {}),
      ...(isSecureUrl(userinfoEndpoint) ? { userinfoEndpoint } : {}),
      sendsIssuer:
        document.authorization_response_iss_parameter_supported === true,
    };
  }

  private async requestTokens(
    grant: Record<string, string>,
    timeoutMs?: number,
  ): Promise<TokenSet> {
    const { tokenEndpoint } = await this.discover();
    const requestedAt = this.now();
    const response = await this.post(
      tokenEndpoint,
      { resource: this.config.octavoResource, ...grant },
      timeoutMs,
    );
    const body = await readJson(response);
    const answer = isRecord(body) ? body : {};
    if (!response.ok) {
      if (response.status < 500)
        throw answer.error === "invalid_grant"
          ? new RefusedError(
              "signed-out",
              "This sign-in to Aldine Account is no longer valid.",
            )
          : new RefusedError(
              "unreachable",
              `Aldine Account returned HTTP ${response.status}.`,
            );
      throw new AccountError(
        "unreachable",
        `Aldine Account returned HTTP ${response.status}.`,
      );
    }
    const accessToken = text(answer.access_token);
    const lifetime = answer.expires_in;
    if (
      !accessToken ||
      String(answer.token_type).toLowerCase() !== "bearer" ||
      typeof lifetime !== "number" ||
      !(lifetime > 0)
    )
      throw new AccountError(
        "invalid-response",
        "Aldine Account's answer has no usable token.",
      );
    const refreshToken = text(answer.refresh_token);
    const idToken = text(answer.id_token);
    return {
      accessToken,
      expiresAt: requestedAt + lifetime * 1000,
      ...(refreshToken ? { refreshToken } : {}),
      ...(idToken ? { idToken } : {}),
    };
  }

  private post(
    url: string,
    form: Record<string, string>,
    timeoutMs?: number,
  ): Promise<Response> {
    return this.send(
      url,
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          ...form,
          client_id: PINE_CLIENT_ID,
        }).toString(),
      },
      undefined,
      timeoutMs,
    );
  }

  private async send(
    url: string,
    init: RequestInit,
    signal?: AbortSignal,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<Response> {
    const timeout = AbortSignal.timeout(timeoutMs);
    try {
      return await this.fetch(url, {
        ...init,
        // A redirect would carry a code or a token to another address.
        redirect: "error",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch (error) {
      if (signal?.aborted) throw cancelled();
      throw new AccountError(
        "unreachable",
        "Aldine Account could not be reached.",
        { cause: error },
      );
    }
  }
}

export function cancelled(): AccountError {
  return new AccountError("cancelled", "The sign-in was cancelled.");
}

function withSignal<T>(work: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return work;
  if (signal.aborted) return Promise.reject(cancelled());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(cancelled());
    signal.addEventListener("abort", onAbort, { once: true });
    work
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", onAbort));
  });
}

function identityOf(
  sub: string,
  claims: Record<string, unknown>,
): AccountIdentity {
  const name = text(claims.name);
  const email = text(claims.email);
  const { picture } = claims;
  return {
    sub,
    ...(name ? { name } : {}),
    ...(email ? { email } : {}),
    ...(isSecureUrl(picture) ? { picture } : {}),
  };
}

function idTokenClaims(
  token: string | undefined,
): Record<string, unknown> | undefined {
  const payload = token?.split(".")[1];
  if (!payload) return undefined;
  try {
    const claims: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    return isRecord(claims) ? claims : undefined;
  } catch {
    return undefined;
  }
}
