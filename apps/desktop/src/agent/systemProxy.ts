import { Agent, Dispatcher, ProxyAgent } from "undici";

/**
 * Names the system's proxies for a URL, best first, as Chromium does: `DIRECT`
 * or `PROXY 127.0.0.1:7890; DIRECT`.
 */
export type SystemProxyResolver = (url: string) => Promise<string>;

/** What a connection may set; `proxyTunnel` concerns proxies only. */
export type NetworkDispatcherOptions = Omit<ProxyAgent.Options, "uri">;

/** Direct, in the terms `parseSystemProxies` uses. */
const DIRECT = undefined;

/**
 * Many proxies that Windows lists as SOCKS, which stands for version 4, also
 * speak version 5, the only one supported here.
 */
const PROXY_SCHEMES: Readonly<Record<string, string>> = {
  PROXY: "http",
  HTTP: "http",
  HTTPS: "https",
  SOCKS: "socks5",
  SOCKS5: "socks5",
};

/** The proxies' addresses in order; undefined stands for a direct connection. */
export function parseSystemProxies(list: string): (string | undefined)[] {
  const proxies: (string | undefined)[] = [];
  for (const entry of list.split(";")) {
    const [type = "", host] = entry.trim().split(/\s+/);
    if (type.toUpperCase() === "DIRECT") {
      proxies.push(DIRECT);
      continue;
    }
    const scheme = PROXY_SCHEMES[type.toUpperCase()];
    const url = scheme && host ? `${scheme}://${host}` : "";
    if (URL.canParse(url)) proxies.push(url);
  }
  return proxies.length > 0 ? proxies : [DIRECT];
}

/** This computer is reached directly, even where a PAC file says otherwise. */
export function isLoopbackHost(hostname: string): boolean {
  return (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname === "[::1]" ||
    /^127\.\d+\.\d+\.\d+$/.test(hostname)
  );
}

/** Passes everything on, except a failure to connect at all. */
class ConnectFailureHandler implements Dispatcher.DispatchHandler {
  private hasStarted = false;

  constructor(
    private readonly handler: Dispatcher.DispatchHandler,
    private readonly onConnectFailure: () => void,
  ) {}

  onRequestStart(controller: Dispatcher.DispatchController, context: unknown) {
    this.hasStarted = true;
    this.handler.onRequestStart?.(controller, context);
  }

  onRequestUpgrade(
    ...args: Parameters<
      NonNullable<Dispatcher.DispatchHandler["onRequestUpgrade"]>
    >
  ) {
    this.handler.onRequestUpgrade?.(...args);
  }

  onResponseStart(
    ...args: Parameters<
      NonNullable<Dispatcher.DispatchHandler["onResponseStart"]>
    >
  ) {
    this.handler.onResponseStart?.(...args);
  }

  onResponseData(controller: Dispatcher.DispatchController, chunk: Buffer) {
    this.handler.onResponseData?.(controller, chunk);
  }

  onResponseEnd(
    ...args: Parameters<
      NonNullable<Dispatcher.DispatchHandler["onResponseEnd"]>
    >
  ) {
    this.handler.onResponseEnd?.(...args);
  }

  onResponseError(controller: Dispatcher.DispatchController, error: Error) {
    // Nothing was sent, so the request can still go another way.
    if (this.hasStarted) this.handler.onResponseError?.(controller, error);
    else this.onConnectFailure();
  }

  onResponseStarted() {
    this.handler.onResponseStarted?.();
  }

  onBodySent(chunk: Buffer) {
    this.handler.onBodySent?.(chunk);
  }

  onRequestSent() {
    this.handler.onRequestSent?.();
  }
}

/**
 * Asks for every request which way the system sends it, so PAC files,
 * exceptions and changes made while Pine runs all apply.
 */
export class SystemProxyDispatcher extends Dispatcher {
  private readonly proxies = new Map<string, Dispatcher>();
  /** Requests still waiting to hear which way to go. */
  private readonly resolving = new Set<Promise<void>>();

  constructor(
    private readonly resolve: SystemProxyResolver,
    private readonly options: NetworkDispatcherOptions = {},
    private readonly direct: Dispatcher = new Agent(options),
  ) {
    super();
  }

  override dispatch(
    options: Dispatcher.DispatchOptions,
    handler: Dispatcher.DispatchHandler,
  ): boolean {
    const url = new URL(String(options.origin));
    if (isLoopbackHost(url.hostname))
      return this.direct.dispatch(options, handler);
    const resolving = this.resolve(`${url.origin}/`)
      // Without an answer Pine connects as if the system had no proxy.
      .then(parseSystemProxies, () => [DIRECT])
      .then((proxies) => {
        this.dispatchThrough(proxies, options, handler);
        this.resolving.delete(resolving);
      });
    this.resolving.add(resolving);
    return true;
  }

  /** Like a browser, goes on to the next proxy when one cannot be reached. */
  private dispatchThrough(
    [proxy, ...others]: (string | undefined)[],
    options: Dispatcher.DispatchOptions,
    handler: Dispatcher.DispatchHandler,
  ): void {
    try {
      this.dispatcherFor(proxy).dispatch(
        options,
        others.length > 0
          ? new ConnectFailureHandler(handler, () =>
              this.dispatchThrough(others, options, handler),
            )
          : handler,
      );
    } catch (error) {
      // The caller of `dispatch` is gone, so only the handler can hear of it.
      handler.onResponseError?.(
        null as unknown as Dispatcher.DispatchController,
        error as Error,
      );
    }
  }

  private dispatcherFor(proxy: string | undefined): Dispatcher {
    if (proxy === DIRECT) return this.direct;
    let dispatcher = this.proxies.get(proxy);
    if (!dispatcher) {
      dispatcher = new ProxyAgent({ ...this.options, uri: proxy });
      this.proxies.set(proxy, dispatcher);
    }
    return dispatcher;
  }

  override close(): Promise<void>;
  override close(callback: () => void): void;
  override close(callback?: () => void): Promise<void> | void {
    const closed = Promise.all(this.resolving)
      .then(() =>
        Promise.all(
          [this.direct, ...this.proxies.values()].map((each) => each.close()),
        ),
      )
      .then(() => undefined);
    if (!callback) return closed;
    void closed.finally(callback);
  }
}
