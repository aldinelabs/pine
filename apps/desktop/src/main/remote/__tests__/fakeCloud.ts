import type { DeviceConversation } from "../../../shared/deviceConversations";
import type { CloudMachineView } from "../../../shared/pineCloud";
import {
  PineCloud,
  type CloudSocket,
  type PineCloudOptions,
} from "../pineCloud";

export const CLOUD_URL = "https://cloud.test";

export const cloudConversation: DeviceConversation = {
  sessionId: "c1",
  projectId: "p1",
  projectName: "Pine",
  title: "In the cloud",
  updatedAt: "2026-12-29T00:00:00.000Z",
  status: "running",
};

class Socket implements CloudSocket {
  private readonly listeners = new Map<string, Set<(event: never) => void>>();
  isClosed = false;

  constructor(private readonly onClose: () => void) {}

  addEventListener(type: string, listener: (event: never) => void): void {
    const listeners = this.listeners.get(type) ?? new Set();
    this.listeners.set(type, listeners.add(listener));
  }
  emit(type: string, event: object = {}): void {
    for (const listener of this.listeners.get(type) ?? [])
      listener(event as never);
  }
  close(): void {
    this.isClosed = true;
    this.onClose();
  }
}

/** Pine Cloud's service and the machine behind it, as the contract has it. */
export class FakeCloud {
  view: CloudMachineView = { state: "asleep" };
  isAllowed = true;
  refusalCode = "not_allowed";
  /** Named in the refusal when it is the plan that falls short. */
  refusalPlan: string | undefined;
  isDown = false;
  /** Whether a machine that was woken runs at once. */
  startsAtOnce = true;
  /** Why it does not start: 402 or 503. */
  refusal?: number;
  validToken = "token-1";
  readonly wakes: string[] = [];
  readonly requests: Array<{
    method: string;
    path: string;
    headers: Headers;
    body?: string;
  }> = [];
  readonly sockets = new Set<Socket>();
  readonly socketHeaders: Array<Record<string, string>> = [];
  /** The machine's open event stream. */
  events?: ReadableStreamDefaultController<Uint8Array<ArrayBuffer>>;

  set(view: Partial<CloudMachineView>): void {
    this.view = { ...this.view, ...view };
    for (const socket of this.sockets)
      socket.emit("message", { data: JSON.stringify(this.view) });
  }

  /** The way to it is lost. */
  cut(): void {
    this.isDown = true;
    for (const socket of [...this.sockets]) socket.emit("close");
  }

  paths(): string[] {
    return this.requests.map(({ method, path }) => `${method} ${path}`);
  }

  readonly openSocket = (
    _url: string,
    headers: Record<string, string>,
  ): CloudSocket => {
    this.socketHeaders.push(headers);
    const socket = new Socket(() => this.sockets.delete(socket));
    queueMicrotask(() => {
      if (this.isDown) return socket.emit("close");
      this.sockets.add(socket);
      socket.emit("open");
      socket.emit("message", { data: JSON.stringify(this.view) });
    });
    return socket;
  };

  readonly fetch = (
    address: string,
    init: RequestInit = {},
  ): Promise<Response> =>
    new Promise((resolve) => resolve(this.answer(address, init)));

  private answer(address: string, init: RequestInit): Response {
    if (this.isDown) throw new TypeError("Failed to fetch");
    const url = new URL(address);
    const headers = new Headers(init.headers);
    const method = init.method ?? "GET";
    if (url.origin !== CLOUD_URL) throw new Error(`Not the cloud: ${address}`);
    this.requests.push({
      method,
      path: `${url.pathname}${url.search}`,
      headers,
      ...(init.body
        ? { body: new TextDecoder().decode(init.body as Uint8Array) }
        : {}),
    });
    if (headers.get("Authorization") !== `Bearer ${this.validToken}`)
      return new Response(null, { status: 401 });
    if (!this.isAllowed)
      return Response.json(
        {
          error: {
            code: this.refusalCode,
            message: "No.",
            plan: this.refusalPlan,
          },
        },
        { status: 403 },
      );
    if (url.pathname === "/cloud/v1/machine") return Response.json(this.view);
    if (url.pathname === "/cloud/v1/wake") {
      this.wakes.push(headers.get("X-Pine-Device") ?? "");
      if (this.refusal) return new Response(null, { status: this.refusal });
      if (this.view.state !== "awake")
        this.set({ state: this.startsAtOnce ? "awake" : "waking" });
      return Response.json(this.view);
    }
    if (url.pathname.startsWith("/pine/"))
      return new Response("page", {
        headers: { "Set-Cookie": "a=b", "Content-Type": "text/html" },
      });
    if (this.view.state !== "awake")
      return new Response(null, { status: this.refusal ?? 503 });
    if (url.pathname === "/api/events")
      return new Response(
        new ReadableStream<Uint8Array<ArrayBuffer>>({
          start: (controller) => {
            this.events = controller;
          },
        }),
        { headers: { "Content-Type": "text/event-stream" } },
      );
    return Response.json({ path: url.pathname });
  }
}

export function connectTo(
  service: FakeCloud,
  options: Pick<PineCloudOptions, "filePath"> & Partial<PineCloudOptions>,
): PineCloud {
  return new PineCloud({
    url: CLOUD_URL,
    userId: () => "ann",
    accessTokenFor: (_resource, rejected) =>
      Promise.resolve(rejected ? "token-2" : "token-1"),
    fetch: service.fetch,
    openSocket: service.openSocket,
    device: () => Promise.resolve({ id: "own", name: "Ann’s Mac" }),
    retryDelaysMs: [5],
    quietReconnectMs: 200,
    wakingCheckMs: 10,
    ...options,
  });
}
