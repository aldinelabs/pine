/* eslint-disable @typescript-eslint/require-await -- Stands in for asynchronous services from memory; failures must reject, not throw. */
import { createHash } from "node:crypto";
import {
  SyncError,
  type AccountCipher,
  type AccountKeyState,
  type CloudWorkspace,
  type FileChange,
  type RemoteFile,
  type SettingsState,
  type SyncedSetting,
  type SyncEvent,
  type SyncService,
  type UnlockRequest,
} from "@pine/account-sync";
import type {
  SyncChoice,
  SyncConflict,
  WorkspaceSyncOptions,
  WorkspaceSyncStatus,
} from "@pine/workspace-sync";
import type { AccountKeys, OpenedKey, ProjectSync } from "../ports";
import type { SettingsSource } from "../settingsSource";

const bytes = (text: string) => new TextEncoder().encode(text);
const plain = (data: Uint8Array) => new TextDecoder().decode(data);
const digest = (...parts: string[]) =>
  createHash("sha256").update(parts.join("\n")).digest("hex");

/** Seals nothing, but notices the wrong key or purpose like the real one. */
export function fakeCipher(keyId: string): AccountCipher {
  const seal = (purpose: string, content: Uint8Array) =>
    JSON.stringify([keyId, purpose, Buffer.from(content).toString("base64")]);
  const unseal = (purpose: string, sealed: string) => {
    const [key, used, content] = JSON.parse(sealed) as string[];
    if (key !== keyId || used !== purpose) throw new Error("Cannot open this.");
    return new Uint8Array(Buffer.from(content, "base64"));
  };
  return {
    keyId,
    seal: async (purpose, content) => seal(purpose, content),
    unseal: async (purpose, sealed) => unseal(purpose, sealed),
    chunkId: async (workspaceId, content) =>
      digest(keyId, workspaceId, plain(content)),
    sealChunk: async (workspaceId, id, content) =>
      bytes(seal(`chunk/${workspaceId}/${id}`, content)),
    unsealChunk: async (workspaceId, id, sealed) =>
      unseal(`chunk/${workspaceId}/${id}`, plain(sealed)),
    fileKey: async (workspaceId, path) => digest(keyId, workspaceId, path),
  };
}

interface StoredWorkspace extends CloudWorkspace {
  files: Map<string, RemoteFile>;
  chunks: Map<string, Uint8Array>;
}

/** One account's cloud; each `connect` is another device. */
export class FakeCloud {
  keys: AccountKeyState | undefined;
  settings: SettingsState = { revision: 0, items: {} };
  workspaces = new Map<string, StoredWorkspace>();
  requests: UnlockRequest[] = [];
  answers = new Map<string, string | null>();
  /** Thrown by every request while set. */
  failure: SyncError | undefined;
  /** Settings sync is off for the account. */
  refusesSettings = false;
  uploads = 0;
  private readonly listeners = new Set<(event: SyncEvent) => void>();

  emit(event: SyncEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  private workspace(id: string): StoredWorkspace {
    const found = this.workspaces.get(id);
    if (!found) throw new SyncError("rejected", "not_found");
    return found;
  }

  connect(): SyncService {
    const service: SyncService = {
      keys: async () => this.keys,
      setKeys: async (state) => (this.keys = state),
      addLock: async (_keyId, lock) => void this.keys?.locks.push(lock),
      removeLock: async (_keyId, id) => {
        if (this.keys)
          this.keys = {
            ...this.keys,
            locks: this.keys.locks.filter((lock) => lock.id !== id),
          };
      },
      requestUnlock: async (request) =>
        void this.requests.push({ ...request, createdAt: 1 }),
      unlockRequests: async () => this.requests,
      answerUnlock: async (id, sealed) => void this.answers.set(id, sealed),
      unlockAnswer: async (id) => this.answers.get(id),
      settings: async () => {
        if (this.refusesSettings) throw new SyncError("not-allowed");
        return structuredClone(this.settings);
      },
      putSettings: async (items) => {
        if (this.refusesSettings) throw new SyncError("not-allowed");
        this.uploads += Object.keys(items).length;
        for (const [id, item] of Object.entries(items)) {
          const known = this.settings.items[id] as SyncedSetting | undefined;
          if (
            !known ||
            item.keyId !== known.keyId ||
            item.changedAt > known.changedAt ||
            (item.changedAt === known.changedAt &&
              item.deviceId > known.deviceId)
          )
            this.settings.items[id] = item;
        }
        this.settings.revision += 1;
        return structuredClone(this.settings);
      },
      workspaces: async () =>
        [...this.workspaces.values()].map((stored) => {
          const { id, keyId, info, head, bytes, createdAt, updatedAt } = stored;
          return { id, keyId, info, head, bytes, createdAt, updatedAt };
        }),
      createWorkspace: async (workspace) => {
        const stored: StoredWorkspace = {
          ...workspace,
          head: 0,
          bytes: 0,
          createdAt: 1,
          updatedAt: 1,
          files: new Map(),
          chunks: new Map(),
        };
        this.workspaces.set(workspace.id, stored);
        return stored;
      },
      updateWorkspace: async (id, info) => {
        this.workspace(id).info = info;
      },
      deleteWorkspace: async (id) => void this.workspaces.delete(id),
      changes: async (id) => {
        const { head, files } = this.workspace(id);
        return {
          head,
          isComplete: true,
          changes: [...files].map(([key, file]) => ({ key, file })),
        };
      },
      missingChunks: async (id, chunks) =>
        chunks.filter((chunk) => !this.workspace(id).chunks.has(chunk)),
      uploadChunks: async (id, chunks) => {
        for (const { id: chunk, data } of chunks)
          this.workspace(id).chunks.set(chunk, data);
      },
      downloadChunks: async (id, chunks) =>
        chunks.flatMap((chunk) => {
          const data = this.workspace(id).chunks.get(chunk);
          return data ? [{ id: chunk, data }] : [];
        }),
      commit: async (id, base, changes: FileChange[]) => {
        const stored = this.workspace(id);
        if (stored.head !== base) return { kind: "behind", head: stored.head };
        for (const { key, file } of changes)
          if (file) stored.files.set(key, file);
          else stored.files.delete(key);
        stored.head += 1;
        return { kind: "committed", head: stored.head };
      },
      usage: async () => ({ bytes: 10, limit: 100 }),
      listen: (onEvent) => {
        this.listeners.add(onEvent);
        return () => this.listeners.delete(onEvent);
      },
    };
    return new Proxy(service, {
      get: (target, name: keyof SyncService) =>
        name === "listen"
          ? (onEvent: (event: SyncEvent) => void) => target.listen(onEvent)
          : async (...args: unknown[]) => {
              if (this.failure) throw this.failure;
              return (target[name] as (...all: unknown[]) => unknown)(...args);
            },
    });
  }
}

/** The key of `FakeCloud`; a private one opens with the code. */
export function fakeKeys(
  cloud: FakeCloud,
  options: { holds?: string[] } = {},
): AccountKeys & { held: Set<string> } {
  const held = new Set(options.holds ?? []);
  const service = cloud.connect();
  const open = (state: AccountKeyState): OpenedKey => ({
    state,
    ...(state.mode === "managed" || held.has(state.keyId)
      ? { cipher: fakeCipher(state.keyId) }
      : {}),
  });
  return {
    held,
    load: async () => {
      const state = await service.keys();
      return state && open(state);
    },
    create: async () => {
      const state =
        (await service.keys()) ??
        (await service.setKeys(
          { keyId: "key-1", mode: "managed", key: "k", locks: [] },
          undefined,
        ));
      held.add(state.keyId);
      return open(state);
    },
    newRecoveryCode: async () => "ABCD-1234",
    makePrivate: async (code) => {
      held.add("key-2");
      return open(
        await service.setKeys(
          {
            keyId: "key-2",
            mode: "private",
            locks: [
              {
                id: "own",
                kind: "device",
                name: "Mac",
                data: "",
                createdAt: 1,
              },
              {
                id: "code",
                kind: "recovery",
                name: "",
                data: code,
                createdAt: 1,
              },
            ],
          },
          "key-1",
        ),
      );
    },
    // `twoDevices.test.ts` covers these with the real keys.
    replaceKey: async () => {
      throw new Error("Not in this double.");
    },
    trustService: async () => {
      throw new Error("Not in this double.");
    },
    unlockWithRecoveryCode: async (code) => {
      const state = await service.keys();
      if (!state?.locks.some(({ data }) => data === code)) return undefined;
      held.add(state.keyId);
      return open(state);
    },
    requestUnlock: async () => {
      await service.requestUnlock({ id: "r1", name: "Mac", publicKey: "p" });
      return { id: "r1", code: "12345 67890" };
    },
    unlockAnswer: async (id) => {
      const answer = await service.unlockAnswer(id);
      if (answer === undefined) return "waiting";
      if (answer === null || !cloud.keys) return "refused";
      held.add(cloud.keys.keyId);
      return open(cloud.keys);
    },
    answerUnlock: async (request, code) => {
      if (code !== null && code !== "12345 67890") return false;
      await service.answerUnlock(request.id, code === null ? null : "sealed");
      return true;
    },
    thisDeviceLock: () => "own",
    olderCipher: async (keyId) =>
      held.has(keyId) ? fakeCipher(keyId) : undefined,
    forget: async (keyId) => void held.delete(keyId),
  };
}

export class FakeProjectSync implements ProjectSync {
  phase: WorkspaceSyncStatus = {
    phase: "idle",
    filesDone: 0,
    filesTotal: 0,
    bytesDone: 0,
    bytesTotal: 0,
    conflicts: 0,
  };
  rounds = 0;
  isClosed = false;
  failure: Error | undefined;
  chosen: Record<string, SyncChoice> = {};
  found: SyncConflict[] = [];
  resolved: Array<[string, string]> = [];
  /** Holds a round up, as a large upload would. */
  gate: Promise<void> | undefined;
  allowed: boolean | undefined;

  constructor(readonly options?: WorkspaceSyncOptions) {}

  preview = async () => ({ files: 2, bytes: 20, skipped: [] });
  sync = async () => {
    this.rounds += 1;
    await this.gate;
    if (this.failure) throw this.failure;
  };
  choices = async () => this.chosen;
  choose = async (path: string, choice: SyncChoice | null) => {
    if (choice) this.chosen[path] = choice;
    else delete this.chosen[path];
  };
  skipped = async () => [];
  conflicts = async () => this.found;
  resolve = async (id: string, keep: "this" | "other" | "both") => {
    this.resolved.push([id, keep]);
    this.found = this.found.filter((conflict) => conflict.id !== id);
  };
  status = () => ({ ...this.phase, conflicts: this.found.length });
  close = async () => {
    this.isClosed = true;
  };
  confirmDeletions = async (allow: boolean) => {
    this.allowed = allow;
  };
}

/** Settings in memory; `refused` ids act as models this device lacks. */
export class FakeSource implements SettingsSource {
  readonly values = new Map<string, unknown>();
  readonly refused = new Set<string>();
  onChange: () => void = () => undefined;

  constructor(readonly ids: readonly string[] = ["a", "b", "c"]) {}

  read = async () => new Map(this.values);
  apply = async (values: ReadonlyMap<string, unknown>) => {
    const applied = new Set<string>();
    for (const [id, value] of values) {
      if (this.refused.has(id)) continue;
      if (value === null) this.values.delete(id);
      else this.values.set(id, value);
      applied.add(id);
    }
    this.onChange();
    return applied;
  };
}
