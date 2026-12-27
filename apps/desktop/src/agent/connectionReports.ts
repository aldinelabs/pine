import { readFile, rename, writeFile } from "node:fs/promises";
import { BlockList, isIP } from "node:net";
import { Agent, fetch, type buildConnector } from "undici";
import {
  ANSWERS_WITHIN_MS,
  attemptOf,
  connectorFor,
  type AddressAttempt,
  type AddressRaceObserver,
} from "./addressRace";

/** The one Octavo that wants to know; its addresses are the ones that vary. */
const REPORTED_ORIGIN = "https://octavo.aldinelabs.com";
/** Results are gathered for this long before they are sent. */
const REPORT_EVERY_MS = 24 * 60 * 60_000;
const REPORT_TIMEOUT_MS = 10_000;
/** What Octavo takes in one report. */
const MAX_ADDRESSES = 16;
const MAX_COUNT = 1_000;
/** Enough for a median. */
const MAX_TIMES = 100;

interface AddressCount {
  ok: number;
  failed: number;
  /** How long the latest handshakes took. */
  times: number[];
}

interface Gathered {
  /** When the first of these results came, or the last report was sent. */
  since: number;
  addresses: Map<string, AddressCount>;
}

/** One entry of `POST /v1/connection-reports`. */
interface ReportedAddress {
  address: string;
  ok: number;
  failed: number;
  /** The median; absent when nothing succeeded. */
  ms?: number;
}

const reserved = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  // Also where proxy apps that take over the whole network put every host.
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const)
  reserved.addSubnet(network, prefix, "ipv4");
for (const [network, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
] as const)
  reserved.addSubnet(network, prefix, "ipv6");
const globalIpv6 = new BlockList();
globalIpv6.addSubnet("2000::", 3, "ipv6");

/** Whether it is an IP address on the internet, not in a local network. */
export function isPublicAddress(address: unknown): address is string {
  if (typeof address !== "string" || address.includes("%")) return false;
  const family = isIP(address);
  if (family === 4) return !reserved.check(address, "ipv4");
  return (
    family === 6 &&
    globalIpv6.check(address, "ipv6") &&
    !reserved.check(address, "ipv6")
  );
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

const isCount = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0;

/** The file as written below; anything else in it is left out. */
function parseGathered(text: string): Gathered | undefined {
  const { since, addresses } = JSON.parse(text) as {
    since?: unknown;
    addresses?: Record<string, Partial<AddressCount>>;
  };
  if (!isCount(since)) return undefined;
  const counts = Object.entries(addresses ?? {}).filter(
    (entry): entry is [string, AddressCount] => {
      const [address, { ok, failed, times }] = entry;
      return (
        isPublicAddress(address) &&
        isCount(ok) &&
        isCount(failed) &&
        Array.isArray(times) &&
        times.every(isCount)
      );
    },
  );
  return { since, addresses: new Map(counts.slice(0, MAX_ADDRESSES)) };
}

export interface ConnectionReportsOptions {
  origin?: string;
  now?: () => number;
  connectorFor?: (address: string) => buildConnector.connector;
}

/**
 * Tells Octavo once a day which of its addresses this computer could reach
 * and how fast, so that others are offered the ones that work on networks
 * like this. Only connections made anyway are counted, and direct ones only.
 * A report names no account and no computer. Everything here fails quietly.
 */
export class ConnectionReports implements AddressRaceObserver {
  private readonly origin: string;
  private readonly now: () => number;
  private readonly newConnector: (address: string) => buildConnector.connector;
  private readonly stopped = new AbortController();
  private gathered: Gathered | undefined;
  private isLoaded = false;
  /** One step at a time, so none works with counts another is changing. */
  private queue: Promise<void> = Promise.resolve();

  constructor(
    /** Keeps the results across restarts. */
    private readonly file: string,
    options: ConnectionReportsOptions = {},
  ) {
    this.origin = options.origin ?? REPORTED_ORIGIN;
    this.now = options.now ?? Date.now;
    this.newConnector = options.connectorFor ?? connectorFor;
  }

  /** Whether the connections to this Octavo are the ones to count. */
  covers(octavoUrl: string): boolean {
    return new URL(octavoUrl).origin === this.origin;
  }

  /**
   * With an address that is not public, something on this computer or its
   * network stands between it and Octavo, and no result means anything.
   */
  follows(addresses: readonly string[]): boolean {
    return !this.stopped.signal.aborted && addresses.every(isPublicAddress);
  }

  add(attempts: readonly AddressAttempt[], connectedTo?: string): void {
    this.enqueue(async () => {
      await this.count(attempts);
      if (connectedTo !== undefined) await this.reportWhenDue(connectedTo);
    });
  }

  /** Counts and sends nothing more; resolves once the file is left alone. */
  stop(): Promise<void> {
    this.stopped.abort();
    return this.queue;
  }

  /** Resolves when all that was added so far is dealt with. */
  settled(): Promise<void> {
    return this.queue;
  }

  private enqueue(step: () => Promise<void>): void {
    this.queue = this.queue
      .then(() => (this.stopped.signal.aborted ? undefined : step()))
      .catch(() => undefined);
  }

  private async count(attempts: readonly AddressAttempt[]): Promise<void> {
    if (attempts.length === 0) return;
    if (!this.isLoaded) {
      this.gathered = await readFile(this.file, "utf8")
        .then(parseGathered)
        .catch(() => undefined);
      this.isLoaded = true;
    }
    const now = this.now();
    this.gathered ??= { since: now, addresses: new Map() };
    // The clock was set back, and could take years to get there again.
    if (this.gathered.since > now) this.gathered.since = now;
    const { addresses } = this.gathered;
    for (const { address, ms } of attempts) {
      let count = addresses.get(address);
      if (!count) {
        if (addresses.size >= MAX_ADDRESSES) continue;
        count = { ok: 0, failed: 0, times: [] };
        addresses.set(address, count);
      }
      if (ms === undefined) count.failed += 1;
      else {
        count.ok += 1;
        count.times = [...count.times, Math.round(ms)].slice(-MAX_TIMES);
      }
    }
    await this.save();
  }

  private async save(): Promise<void> {
    if (!this.gathered || this.stopped.signal.aborted) return;
    const { since, addresses } = this.gathered;
    const temporary = `${this.file}.${process.pid}.tmp`;
    await writeFile(
      temporary,
      JSON.stringify({ since, addresses: Object.fromEntries(addresses) }),
    );
    await rename(temporary, this.file);
  }

  private async reportWhenDue(connectedTo: string): Promise<void> {
    const { gathered } = this;
    if (!gathered || gathered.addresses.size === 0) return;
    const now = this.now();
    if (now - gathered.since < REPORT_EVERY_MS) return;
    const results = [...gathered.addresses].map(
      ([address, { ok, failed, times }]): ReportedAddress => ({
        address,
        ok: Math.min(ok, MAX_COUNT),
        failed: Math.min(failed, MAX_COUNT),
        ...(times.length > 0 ? { ms: Math.round(median(times)) } : {}),
      }),
    );
    // Written down first, so that neither a crash nor a failure sends twice.
    this.gathered = { since: now, addresses: new Map() };
    await this.save();
    const candidate = await this.send(results, connectedTo);
    if (!isPublicAddress(candidate)) return;
    const attempt = await this.tryOnce(candidate);
    if (attempt) await this.count([attempt]);
  }

  /** Straight to the address that just answered, whatever the proxy setting. */
  private async send(
    results: readonly ReportedAddress[],
    address: string,
  ): Promise<unknown> {
    const dispatcher = new Agent({
      connect: this.newConnector(address),
      allowH2: false,
    });
    try {
      const response = await fetch(`${this.origin}/v1/connection-reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ results }),
        redirect: "error",
        signal: AbortSignal.any([
          this.stopped.signal,
          AbortSignal.timeout(REPORT_TIMEOUT_MS),
        ]),
        dispatcher,
      });
      if (!response.ok) return undefined;
      return ((await response.json()) as { candidate?: unknown } | null)
        ?.candidate;
    } finally {
      await dispatcher.destroy();
    }
  }

  /** One handshake, which checks Octavo's certificate, and nothing more. */
  private tryOnce(address: string): Promise<AddressAttempt | undefined> {
    const { hostname, host, protocol, port } = new URL(this.origin);
    const { signal } = this.stopped;
    if (signal.aborted) return Promise.resolve(undefined);
    return new Promise((resolve) => {
      const startedAt = this.now();
      const finish = (error?: Error | null) => {
        clearTimeout(timer);
        signal.removeEventListener("abort", giveUp);
        socket.destroy();
        resolve(
          signal.aborted
            ? undefined
            : attemptOf(address, this.now() - startedAt, error),
        );
      };
      const giveUp = () => finish(new Error("No answer in time."));
      const timer = setTimeout(giveUp, ANSWERS_WITHIN_MS);
      signal.addEventListener("abort", giveUp, { once: true });
      // The connector returns its socket, which the types leave out.
      const socket = this.newConnector(address)(
        { hostname, host, protocol, port },
        (...[error]) => finish(error),
      ) as unknown as { destroy(): void };
    });
  }
}
