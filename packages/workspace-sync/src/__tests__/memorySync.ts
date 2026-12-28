import { createHash } from "node:crypto";
import {
  type AccountCipher,
  type FileChange,
  type RemoteFile,
  SyncError,
  type SyncEvent,
  type SyncService,
} from "@pine/account-sync";

type Method =
  "changes" | "missingChunks" | "uploadChunks" | "downloadChunks" | "commit";

const digest = (...parts: Array<string | Uint8Array>) => {
  const hash = createHash("sha256");
  for (const part of parts) hash.update(part);
  return hash.digest("base64url");
};

/** Not secret, but refuses content under another purpose like the real one. */
export function createTestCipher(keyId = "key"): AccountCipher {
  const mark = (purpose: string) =>
    Buffer.from(digest(keyId, purpose).slice(0, 16));
  const seal = (purpose: string, content: Uint8Array) =>
    Buffer.concat([mark(purpose), content]);
  const unseal = (purpose: string, sealed: Uint8Array) => {
    if (!Buffer.from(sealed.subarray(0, 16)).equals(mark(purpose)))
      throw new Error("The seal does not match.");
    return Uint8Array.from(sealed.subarray(16));
  };
  const chunkId = (workspaceId: string, content: Uint8Array) =>
    digest(keyId, workspaceId, content);
  return {
    keyId,
    seal: async (purpose, content) =>
      seal(purpose, content).toString("base64url"),
    unseal: async (purpose, sealed) =>
      unseal(purpose, Buffer.from(sealed, "base64url")),
    chunkId: async (workspaceId, content) => chunkId(workspaceId, content),
    sealChunk: async (workspaceId, id, content) =>
      Uint8Array.from(seal(`${workspaceId}/${id}`, content)),
    unsealChunk: async (workspaceId, id, sealed) => {
      const content = unseal(`${workspaceId}/${id}`, sealed);
      if (chunkId(workspaceId, content) !== id) throw new Error("Wrong chunk.");
      return content;
    },
    fileKey: async (workspaceId, path) =>
      digest(keyId, workspaceId, "path", path),
  };
}

/** The workspaces of the sync service in memory, as `SessionMover` needs it. */
export class TestSyncServer {
  /** Throw to fail before anything happened, or await to hold it up. */
  before?: (method: Method) => void | Promise<void>;
  /** Throw for a lost reply: the service did it, the caller does not know. */
  after?: (method: Method) => void | Promise<void>;
  isFull = false;
  uploads = 0;
  readonly chunks = new Map<string, Uint8Array>();
  private readonly spaces = new Map<
    string,
    {
      head: number;
      files: Map<string, { head: number; file: RemoteFile | null }>;
    }
  >();
  private readonly listeners = new Set<(event: SyncEvent) => void>();

  head(id: string): number {
    return this.space(id).head;
  }

  private space(id: string) {
    let space = this.spaces.get(id);
    if (!space) this.spaces.set(id, (space = { head: 0, files: new Map() }));
    return space;
  }

  /** Commits whatever is given, like another device's file sync. */
  bump(id: string, changes: FileChange[] = []): void {
    const space = this.space(id);
    space.head += 1;
    for (const { key, file } of changes)
      space.files.set(key, { head: space.head, file });
  }

  connect(): SyncService {
    const run = async <T>(method: Method, work: () => T): Promise<T> => {
      await this.before?.(method);
      const result = structuredClone(work());
      await this.after?.(method);
      return result;
    };
    const service: Pick<SyncService, Method | "listen"> = {
      changes: (id, since) =>
        run("changes", () => {
          const { head, files } = this.space(id);
          const isComplete = since <= 0 || since > head;
          return {
            head,
            isComplete,
            changes: [...files]
              .filter(([, entry]) =>
                isComplete ? entry.file : entry.head > since,
              )
              .map(([key, { file }]) => ({ key, file })),
          };
        }),
      missingChunks: (_id, chunks) =>
        run("missingChunks", () => chunks.filter((id) => !this.chunks.has(id))),
      uploadChunks: (_id, chunks) =>
        run("uploadChunks", () => {
          if (this.isFull) throw new SyncError("rejected", "storage_full");
          for (const { id, data } of chunks) {
            this.uploads += 1;
            this.chunks.set(id, data.slice());
          }
        }),
      downloadChunks: (_id, chunks) =>
        run("downloadChunks", () =>
          chunks.map((id) => {
            const data = this.chunks.get(id);
            if (!data) throw new SyncError("rejected", "not_found");
            return { id, data };
          }),
        ),
      commit: (id, base, changes) =>
        run("commit", () => {
          const space = this.space(id);
          if (base !== space.head) return { kind: "behind", head: space.head };
          const missing = changes
            .flatMap(({ file }) => file?.chunks ?? [])
            .filter((chunk) => !this.chunks.has(chunk));
          if (missing.length > 0)
            return { kind: "missing-chunks", chunks: missing };
          this.bump(id, structuredClone(changes));
          for (const listener of this.listeners)
            queueMicrotask(() =>
              listener({ type: "workspace", id, head: space.head }),
            );
          return { kind: "committed", head: space.head };
        }),
      listen: (onEvent) => {
        this.listeners.add(onEvent);
        return () => {
          this.listeners.delete(onEvent);
        };
      },
    };
    return service as SyncService;
  }
}
