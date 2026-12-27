import http from "node:http";
import { isIP } from "node:net";
import {
  Agent,
  EnvHttpProxyAgent,
  getGlobalDispatcher,
  setGlobalDispatcher,
  type buildConnector,
  type Dispatcher,
} from "undici";
import type { PineNetworkProxySettings } from "../shared/networkProxy";
import {
  SystemProxyDispatcher,
  type NetworkDispatcherOptions,
  type SystemProxyResolver,
} from "./systemProxy";

/** A fixed proxy, in the terms of the usual variables. */
interface ProxyVariables {
  http_proxy?: string;
  https_proxy?: string;
  no_proxy: string;
}

type SetGlobalProxyFromEnv = (environment: ProxyVariables) => () => void;

/** Local services, such as Ollama, are never reached through the proxy. */
const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "::1", "[::1]"];

/** The way requests take, for connections kept apart from the usual ones. */
export interface NetworkProxyRoute {
  /** `connect` makes the connections that need no proxy. */
  createDispatcher(
    options: NetworkDispatcherOptions,
    connect?: buildConnector.connector,
  ): Dispatcher;
}

let restore: (() => void) | undefined;
let route: NetworkProxyRoute | undefined;

/** The route in use, a new object with every change; undefined for direct. */
export function networkProxyRoute(): NetworkProxyRoute | undefined {
  return route;
}

function isAddress(host: string): boolean {
  return isIP(host.replace(/:\d+$/, "")) !== 0;
}

/** Each host, and for a name also its subdomains. */
function bypassEntries(bypass: readonly string[]): string[] {
  return bypass.flatMap((host) =>
    isAddress(host) ? [host] : [host, `.${host}`],
  );
}

/** The proxy a computer without desktop settings names in its environment. */
function proxyFromEnvironment(
  environment: NodeJS.ProcessEnv,
): ProxyVariables | undefined {
  const httpProxy = environment.http_proxy || environment.HTTP_PROXY;
  const httpsProxy = environment.https_proxy || environment.HTTPS_PROXY;
  if (!httpProxy && !httpsProxy) return undefined;
  const noProxy = environment.no_proxy || environment.NO_PROXY;
  return {
    ...(httpProxy ? { http_proxy: httpProxy } : {}),
    ...(httpsProxy ? { https_proxy: httpsProxy } : {}),
    no_proxy:
      noProxy?.trim() === "*"
        ? "*"
        : [...LOOPBACK_HOSTS, ...(noProxy ? [noProxy] : [])].join(","),
  };
}

function fixedProxyRoute(proxy: ProxyVariables): NetworkProxyRoute {
  return {
    createDispatcher: (options) =>
      new EnvHttpProxyAgent({
        ...options,
        // Empty rather than absent, which would read the environment.
        httpProxy: proxy.http_proxy ?? "",
        httpsProxy: proxy.https_proxy ?? "",
        noProxy: proxy.no_proxy,
      }),
  };
}

function systemProxyRoute(resolve: SystemProxyResolver): NetworkProxyRoute {
  return {
    createDispatcher: (options, connect) =>
      new SystemProxyDispatcher(
        resolve,
        options,
        new Agent({ ...options, ...(connect ? { connect } : {}) }),
      ),
  };
}

function manualProxy(
  settings: Pick<PineNetworkProxySettings, "url" | "bypass">,
): ProxyVariables {
  return {
    http_proxy: settings.url,
    https_proxy: settings.url,
    no_proxy: [...LOOPBACK_HOSTS, ...bypassEntries(settings.bypass)].join(","),
  };
}

/** The route the settings name, for a process whose own requests go another way. */
export function networkProxyRouteFor(
  settings: PineNetworkProxySettings,
  resolveSystemProxy: SystemProxyResolver,
): NetworkProxyRoute | undefined {
  if (settings.mode === "manual") return fixedProxyRoute(manualProxy(settings));
  return settings.mode === "system"
    ? systemProxyRoute(resolveSystemProxy)
    : undefined;
}

function useFixedProxy(proxy: ProxyVariables): void {
  // Newer than the Node types Pine builds with; Electron's Node has it.
  const { setGlobalProxyFromEnv } = http as typeof http & {
    setGlobalProxyFromEnv?: SetGlobalProxyFromEnv;
  };
  if (!setGlobalProxyFromEnv)
    throw new Error("Using a proxy needs Node.js 24.14 or newer.");
  restore = setGlobalProxyFromEnv(proxy);
  route = fixedProxyRoute(proxy);
}

function useSystemProxy(resolve: SystemProxyResolver): void {
  const usual = getGlobalDispatcher();
  setGlobalDispatcher(new SystemProxyDispatcher(resolve, {}, usual));
  restore = () => setGlobalDispatcher(usual);
  route = systemProxyRoute(resolve);
}

/**
 * Sends this process's `fetch` and `WebSocket` requests, and with a fixed
 * proxy also `http(s)` ones, the way the settings say. The environment stays
 * untouched, so commands and MCP servers Pine starts do not inherit the
 * proxy. Requests already under way finish on the route they started with.
 *
 * Without `resolveSystemProxy`, as on a server, the system's proxy is the one
 * in the environment variables.
 */
export function applyNetworkProxy(
  settings: PineNetworkProxySettings,
  resolveSystemProxy?: SystemProxyResolver,
): void {
  restore?.();
  restore = undefined;
  route = undefined;
  if (settings.mode === "manual") useFixedProxy(manualProxy(settings));
  else if (settings.mode === "system") {
    if (resolveSystemProxy) useSystemProxy(resolveSystemProxy);
    else {
      const proxy = proxyFromEnvironment(process.env);
      if (proxy) useFixedProxy(proxy);
    }
  }
}

/** The same choice for Chromium, which reaches loopback hosts directly. */
export function chromiumProxyConfig(
  settings: PineNetworkProxySettings,
):
  | { mode: "system" | "direct" }
  | { mode: "fixed_servers"; proxyRules: string; proxyBypassRules: string } {
  if (settings.mode === "system") return { mode: "system" };
  if (settings.mode === "none") return { mode: "direct" };
  return {
    mode: "fixed_servers",
    proxyRules: settings.url,
    proxyBypassRules: bypassEntries(settings.bypass).join(";"),
  };
}
