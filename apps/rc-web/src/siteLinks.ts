/** Opens the list of computers instead of the last computer. */
export const COMPUTERS_HASH = "#computers";

/**
 * Signs in with Aldine Account. The page does not mention it while only a few
 * accounts have the cloud features, which are all that signing in brings.
 */
export const ACCOUNT_HASH = "#account";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** An address set at build time. Anything but a proper one counts as unset. */
export function siteLink(value: string | undefined): string | undefined {
  if (!value || !URL.canParse(value)) return undefined;
  const url = new URL(value);
  const isSafe =
    url.protocol === "https:" ||
    (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname));
  return isSafe ? url.href : undefined;
}

/**
 * Where Pine in the cloud is. It is a site of its own: this page's origin
 * holds the keys of paired computers. Without an address, as by default,
 * the list of computers does not mention it.
 */
export const CLOUD_URL = siteLink(import.meta.env.VITE_PINE_CLOUD_URL);
