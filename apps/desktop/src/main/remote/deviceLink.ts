import {
  DirectoryError,
  LinkError,
  TunnelClient,
  deriveRoomId,
  fromBase64Url,
  reachHost,
  type AccountDevice,
  type Fetch,
  type Identity,
  type ReachHostOptions,
} from "@pine/rc-protocol";
import type { DeviceConnection } from "../../shared/deviceConversations";
import type { DeviceLinkProblem } from "../../shared/deviceLinks";
import type { AccountDevices } from "./accountDevices";
import {
  nodeOfferingPeer,
  type NodeOfferingPeer,
  type OfferingPeerFactory,
} from "./peer";
import type { LinkedHost, RemoteControlStore } from "./rcStore";
import { MAX_TUNNEL_REQUEST_BYTES } from "./tunnel";

const OPEN_TIMEOUT_MS = 20_000;
const PAIRED_TIMEOUT_MS = 10_000;
const PING_INTERVAL_MS = 15_000;
const PING_TIMEOUT_MS = 45_000;
/** How long a lost connection comes back quietly, with the page left as it is. */
const QUIET_RECONNECT_MS = 20_000;
const RETRY_DELAYS_MS = [500, 1_000, 2_000, 4_000, 8_000, 15_000, 30_000];
/** A connection that ended sooner was not a working one. */
const LASTING_MS = 10_000;
/** Each try asks the directory and the signaling service. */
const BACKGROUND_RETRY_DELAYS_MS = [2_000, 15_000, 60_000, 120_000, 300_000];

export type DeviceLinkState = DeviceConnection;

/**
 * A way to another Pine that answers a page's requests with its own: over
 * WebRTC to a device, or over HTTPS to Pine Cloud (`pineCloud.ts`).
 */
export interface DeviceRoute {
  readonly state: DeviceLinkState;
  /**
   * Connects. `ask`: the person here wants it, so someone there may be asked
   * to let this computer in. Without, only a device that did so before.
   */
  connect(options?: { ask?: boolean }): void;
  /** Whether it may go on is open; finds out without asking anyone. */
  recheck(): void;
  close(): void;
  /** A person uses what it shows, so a machine that sleeps wakes up. */
  use?(): void;
  /**
   * `wakes`: a person did what this is for. Otherwise a request to a machine
   * that sleeps waits until something else wakes it.
   */
  handle(request: Request, options?: { wakes?: boolean }): Promise<Response>;
}

export interface DeviceRouteEvents {
  onState(state: DeviceLinkState): void;
  /** Nobody looks at the device, so trying again can take its time. */
  isBackground(): boolean;
}

export type DeviceRouteFactory = (
  deviceId: string,
  events: DeviceRouteEvents,
) => DeviceRoute;

/** Trying again by itself changes nothing about these. */
const FINAL = new Set<DeviceLinkProblem>([
  "declined",
  "busy",
  "removed",
  "not-signed-in",
]);

/** Headers that belong to the connection to this computer, not to the page. */
const DROPPED_HEADERS = new Set(["accept-encoding", "cookie", "host"]);
/** Responses with these statuses have no body, and `Response` insists on it. */
const EMPTY_STATUSES = new Set([204, 205, 304]);

class ProblemError extends Error {
  constructor(readonly problem: DeviceLinkProblem) {
    super(problem);
  }
}

export interface DeviceLinkOptions {
  store: RemoteControlStore;
  account: AccountDevices;
  fetch: Fetch;
  createPeer?: OfferingPeerFactory;
  onState?: (state: DeviceLinkState) => void;
  isBackground?: () => boolean;
  quietReconnectMs?: number;
  retryDelaysMs?: number[];
  answerTimeoutMs?: number;
}

interface Connection {
  peer: NodeOfferingPeer;
  tunnel: TunnelClient;
  close(): void;
}

/**
 * This computer's connection to another device of the account. It finds the
 * device, asks to be let in when it is new there, comes back after an
 * interruption, and answers a page's requests with those of the other Pine.
 */
export class DeviceLink implements DeviceRoute {
  private current: DeviceLinkState = { state: "connecting" };
  private connection: Connection | undefined;
  private attempt: AbortController | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private quietTimer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private closed = false;
  /** Requests that wait for the connection to come back. */
  private waiting = new Set<() => void>();
  /**
   * Whether asking someone on the other device is what the person here
   * wants: not when a lost connection merely comes back.
   */
  private mayAsk = false;

  constructor(
    readonly deviceId: string,
    private readonly options: DeviceLinkOptions,
  ) {}

  get state(): DeviceLinkState {
    return this.current;
  }

  /** Also when the person asks to try again. */
  connect({ ask = true }: { ask?: boolean } = {}): void {
    if (this.closed || this.connection) return;
    // What was lost comes back by itself, and nothing new is to be asked.
    if (this.current.state === "reconnecting") return;
    if (this.attempt && (this.mayAsk || !ask)) {
      // Starting over would take back a question that is being answered.
      if (ask && this.current.state === "failed")
        this.set({ state: "connecting" });
      return;
    }
    this.mayAsk = ask;
    this.failures = 0;
    this.set({ state: "connecting" });
    this.run();
  }

  /** The account or its devices changed, so whether this may go on is open. */
  recheck(): void {
    if (this.closed) return;
    const { connection } = this;
    this.connection = undefined;
    connection?.close();
    this.mayAsk = false;
    this.failures = 0;
    this.set({ state: "connecting" });
    this.run();
  }

  close(): void {
    this.closed = true;
    this.attempt?.abort();
    clearTimeout(this.retryTimer);
    clearTimeout(this.quietTimer);
    const { connection } = this;
    this.connection = undefined;
    connection?.close();
    this.release();
  }

  private set(state: DeviceLinkState): void {
    if (this.closed) return;
    this.current = state;
    if (state.state !== "reconnecting") {
      clearTimeout(this.quietTimer);
      this.quietTimer = undefined;
      this.release();
    }
    this.options.onState?.(state);
  }

  private release(): void {
    for (const resume of [...this.waiting]) resume();
    this.waiting.clear();
  }

  private run(): void {
    clearTimeout(this.retryTimer);
    this.attempt?.abort();
    const attempt = new AbortController();
    this.attempt = attempt;
    this.reach(attempt.signal).then(
      (connection) => {
        if (attempt.signal.aborted) return connection.close();
        this.attempt = undefined;
        this.connectedAt = Date.now();
        this.mayAsk = false;
        this.connection = connection;
        this.set({ state: "connected" });
      },
      (error: unknown) => {
        if (attempt.signal.aborted) return;
        this.attempt = undefined;
        this.failed(problemOf(error));
      },
    );
  }

  private failed(problem: DeviceLinkProblem): void {
    if (this.closed) return;
    const isFinal = FINAL.has(problem);
    if (isFinal || this.current.state !== "reconnecting") {
      const { current } = this;
      // Trying again and failing alike is nothing to show anew.
      if (current.state !== "failed" || current.problem !== problem)
        this.set({ state: "failed", problem });
    }
    this.lastProblem = problem;
    if (!isFinal) this.tryLater();
  }

  private tryLater(): void {
    const delays =
      this.options.retryDelaysMs ??
      (this.options.isBackground?.()
        ? BACKGROUND_RETRY_DELAYS_MS
        : RETRY_DELAYS_MS);
    const delay = delays[Math.min(this.failures, delays.length - 1)];
    this.failures += 1;
    this.retryTimer = setTimeout(() => this.run(), delay);
    this.retryTimer.unref?.();
  }

  private lastProblem: DeviceLinkProblem = "failed";
  private connectedAt = 0;

  private lost(connection: Connection): void {
    if (this.connection !== connection) return;
    this.connection = undefined;
    connection.close();
    if (this.closed) return;
    this.set({ state: "reconnecting" });
    this.quietTimer = setTimeout(() => {
      if (this.current.state === "reconnecting")
        this.set({ state: "failed", problem: this.lastProblem });
    }, this.options.quietReconnectMs ?? QUIET_RECONNECT_MS);
    this.quietTimer.unref?.();
    this.lastProblem = "failed";
    // One that ends as soon as it is made would otherwise be made without end.
    if (Date.now() - this.connectedAt < LASTING_MS) return this.tryLater();
    this.failures = 0;
    this.run();
  }

  /** Finds the way to the device, and asks to be let in where it is new. */
  private async reach(signal: AbortSignal): Promise<Connection> {
    const { store, account } = this.options;
    const { userId } = account;
    if (!userId) throw new ProblemError("not-signed-in");
    const identity = await store.hostIdentity();
    const device = await this.look();
    if (device === null) {
      await store.removeHost(this.deviceId);
      throw new ProblemError("removed");
    }
    // The directory may be behind, so a known device is tried all the same.
    const known = store.host(this.deviceId, userId);
    let failure: LinkError | undefined;
    if (known) {
      try {
        return await this.open(signal, identity, userId, {
          name: device?.name ?? known.name,
          signaling: known.signaling,
          room: await deriveRoomId(fromBase64Url(known.roomSecret), "device"),
          as: { kind: "device" },
        });
      } catch (error) {
        if (!(error instanceof LinkError && error.reason === "offline"))
          throw error;
        failure = error;
      }
    }
    if (!device) throw failure ?? new ProblemError("network");
    if (!device.host) throw new ProblemError("remote-off");
    if (!this.mayAsk) throw failure ?? new ProblemError("offline");
    // It looks for this computer in the account's list.
    await account.ensureRegistered();
    return this.open(signal, identity, userId, {
      name: device.name,
      signaling: device.host.signaling,
      room: device.host.room,
      as: { kind: "account" },
    });
  }

  /** Its entry in the account; null when it has none, undefined if unknown. */
  private async look(): Promise<AccountDevice | null | undefined> {
    try {
      return (await this.options.account.member(this.deviceId)) ?? null;
    } catch {
      return undefined;
    }
  }

  private async open(
    signal: AbortSignal,
    identity: Identity,
    userId: string,
    target: Pick<
      ReachHostOptions<NodeOfferingPeer>,
      "signaling" | "room" | "as"
    > & { name: string },
  ): Promise<Connection> {
    let onPaired: (host: LinkedHost) => void = () => undefined;
    const paired = new Promise<LinkedHost>((resolve) => {
      onPaired = resolve;
    });
    const made: { connection?: Connection } = {};
    let ended = false;
    let onEnded: () => void = () => undefined;
    const end = () => {
      ended = true;
      onEnded();
      if (made.connection) this.lost(made.connection);
    };
    let tunnel: TunnelClient | undefined;
    let lastHeard = Date.now();
    const peer = await reachHost<NodeOfferingPeer>({
      ...target,
      identity,
      hostKey: fromBase64Url(this.deviceId),
      fetch: this.options.fetch,
      signal,
      answerTimeoutMs: this.options.answerTimeoutMs,
      onStage: (stage) => {
        if (stage.stage === "confirming" && !signal.aborted)
          this.set({ state: "confirming", code: stage.code });
      },
      // Listening starts before the answer: what the host sends first, the
      // pair's secret, can arrive as soon as that is applied.
      createPeer: async (iceServers) => {
        const peer = await (this.options.createPeer ?? nodeOfferingPeer)(
          iceServers,
        );
        tunnel = new TunnelClient(peer.channel, (message) => {
          if (message.type === "paired" && isRoomSecret(message.roomSecret))
            onPaired({
              id: this.deviceId,
              name: target.name,
              signaling: target.signaling,
              roomSecret: message.roomSecret,
              userId,
            });
        });
        peer.channel.onMessage((bytes) => {
          lastHeard = Date.now();
          tunnel?.receive(bytes);
        });
        peer.channel.onClosed(end);
        peer.onClosed(end);
        return peer;
      },
    });
    const link = tunnel!;
    const pinger = setInterval(() => {
      if (Date.now() - lastHeard > PING_TIMEOUT_MS) return end();
      try {
        link.send({ type: "ping", stream: 0 });
      } catch {
        end();
      }
    }, PING_INTERVAL_MS);
    pinger.unref?.();
    const close = () => {
      clearInterval(pinger);
      link.close();
      peer.close();
    };
    const opened = new Promise<void>((resolve) => {
      peer.channel.onOpen(resolve);
      if (peer.channel.isOpen()) resolve();
    });
    const failed = new Promise<never>((_, reject) => {
      const fail = () => reject(new LinkError("failed"));
      onEnded = fail;
      if (ended) fail();
      signal.addEventListener("abort", fail, { once: true });
      if (signal.aborted) fail();
    });
    failed.catch(() => undefined);
    try {
      await within(OPEN_TIMEOUT_MS, Promise.race([opened, failed]));
      if (target.as.kind === "account")
        await this.options.store.saveHost(
          await within(PAIRED_TIMEOUT_MS, Promise.race([paired, failed])),
        );
      if (ended) throw new LinkError("failed");
    } catch (error) {
      close();
      throw error;
    }
    made.connection = { peer, tunnel: link, close };
    return made.connection;
  }

  /** Answers one request of the window with the other device's Pine. */
  async handle(request: Request): Promise<Response> {
    if (this.current.state === "reconnecting")
      await new Promise<void>((resolve) => this.waiting.add(resolve));
    const { connection } = this;
    if (!connection) return new Response(null, { status: 503 });
    const { pathname, search } = new URL(request.url);
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > MAX_TUNNEL_REQUEST_BYTES)
      return new Response(null, { status: 413 });
    const headers: Array<[string, string]> = [];
    request.headers.forEach((value, name) => {
      if (!DROPPED_HEADERS.has(name.toLowerCase())) headers.push([name, value]);
    });
    try {
      const body = request.body
        ? new Uint8Array(await request.arrayBuffer())
        : undefined;
      const answer = await connection.tunnel.request(
        {
          method: request.method,
          path: `${pathname}${search}`,
          headers,
          ...(body?.length ? { body } : {}),
        },
        request.signal,
      );
      const isEmpty = EMPTY_STATUSES.has(answer.status);
      if (isEmpty) void answer.body.cancel().catch(() => undefined);
      return new Response(
        isEmpty
          ? null
          : (answer.body as ReadableStream<Uint8Array<ArrayBuffer>>),
        { status: answer.status, headers: answer.headers },
      );
    } catch {
      return new Response(null, { status: 502 });
    }
  }
}

function isRoomSecret(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

function problemOf(error: unknown): DeviceLinkProblem {
  if (error instanceof ProblemError) return error.problem;
  if (error instanceof DirectoryError && error.code === "device_removed")
    return "removed";
  if (error instanceof LinkError)
    return error.reason === "cancelled" ? "failed" : error.reason;
  return "network";
}

function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new LinkError("failed")), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}
