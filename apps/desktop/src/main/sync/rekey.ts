import { randomUUID } from "node:crypto";
import {
  CHUNK_BYTES,
  MOST_CHANGES_PER_COMMIT,
  SyncError,
  type AccountCipher,
  type CloudWorkspace,
  type FileChange,
  type FileMeta,
  type SealedChunk,
  type SyncService,
} from "@pine/account-sync";
import { openSetting, sealSetting } from "./settingsSync";

/** Content in memory at a time, below what one transfer may carry. */
const BYTES_AT_ONCE = 3 * CHUNK_BYTES;
const MOST_CHUNKS_AT_ONCE = 500;

const text = new TextDecoder();

export class CloudFullError extends Error {}

/** Seals the settings that the old key sealed with the new one. */
export async function rekeySettings(
  service: SyncService,
  before: AccountCipher,
  after: AccountCipher,
  deviceId: string,
): Promise<void> {
  const { items } = await service.settings();
  const moved = Object.fromEntries(
    await Promise.all(
      Object.entries(items)
        .filter(([, item]) => item.keyId === before.keyId)
        .map(async ([id, item]) => [
          id,
          {
            value:
              item.value === null
                ? null
                : await sealSetting(
                    after,
                    id,
                    await openSetting(before, id, item.value),
                  ),
            // Only just later, so a change made meanwhile still wins.
            changedAt: item.changedAt + 1,
            deviceId,
            keyId: after.keyId,
          },
        ]),
    ),
  );
  if (Object.keys(moved).length) await service.putSettings(moved);
}

/**
 * Copies a workspace into a new one sealed with the new key. It can stop at
 * any point and be called again with the same `id`: what is there already is
 * not sent twice. The caller deletes the old workspace once this returns.
 */
export async function rekeyWorkspace(
  service: SyncService,
  before: AccountCipher,
  after: AccountCipher,
  old: CloudWorkspace,
  id: string,
): Promise<void> {
  const existing = (await service.workspaces()).find((one) => one.id === id);
  if (!existing)
    await service.createWorkspace({
      id,
      keyId: after.keyId,
      info: await after.seal(
        `workspace/${id}/info`,
        await before.unseal(`workspace/${old.id}/info`, old.info),
      ),
    });
  const { changes } = await service.changes(old.id, 0);
  const done = await service.changes(id, 0);
  const finished = new Set(
    done.changes.flatMap(({ key, file }) => (file ? [key] : [])),
  );
  let head = done.head;
  let group: MovingFile[] = [];
  let bytes = 0;

  const flush = async () => {
    if (!group.length) return;
    const moved = await moveChunks(
      service,
      before,
      after,
      old.id,
      id,
      group.flatMap((file) => file.chunks),
    );
    const batch: FileChange[] = [];
    for (const { key, meta, chunks } of group)
      batch.push({
        key,
        file: {
          key,
          meta: await after.seal(`workspace/${id}/file/${key}`, meta),
          chunks: chunks.map((chunk) => moved.get(chunk.id) ?? ""),
        },
      });
    const result = await service.commit(id, head, batch);
    if (result.kind === "full") throw new CloudFullError();
    // Nobody else knows the new workspace yet, so this is not a merge.
    if (result.kind !== "committed") throw new SyncError("rejected");
    head = result.head;
    group = [];
    bytes = 0;
  };

  for (const { key, file } of changes) {
    if (!file) continue;
    const meta = await before.unseal(
      `workspace/${old.id}/file/${key}`,
      file.meta,
    );
    const { path, size } = JSON.parse(text.decode(meta)) as FileMeta;
    const newKey = await after.fileKey(id, path);
    if (finished.has(newKey)) continue;
    group.push({
      key: newKey,
      meta,
      chunks: file.chunks.map((chunk, index) => ({
        id: chunk,
        bytes: Math.max(0, Math.min(CHUNK_BYTES, size - index * CHUNK_BYTES)),
      })),
    });
    bytes += size;
    if (bytes >= BYTES_AT_ONCE || group.length >= MOST_CHANGES_PER_COMMIT)
      await flush();
  }
  await flush();
}

interface MovingChunk {
  id: string;
  bytes: number;
}
interface MovingFile {
  key: string;
  meta: Uint8Array;
  chunks: MovingChunk[];
}

/** Returns the new id of each chunk. */
async function moveChunks(
  service: SyncService,
  before: AccountCipher,
  after: AccountCipher,
  oldId: string,
  newId: string,
  chunks: MovingChunk[],
): Promise<Map<string, string>> {
  const moved = new Map<string, string>();
  const waiting = [...new Map(chunks.map((one) => [one.id, one])).values()];
  while (waiting.length) {
    const part = [waiting.shift() as MovingChunk];
    let bytes = part[0].bytes;
    while (
      waiting.length &&
      part.length < MOST_CHUNKS_AT_ONCE &&
      bytes + waiting[0].bytes <= BYTES_AT_ONCE
    ) {
      const next = waiting.shift() as MovingChunk;
      part.push(next);
      bytes += next.bytes;
    }
    const contents = new Map<string, Uint8Array>();
    for (const { id, data } of await service.downloadChunks(
      oldId,
      part.map(({ id }) => id),
    )) {
      const content = await before.unsealChunk(oldId, id, data);
      const movedId = await after.chunkId(newId, content);
      moved.set(id, movedId);
      contents.set(movedId, content);
    }
    if (part.some(({ id }) => !moved.has(id)))
      throw new SyncError("rejected", "A chunk is missing.");
    const upload: SealedChunk[] = [];
    for (const id of await service.missingChunks(newId, [...contents.keys()])) {
      const content = contents.get(id);
      if (content)
        upload.push({ id, data: await after.sealChunk(newId, id, content) });
    }
    if (upload.length)
      await service.uploadChunks(newId, upload).catch((error: unknown) => {
        throw error instanceof SyncError && error.message === "storage_full"
          ? new CloudFullError()
          : error;
      });
  }
  return moved;
}

export const newWorkspaceId = (): string => randomUUID();
