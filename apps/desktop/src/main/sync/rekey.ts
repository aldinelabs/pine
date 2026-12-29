import {
  CHUNK_BYTES,
  MOST_CHANGES_PER_COMMIT,
  SyncError,
  successorWorkspaceId,
  type AccountCipher,
  type CloudWorkspace,
  type FileChange,
  type FileMeta,
  type SealedChunk,
  type SyncService,
  type WorkspaceChanges,
} from "@pine/account-sync";
import { openSetting, sealSetting } from "./settingsSync";

/** Content in memory at a time, below what one transfer may carry. */
const BYTES_AT_ONCE = 3 * CHUNK_BYTES;
const MOST_CHUNKS_AT_ONCE = 500;
/** Well below what makes another device take over. */
const SHOW_PROGRESS_MS = 2 * 60_000;

const text = new TextDecoder();

export class CloudFullError extends Error {}

/** Seals the settings that the old key sealed with the new one. */
export async function rekeySettings(
  service: SyncService,
  before: AccountCipher,
  after: AccountCipher,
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
            // It is the same change, and the new key wins over the old one.
            changedAt: item.changedAt,
            deviceId: item.deviceId,
            keyId: after.keyId,
          },
        ]),
    ),
  );
  if (Object.keys(moved).length) await service.putSettings(moved);
}

/** What an earlier key still seals. */
export interface Unfinished {
  /** The earlier keys, the one of the workspaces first. */
  keyIds: string[];
  workspaceIds: string[];
  /** Stays the same for as long as nobody gets on with it. */
  progress: string;
}

export async function findUnfinished(
  service: SyncService,
  keyId: string,
): Promise<Unfinished | undefined> {
  const [{ items }, workspaces] = await Promise.all([
    service.settings(),
    service.workspaces(),
  ]);
  const settings = Object.values(items).filter((item) => item.keyId !== keyId);
  const old = workspaces
    .filter((workspace) => workspace.keyId !== keyId)
    .sort((left, right) => (left.id < right.id ? -1 : 1));
  if (!settings.length && !old.length) return undefined;
  const steps = await Promise.all(
    old.map(async ({ id }) => {
      const nextId = await successorWorkspaceId(keyId, id);
      const next = workspaces.find((workspace) => workspace.id === nextId);
      return [id, next?.head, next?.updatedAt];
    }),
  );
  return {
    keyIds: [...new Set([...old, ...settings].map((item) => item.keyId))],
    workspaceIds: old.map(({ id }) => id),
    // Changing a setting seals it anew too, but moves no workspace on.
    progress: JSON.stringify([keyId, old.length ? steps : settings.length]),
  };
}

/** Workspaces that may not have all files yet; nothing may sync with them. */
export async function unfinishedSuccessors(
  workspaces: readonly CloudWorkspace[],
  keyId: string,
): Promise<Set<string>> {
  return new Set(
    await Promise.all(
      workspaces
        .filter((workspace) => workspace.keyId !== keyId)
        .map(({ id }) => successorWorkspaceId(keyId, id)),
    ),
  );
}

export interface MoveOptions {
  service: SyncService;
  before: AccountCipher;
  after: AccountCipher;
  /** Throws once the work must not go on. */
  check?(): void;
  now?(): number;
}

/**
 * Moves a workspace into one that is sealed with the new key, then deletes
 * the old one. It can stop at any point and be called again, on any device
 * and on several at once.
 *
 * Nobody syncs with the new workspace while the old one exists. So a file
 * that is missing there was not moved yet if the old one still exists after
 * the new one was read; otherwise someone may have deleted it. `commit`
 * refuses whatever is based on an earlier reading.
 *
 * False when this device may not delete the old one, which is left to
 * another device.
 */
export async function moveWorkspace(
  old: CloudWorkspace,
  options: MoveOptions,
): Promise<boolean> {
  return new WorkspaceMove(
    old,
    await successorWorkspaceId(options.after.keyId, old.id),
    options,
  ).run();
}

const isRejected = (error: unknown, code: string) =>
  error instanceof SyncError &&
  error.reason === "rejected" &&
  error.message === code;

class WorkspaceMove {
  /** Old chunk ids to new ones, for all that were read so far. */
  private readonly moved = new Map<string, string>();
  private info = "";
  private shownAt = 0;

  constructor(
    private readonly old: CloudWorkspace,
    private readonly id: string,
    private readonly options: MoveOptions,
  ) {}

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }

  async run(): Promise<boolean> {
    const { service } = this.options;
    if (!(await this.open())) return true;
    let source = await this.changesOfOld(0);
    while (source) {
      this.options.check?.();
      try {
        const target = await service.changes(this.id, 0);
        // Only now, see `moveWorkspace`.
        const latest = await this.changesOfOld(source.head);
        if (!latest) return true;
        if (latest.head !== source.head) {
          source = await this.changesOfOld(0);
          continue;
        }
        const files = await this.missingFiles(source, target);
        if (!files.length) return await this.deleteOld();
        await this.copy(files, target.head);
      } catch (error) {
        // Another device may have finished in the middle of this.
        if (isRejected(error, "not_found") && !(await this.changesOfOld(0)))
          return true;
        throw error;
      }
    }
    return true;
  }

  /** False when the old workspace is gone. */
  private async open(): Promise<boolean> {
    const { service, before, after } = this.options;
    const find = async () => {
      const workspaces = await service.workspaces();
      this.info = workspaces.find(({ id }) => id === this.id)?.info ?? "";
      return workspaces.some(({ id }) => id === this.old.id);
    };
    if (!(await find())) return false;
    this.shownAt = this.now();
    if (this.info) return true;
    const info = await after.seal(
      `workspace/${this.id}/info`,
      await before.unseal(`workspace/${this.old.id}/info`, this.old.info),
    );
    try {
      await service.createWorkspace({ id: this.id, keyId: after.keyId, info });
      this.info = info;
      return true;
    } catch (error) {
      // Another device was faster, with the same name sealed another time.
      if (!isRejected(error, "already_exists")) throw error;
      return find();
    }
  }

  /** Undefined when the old workspace is gone. */
  private async changesOfOld(
    since: number,
  ): Promise<WorkspaceChanges | undefined> {
    try {
      return await this.options.service.changes(this.old.id, since);
    } catch (error) {
      if (isRejected(error, "not_found")) return undefined;
      throw error;
    }
  }

  private async deleteOld(): Promise<boolean> {
    try {
      await this.options.service.deleteWorkspace(this.old.id);
    } catch (error) {
      if (error instanceof SyncError && error.reason === "not-allowed")
        return false;
      if (!isRejected(error, "not_found")) throw error;
    }
    return true;
  }

  private async missingFiles(
    source: WorkspaceChanges,
    target: WorkspaceChanges,
  ): Promise<MovingFile[]> {
    const { before, after } = this.options;
    const there = new Set(
      target.changes.flatMap(({ key, file }) => (file ? [key] : [])),
    );
    const files: MovingFile[] = [];
    for (const { key: oldKey, file } of source.changes) {
      if (!file) continue;
      const meta = await before.unseal(
        `workspace/${this.old.id}/file/${oldKey}`,
        file.meta,
      );
      const { path, size } = JSON.parse(text.decode(meta)) as FileMeta;
      const key = await after.fileKey(this.id, path);
      if (there.has(key)) continue;
      files.push({
        key,
        meta,
        size,
        chunks: file.chunks.map((id, index) => ({
          id,
          bytes: Math.max(0, Math.min(CHUNK_BYTES, size - index * CHUNK_BYTES)),
        })),
      });
    }
    return files;
  }

  /** Returns early when another device committed in between. */
  private async copy(files: MovingFile[], base: number): Promise<void> {
    let head = base;
    let next = 0;
    while (next < files.length) {
      const group: MovingFile[] = [];
      let bytes = 0;
      while (
        next < files.length &&
        group.length < MOST_CHANGES_PER_COMMIT &&
        bytes < BYTES_AT_ONCE
      ) {
        bytes += files[next].size;
        group.push(files[next]);
        next += 1;
      }
      const committed = await this.commit(group, head);
      if (committed === undefined) return;
      head = committed;
    }
  }

  private async commit(
    group: MovingFile[],
    base: number,
  ): Promise<number | undefined> {
    const { service, after } = this.options;
    await this.moveChunks(group.flatMap(({ chunks }) => chunks));
    const changes: FileChange[] = [];
    for (const { key, meta, chunks } of group)
      changes.push({
        key,
        file: {
          key,
          meta: await after.seal(`workspace/${this.id}/file/${key}`, meta),
          chunks: chunks.map(({ id }) => this.moved.get(id) ?? ""),
        },
      });
    this.options.check?.();
    const result = await service.commit(this.id, base, changes);
    if (result.kind === "behind") return undefined;
    if (result.kind === "full") throw new CloudFullError();
    if (result.kind !== "committed") throw new SyncError("rejected");
    this.shownAt = this.now();
    return result.head;
  }

  /** Puts the chunks into the new workspace, unless they are there. */
  private async moveChunks(chunks: MovingChunk[]): Promise<void> {
    const { service } = this.options;
    const unique = [...new Map(chunks.map((one) => [one.id, one])).values()];
    const known = unique.flatMap(({ id }) => this.moved.get(id) ?? []);
    const missing = new Set(
      known.length ? await service.missingChunks(this.id, known) : [],
    );
    const waiting = unique.filter(({ id }) => {
      const movedId = this.moved.get(id);
      return movedId === undefined || missing.has(movedId);
    });
    while (waiting.length) {
      const part = [waiting.shift() as MovingChunk];
      let bytes = part[0].bytes;
      while (
        waiting.length &&
        part.length < MOST_CHUNKS_AT_ONCE &&
        bytes + waiting[0].bytes <= BYTES_AT_ONCE
      ) {
        const chunk = waiting.shift() as MovingChunk;
        part.push(chunk);
        bytes += chunk.bytes;
      }
      this.options.check?.();
      await this.moveAtOnce(part.map(({ id }) => id));
      await this.showProgress();
    }
  }

  private async moveAtOnce(ids: string[]): Promise<void> {
    const { service, before, after } = this.options;
    const contents = new Map<string, Uint8Array>();
    const received = await service.downloadChunks(this.old.id, ids);
    if (new Set(received.map(({ id }) => id)).size < ids.length)
      throw new SyncError("rejected", "A chunk is missing.");
    for (const { id, data } of received) {
      const content = await before.unsealChunk(this.old.id, id, data);
      const movedId = await after.chunkId(this.id, content);
      this.moved.set(id, movedId);
      contents.set(movedId, content);
    }
    const upload: SealedChunk[] = [];
    for (const id of await service.missingChunks(this.id, [
      ...contents.keys(),
    ])) {
      const content = contents.get(id);
      if (content)
        upload.push({
          id,
          data: await after.sealChunk(this.id, id, content),
        });
    }
    if (upload.length)
      await service.uploadChunks(this.id, upload).catch((error: unknown) => {
        throw isRejected(error, "storage_full") ? new CloudFullError() : error;
      });
  }

  /**
   * A large file takes long without a commit. Writing the same name again
   * tells the other devices that this one is still at it.
   */
  private async showProgress(): Promise<void> {
    if (this.now() - this.shownAt < SHOW_PROGRESS_MS) return;
    // Once the old one is gone, the name may have been changed.
    if (!(await this.changesOfOld(this.old.head))) return;
    await this.options.service.updateWorkspace(this.id, this.info);
    this.shownAt = this.now();
  }
}

interface MovingChunk {
  id: string;
  bytes: number;
}
interface MovingFile {
  key: string;
  meta: Uint8Array;
  size: number;
  chunks: MovingChunk[];
}
