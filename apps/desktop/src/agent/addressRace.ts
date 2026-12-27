import { lookup } from "node:dns/promises";
import type { Socket } from "node:net";
import { buildConnector } from "undici";

/** A little more than a healthy address needs, even across an ocean. */
const HEAD_START_MS = 400;
/** How long an address that failed is tried after all others. */
const AVOID_FOR_MS = 10 * 60_000;
/** How long the addresses under the spare host stand before another look. */
const SPARES_FRESH_FOR_MS = 10 * 60_000;
/** More than anyone needs; keeps a wrong DNS answer from adding many tries. */
const MAX_NAMED_SPARES = 8;

interface Address {
  address: string;
  family: number;
}

export interface AddressRaceOptions {
  /**
   * A host whose DNS records list more addresses that serve the same host.
   * They can change without a new Pine, and reading them needs no connection
   * to the host itself.
   */
  spareHost?: string;
  /** More of the same that Pine knows by itself, tried last. */
  spares?: readonly string[];
  resolve?: (hostname: string) => Promise<Address[]>;
  now?: () => number;
  connectorFor?: (address: string) => buildConnector.connector;
}

/** Families take turns, so that a broken IPv6 costs one head start only. */
function alternateFamilies(addresses: readonly Address[]): string[] {
  const first = addresses.filter((each) => each.family === addresses[0].family);
  const second = addresses.filter((each) => !first.includes(each));
  return addresses
    .flatMap((_, index) => [first[index], second[index]])
    .filter((each) => each !== undefined)
    .map((each) => each.address);
}

function connectorFor(address: string): buildConnector.connector {
  const family = address.includes(":") ? 6 : 4;
  return buildConnector({
    allowH2: false,
    // The host stays the one asked for, so its certificate is checked.
    lookup: (_hostname, options, found) => {
      if (options.all) found(null, [{ address, family }]);
      else found(null, address, family);
    },
  });
}

/**
 * Connects to a host by whichever of its addresses is ready first. On some
 * networks one address of a host never answers, or takes the connection and
 * then drops the TLS handshake. Node only goes on to the next address in the
 * first case; here the handshake counts too. The address that won is asked
 * first from then on.
 */
export class AddressRace {
  private best: string | undefined;
  /** Addresses that failed, and when. */
  private readonly avoided = new Map<string, number>();
  private readonly connectors = new Map<string, buildConnector.connector>();
  private readonly spareHost: string | undefined;
  private readonly spares: readonly string[];
  /** What DNS last listed under the spare host, and when it was asked. */
  private namedSpares: readonly string[] = [];
  private sparesAskedAt = -Infinity;
  private askingSpares: Promise<void> | undefined;
  private readonly resolve: (hostname: string) => Promise<Address[]>;
  private readonly now: () => number;
  private readonly newConnector: (address: string) => buildConnector.connector;

  constructor(options: AddressRaceOptions = {}) {
    this.spareHost = options.spareHost;
    this.spares = options.spares ?? [];
    this.resolve =
      options.resolve ?? ((hostname) => lookup(hostname, { all: true }));
    this.now = options.now ?? Date.now;
    this.newConnector = options.connectorFor ?? connectorFor;
  }

  /** For undici's `connect` option. */
  readonly connect: buildConnector.connector = (options, callback) => {
    void this.candidates(options.hostname).then(
      (addresses) => this.race(addresses, options, callback),
      (error: Error) => callback(error, null),
    );
  };

  /** The connections to the address in use break; others go first for a while. */
  avoidCurrent(): void {
    if (!this.best) return;
    this.avoided.set(this.best, this.now());
    this.best = undefined;
  }

  private async candidates(hostname: string): Promise<string[]> {
    let named: string[] = [];
    const spares = this.lookUpSpares();
    try {
      named = alternateFamilies(await this.resolve(hostname));
    } catch (error) {
      if (!this.spareHost && this.spares.length === 0) throw error;
      await spares;
      if (this.namedSpares.length + this.spares.length === 0) throw error;
    }
    // Only a first connection has to wait for them, and not for long.
    if (!this.best && this.namedSpares.length === 0)
      await Promise.race([
        spares,
        new Promise((resolve) => setTimeout(resolve, HEAD_START_MS)),
      ]);
    const all = [
      ...new Set([
        ...(this.best ? [this.best] : []),
        ...named,
        ...this.namedSpares,
        ...this.spares,
      ]),
    ];
    const isAvoided = (address: string) =>
      this.now() - (this.avoided.get(address) ?? -Infinity) < AVOID_FOR_MS;
    return [
      ...all.filter((address) => !isAvoided(address)),
      ...all.filter(isAvoided),
    ];
  }

  /** Asks at most once at a time, and keeps the last answer when none comes. */
  private lookUpSpares(): Promise<void> {
    const { spareHost } = this;
    if (!spareHost || this.now() - this.sparesAskedAt < SPARES_FRESH_FOR_MS)
      return this.askingSpares ?? Promise.resolve();
    this.sparesAskedAt = this.now();
    this.askingSpares = this.resolve(spareHost)
      .then((addresses) => {
        this.namedSpares = alternateFamilies(addresses).slice(
          0,
          MAX_NAMED_SPARES,
        );
      })
      .catch(() => undefined)
      .finally(() => {
        this.askingSpares = undefined;
      });
    return this.askingSpares;
  }

  private race(
    addresses: readonly string[],
    options: buildConnector.Options,
    callback: buildConnector.Callback,
  ): void {
    const waiting = [...addresses];
    const sockets = new Map<string, Socket>();
    let firstError: Error | undefined;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const startNext = (): void => {
      clearTimeout(timer);
      const address = waiting.shift();
      if (address === undefined) return;
      // The connector returns its socket, which the types leave out.
      const socket = this.connectorFor(address)(options, (error, connected) => {
        sockets.delete(address);
        if (done) {
          connected?.destroy();
          return;
        }
        if (error) {
          firstError ??= error;
          this.avoided.set(address, this.now());
          if (waiting.length > 0) startNext();
          else if (sockets.size === 0) {
            done = true;
            callback(firstError, null);
          }
          return;
        }
        done = true;
        clearTimeout(timer);
        // Those that had a head start and are still not ready.
        for (const [slower, other] of sockets) {
          other.destroy();
          this.avoided.set(slower, this.now());
        }
        this.best = address;
        this.avoided.delete(address);
        callback(null, connected);
      }) as unknown as Socket;
      sockets.set(address, socket);
      if (waiting.length > 0) timer = setTimeout(startNext, HEAD_START_MS);
    };
    startNext();
  }

  private connectorFor(address: string): buildConnector.connector {
    let connector = this.connectors.get(address);
    if (!connector) {
      connector = this.newConnector(address);
      this.connectors.set(address, connector);
    }
    return connector;
  }
}
