import { tesseraConfig, type TesseraConfig } from "@pine/tessera-client";

/**
 * Where Aldine Account and Octavo are. The account's tokens are issued for
 * Octavo's first address, which both services still know it by. Changing the
 * resource would sign everyone out.
 */
export const ALDINE_ACCOUNT_SERVICES: TesseraConfig = {
  issuer: "https://account.aldine.cn",
  octavoUrl: "https://octavo.aldinelabs.com",
  octavoResource: "https://octavo.aldine.cn",
};

/** Where Pine's cloud features are, for the accounts that have them. */
export const ALDINE_CLOUD_SERVICES = {
  syncUrl: "https://sync.aldinelabs.com",
  cloudUrl: "https://cloud.aldinelabs.com",
};

/** Where a passkey is added to private mode, or answers `request`. */
export function syncPasskeyPage(issuer: string, request?: string): string {
  const url = new URL("/sync/passkey", issuer);
  if (request) url.searchParams.set("request", request);
  return url.href;
}

function isAccountNamed(env: NodeJS.ProcessEnv): boolean {
  return (
    env.PINE_ACCOUNT_ISSUER !== undefined || env.PINE_OCTAVO_URL !== undefined
  );
}

/**
 * Where sync and Pine Cloud are. A developer names local ones with
 * PINE_SYNC_URL and PINE_CLOUD_URL. Aldine's own know only the accounts of
 * its own Aldine Account, so with another one there is none by itself.
 */
export function cloudServiceAddresses(env: NodeJS.ProcessEnv): {
  syncUrl?: string;
  cloudUrl?: string;
} {
  const own = isAccountNamed(env) ? undefined : ALDINE_CLOUD_SERVICES;
  return {
    syncUrl: serviceAddress(env.PINE_SYNC_URL ?? own?.syncUrl),
    cloudUrl: serviceAddress(env.PINE_CLOUD_URL ?? own?.cloudUrl),
  };
}

/** The origin of an address that is safe to send an account's token to. */
function serviceAddress(address: string | undefined): string | undefined {
  const url = URL.parse(address ?? "");
  if (!url || url.pathname !== "/" || url.search || url.hash) return undefined;
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  return url.protocol === "https:" || (isLocal && url.protocol === "http:")
    ? url.origin
    : undefined;
}

/**
 * A developer names local services with PINE_ACCOUNT_ISSUER and
 * PINE_OCTAVO_URL. Naming either replaces both, because an account service
 * issues tokens only for the Octavo it was set up with.
 */
export function aldineAccountConfig(
  env: NodeJS.ProcessEnv,
): TesseraConfig | undefined {
  return tesseraConfig(
    isAccountNamed(env)
      ? { issuer: env.PINE_ACCOUNT_ISSUER, octavoUrl: env.PINE_OCTAVO_URL }
      : ALDINE_ACCOUNT_SERVICES,
  );
}
