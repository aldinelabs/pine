import { brotliDecompressSync, unzipSync } from "node:zlib";
import { setImmediate } from "node:timers/promises";
import type { Fetch } from "@pine/tessera-client";
import { Agent, fetch, WebSocket, type Dispatcher } from "undici";
import { AddressRace, type AddressRaceOptions } from "./addressRace";
import type { ConnectionReports } from "./connectionReports";
import { networkProxyRoute, type NetworkProxyRoute } from "./networkProxy";

/** How long an unused connection stays open. Node closes its own after 4 s. */
const KEEP_OPEN_MS = 5 * 60_000;
/** A connection that answered this recently is used without another look. */
const TRUSTED_FOR_MS = 30_000;
/** Several round trips, even from far away. */
const PROBE_TIMEOUT_MS = 1_500;

/**
 * More of Cloudflare's addresses, any of which serves these hosts. From
 * mainland China some of those that DNS names cannot be reached from some
 * networks. The records under `spareHost` list the ones that work now; the
 * addresses here are for when DNS does not answer.
 */
const SPARES: Pick<AddressRaceOptions, "spareHost" | "spares"> = {
  spareHost: "spare.octavo.aldinelabs.com",
  spares: ["104.26.1.1", "104.21.64.1", "172.66.40.10"],
};
const SPARE_ADDRESSES: Readonly<Record<string, typeof SPARES>> = {
  "octavo.aldinelabs.com": SPARES,
  "sync.aldinelabs.com": SPARES,
};

export interface OctavoConnectionOptions {
  now?: () => number;
  resolve?: AddressRaceOptions["resolve"];
  /** The way to take; by default the one this process's requests go. */
  proxyRoute?: () => NetworkProxyRoute | undefined;
  /** The reports to count connections for, undefined while they are off. */
  reports?: () => ConnectionReports | undefined;
}

/** Octavo answers errors in JSON; a page comes from something before it. */
function isFromOctavo(response: { status: number; headers: Headers }): boolean {
  return (
    response.status < 400 ||
    (response.headers.get("Content-Type") ?? "").includes("json")
  );
}

/** The WebSocket asks for compressed answers, and leaves them so. */
function decoded(
  body: Buffer<ArrayBuffer>,
  encoding: string | null,
): Buffer<ArrayBuffer> {
  if (encoding === "br") return brotliDecompressSync(body);
  if (encoding === "gzip" || encoding === "deflate") return unzipSync(body);
  return body;
}

/** A WebSocket fails without telling the answer it got; this keeps it. */
function keepRefusal(
  keep: (response: Response) => void,
): Dispatcher.DispatcherComposeInterceptor {
  return (dispatch) => (options, handler) => {
    const chunks: Buffer[] = [];
    let status = 0;
    let headers = new Headers();
    return dispatch(options, {
      onRequestStart: (...args) => handler.onRequestStart?.(...args),
      onRequestUpgrade: (...args) => handler.onRequestUpgrade?.(...args),
      onResponseStart: (_controller, statusCode, received) => {
        status = statusCode;
        headers = new Headers(
          Object.entries(received).flatMap(([name, value]) =>
            value === undefined
              ? []
              : [[name, String(value)] as [string, string]],
          ),
        );
      },
      onResponseData: (_controller, chunk) => {
        chunks.push(chunk);
      },
      onResponseEnd: (controller) => {
        if (status >= 200) {
          let body = Buffer.concat(chunks);
          try {
            body = decoded(body, headers.get("content-encoding"));
          } catch {
            // Cut short: the status still tells something.
          }
          headers.delete("content-encoding");
          headers.delete("content-length");
          keep(new Response(status === 204 ? null : body, { status, headers }));
        }
        handler.onResponseError?.(controller, new Error("No WebSocket."));
      },
      onResponseError: (...args) => handler.onResponseError?.(...args),
    });
  };
}

/**
 * Pine's connections to Octavo, kept open between requests. A new one costs
 * round trips to set up and then sends slowly at first, which from far away
 * is most of a second for a long conversation. The sync service, which is
 * hosted the same way and has a `/health` too, is reached by one of its own.
 */
export class OctavoConnection {
  private dispatcher: Dispatcher | undefined;
  private route: NetworkProxyRoute | undefined;
  /** When something last arrived on the connections open now; 0 for none. */
  private answeredAt = 0;
  private probing: Promise<void> | undefined;
  private readonly addresses: AddressRace;

  private readonly now: () => number;
  private readonly proxyRoute: () => NetworkProxyRoute | undefined;

  constructor(
    private readonly octavoUrl: string,
    {
      now = Date.now,
      resolve,
      reports,
      proxyRoute = networkProxyRoute,
    }: OctavoConnectionOptions = {},
  ) {
    this.now = now;
    this.proxyRoute = proxyRoute;
    this.addresses = new AddressRace({
      ...SPARE_ADDRESSES[new URL(octavoUrl).hostname],
      now,
      resolve,
      observer: () => {
        const current = reports?.();
        return current?.covers(octavoUrl) ? current : undefined;
      },
    });
  }

  /** `fetch` for Octavo. */
  readonly fetch: Fetch = async (url, init) => {
    // A sleep or a change of network can end a connection without a word, and
    // a request sent on it would wait for minutes.
    if (this.isOpen() && !this.isTrusted()) await this.probe();
    init?.signal?.throwIfAborted();
    const dispatcher = this.current();
    const failed = () => {
      if (!init?.signal?.aborted) this.failed(dispatcher);
    };
    const response = await fetch(url, {
      ...(init as Parameters<typeof fetch>[1]),
      dispatcher,
    }).catch((error: unknown) => {
      failed();
      throw error;
    });
    this.heard(dispatcher);
    // Callers know Node's own `Response`, which is another class. The body
    // arrives decompressed, so these two no longer describe it.
    const headers = new Headers([...response.headers]);
    if (!isFromOctavo({ status: response.status, headers })) failed();
    headers.delete("Content-Encoding");
    headers.delete("Content-Length");
    const reader = (
      response.body as ReadableStream<Uint8Array> | null
    )?.getReader();
    const body =
      reader &&
      new ReadableStream<Uint8Array>({
        pull: async (controller) => {
          try {
            const { done, value } = await reader.read();
            this.heard(dispatcher);
            if (done) controller.close();
            else controller.enqueue(value);
          } catch (error) {
            failed();
            controller.error(error);
          }
        },
        cancel: (reason) => reader.cancel(reason),
      });
    return new Response(body ?? null, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };

  /**
   * Opens a WebSocket the way requests go. `attach` gets it before anything
   * can arrive on it. An ordinary answer instead of the socket is returned as
   * a response, so that its reason can be read; without any answer it throws.
   */
  async openWebSocket(
    url: string,
    {
      headers,
      attach,
    }: { headers: Record<string, string>; attach: (socket: WebSocket) => void },
  ): Promise<Response | undefined> {
    if (this.isOpen() && !this.isTrusted()) await this.probe();
    const dispatcher = this.current();
    let refusal: Response | undefined;
    const socket = new WebSocket(url, {
      headers,
      dispatcher: dispatcher.compose(
        keepRefusal((response) => (refusal = response)),
      ),
    });
    attach(socket);
    const isOpen = await new Promise<boolean>((resolve) => {
      socket.addEventListener("open", () => resolve(true), { once: true });
      socket.addEventListener("close", () => resolve(false), { once: true });
    });
    if (isOpen || (refusal && isFromOctavo(refusal))) this.heard(dispatcher);
    else this.failed(dispatcher);
    if (isOpen) return undefined;
    if (refusal) return refusal;
    throw new Error("Octavo could not be reached.");
  }

  /** The next request connects anew, and by another address if it can. */
  private failed(dispatcher: Dispatcher): void {
    if (dispatcher !== this.dispatcher) return;
    this.addresses.avoidCurrent();
    this.close();
  }

  /** Has a connection ready for a request that is likely to come soon. */
  prepare(): Promise<void> {
    return this.isOpen() && this.isTrusted() ? Promise.resolve() : this.probe();
  }

  /** Lets go of the connections once their requests have ended. */
  close(): void {
    const { dispatcher } = this;
    this.dispatcher = undefined;
    this.answeredAt = 0;
    void dispatcher?.close().catch(() => undefined);
  }

  private isOpen(): boolean {
    return (
      this.dispatcher !== undefined &&
      this.route === this.proxyRoute() &&
      this.answeredAt > 0 &&
      this.now() - this.answeredAt < KEEP_OPEN_MS
    );
  }

  private isTrusted(): boolean {
    return this.now() - this.answeredAt < TRUSTED_FOR_MS;
  }

  private heard(dispatcher: Dispatcher): void {
    if (dispatcher === this.dispatcher) this.answeredAt = this.now();
  }

  private current(): Dispatcher {
    const route = this.proxyRoute();
    // Another setting: the old connections go around it.
    if (this.dispatcher && this.route !== route) this.close();
    if (!this.dispatcher) {
      const options = {
        keepAliveTimeout: KEEP_OPEN_MS,
        keepAliveMaxTimeout: KEEP_OPEN_MS,
        allowH2: false,
      };
      this.route = route;
      this.dispatcher = route
        ? route.createDispatcher(
            { ...options, proxyTunnel: true },
            this.addresses.connect,
          )
        : new Agent({ ...options, connect: this.addresses.connect });
    }
    return this.dispatcher;
  }

  /** One small question at a time. Without an answer the next request connects anew. */
  private probe(): Promise<void> {
    this.probing ??= (async () => {
      const dispatcher = this.current();
      try {
        const response = await fetch(`${this.octavoUrl}/health`, {
          dispatcher,
          signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
        });
        await response.arrayBuffer();
        this.heard(dispatcher);
        // Its connection counts as busy until the events at hand are done. The
        // request that waits for this would open another one.
        await setImmediate();
      } catch {
        if (dispatcher === this.dispatcher) this.close();
      }
    })().finally(() => {
      this.probing = undefined;
    });
    return this.probing;
  }
}
