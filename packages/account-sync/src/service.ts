import type { ZodType } from "zod";
import {
  accountKeyState,
  chunkList,
  cloudWorkspace,
  commitResult,
  serviceError,
  settingsState,
  storageUsage,
  syncEvent,
  unlockAnswer,
  unlockRequests,
  workspaceChanges,
  workspaceList,
} from "./schemas";
import { decodeChunks, encodeChunks, splitUpload } from "./transfer";
import {
  MOST_TRANSFER_BYTES,
  type SealedChunk,
  SyncError,
  ifAllowed,
  type SyncEvent,
  type SyncFailure,
  type SyncService,
} from "./types";

const MOST_ATTEMPTS = 5;
const FIRST_RETRY_MS = 500;
/** A service that asks for more patience than this counts as unavailable. */
const MOST_RETRY_MS = 30_000;
const REQUEST_TIMEOUT_MS = 30_000;
const TRANSFER_TIMEOUT_MS = 5 * 60_000;
/** Ids per request, so that no list grows without bound. */
const MOST_IDS = 1_000;
/** Room for the ids and lengths around the chunks of a download. */
const FRAMING_BYTES = 1024 * 1024;

const FIRST_RECONNECT_MS = 1_000;
const MOST_RECONNECT_MS = 5 * 60_000;
/** A connection that lasted this long was a good one. */
const STABLE_MS = 30_000;
/**
 * A connection can die without a word, as when a laptop sleeps, and Web
 * Sockets offer no way to ask. So it is made anew this often.
 */
const MOST_CONNECTION_MS = 15 * 60_000;

/** The part of a standard WebSocket that is used here. */
export interface SyncSocket {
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

export interface SyncServiceOptions {
  /** Origin of the sync service: https, or http on this computer. */
  url: string;
  /**
   * The address is a name that whoever runs this machine answers without a
   * way over the network, so http is fine.
   */
  isInternal?: boolean;
  /**
   * An access token for the sync service. `rejected` is one it just refused,
   * so another one is needed. Fails with a `SyncError`, or with an error
   * whose `code` is "signed-out"; anything else counts as being offline.
   */
  token(rejected?: string): Promise<string>;
  fetch: typeof globalThis.fetch;
  /**
   * Opens a WebSocket with these headers. A browser's own WebSocket cannot
   * send any; the ones of Node and `ws` can.
   */
  openSocket(
    url: string,
    headers: Record<string, string>,
  ): SyncSocket | Promise<SyncSocket>;
  sleep?: (ms: number) => Promise<void>;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  json?: unknown;
  bytes?: Uint8Array;
  timeout?: number;
  /** Statuses, besides successful ones, that the caller understands. */
  accept?: number[];
  attempts?: number;
  /**
   * Called when the service refuses a repeated request as a conflict: the
   * attempt whose reply was lost may have been the one that worked.
   */
  settled?: () => Promise<Answer | undefined>;
}

interface Answer {
  status: number;
  body: Uint8Array<ArrayBuffer>;
}

/** Talks to the sync service. See `docs/account-sync.md`. */
export function createSyncService(options: SyncServiceOptions): SyncService {
  const origin = serviceOrigin(options.url, options.isInternal);
  const sleep = options.sleep ?? defaultSleep;

  async function token(rejected?: string): Promise<string> {
    try {
      return await options.token(rejected);
    } catch (error) {
      if (error instanceof SyncError) throw error;
      const isSignedOut =
        error instanceof Error &&
        "code" in error &&
        error.code === "signed-out";
      throw new SyncError(isSignedOut ? "signed-out" : "offline");
    }
  }

  async function send(
    path: string,
    request: RequestOptions,
    accessToken: string,
  ): Promise<{ response: Response; body: Uint8Array<ArrayBuffer> }> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${accessToken}`,
    };
    let body: BodyInit | undefined;
    if (request.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(request.json);
    } else if (request.bytes) {
      headers["Content-Type"] = "application/octet-stream";
      body = request.bytes as Uint8Array<ArrayBuffer>;
    }
    const response = await options.fetch(`${origin}${path}`, {
      method: request.method ?? "GET",
      headers,
      ...(body === undefined ? {} : { body }),
      cache: "no-store",
      credentials: "omit",
      // The token is for this service only.
      redirect: "error",
      signal: AbortSignal.timeout(request.timeout ?? REQUEST_TIMEOUT_MS),
    });
    return { response, body: new Uint8Array(await response.arrayBuffer()) };
  }

  /** Repeats what may work later; everything the service offers allows it. */
  async function call(
    path: string,
    request: RequestOptions = {},
  ): Promise<Answer> {
    const attempts = request.attempts ?? MOST_ATTEMPTS;
    let accessToken = await token();
    let isRenewed = false;
    for (let attempt = 1; ; attempt++) {
      let failure: SyncFailure = "offline";
      let wait: number | undefined;
      try {
        let { response, body } = await send(path, request, accessToken);
        if (response.status === 401 && !isRenewed) {
          isRenewed = true;
          accessToken = await token(accessToken);
          ({ response, body } = await send(path, request, accessToken));
        }
        const { status } = response;
        if (response.ok || request.accept?.includes(status))
          return { status, body };
        if (status === 409 && attempt > 1) {
          const settled = await request.settled?.();
          if (settled) return settled;
        }
        if (!isTemporary(status)) throw refusal(status, body);
        failure = "unavailable";
        wait = retryAfter(response);
      } catch (error) {
        if (error instanceof SyncError) throw error;
      }
      if (attempt >= attempts || (wait ?? 0) > MOST_RETRY_MS)
        throw new SyncError(failure);
      await sleep(Math.max(wait ?? 0, backoff(FIRST_RETRY_MS, attempt)));
    }
  }

  async function read<T>(
    schema: ZodType<T>,
    path: string,
    request?: RequestOptions,
  ): Promise<T> {
    return parse(schema, await call(path, request));
  }

  const service: SyncService = {
    async keys() {
      const answer = await call("/v1/keys", { accept: [404] });
      return answer.status === 404 ? undefined : parse(accountKeyState, answer);
    },
    setKeys: (state, previous) =>
      read(accountKeyState, "/v1/keys", {
        method: "PUT",
        json: { state, previous },
        settled: async () => {
          const answer = await call("/v1/keys", { accept: [404] });
          if (answer.status === 404) return undefined;
          const current = parse(accountKeyState, answer);
          return current.keyId === state.keyId && current.mode === state.mode
            ? answer
            : undefined;
        },
      }),
    async addLock(keyId, lock) {
      await call(`/v1/keys/${segment(keyId)}/locks/${segment(lock.id)}`, {
        method: "PUT",
        json: lock,
      });
    },
    async removeLock(keyId, lockId) {
      await call(`/v1/keys/${segment(keyId)}/locks/${segment(lockId)}`, {
        method: "DELETE",
        // Already gone, perhaps by an attempt whose reply was lost.
        accept: [404],
      });
    },
    async requestUnlock(request) {
      await call("/v1/keys/requests", {
        method: "POST",
        json: request,
        settled: async () => {
          const requests = await service.unlockRequests();
          return requests.some(
            ({ id, publicKey }) =>
              id === request.id && publicKey === request.publicKey,
          )
            ? NOTHING
            : undefined;
        },
      });
    },
    unlockRequests: async () =>
      (await read(unlockRequests, "/v1/keys/requests")).requests,
    async answerUnlock(requestId, sealedKey) {
      const path = `/v1/keys/requests/${segment(requestId)}/answer`;
      await call(path, {
        method: "PUT",
        json: { sealedKey },
        settled: async () => {
          const answer = await call(path);
          return answer.status !== 204 &&
            parse(unlockAnswer, answer).sealedKey === sealedKey
            ? NOTHING
            : undefined;
        },
      });
    },
    async unlockAnswer(requestId) {
      const answer = await call(
        `/v1/keys/requests/${segment(requestId)}/answer`,
      );
      return answer.status === 204
        ? undefined
        : parse(unlockAnswer, answer).sealedKey;
    },

    settings: () => read(settingsState, "/v1/settings"),
    putSettings: (items) =>
      read(settingsState, "/v1/settings", { method: "PATCH", json: { items } }),

    workspaces: async () =>
      (await read(workspaceList, "/v1/workspaces")).workspaces,
    createWorkspace: ({ id, keyId, info }) =>
      read(cloudWorkspace, "/v1/workspaces", {
        method: "POST",
        json: { id, keyId, info },
        settled: async () => {
          const made = (await service.workspaces()).find(
            (workspace) => workspace.id === id && workspace.info === info,
          );
          return made && { status: 200, body: encodeJson(made) };
        },
      }),
    async updateWorkspace(id, info) {
      await call(`/v1/workspaces/${segment(id)}`, {
        method: "PATCH",
        json: { info },
      });
    },
    async deleteWorkspace(id) {
      await call(`/v1/workspaces/${segment(id)}`, {
        method: "DELETE",
        accept: [404],
      });
    },
    changes: (id, since) =>
      read(
        workspaceChanges,
        `/v1/workspaces/${segment(id)}/changes?since=${since}`,
      ),
    async missingChunks(id, chunks) {
      const missing: string[] = [];
      for (const asked of inGroups([...new Set(chunks)])) {
        const answer = await read(
          chunkList,
          `/v1/workspaces/${segment(id)}/chunks/missing`,
          { method: "POST", json: { chunks: asked } },
        );
        const known = new Set(asked);
        if (answer.chunks.some((chunk) => !known.has(chunk)))
          throw invalidAnswer();
        missing.push(...new Set(answer.chunks));
      }
      return missing;
    },
    async uploadChunks(id, chunks) {
      for (const group of splitUpload(chunks))
        await call(`/v1/workspaces/${segment(id)}/chunks`, {
          method: "POST",
          bytes: encodeChunks(group),
          timeout: TRANSFER_TIMEOUT_MS,
        });
    },
    async downloadChunks(id, chunks) {
      const wanted = new Set(chunks);
      const received: SealedChunk[] = [];
      while (wanted.size > 0) {
        const { body } = await call(
          `/v1/workspaces/${segment(id)}/chunks/read`,
          {
            method: "POST",
            json: { chunks: [...wanted].slice(0, MOST_IDS) },
            timeout: TRANSFER_TIMEOUT_MS,
          },
        );
        const group = readChunks(body);
        // An answer without any would otherwise repeat forever.
        if (group.length === 0) throw new SyncError("rejected", "not_found");
        for (const chunk of group) {
          if (!wanted.delete(chunk.id)) throw invalidAnswer();
          received.push(chunk);
        }
      }
      return received;
    },
    commit: (id, base, changes) =>
      read(commitResult, `/v1/workspaces/${segment(id)}/commits`, {
        method: "POST",
        json: { base, changes },
      }),
    usage: () => read(storageUsage, "/v1/usage"),

    listen(onEvent) {
      return listen(onEvent);
    },
  };

  function listen(onEvent: (event: SyncEvent) => void): () => void {
    let isClosed = false;
    let failures = 0;
    /** Whether something may have happened that nobody told about. */
    let isBehind = false;
    let socket: SyncSocket | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const emit = (event: SyncEvent) => {
      if (!isClosed) onEvent(event);
    };

    const catchUp = async () => {
      emit({ type: "keys" });
      emit({ type: "workspaces" });
      const [settings, workspaces] = await Promise.all([
        ifAllowed(service.settings()),
        ifAllowed(service.workspaces()),
      ]);
      if (settings) emit({ type: "settings", revision: settings.revision });
      for (const { id, head } of workspaces ?? [])
        emit({ type: "workspace", id, head });
    };

    const reconnect = (ms: number) => {
      if (isClosed) return;
      timer = setTimeout(() => void connect(), ms);
    };

    const retry = () =>
      reconnect(
        Math.min(MOST_RECONNECT_MS, backoff(FIRST_RECONNECT_MS, ++failures)),
      );

    const connect = async (): Promise<void> => {
      let opened: SyncSocket;
      try {
        const accessToken = await token();
        if (isClosed) return;
        opened = await options.openSocket(
          `${origin.replace(/^http/, "ws")}/v1/events`,
          { Authorization: `Bearer ${accessToken}` },
        );
      } catch {
        isBehind = true;
        retry();
        return;
      }
      if (isClosed) return opened.close();
      socket = opened;
      let openedAt: number | undefined;
      let isDone = false;
      const finish = (isPlanned: boolean) => {
        if (isDone) return;
        isDone = true;
        clearTimeout(timer);
        if (socket === opened) socket = undefined;
        opened.close();
        if (isClosed) return;
        isBehind = true;
        if (openedAt !== undefined && Date.now() - openedAt >= STABLE_MS)
          failures = 0;
        if (isPlanned) return reconnect(0);
        if (openedAt !== undefined) return retry();
        // A refused handshake does not say why. An ordinary request does,
        // and renews the token when that was the reason.
        void call("/v1/keys", { attempts: 1 })
          .catch(() => undefined)
          .then(retry);
      };
      opened.addEventListener("open", () => {
        if (isDone || isClosed) return;
        openedAt = Date.now();
        timer = setTimeout(() => finish(true), MOST_CONNECTION_MS);
        if (!isBehind) return;
        isBehind = false;
        void catchUp().catch(() => {
          isBehind = true;
          finish(false);
        });
      });
      opened.addEventListener("message", ({ data }) => {
        if (isDone || typeof data !== "string") return;
        const event = syncEvent.safeParse(parseJson(data));
        if (event.success) emit(event.data);
      });
      opened.addEventListener("close", () => finish(false));
      opened.addEventListener("error", () => finish(false));
    };

    void connect();
    return () => {
      isClosed = true;
      clearTimeout(timer);
      socket?.close();
    };
  }

  return service;
}

const NOTHING: Answer = { status: 204, body: new Uint8Array() };

function serviceOrigin(value: string, isInternal = false): string {
  const url = new URL(value);
  const isLocal =
    isInternal || ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocal))
    throw new Error("The sync service must use https.");
  return url.origin;
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Doubles each time, up to half of it random so devices spread out. */
function backoff(first: number, attempt: number): number {
  return first * 2 ** Math.min(attempt - 1, 16) * (0.5 + Math.random() / 2);
}

function isTemporary(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function retryAfter(response: Response): number | undefined {
  const value = response.headers.get("retry-after")?.trim();
  if (!value) return undefined;
  const ms = /^\d+$/.test(value)
    ? Number(value) * 1_000
    : Date.parse(value) - Date.now();
  return Number.isFinite(ms) ? Math.max(0, ms) : undefined;
}

/** Only the service's own short code; never what else an answer says. */
function refusal(status: number, body: Uint8Array): SyncError {
  const error = serviceError.safeParse(decodeJson(body));
  const code = error.success ? error.data.error.code : `http_${status}`;
  if (status === 401) return new SyncError("signed-out", code);
  if (status === 403)
    return new SyncError(
      code === "paid_plan_required" ? "needs-plan" : "not-allowed",
      code,
    );
  return new SyncError("rejected", code);
}

function invalidAnswer(): SyncError {
  return new SyncError("unavailable", "invalid_answer");
}

function parse<T>(schema: ZodType<T>, { body }: Answer): T {
  const result = schema.safeParse(decodeJson(body));
  if (!result.success) throw invalidAnswer();
  return result.data;
}

function readChunks(body: Uint8Array): SealedChunk[] {
  if (body.length > MOST_TRANSFER_BYTES + FRAMING_BYTES) throw invalidAnswer();
  try {
    return decodeChunks(body);
  } catch {
    throw invalidAnswer();
  }
}

function decodeJson(body: Uint8Array): unknown {
  return parseJson(new TextDecoder().decode(body));
}

function encodeJson(value: unknown): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(JSON.stringify(value));
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function segment(id: string): string {
  // Dots alone would name another path.
  if (/^\.*$/.test(id)) throw new SyncError("rejected", "invalid_request");
  return encodeURIComponent(id);
}

function* inGroups(ids: string[]): Generator<string[]> {
  for (let start = 0; start < ids.length; start += MOST_IDS)
    yield ids.slice(start, start + MOST_IDS);
}
