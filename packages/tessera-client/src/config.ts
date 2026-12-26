/** Where the two services are. Both must be set for an account to exist. */
export interface TesseraConfig {
  /** Aldine Account's issuer. */
  issuer: string;
  /** Where requests to Octavo go. */
  octavoUrl: string;
  /**
   * What the account's tokens name as the service they are for (the OAuth
   * resource). It stays the same when Octavo moves to another address.
   */
  octavoResource: string;
}

export const PINE_CLIENT_ID = "pine-desktop";
export const ACCOUNT_SCOPES = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "octavo",
] as const;

/** The part of `fetch` this package uses; Electron's and Node's both fit. */
export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Tokens and codes travel only over TLS, or inside this computer. */
export function isSecureUrl(value: unknown): value is string {
  if (typeof value !== "string" || !URL.canParse(value)) return false;
  const { protocol, hostname, username, password } = new URL(value);
  if (username || password) return false;
  return (
    protocol === "https:" ||
    (protocol === "http:" && LOOPBACK_HOSTS.has(hostname))
  );
}

/** A service's address without a trailing slash; undefined if unusable. */
export function serviceUrl(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!isSecureUrl(trimmed)) return undefined;
  const { origin, pathname, search, hash } = new URL(trimmed);
  if (search || hash) return undefined;
  return `${origin}${pathname}`.replace(/\/+$/, "");
}

/**
 * Undefined unless both addresses are given and usable. Tokens are for the
 * Octavo at its address unless a resource is named.
 */
export function tesseraConfig(input: {
  issuer?: string;
  octavoUrl?: string;
  octavoResource?: string;
}): TesseraConfig | undefined {
  const issuer = serviceUrl(input.issuer);
  const octavoUrl = serviceUrl(input.octavoUrl);
  const octavoResource = serviceUrl(input.octavoResource ?? input.octavoUrl);
  return issuer && octavoUrl && octavoResource
    ? { issuer, octavoUrl, octavoResource }
    : undefined;
}
