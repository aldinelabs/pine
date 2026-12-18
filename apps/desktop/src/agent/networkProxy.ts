import http from "node:http";
import { isIP } from "node:net";
import type { PineNetworkProxySettings } from "../shared/networkProxy";

type SetGlobalProxyFromEnv = (environment: {
  http_proxy: string;
  https_proxy: string;
  no_proxy: string;
}) => () => void;

/** Local services, such as Ollama, are never reached through the proxy. */
const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "::1", "[::1]"];

let restore: (() => void) | undefined;

function isAddress(host: string): boolean {
  return isIP(host.replace(/:\d+$/, "")) !== 0;
}

/** Each host, and for a name also its subdomains. */
function bypassEntries(bypass: readonly string[]): string[] {
  return bypass.flatMap((host) =>
    isAddress(host) ? [host] : [host, `.${host}`],
  );
}

/**
 * Sends this process's `fetch`, `WebSocket` and `http(s)` requests through
 * the proxy, or undoes that. The environment stays untouched, so commands
 * and MCP servers Pine starts do not inherit the proxy. Requests already
 * under way finish on the route they started with.
 */
export function applyNetworkProxy(settings: PineNetworkProxySettings): void {
  restore?.();
  restore = undefined;
  if (!settings.enabled || !settings.url) return;
  // Newer than the Node types Pine builds with; Electron's Node has it.
  const { setGlobalProxyFromEnv } = http as typeof http & {
    setGlobalProxyFromEnv?: SetGlobalProxyFromEnv;
  };
  if (!setGlobalProxyFromEnv)
    throw new Error("Using a proxy needs Node.js 24.14 or newer.");
  restore = setGlobalProxyFromEnv({
    http_proxy: settings.url,
    https_proxy: settings.url,
    no_proxy: [...LOOPBACK_HOSTS, ...bypassEntries(settings.bypass)].join(","),
  });
}

/** The same choice for Chromium, which reaches loopback hosts directly. */
export function chromiumProxyConfig(
  settings: PineNetworkProxySettings,
):
  | { mode: "system" }
  | { mode: "fixed_servers"; proxyRules: string; proxyBypassRules: string } {
  if (!settings.enabled || !settings.url) return { mode: "system" };
  return {
    mode: "fixed_servers",
    proxyRules: settings.url,
    proxyBypassRules: bypassEntries(settings.bypass).join(";"),
  };
}
