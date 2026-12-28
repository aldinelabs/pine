import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { copyFile, lstat, open, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CHUNK_BYTES,
  MOST_TRANSFER_BYTES,
  type AccountCipher,
  type SealedChunk,
  type SyncService,
} from "@pine/account-sync";
import { errorCode, READ_FLAGS } from "./files";
import { batchesOf, forEachLimited } from "./pool";
import { readFully } from "./scan";

const TRANSFERS = 3;
const FILE_TASKS = 8;
const MOST_ASKED_CHUNKS = 1_000;
/** Leaves room for what sealing adds. */
const BATCH_BYTES = MOST_TRANSFER_BYTES - 2 * 1024 * 1024;
const MOST_BATCH_CHUNKS = 256;

export interface Uploadable {
  path: string;
  absolute: string;
  size: number;
  chunks: string[];
}

export interface Wanted {
  path: string;
  hash: string;
  size: number;
  chunks: string[];
}

export interface TransferOptions {
  workspaceId: string;
  service: SyncService;
  cipher: AccountCipher;
  staging: string;
  /** Files on this device that may already hold the content. */
  localCopies(hash: string): readonly string[];
  onBytes(bytes: number): void;
  assertOpen(): void;
}

/** Bytes a chunk takes in a request: id length, id, length, content. */
function framedBytes(chunk: SealedChunk): number {
  return 5 + chunk.id.length + chunk.data.byteLength;
}

function chunkSize(size: number, index: number): number {
  return Math.min(CHUNK_BYTES, size - index * CHUNK_BYTES);
}

export class Transfer {
  constructor(private readonly options: TransferOptions) {}

  /**
   * Sends the chunks the service does not have. Returns the files that changed
   * since they were scanned; the rest is ready to be committed.
   */
  async upload(
    files: readonly Uploadable[],
    known?: readonly string[],
  ): Promise<Set<string>> {
    const { service, cipher, workspaceId, assertOpen } = this.options;
    const places = new Map<string, { file: Uploadable; index: number }>();
    for (const file of files)
      file.chunks.forEach((id, index) => places.set(id, { file, index }));
    const missing: string[] = [];
    if (known) missing.push(...known.filter((id) => places.has(id)));
    else
      for (const ids of batchesOf([...places.keys()], MOST_ASKED_CHUNKS)) {
        const wanted = new Set(await service.missingChunks(workspaceId, ids));
        missing.push(...ids.filter((id) => wanted.has(id)));
      }

    const changed = new Set<string>();
    const batches = groupBySize(missing, (id) => {
      const { file, index } = places.get(id)!;
      return chunkSize(file.size, index);
    });
    await forEachLimited(batches, TRANSFERS, async (ids) => {
      assertOpen();
      let chunks: SealedChunk[] = [];
      let bytes = 0;
      const send = async () => {
        if (chunks.length === 0) return;
        const sending = chunks;
        chunks = [];
        bytes = 0;
        await service.uploadChunks(workspaceId, sending);
      };
      for (const id of ids) {
        const { file, index } = places.get(id)!;
        if (changed.has(file.path)) continue;
        const content = await readPiece(file, index);
        if (!content || (await cipher.chunkId(workspaceId, content)) !== id) {
          changed.add(file.path);
          continue;
        }
        const chunk = {
          id,
          data: await cipher.sealChunk(workspaceId, id, content),
        };
        if (bytes + framedBytes(chunk) > MOST_TRANSFER_BYTES) await send();
        chunks.push(chunk);
        bytes += framedBytes(chunk);
        this.options.onBytes(content.byteLength);
      }
      await send();
    });
    // Files that share a chunk with a changed one were not sent either.
    if (changed.size > 0) {
      const lost = new Set(
        missing.filter((id) => changed.has(places.get(id)!.file.path)),
      );
      for (const file of files)
        if (file.chunks.some((id) => lost.has(id))) changed.add(file.path);
    }
    return changed;
  }

  /**
   * Brings files into Pine's own folder and hands each one over once it is
   * complete and correct. Parts of large files survive an interruption.
   */
  async download<T extends Wanted>(
    items: Iterable<T>,
    onReady: (item: T, staged: string) => Promise<void>,
    onDamaged: (item: T) => void,
  ): Promise<void> {
    const { assertOpen, staging } = this.options;
    interface Part {
      item: T;
      staged: string;
      index: number;
      id: string;
      progress: { left: number; isDamaged: boolean };
    }
    const parts: Part[] = [];
    await forEachLimited(items, FILE_TASKS, async (item) => {
      assertOpen();
      const staged = path.join(staging, stagedName(item));
      if (await this.reuseLocal(item, staged)) {
        this.options.onBytes(item.size);
        await onReady(item, staged);
        return;
      }
      if (item.chunks.length !== Math.ceil(item.size / CHUNK_BYTES))
        return onDamaged(item);
      const present =
        item.chunks.length > 1
          ? await this.presentParts(item, staged)
          : new Set<number>();
      const progress = {
        left: item.chunks.length - present.size,
        isDamaged: false,
      };
      if (progress.left === 0) {
        await this.finish(item, staged, onReady, onDamaged);
        return;
      }
      item.chunks.forEach((id, index) => {
        if (present.has(index))
          this.options.onBytes(chunkSize(item.size, index));
        else parts.push({ item, staged, index, id, progress });
      });
    });

    const batches = groupBySize(parts, (part) =>
      chunkSize(part.item.size, part.index),
    );
    await forEachLimited(batches, TRANSFERS, async (batch) => {
      assertOpen();
      const contents = await this.fetch(batch.map((part) => part.id));
      await forEachLimited(batch, FILE_TASKS, async (part) => {
        assertOpen();
        const { item, staged, index, progress } = part;
        const content = contents.get(part.id);
        if (content?.byteLength !== chunkSize(item.size, index)) {
          if (!progress.isDamaged) onDamaged(item);
          progress.isDamaged = true;
          return;
        }
        this.options.onBytes(content.byteLength);
        if (item.chunks.length === 1) {
          if (hashOf(content) !== item.hash) return onDamaged(item);
          await rm(staged, { force: true });
          await writeFile(staged, content, { flag: "wx" });
          return onReady(item, staged);
        }
        await writePiece(staged, index * CHUNK_BYTES, content);
        progress.left--;
        if (progress.left === 0 && !progress.isDamaged)
          await this.finish(item, staged, onReady, onDamaged);
      });
    });
  }

  /** The content of a small file, or undefined when it is gone. */
  async readSmall(item: Wanted): Promise<Buffer | undefined> {
    let result: Buffer | undefined;
    await this.download(
      [item],
      async (_, staged) => {
        const handle = await open(staged, READ_FLAGS);
        try {
          result = await readFully(handle, 0, item.size);
        } finally {
          await handle.close();
        }
        await rm(staged, { force: true });
      },
      () => {},
    );
    return result;
  }

  private async fetch(ids: string[]): Promise<Map<string, Uint8Array>> {
    const { service, cipher, workspaceId } = this.options;
    const contents = new Map<string, Uint8Array>();
    let left = [...new Set(ids)];
    while (left.length > 0) {
      const chunks = await service.downloadChunks(workspaceId, left);
      const asked = new Set(left);
      let received = 0;
      for (const chunk of chunks) {
        if (!asked.delete(chunk.id)) continue;
        received++;
        const content = await cipher
          .unsealChunk(workspaceId, chunk.id, chunk.data)
          .catch(() => undefined);
        if (content) contents.set(chunk.id, content);
      }
      // The service no longer has the rest.
      if (received === 0) break;
      left = [...asked];
    }
    return contents;
  }

  /** Renamed and copied files need no download. */
  private async reuseLocal(item: Wanted, staged: string): Promise<boolean> {
    if (item.size === 0) {
      if (item.hash !== hashOf(new Uint8Array())) return false;
      await rm(staged, { force: true });
      await writeFile(staged, "", { flag: "wx" });
      return true;
    }
    for (const source of this.options.localCopies(item.hash)) {
      const attempt = `${staged}.copy`;
      try {
        await rm(attempt, { force: true });
        const stats = await lstat(source);
        if (!stats.isFile() || stats.size !== item.size) continue;
        await copyFile(source, attempt);
        if ((await hashFile(attempt)) !== item.hash) continue;
        await rm(staged, { force: true });
        await rename(attempt, staged);
        return true;
      } catch (error) {
        if (!errorCode(error) || errorCode(error) === "ENOSPC") throw error;
      } finally {
        await rm(attempt, { force: true });
      }
    }
    return false;
  }

  private async presentParts(
    item: Wanted,
    staged: string,
  ): Promise<Set<number>> {
    const present = new Set<number>();
    const handle = await open(staged, READ_FLAGS).catch(() => undefined);
    if (!handle) return present;
    try {
      const { size } = await handle.stat();
      for (const [index, id] of item.chunks.entries()) {
        const position = index * CHUNK_BYTES;
        const length = chunkSize(item.size, index);
        if (position + length > size) continue;
        const content = await readFully(handle, position, length);
        if (
          content &&
          (await this.options.cipher.chunkId(
            this.options.workspaceId,
            content,
          )) === id
        )
          present.add(index);
      }
    } finally {
      await handle.close();
    }
    return present;
  }

  private async finish<T extends Wanted>(
    item: T,
    staged: string,
    onReady: (item: T, staged: string) => Promise<void>,
    onDamaged: (item: T) => void,
  ): Promise<void> {
    const { size } = await lstat(staged);
    if (size !== item.size || (await hashFile(staged)) !== item.hash) {
      await rm(staged, { force: true });
      onDamaged(item);
      return;
    }
    await onReady(item, staged);
  }
}

function groupBySize<T>(
  items: readonly T[],
  sizeOf: (item: T) => number,
): T[][] {
  const groups: T[][] = [];
  let group: T[] = [];
  let bytes = 0;
  for (const item of items) {
    const size = sizeOf(item);
    if (
      group.length > 0 &&
      (bytes + size > BATCH_BYTES || group.length >= MOST_BATCH_CHUNKS)
    ) {
      groups.push(group);
      group = [];
      bytes = 0;
    }
    group.push(item);
    bytes += size;
  }
  if (group.length > 0) groups.push(group);
  return groups;
}

function hashOf(content: Uint8Array): string {
  return createHash("sha256").update(content).digest("base64url");
}

/** The same for the same version of a file, so its parts are found again. */
function stagedName(item: Wanted): string {
  return hashOf(Buffer.from(`${item.hash}\0${item.path}`));
}

async function hashFile(absolute: string): Promise<string> {
  const hash = createHash("sha256");
  const handle = await open(absolute, READ_FLAGS);
  try {
    const buffer = Buffer.allocUnsafe(CHUNK_BYTES);
    for (;;) {
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, null);
      if (bytesRead === 0) break;
      hash.update(buffer.subarray(0, bytesRead));
    }
  } finally {
    await handle.close();
  }
  return hash.digest("base64url");
}

async function readPiece(
  file: Uploadable,
  index: number,
): Promise<Buffer | undefined> {
  try {
    const handle = await open(file.absolute, READ_FLAGS);
    try {
      return await readFully(
        handle,
        index * CHUNK_BYTES,
        chunkSize(file.size, index),
      );
    } finally {
      await handle.close();
    }
  } catch (error) {
    if (errorCode(error)) return undefined;
    throw error;
  }
}

async function writePiece(
  absolute: string,
  position: number,
  content: Uint8Array,
): Promise<void> {
  const handle = await open(absolute, constants.O_RDWR | constants.O_CREAT);
  try {
    let written = 0;
    while (written < content.byteLength) {
      const { bytesWritten } = await handle.write(
        content,
        written,
        content.byteLength - written,
        position + written,
      );
      written += bytesWritten;
    }
  } finally {
    await handle.close();
  }
}
