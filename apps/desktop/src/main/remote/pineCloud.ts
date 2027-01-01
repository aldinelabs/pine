import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { DeviceConnection } from "../../shared/deviceConversations";
import type { DeviceLinkProblem } from "../../shared/deviceLinks";
import {
  CLOUD_MACHINE_STATES,
  type CloudMachineView,
  type CloudStatus,
} from "../../shared/pineCloud";
import { CONVERSATIONS_PATH } from "../conversationFeed";
import type { DeviceRoute, DeviceRouteEvents } from "./deviceLink";
import { MAX_TUNNEL_REQUEST_BYTES } from "./tunnel";

const ANSWER_TIMEOUT_MS = 15_000;
const RETRY_DELAYS_MS = [1_000, 2_000, 5_000, 15_000, 30_000, 60_000];
/** While nobody looks, only whether the account may use it is still open. */
const BACKGROUND_RETRY_DELAYS_MS = [5_000, 60_000, 300_000];
/** How often the machine hears that someone is there. */
const IN_USE_MS = 20_000;
/** The socket tells of every change, but may have died without a word. */
const WAKING_CHECK_MS = 3_000;
const NOT_ALLOWED_CHECK_MS = 5 * 60_000;
/** Failing for longer than this is no short interruption any more. */
const QUIET_RECONNECT_MS = 20_000;

/** Of the device, in characters, as the service takes them. */
const MOST_NAME = 100;

const EVENTS_PATH = "/api/events";
const EMPTY_STATUSES = new Set([204, 205, 304]);
/**
 * Not for the service: it refuses what a web page asks for, which `Origin`
 * would make of this, and the rest belongs to the connection to this app.
 */
const DROPPED_REQUEST_HEADERS =
  /^(accept-encoding|authorization|connection|content-length|cookie|host|origin|referer|sec-.*|x-pine-device.*)$/i;
const DROPPED_RESPONSE_HEADERS = ["set-cookie", "strict-transport-security"];

/** Checked further where it is used: the conversations by whoever lists them. */
const viewSchema = z.object({
  state: z.enum(CLOUD_MACHINE_STATES),
  conversations: z.array(z.unknown()).optional(),
  isLocked: z.boolean().optional(),
});

export interface CloudSocket {
  addEventListener(
    type: "open" | "close" | "error",
    listener: () => void,
  ): void;
  addEventListener(
    type: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
  close(): void;
}

export interface PineCloudOptions {
  /** Also the resource its tokens are for. */
  url: string;
  userId: () => string | undefined;
  accessTokenFor: (resource: string, rejected?: string) => Promise<string>;
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  openSocket?: (url: string, headers: Record<string, string>) => CloudSocket;
  /** This computer, which the machine is told is asking. */
  device: () => Promise<{ id: string; name: string }>;
  /** Remembers who may use it, for starting without a network. */
  filePath: string;
  retryDelaysMs?: number[];
  quietReconnectMs?: number;
  wakingCheckMs?: number;
}

class CloudError extends Error {
  constructor(readonly problem: DeviceLinkProblem) {
    super(problem);
  }
}

/**
 * The service that runs the person's Pine in the cloud: whether they may use
 * it, what the machine does, and the way to it. Looking wakes nothing; only
 * `wake` does, for something that a person did.
 */
export class PineCloud {
  private current: CloudMachineView | undefined;
  private link: DeviceConnection = { state: "connecting" };
  /** Undefined until the service said so. */
  private allowed: boolean | undefined;
  private allowedCheckedAt = 0;
  /** The last refusal named a plan that would do. */
  private isShortOfPlan = false;
  private ownerId: string | undefined;
  /** Grows with each change of account, so that late answers are dropped. */
  private epoch = 0;
  private readonly listeners = new Set<() => void>();
  private followers = 0;
  private socket: CloudSocket | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private wakingTimer: ReturnType<typeof setTimeout> | undefined;
  private failures = 0;
  private lostAt: number | undefined;
  private toldInUseAt = 0;
  /** Requests of a person that wait for the machine. */
  private wanted = 0;
  private looking: Promise<void> | undefined;
  private wakingUp: Promise<void> | undefined;
  private isStopped = true;

  constructor(private readonly options: PineCloudOptions) {}

  /** Whether it is one of the signed-in person's devices. */
  get isAllowed(): boolean {
    return this.options.userId() !== undefined && this.allowed === true;
  }

  get view(): CloudMachineView | undefined {
    return this.current;
  }

  get status(): CloudStatus | undefined {
    if (!this.current) return undefined;
    const { state, isLocked } = this.current;
    return { state, ...(isLocked ? { isLocked } : {}) };
  }

  /** How the service is reached, whatever the machine does. */
  get connection(): DeviceConnection {
    return this.link;
  }

  async start(): Promise<void> {
    this.isStopped = false;
    this.ownerId = this.options.userId();
    try {
      const kept = z
        .object({ userId: z.string() })
        .parse(JSON.parse(await readFile(this.options.filePath, "utf8")));
      if (kept.userId === this.ownerId) this.allowed = true;
    } catch {
      // Not known yet; the service says.
    }
    this.run();
  }

  stop(): void {
    this.isStopped = true;
    this.epoch += 1;
    this.disconnect();
    this.changed();
  }

  accountChanged(): void {
    const userId = this.options.userId();
    if (userId === this.ownerId || this.isStopped) return;
    this.ownerId = userId;
    this.epoch += 1;
    this.looking = undefined;
    this.wakingUp = undefined;
    this.disconnect();
    this.allowed = undefined;
    this.current = undefined;
    this.failures = 0;
    this.lostAt = undefined;
    this.toldInUseAt = 0;
    this.link = userId
      ? { state: "connecting" }
      : { state: "failed", problem: "not-signed-in" };
    if (!userId) void this.keep();
    this.changed();
    this.run();
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Hears of every change until the returned function is called. */
  follow(): () => void {
    this.followers += 1;
    if (this.followers === 1) this.reconnect();
    let isFollowing = true;
    return () => {
      if (!isFollowing) return;
      isFollowing = false;
      this.followers -= 1;
      if (this.followers === 0) this.disconnect();
    };
  }

  /** Tries again now rather than later. */
  reconnect(): void {
    if (this.socket || this.isStopped) return;
    this.failures = 0;
    this.run();
  }

  /** Asks how it is, unless the socket says so anyway. */
  async refresh(): Promise<void> {
    if (this.isStopped || !this.options.userId() || this.socket) return;
    if (
      this.allowed === false &&
      Date.now() - this.allowedCheckedAt < NOT_ALLOWED_CHECK_MS
    )
      return;
    await this.look().catch(() => undefined);
  }

  /**
   * Asks again at once where the account's plan was what fell short, as that
   * may have changed since.
   */
  async recheck(): Promise<void> {
    if (this.allowed !== false || !this.isShortOfPlan) return;
    this.allowedCheckedAt = 0;
    await this.refresh();
    this.reconnect();
  }

  /**
   * A person uses it: the machine starts, or stays awake for longer. How that
   * goes shows in `view`; rejects when the service cannot be asked.
   */
  wake(): Promise<void> {
    const state = this.current?.state;
    if (
      (state === "awake" || state === "waking") &&
      Date.now() - this.toldInUseAt < IN_USE_MS
    )
      return Promise.resolve();
    this.wakingUp ??= this.wakeNow().finally(() => {
      this.wakingUp = undefined;
    });
    return this.wakingUp;
  }

  private async wakeNow(): Promise<void> {
    const { epoch } = this;
    const before = this.toldInUseAt;
    this.toldInUseAt = Date.now();
    try {
      const answer = await this.call("/cloud/v1/wake", { method: "POST" });
      if (epoch !== this.epoch) return;
      // Why it does not start, from a service that was reached.
      if (answer.status === 402)
        this.reached({ ...this.current, state: "empty" });
      else if (answer.status === 503)
        this.reached({ ...this.current, state: "failed" });
      else await this.take(answer, epoch);
    } catch (error) {
      if (epoch === this.epoch) {
        this.toldInUseAt = before;
        this.failed(error);
      }
      throw error;
    }
  }

  /**
   * Resolves once the machine runs, and rejects when the service is lost.
   * `isWanted`: for something a person did, which also fails when the machine
   * does not start, and has it started again if it was just going to sleep.
   */
  async awake(signal: AbortSignal, isWanted = false): Promise<void> {
    if (isWanted) {
      this.wanted += 1;
      this.checkWhileWaking();
    }
    try {
      await new Promise<void>((resolve, reject) => {
        const { epoch } = this;
        const done = (problem?: DeviceLinkProblem) => {
          stop();
          signal.removeEventListener("abort", aborted);
          if (problem) reject(new CloudError(problem));
          else resolve();
        };
        const aborted = () => done("failed");
        const look = () => {
          const { link } = this;
          const state = this.current?.state;
          if (epoch !== this.epoch) done("failed");
          else if (link.state === "failed") done(link.problem);
          else if (link.state !== "connected") return;
          else if (state === "awake") done();
          else if (isWanted && state === "empty") done("used-up");
          else if (isWanted && state === "failed") done("not-started");
        };
        const stop = this.subscribe(look);
        signal.addEventListener("abort", aborted, { once: true });
        if (signal.aborted) aborted();
        else look();
      });
    } finally {
      if (isWanted) this.wanted -= 1;
    }
  }

  /** Asks the service what the machine does right now. */
  confirm(): Promise<void> {
    return this.look();
  }

  /** Something failed that should not have, so what is known may be old. */
  check(): void {
    if (!this.isStopped && this.options.userId())
      this.look().catch(() => undefined);
  }

  /** One request with the person's token, renewed once if it is refused. */
  async call(path: string, init: RequestInit = {}): Promise<Response> {
    const { url, accessTokenFor } = this.options;
    const { epoch } = this;
    const device = await this.options.device();
    let rejected: string | undefined;
    for (;;) {
      const token = await accessTokenFor(url, rejected);
      if (epoch !== this.epoch) throw new CloudError("failed");
      const headers = new Headers(init.headers);
      headers.set("Authorization", `Bearer ${token}`);
      headers.set("X-Pine-Device", device.id);
      headers.set(
        "X-Pine-Device-Name",
        encodeURIComponent(device.name.slice(0, MOST_NAME)),
      );
      const answer = await this.options.fetch(`${url}${path}`, {
        ...init,
        headers,
        credentials: "omit",
        redirect: "error",
        // The service's own answers are immediate; Pine's take their time.
        signal: init.signal ?? AbortSignal.timeout(ANSWER_TIMEOUT_MS),
      });
      if (answer.status !== 401 || rejected !== undefined) return answer;
      void answer.body?.cancel().catch(() => undefined);
      rejected = token;
    }
  }

  private look(): Promise<void> {
    const { epoch } = this;
    this.looking ??= this.call("/cloud/v1/machine")
      .then((answer) => this.take(answer, epoch))
      .catch((error: unknown) => {
        if (epoch === this.epoch) this.failed(error);
        throw error;
      })
      .finally(() => {
        if (epoch === this.epoch) this.looking = undefined;
      });
    return this.looking;
  }

  /** Follows the service while anybody looks, or until it is known at all. */
  private run(): void {
    clearTimeout(this.timer);
    if (this.isStopped || this.socket || !this.options.userId()) return;
    if (this.followers === 0 && this.allowed === false) return;
    const { epoch } = this;
    this.look().then(
      () => {
        if (epoch !== this.epoch || this.followers === 0 || !this.isAllowed)
          return;
        void this.listen(epoch).catch(() => this.later());
      },
      () => {
        if (epoch === this.epoch) this.later();
      },
    );
  }

  private later(): void {
    if (this.isStopped) return;
    if (this.followers === 0 && this.allowed !== undefined) return;
    clearTimeout(this.timer);
    const delays =
      this.options.retryDelaysMs ??
      (this.followers > 0 ? RETRY_DELAYS_MS : BACKGROUND_RETRY_DELAYS_MS);
    const delay = delays[Math.min(this.failures, delays.length - 1)];
    this.failures += 1;
    this.timer = setTimeout(() => this.run(), delay);
    this.timer.unref?.();
  }

  private async listen(epoch: number): Promise<void> {
    const { url, accessTokenFor, openSocket = openNodeSocket } = this.options;
    const device = await this.options.device();
    const token = await accessTokenFor(url);
    if (epoch !== this.epoch || this.socket || this.followers === 0) return;
    const socket = openSocket(`${url.replace(/^http/, "ws")}/cloud/v1/events`, {
      Authorization: `Bearer ${token}`,
      "X-Pine-Device": device.id,
      "X-Pine-Device-Name": encodeURIComponent(device.name.slice(0, MOST_NAME)),
    });
    this.socket = socket;
    socket.addEventListener("message", ({ data }) => {
      if (this.socket !== socket || typeof data !== "string") return;
      this.failures = 0;
      const view = parseView(data);
      if (view) this.reached(view);
    });
    const ended = () => {
      if (this.socket !== socket) return;
      this.socket = undefined;
      socket.close();
      // An ordinary request says why, and whether it is the network at all.
      this.later();
    };
    socket.addEventListener("close", ended);
    socket.addEventListener("error", ended);
  }

  private disconnect(): void {
    clearTimeout(this.timer);
    clearTimeout(this.wakingTimer);
    const { socket } = this;
    this.socket = undefined;
    socket?.close();
  }

  private async take(answer: Response, epoch: number): Promise<void> {
    const text = await answer.text();
    if (epoch !== this.epoch) return;
    // Anything else that is refused says nothing about the account.
    const refusal = answer.status === 403 ? refusalOf(text) : undefined;
    if (refusal?.code === "not_allowed") {
      this.isShortOfPlan = refusal.plan !== undefined;
      return this.allow(false);
    }
    const view = answer.ok ? parseView(text) : undefined;
    if (!view) throw new CloudError("failed");
    this.reached(view);
  }

  private reached(view: CloudMachineView): void {
    this.lostAt = undefined;
    this.link = { state: "connected" };
    this.current = view;
    this.checkWhileWaking();
    if (this.allowed) this.changed();
    else this.allow(true);
  }

  private allow(allowed: boolean): void {
    const isNews = this.allowed !== allowed;
    this.allowed = allowed;
    this.allowedCheckedAt = Date.now();
    if (!allowed) {
      this.disconnect();
      this.current = undefined;
      this.link = { state: "failed", problem: "not-allowed" };
    }
    if (isNews) void this.keep();
    this.changed();
  }

  private failed(error: unknown): void {
    if (isSignedOut(error))
      this.link = { state: "failed", problem: "not-signed-in" };
    else {
      this.lostAt ??= Date.now();
      const isShort =
        (this.link.state === "connected" ||
          this.link.state === "reconnecting") &&
        Date.now() - this.lostAt <
          (this.options.quietReconnectMs ?? QUIET_RECONNECT_MS);
      this.link = isShort
        ? { state: "reconnecting" }
        : { state: "failed", problem: "network" };
    }
    this.changed();
  }

  private checkWhileWaking(): void {
    clearTimeout(this.wakingTimer);
    const state = this.current?.state;
    const isLeftAsleep = state === "asleep" && this.wanted > 0;
    if (
      this.isStopped ||
      (state !== "waking" && state !== "stopping" && !isLeftAsleep)
    )
      return;
    this.wakingTimer = setTimeout(() => {
      const checked = isLeftAsleep ? this.wake() : this.look();
      checked.catch(() => this.checkWhileWaking());
    }, this.options.wakingCheckMs ?? WAKING_CHECK_MS);
    this.wakingTimer.unref?.();
  }

  private saving: Promise<void> = Promise.resolve();

  private keep(): Promise<void> {
    const { filePath } = this.options;
    const userId = this.isAllowed ? this.ownerId : undefined;
    this.saving = this.saving
      .then(async () => {
        if (!userId) return rm(filePath, { force: true });
        await mkdir(path.dirname(filePath), { recursive: true });
        await writeFile(filePath, JSON.stringify({ userId }), { mode: 0o600 });
      })
      .catch(() => undefined);
    return this.saving;
  }

  private changed(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

/** The way to Pine Cloud, in place of a connection between two devices. */
export class CloudRoute implements DeviceRoute {
  private readonly unfollow: () => void;
  private readonly unsubscribe: () => void;
  private readonly closed = new AbortController();

  constructor(
    private readonly cloud: PineCloud,
    private readonly events: DeviceRouteEvents,
  ) {
    this.unsubscribe = cloud.subscribe(() => events.onState(this.state));
    this.unfollow = cloud.follow();
  }

  /** A machine that sleeps counts as connected: it wakes when it is used. */
  get state(): DeviceConnection {
    return this.cloud.connection;
  }

  connect({ ask = true }: { ask?: boolean } = {}): void {
    if (this.state.state !== "connected") this.cloud.reconnect();
    if (ask) this.use();
  }

  use(): void {
    // What stands in the way shows in the state.
    this.cloud.wake().catch(() => undefined);
  }

  recheck(): void {
    this.cloud.accountChanged();
    this.events.onState(this.state);
  }

  close(): void {
    this.closed.abort();
    this.unsubscribe();
    this.unfollow();
  }

  async handle(
    request: Request,
    { wakes = false }: { wakes?: boolean } = {},
  ): Promise<Response> {
    const { pathname, search } = new URL(request.url);
    if (pathname === CONVERSATIONS_PATH) return this.conversations();
    const isPine = pathname.startsWith("/api/");
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > MAX_TUNNEL_REQUEST_BYTES)
      return new Response(null, { status: 413 });
    const ending = new AbortController();
    const signal = AbortSignal.any([
      request.signal,
      this.closed.signal,
      ending.signal,
    ]);
    try {
      const body = request.body
        ? new Uint8Array(await request.arrayBuffer())
        : undefined;
      if (body && body.byteLength > MAX_TUNNEL_REQUEST_BYTES)
        return new Response(null, { status: 413 });
      if (isPine) {
        if (wakes) await this.cloud.wake();
        // A stream ends when the machine goes to sleep, and the page asks for
        // the next one before that is known here, which would wake it again.
        else if (pathname === EVENTS_PATH) await this.cloud.confirm();
        // A page waits for as long as it is there: only what a person does
        // wakes the machine, and a request to it would as well.
        await this.cloud.awake(signal, wakes);
      }
      const headers = new Headers();
      request.headers.forEach((value, name) => {
        if (!DROPPED_REQUEST_HEADERS.test(name)) headers.append(name, value);
      });
      const answer = await this.cloud.call(
        isPine || pathname.startsWith("/pine/")
          ? `${pathname}${search}`
          : `/pine${pathname}${search}`,
        {
          method: request.method,
          headers,
          signal,
          ...(body?.length ? { body } : {}),
        },
      );
      // It stopped before the service could say so.
      if (isPine && (answer.status === 402 || answer.status === 503))
        this.cloud.check();
      return this.passOn(answer, pathname === EVENTS_PATH ? ending : undefined);
    } catch (error) {
      const problem = error instanceof CloudError ? error.problem : undefined;
      if (!problem && !signal.aborted) this.cloud.check();
      return new Response(null, {
        status:
          problem === "used-up" ? 402 : problem === "not-started" ? 503 : 502,
      });
    }
  }

  private passOn(answer: Response, ending?: AbortController): Response {
    const headers = new Headers(answer.headers);
    for (const name of DROPPED_RESPONSE_HEADERS) headers.delete(name);
    // The body arrives unpacked here, so these no longer fit it.
    if (headers.has("content-encoding")) {
      headers.delete("content-encoding");
      headers.delete("content-length");
    }
    // For a page this means signing in to Pine again, which it cannot do.
    const status = answer.status === 401 ? 502 : answer.status;
    if (EMPTY_STATUSES.has(status) || !answer.body)
      return new Response(null, { status, headers });
    if (!ending || !answer.ok)
      return new Response(answer.body, { status, headers });
    // An open stream would hold a request to a machine that wants to sleep.
    // It ends here, and the page's next one waits until the machine is back.
    const stop = this.cloud.subscribe(() => {
      if (this.cloud.view?.state !== "awake") ending.abort();
    });
    return new Response(endingWith(answer.body, ending.signal, stop), {
      status,
      headers,
    });
  }

  /** The list as `/api/conversations` gives it, from what the service knows. */
  private conversations(): Response {
    const encoder = new TextEncoder();
    let stop: () => void = () => undefined;
    let last = "";
    const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start: (controller) => {
        const say = () => {
          const { view } = this.cloud;
          if (!view) return;
          const line = JSON.stringify({
            conversations: view.conversations ?? [],
          });
          if (line === last) return;
          last = line;
          controller.enqueue(encoder.encode(`${line}\n`));
        };
        stop = this.cloud.subscribe(say);
        say();
      },
      cancel: () => stop(),
    });
    return new Response(body, {
      headers: { "Content-Type": "application/x-ndjson" },
    });
  }
}

/** Passes a stream on until `signal` ends it, as if it had ended itself. */
function endingWith(
  source: ReadableStream<Uint8Array<ArrayBuffer>>,
  signal: AbortSignal,
  onDone: () => void,
): ReadableStream<Uint8Array<ArrayBuffer>> {
  const reader = source.getReader();
  let isDone = false;
  return new ReadableStream({
    start: (controller) => {
      const finish = () => {
        if (isDone) return;
        isDone = true;
        onDone();
        controller.close();
        void reader.cancel().catch(() => undefined);
      };
      signal.addEventListener("abort", finish, { once: true });
      if (signal.aborted) return finish();
      void (async () => {
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (isDone) return;
            if (done) return finish();
            controller.enqueue(value);
          }
        } catch {
          finish();
        }
      })();
    },
    cancel: () => {
      isDone = true;
      onDone();
      return reader.cancel();
    },
  });
}

function openNodeSocket(
  url: string,
  headers: Record<string, string>,
): CloudSocket {
  // Node's WebSocket takes headers, which the type of the web's lacks.
  return new WebSocket(url, { headers } as unknown as string[]);
}

function parseView(text: string): CloudMachineView | undefined {
  try {
    return viewSchema.parse(JSON.parse(text)) as CloudMachineView;
  } catch {
    return undefined;
  }
}

function refusalOf(
  text: string,
): { code: string; plan?: string | undefined } | undefined {
  try {
    return z
      .object({
        error: z.object({ code: z.string(), plan: z.string().optional() }),
      })
      .parse(JSON.parse(text)).error;
  } catch {
    return undefined;
  }
}

function isSignedOut(error: unknown): boolean {
  return (
    error instanceof Error && "code" in error && error.code === "signed-out"
  );
}
