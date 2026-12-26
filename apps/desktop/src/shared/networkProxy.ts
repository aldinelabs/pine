export const GET_NETWORK_PROXY_CHANNEL =
  "preferences:get-network-proxy" as const;
export const SET_NETWORK_PROXY_CHANNEL =
  "preferences:set-network-proxy" as const;

export const NETWORK_PROXY_MODES = ["system", "manual", "none"] as const;

/**
 * Follow the system's proxy settings, use the address given here, or always
 * connect directly.
 */
export type PineNetworkProxyMode = (typeof NETWORK_PROXY_MODES)[number];

/** Settings › General › System › Proxy. */
export interface PineNetworkProxySettings {
  mode: PineNetworkProxyMode;
  /**
   * The manual proxy's origin, such as `http://127.0.0.1:7890`; empty until
   * set, and kept while another mode is chosen.
   */
  url: string;
  /** Hosts the manual proxy is not used for, each with its subdomains. */
  bypass: string[];
}

export const DEFAULT_NETWORK_PROXY_SETTINGS: PineNetworkProxySettings = {
  mode: "system",
  url: "",
  bypass: [],
};

export const MAX_NETWORK_PROXY_URL_LENGTH = 2_048;
export const MAX_NETWORK_PROXY_BYPASS_LENGTH = 8_192;

/** Why an address cannot be used. */
export type NetworkProxyAddressProblem = "invalid" | "protocol" | "credentials";

export type NetworkProxyAddress =
  | { url: string; problem?: undefined }
  | { url?: undefined; problem: NetworkProxyAddressProblem };

/**
 * Reads a proxy address as people write it: `127.0.0.1:7890` means HTTP.
 * Node's and Chromium's proxy support share only HTTP and HTTPS proxies, and
 * a password would be stored unencrypted, so neither SOCKS nor a sign-in is
 * accepted.
 */
export function parseNetworkProxyAddress(value: string): NetworkProxyAddress {
  const text = value.trim();
  if (!text || text.length > MAX_NETWORK_PROXY_URL_LENGTH)
    return { problem: "invalid" };
  const withScheme = text.includes("://") ? text : `http://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return { problem: "invalid" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:")
    return { problem: "protocol" };
  if (url.username || url.password) return { problem: "credentials" };
  if (!url.hostname || url.pathname !== "/" || url.search || url.hash)
    return { problem: "invalid" };
  return { url: url.origin };
}

const BYPASS_HOST =
  /^[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?(?:\.[a-z0-9_](?:[a-z0-9_-]*[a-z0-9_])?)*(?::\d{1,5})?$/;

/**
 * Splits a list of hosts typed with commas, spaces or line breaks. A leading
 * `*.` or `.` is dropped, since every entry covers its subdomains.
 */
export function parseNetworkProxyBypass(value: string): {
  hosts: string[];
  invalid: string[];
} {
  const hosts = new Set<string>();
  const invalid: string[] = [];
  for (const entry of value.split(/[\s,;，；]+/).filter(Boolean)) {
    const host = entry.toLowerCase().replace(/^(?:\*\.|\.)/, "");
    if (host.length <= 260 && BYPASS_HOST.test(host)) hosts.add(host);
    else invalid.push(entry);
  }
  return { hosts: [...hosts], invalid };
}

export function isNetworkProxySettings(
  value: unknown,
): value is PineNetworkProxySettings {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;
  const { mode, url, bypass } = value as Record<string, unknown>;
  if (
    !NETWORK_PROXY_MODES.some((known) => known === mode) ||
    typeof url !== "string" ||
    !Array.isArray(bypass) ||
    !bypass.every((host): host is string => typeof host === "string")
  )
    return false;
  const text = bypass.join(",");
  if (text.length > MAX_NETWORK_PROXY_BYPASS_LENGTH) return false;
  const { hosts, invalid } = parseNetworkProxyBypass(text);
  return (
    invalid.length === 0 &&
    hosts.length === bypass.length &&
    hosts.every((host, index) => host === bypass[index]) &&
    (url === "" ? mode !== "manual" : parseNetworkProxyAddress(url).url === url)
  );
}

/**
 * Reads the saved settings. Pine up to 0.43 had only a switch: on is now
 * manual, and off, which never meant that no proxy may be used, follows the
 * system and keeps the address.
 */
export function readNetworkProxySettings(
  value: unknown,
): PineNetworkProxySettings | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { mode, enabled, url, bypass } = value as Record<string, unknown>;
  const settings = {
    mode: mode ?? (enabled === true ? "manual" : "system"),
    url,
    bypass,
  };
  return isNetworkProxySettings(settings) ? settings : undefined;
}
