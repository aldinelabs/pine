import type { CredentialStorage } from "../webCredentials";
import type { SyncParts } from "./ports";

/** Gives an access token for one service, a new one if `rejected` is not valid. */
export type AccessTokenFor = (
  resource: string,
  rejected?: string,
) => Promise<string>;

export interface SyncPartsOptions {
  /** Also the resource its tokens are for. */
  url: string;
  accessTokenFor: AccessTokenFor;
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  storage: CredentialStorage;
  /** Pine's data folder. */
  directory: string;
  device: { id: string; name: string };
}

/**
 * The only place that makes the parts of `@pine/account-sync` and
 * `@pine/workspace-sync`. Until those packages hold more than their types,
 * there is nothing to make, and Pine shows nothing of sync.
 */
export const createSyncParts: (
  options: SyncPartsOptions,
) => SyncParts | undefined = () => undefined;

/**
 * Where the sync service is. Pine shows nothing of sync without it. A
 * developer names a local one with PINE_SYNC_URL.
 */
export function syncServiceUrl(env: NodeJS.ProcessEnv): string | undefined {
  const named = env.PINE_SYNC_URL;
  if (!named) return undefined;
  try {
    const url = new URL(named);
    const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return url.protocol === "https:" || (isLocal && url.protocol === "http:")
      ? named.replace(/\/+$/, "")
      : undefined;
  } catch {
    return undefined;
  }
}

/** The account that a token is for. The service checks the token itself. */
export function accountOfToken(token: string): string {
  const payload: unknown = JSON.parse(
    Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8"),
  );
  const sub = (payload as { sub?: unknown } | null)?.sub;
  if (typeof sub !== "string" || !sub)
    throw new Error("The access token names no account.");
  return sub;
}
