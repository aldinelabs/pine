import {
  type AccountKeyState,
  type CloudWorkspace,
  type FileChange,
  type KeyLock,
  MOST_CHANGES_PER_COMMIT,
  type RemoteFile,
  type SettingsState,
  SyncError,
  type SyncEvent,
  type SyncService,
  type UnlockRequest,
} from "../types";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const UNLOCK_TTL_MS = 15 * MINUTE_MS;
const KEEP_REPLACED_MS = 30 * DAY_MS;
const KEEP_UNUSED_MS = DAY_MS;

interface StoredChunk {
  data: Uint8Array;
  /** Kept at least until then once no current file uses it. */
  keepUntil: number;
}

interface StoredWorkspace {
  info: CloudWorkspace;
  files: Map<string, { head: number; file: RemoteFile | null }>;
  chunks: Map<string, StoredChunk>;
}

interface StoredRequest {
  request: UnlockRequest;
  answer?: string | null;
}

export interface MemorySyncOptions {
  /** Most sealed bytes of all workspaces together. Defaults to 1 GiB. */
  limit?: number;
  now?: () => number;
  /**
   * Runs before a method does anything. Throw a `SyncError` to make it fail,
   * or await something to hold it up.
   */
  before?: (method: keyof SyncService) => void | Promise<void>;
  /**
   * Runs after a method took effect. Throwing here is a lost reply: the
   * service did it, the caller does not know.
   */
  after?: (method: keyof SyncService) => void | Promise<void>;
}

/**
 * The sync service of one account in memory, for tests. Every `connect()` is
 * another device; what one writes the others see and hear about. Refusals
 * are `SyncError("rejected", code)`.
 */
export class MemorySyncServer {
  /** Can be changed while tests run. */
  limit: number;
  before: MemorySyncOptions["before"];
  after: MemorySyncOptions["after"];
  private readonly now: () => number;
  private keyState: AccountKeyState | undefined;
  private readonly requests = new Map<string, StoredRequest>();
  private settingsState: SettingsState = { revision: 0, items: {} };
  private readonly stored = new Map<string, StoredWorkspace>();
  private readonly listeners = new Set<(event: SyncEvent) => void>();

  constructor(options: MemorySyncOptions = {}) {
    this.limit = options.limit ?? 1024 ** 3;
    this.now = options.now ?? Date.now;
    this.before = options.before;
    this.after = options.after;
  }

  connect(): SyncService {
    const run = async <T>(
      method: keyof SyncService,
      work: () => T,
    ): Promise<T> => {
      await this.before?.(method);
      // Copied both ways, like anything that crosses a network.
      const result = structuredClone(work());
      await this.after?.(method);
      return result;
    };
    return {
      keys: () => run("keys", () => this.keyState),
      setKeys: (state, previous) =>
        run("setKeys", () => this.setKeys(structuredClone(state), previous)),
      addLock: (keyId, lock) =>
        run("addLock", () => {
          const state = this.currentKeys(keyId);
          state.locks = [
            ...state.locks.filter(({ id }) => id !== lock.id),
            structuredClone(lock),
          ];
          this.announce({ type: "keys" });
        }),
      removeLock: (keyId, lockId) =>
        run("removeLock", () => {
          const state = this.currentKeys(keyId);
          if (!state.locks.some(({ id }) => id === lockId)) return;
          const left = state.locks.filter(({ id }) => id !== lockId);
          if (state.mode === "private" && !isEnough(left))
            throw rejected("locks_required");
          state.locks = left;
          this.announce({ type: "keys" });
        }),
      requestUnlock: (request) =>
        run("requestUnlock", () => {
          this.dropExpiredRequests();
          const same = this.requests.get(request.id)?.request;
          if (same?.publicKey === request.publicKey) return;
          if (same) throw rejected("already_exists");
          this.requests.set(request.id, {
            request: { ...request, createdAt: this.now() },
          });
          this.announce({ type: "keys" });
        }),
      unlockRequests: () =>
        run("unlockRequests", () => {
          this.dropExpiredRequests();
          return [...this.requests.values()]
            .filter(({ answer }) => answer === undefined)
            .map(({ request }) => request);
        }),
      answerUnlock: (requestId, sealedKey) =>
        run("answerUnlock", () => {
          const stored = this.request(requestId);
          if (stored.answer === sealedKey) return;
          if (stored.answer !== undefined) throw rejected("already_answered");
          stored.answer = sealedKey;
          this.announce({ type: "keys" });
        }),
      unlockAnswer: (requestId) =>
        run("unlockAnswer", () => this.request(requestId).answer),
      settings: () => run("settings", () => this.settingsState),
      putSettings: (items) =>
        run("putSettings", () => this.putSettings(structuredClone(items))),
      workspaces: () =>
        run("workspaces", () =>
          [...this.stored.values()].map(({ info }) => info),
        ),
      createWorkspace: ({ id, keyId, info }) =>
        run("createWorkspace", () => {
          this.requireCurrentKey(keyId);
          const same = this.stored.get(id)?.info;
          if (same?.keyId === keyId && same.info === info) return same;
          if (same) throw rejected("already_exists");
          const now = this.now();
          const workspace: CloudWorkspace = {
            id,
            keyId,
            info,
            head: 0,
            bytes: 0,
            createdAt: now,
            updatedAt: now,
          };
          this.stored.set(id, {
            info: workspace,
            files: new Map(),
            chunks: new Map(),
          });
          this.announce({ type: "workspaces" });
          return workspace;
        }),
      updateWorkspace: (id, info) =>
        run("updateWorkspace", () => {
          const workspace = this.writable(id);
          workspace.info.info = info;
          workspace.info.updatedAt = this.now();
          this.announce({ type: "workspaces" });
        }),
      deleteWorkspace: (id) =>
        run("deleteWorkspace", () => {
          this.workspace(id);
          this.stored.delete(id);
          this.announce({ type: "workspaces" });
        }),
      changes: (id, since) =>
        run("changes", () => {
          const { info, files } = this.workspace(id);
          const isComplete = since <= 0 || since > info.head;
          const changes: FileChange[] = [];
          for (const [key, { head, file }] of files)
            if (isComplete ? file : head > since) changes.push({ key, file });
          return { head: info.head, isComplete, changes };
        }),
      missingChunks: (id, chunks) =>
        run("missingChunks", () => this.missing(this.workspace(id), chunks)),
      uploadChunks: (id, chunks) =>
        run("uploadChunks", () => {
          const workspace = this.writable(id);
          for (const chunk of chunks)
            if (!workspace.chunks.has(chunk.id))
              workspace.chunks.set(chunk.id, {
                data: chunk.data.slice(),
                keepUntil: this.now() + KEEP_UNUSED_MS,
              });
        }),
      downloadChunks: (id, chunks) =>
        run("downloadChunks", () => {
          const workspace = this.workspace(id);
          return [...new Set(chunks)].map((chunk) => {
            const found = workspace.chunks.get(chunk);
            if (!found) throw rejected("not_found");
            return { id: chunk, data: found.data };
          });
        }),
      commit: (id, base, changes) =>
        run("commit", () => this.commit(id, base, structuredClone(changes))),
      usage: () =>
        run("usage", () => ({ bytes: this.bytes(), limit: this.limit })),
      listen: (onEvent) => {
        const listener = (event: SyncEvent) => onEvent(event);
        this.listeners.add(listener);
        return () => {
          this.listeners.delete(listener);
        };
      },
    };
  }

  /** Removes the chunks whose time is up, as the service does daily. */
  sweep(): void {
    for (const workspace of this.stored.values()) {
      const used = usedChunks(workspace);
      for (const [id, chunk] of workspace.chunks)
        if (!used.has(id) && chunk.keepUntil <= this.now())
          workspace.chunks.delete(id);
    }
  }

  private setKeys(
    state: AccountKeyState,
    previous: string | undefined,
  ): AccountKeyState {
    if (this.keyState?.keyId !== previous) throw rejected("key_changed");
    const isValid =
      state.mode === "managed"
        ? state.key !== undefined
        : state.key === undefined && isEnough(state.locks);
    // The service has seen a managed key, so a private one must be another.
    const isExposed =
      this.keyState?.keyId === state.keyId &&
      this.keyState.mode === "managed" &&
      state.mode === "private";
    if (!isValid || isExposed) throw rejected("invalid_request");
    this.keyState = state;
    this.announce({ type: "keys" });
    return state;
  }

  private putSettings(items: SettingsState["items"]): SettingsState {
    for (const { keyId } of Object.values(items)) this.requireCurrentKey(keyId);
    const now = this.now();
    let isChanged = false;
    for (const [name, item] of Object.entries(items)) {
      item.changedAt = Math.min(item.changedAt, now);
      const existing = this.settingsState.items[name];
      if (
        // What an earlier key sealed loses against anything.
        existing?.keyId === item.keyId &&
        (item.changedAt < existing.changedAt ||
          (item.changedAt === existing.changedAt &&
            item.deviceId <= existing.deviceId))
      )
        continue;
      this.settingsState.items[name] = item;
      isChanged = true;
    }
    if (isChanged) {
      const revision = ++this.settingsState.revision;
      this.announce({ type: "settings", revision });
    }
    return this.settingsState;
  }

  private commit(
    id: string,
    base: number,
    changes: FileChange[],
  ): ReturnType<SyncService["commit"]> extends Promise<infer T> ? T : never {
    const workspace = this.writable(id);
    const { info, files, chunks } = workspace;
    if (
      changes.length > MOST_CHANGES_PER_COMMIT ||
      new Set(changes.map(({ key }) => key)).size !== changes.length ||
      changes.some(({ key, file }) => file && file.key !== key)
    )
      throw rejected("invalid_request");
    if (base !== info.head) return { kind: "behind", head: info.head };
    const missing = this.missing(
      workspace,
      changes.flatMap(({ file }) => file?.chunks ?? []),
    );
    if (missing.length > 0) return { kind: "missing-chunks", chunks: missing };
    if (changes.length === 0) return { kind: "committed", head: info.head };

    const head = info.head + 1;
    const next = new Map(files);
    for (const { key, file } of changes) next.set(key, { head, file });
    const before = usedChunks(workspace);
    const after = usedChunks({ files: next });
    let bytes = 0;
    for (const chunk of after) bytes += chunks.get(chunk)!.data.length;
    const total = this.bytes() - info.bytes + bytes;
    // Deleting must stay possible when the space is already used up.
    if (total > this.limit && bytes > info.bytes)
      return { kind: "full", bytes: total, limit: this.limit };

    for (const chunk of before)
      if (!after.has(chunk))
        chunks.get(chunk)!.keepUntil = this.now() + KEEP_REPLACED_MS;
    workspace.files = next;
    info.head = head;
    info.bytes = bytes;
    info.updatedAt = this.now();
    this.announce({ type: "workspace", id, head });
    return { kind: "committed", head };
  }

  private missing(workspace: StoredWorkspace, chunks: string[]): string[] {
    return [...new Set(chunks)].filter((id) => !workspace.chunks.has(id));
  }

  private bytes(): number {
    let bytes = 0;
    // Workspaces under an earlier key take no room from their successors.
    for (const { info } of this.stored.values())
      if (info.keyId === this.keyState?.keyId) bytes += info.bytes;
    return bytes;
  }

  private currentKeys(keyId: string): AccountKeyState {
    this.requireCurrentKey(keyId);
    return this.keyState!;
  }

  private requireCurrentKey(keyId: string): void {
    if (this.keyState?.keyId !== keyId) throw rejected("key_changed");
  }

  private workspace(id: string): StoredWorkspace {
    const workspace = this.stored.get(id);
    if (!workspace) throw rejected("not_found");
    return workspace;
  }

  private writable(id: string): StoredWorkspace {
    const workspace = this.workspace(id);
    this.requireCurrentKey(workspace.info.keyId);
    return workspace;
  }

  private request(id: string): StoredRequest {
    this.dropExpiredRequests();
    const request = this.requests.get(id);
    if (!request) throw rejected("not_found");
    return request;
  }

  private dropExpiredRequests(): void {
    for (const [id, { request }] of this.requests)
      if (request.createdAt + UNLOCK_TTL_MS <= this.now())
        this.requests.delete(id);
  }

  private announce(event: SyncEvent): void {
    for (const listener of this.listeners)
      queueMicrotask(() => {
        if (this.listeners.has(listener)) listener(structuredClone(event));
      });
  }
}

function usedChunks({ files }: Pick<StoredWorkspace, "files">): Set<string> {
  const used = new Set<string>();
  for (const { file } of files.values())
    for (const chunk of file?.chunks ?? []) used.add(chunk);
  return used;
}

function isEnough(locks: KeyLock[]): boolean {
  return locks.length >= 2 && locks.some(({ kind }) => kind === "recovery");
}

function rejected(code: string): SyncError {
  return new SyncError("rejected", code);
}
