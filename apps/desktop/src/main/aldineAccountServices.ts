import { tesseraConfig, type TesseraConfig } from "@pine/tessera-client";

/**
 * Where Aldine Account and Octavo are. Pine offers accounts only once both
 * are set, so the sign-in stays out of sight until Octavo is in service.
 */
export const ALDINE_ACCOUNT_SERVICES: {
  issuer?: string;
  octavoUrl?: string;
} = {
  issuer: "https://account.aldine.cn",
};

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
