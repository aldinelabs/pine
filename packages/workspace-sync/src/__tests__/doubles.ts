import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";
import {
  MOST_CHANGES_PER_COMMIT,
  MOST_TRANSFER_BYTES,
  SyncError,
  type AccountCipher,
  type CommitResult,
  type FileChange,
  type RemoteFile,
  type SealedChunk,
  type SyncService,
} from "@pine/account-sync";

/** A cipher with the promises of the real one. */
export function createCipher(secret = "secret"): AccountCipher {
  const key = createHash("sha256").update(secret).digest();
  const mac = (...parts: Array<string | Uint8Array>) => {
    const hmac = createHmac("sha256", key);
    for (const part of parts) hmac.update(part).update("\0");
    return hmac.digest("base64url");
  };
  const seal = (purpose: string, content: Uint8Array) => {
    const nonce = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, nonce);
    cipher.setAAD(Buffer.from(purpose));
    return Buffer.concat([
      nonce,
      cipher.update(content),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
  };
  const unseal = (purpose: string, sealed: Uint8Array) => {
    const data = Buffer.from(sealed);
    const cipher = createDecipheriv("aes-256-gcm", key, data.subarray(0, 12));
    cipher.setAAD(Buffer.from(purpose));
    cipher.setAuthTag(data.subarray(-16));
    return Buffer.concat([
      cipher.update(data.subarray(12, -16)),
      cipher.final(),
    ]);
  };
  return {
    keyId: mac("id").slice(0, 8),
    seal: async (purpose, content) =>
      seal(purpose, content).toString("base64url"),
    unseal: async (purpose, sealed) =>
      unseal(purpose, Buffer.from(sealed, "base64url")),
    chunkId: async (workspace, content) => mac("chunk", workspace, content),
    sealChunk: async (workspace, id, content) =>
      seal(`${workspace}/${id}`, content),
    unsealChunk: async (workspace, id, sealed) =>
      unseal(`${workspace}/${id}`, sealed),
    fileKey: async (workspace, path) => mac("file", workspace, path),
  };
}

/** Everything the service promises about workspaces, in memory. */
export class MemoryService {
  head = 0;
  keyId = "";
  limit = Infinity;
  /** Uploads are refused for room, as on an account with too much kept. */
  refusesUploads = false;
  /** The plan keeps no more: only removals are taken. */
  keepsNothingNew = false;
  readonly files = new Map<string, RemoteFile>();
  readonly log: Array<{ head: number; change: FileChange }> = [];
  readonly chunks = new Map<string, Uint8Array>();
  uploadedChunks = 0;
  downloadedChunks = 0;
  /** Throws to simulate a failure before or after a request took effect. */
  interfere: (call: string, moment: "before" | "after") => Promise<void> =
    async () => {};
  /** The oldest change still known one by one. */
  prunedUntil = 0;

  forDevice(
    interfere?: (call: string, moment: "before" | "after") => Promise<void>,
  ): SyncService {
    const call = async <T>(name: string, work: () => T): Promise<T> => {
      await this.interfere(name, "before");
      await interfere?.(name, "before");
      const result = work();
      await interfere?.(name, "after");
      await this.interfere(name, "after");
      return result;
    };
    const service: Partial<SyncService> = {
      workspaces: () =>
        call("workspaces", () => [
          {
            id: "w",
            keyId: this.keyId,
            info: "",
            head: this.head,
            bytes: 0,
            createdAt: 0,
            updatedAt: 0,
          },
        ]),
      changes: (_, since) =>
        call("changes", () => {
          if (since < this.prunedUntil || since > this.head || since === 0)
            return {
              head: this.head,
              isComplete: true,
              changes: [...this.files.values()].map((file) => ({
                key: file.key,
                file,
              })),
            };
          const latest = new Map<string, FileChange>();
          for (const { head, change } of this.log)
            if (head > since) latest.set(change.key, change);
          return {
            head: this.head,
            isComplete: false,
            changes: [...latest.values()],
          };
        }),
      missingChunks: (_, ids) =>
        call("missingChunks", () => ids.filter((id) => !this.chunks.has(id))),
      uploadChunks: (_, chunks) =>
        call("uploadChunks", () => {
          if (framed(chunks) > MOST_TRANSFER_BYTES)
            throw new SyncError("rejected", "too large");
          if (this.refusesUploads)
            throw new SyncError("rejected", "storage_full");
          if (this.keepsNothingNew)
            throw new SyncError("needs-plan", "paid_plan_required");
          for (const { id, data } of chunks) this.chunks.set(id, data);
          this.uploadedChunks += chunks.length;
        }),
      downloadChunks: (_, ids) =>
        call("downloadChunks", () => {
          const result: SealedChunk[] = [];
          for (const id of ids) {
            const data = this.chunks.get(id);
            if (!data) continue;
            if (framed([...result, { id, data }]) > MOST_TRANSFER_BYTES) break;
            result.push({ id, data });
            if (result.length >= 50) break;
          }
          this.downloadedChunks += result.length;
          return result;
        }),
      commit: (_, base, changes) =>
        call("commit", (): CommitResult => {
          if (changes.length > MOST_CHANGES_PER_COMMIT)
            throw new SyncError("rejected", "too many changes");
          if (this.keepsNothingNew && changes.some(({ file }) => file))
            throw new SyncError("needs-plan", "paid_plan_required");
          if (base !== this.head) return { kind: "behind", head: this.head };
          const missing = changes
            .flatMap(({ file }) => file?.chunks ?? [])
            .filter((id) => !this.chunks.has(id));
          if (missing.length > 0)
            return { kind: "missing-chunks", chunks: [...new Set(missing)] };
          const files = new Map(this.files);
          for (const { key, file } of changes)
            if (file) files.set(key, file);
            else files.delete(key);
          const used = new Set([...files.values()].flatMap((f) => f.chunks));
          let bytes = 0;
          if (this.limit !== Infinity)
            for (const id of used) bytes += this.chunks.get(id)!.byteLength;
          if (bytes > this.limit && changes.some(({ file }) => file))
            return { kind: "full", bytes, limit: this.limit };
          this.head++;
          for (const change of changes) {
            if (change.file) this.files.set(change.key, change.file);
            else this.files.delete(change.key);
            this.log.push({ head: this.head, change });
          }
          return { kind: "committed", head: this.head };
        }),
    };
    return service as SyncService;
  }
}

function framed(chunks: SealedChunk[]): number {
  return chunks.reduce(
    (sum, chunk) => sum + 5 + chunk.id.length + chunk.data.byteLength,
    0,
  );
}
