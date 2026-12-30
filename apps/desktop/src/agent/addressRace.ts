import { lookup } from "node:dns/promises";
import type { LookupFunction, Socket } from "node:net";
import { buildConnector } from "undici";

/** A little more than a healthy address needs, even across an ocean. */
const HEAD_START_MS = 400;
/** How long an address that failed is tried after all others. */
const AVOID_FOR_MS = 10 * 60_000;
/** How long the addresses under the spare host stand before another look. */
const SPARES_FRESH_FOR_MS = 10 * 60_000;
/** More than anyone needs; keeps a wrong DNS answer from adding many tries. */
const MAX_NAMED_SPARES = 8;

/** An address that takes longer than this for a handshake counts as silent. */
export const ANSWERS_WITHIN_MS = 5_000;
/** Longer than any attempt can last, so the computer slept in between. */
const LONGEST_ATTEMPT_MS = 15_000;
/** This computer had no way to go there, which says nothing of the address. */
const LOCAL_FAILURES: ReadonlySet<string | undefined> = new Set([
  "EADDRNOTAVAIL",
  "EHOSTUNREACH",
  "EMFILE",
  "ENETDOWN",
  "ENETUNREACH",
  "ENFILE",
  "ENOBUFS",
]);

/** How a connection to one address went. */
export interface AddressAttempt {
  address: string;
  /** How long it took to be ready; absent when it failed. */
  ms?: number;
}

/** Hears how the addresses did. */
export interface AddressRaceObserver {
  /** Whether attempts at these are worth following to their end. */
  follows(addresses: readonly string[]): boolean;
  /** `connectedTo` is given when a connection was just made there. */
  add(attempts: readonly AddressAttempt[], connectedTo?: string): void;
}

/** Undefined when the attempt says nothing about the address. */
export function attemptOf(
  address: string,
  tookMs: number,
  error?: Error | null,
): AddressAttempt | undefined {
  if (tookMs < 0 || tookMs > LONGEST_ATTEMPT_MS) return undefined;
  if (!error) return { address, ms: tookMs };
  return LOCAL_FAILURES.has((error as NodeJS.ErrnoException).code)
    ? undefined
    : { address };
}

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
  /** Asked for each connection, as it can come and go. */
  observer?: () => AddressRaceObserver | undefined;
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

/**
 * Answers any host with this address. A moment later, as DNS would: offline a
 * connection fails as soon as it has its address, and in Electron's Node one
 * that fails before `tls.connect` returns throws where nothing can catch it.
 */
export function lookupOf(address: string): LookupFunction {
  const family = address.includes(":") ? 6 : 4;
  return (_hostname, options, found) => {
    process.nextTick(() => {
      if (options.all) found(null, [{ address, family }]);
      else found(null, address, family);
    });
  };
}

/** Connects to this address, whatever DNS says about the host. */
export function connectorFor(address: string): buildConnector.connector {
  // The host stays the one asked for, so its certificate is checked.
  return buildConnector({ allowH2: false, lookup: lookupOf(address) });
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
  private readonly observer: () => AddressRaceObserver | undefined;

  constructor(options: AddressRaceOptions = {}) {
    this.spareHost = options.spareHost;
    this.spares = options.spares ?? [];
    this.resolve =
      options.resolve ?? ((hostname) => lookup(hostname, { all: true }));
    this.now = options.now ?? Date.now;
    this.newConnector = options.connectorFor ?? connectorFor;
    this.observer = options.observer ?? (() => undefined);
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
    const observer = this.observer();
    const isFollowed = observer?.follows(addresses) ?? false;
    const startedAt = new Map<string, number>();
    /** Failures count only once another address answers: else it is the network. */
    const attempts: AddressAttempt[] = [];
    const note = (address: string, error?: Error | null): void => {
      if (!isFollowed) return;
      const took = this.now() - (startedAt.get(address) ?? 0);
      const attempt = attemptOf(address, took, error);
      if (!attempt) return;
      if (done) observer?.add([attempt]);
      else attempts.push(attempt);
    };
    /**
     * Another address was faster. That alone is no failure, so an attempt
     * that is followed goes on until it is ready or clearly gets no answer.
     */
    const letGo = (address: string, socket: Socket): void => {
      if (!isFollowed) {
        socket.destroy();
        return;
      }
      const took = this.now() - (startedAt.get(address) ?? 0);
      setTimeout(() => {
        if (!sockets.delete(address)) return;
        note(address, new Error("No answer in time."));
        socket.destroy();
      }, ANSWERS_WITHIN_MS - took).unref();
    };

    const startNext = (): void => {
      clearTimeout(timer);
      const address = waiting.shift();
      if (address === undefined) return;
      startedAt.set(address, this.now());
      // The connector returns its socket, which the types leave out.
      const socket = this.connectorFor(address)(options, (error, connected) => {
        const isWaitedFor = sockets.delete(address);
        if (isWaitedFor) note(address, error);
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
          letGo(slower, other);
          this.avoided.set(slower, this.now());
        }
        this.best = address;
        this.avoided.delete(address);
        callback(null, connected);
        if (isFollowed) observer?.add(attempts, address);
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
