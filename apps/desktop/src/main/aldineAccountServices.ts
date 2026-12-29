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

/** Where a passkey is added to private mode, or answers `request`. */
export function syncPasskeyPage(issuer: string, request?: string): string {
  const url = new URL("/sync/passkey", issuer);
  if (request) url.searchParams.set("request", request);
  return url.href;
}

/**
 * A developer names local services with PINE_ACCOUNT_ISSUER and
 * PINE_OCTAVO_URL. Naming either replaces both, because an account service
 * issues tokens only for the Octavo it was set up with.
 */
export function aldineAccountConfig(
  env: NodeJS.ProcessEnv,
): TesseraConfig | undefined {
  const named =
    env.PINE_ACCOUNT_ISSUER !== undefined || env.PINE_OCTAVO_URL !== undefined;
  return tesseraConfig(
    named
      ? { issuer: env.PINE_ACCOUNT_ISSUER, octavoUrl: env.PINE_OCTAVO_URL }
      : ALDINE_ACCOUNT_SERVICES,
  );
}
