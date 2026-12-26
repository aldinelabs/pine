import { createHash } from "node:crypto";
import {
  closeSync,
  createReadStream,
  createWriteStream,
  lstatSync,
  openSync,
  readdirSync,
  readlinkSync,
  readSync,
} from "node:fs";
import path from "node:path";
import { once } from "node:events";
import { zstdCompressSync } from "node:zlib";
import {
  DELTA_FORMAT,
  DELTA_MAGIC,
  DELTA_MARGIN_BYTES,
  DELTA_SEGMENT_BYTES,
  type DeltaEntry,
  type DeltaHeader,
  type DeltaSegment,
} from "../main/updateDelta.ts";

/** A file of an unpacked version: its path in the version, and on disk. */
export interface SourceFile {
  file: string;
  path: string;
}

export type TargetEntry =
  | Exclude<DeltaEntry, { type: "file" }>
  | (SourceFile & {
      /** The installed file it most likely grew out of. */
      basePath: string;
      mode: number;
      type: "file";
    });

/** One zstd frame of `data`, with `dictionary` as raw content before it. */
export type CompressSegment = (
  data: Buffer,
  dictionary?: Buffer,
) => Promise<Buffer>;

const PARALLEL_SEGMENTS = 4;
/** A frame above this fraction of its segment suggests the wrong base range. */
const POOR_MATCH = 20;
/** Below this fraction, another base range could hardly save anything. */
const GOOD_MATCH = 1000;

export async function sha256Of(file: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file) as AsyncIterable<Buffer>)
    hash.update(chunk);
  return hash.digest("hex");
}

function readRange(file: string, offset: number, length: number): Buffer {
  const descriptor = openSync(file, "r");
  try {
    const data = Buffer.allocUnsafeSlow(length);
    let read = 0;
    while (read < length) {
      const bytes = readSync(
        descriptor,
        data,
        read,
        length - read,
        offset + read,
      );
      if (bytes === 0) throw new Error(`${file} ended early`);
      read += bytes;
    }
    return data;
  } finally {
    closeSync(descriptor);
  }
}

/** Everything below `root`, folders before what they hold. */
export function readTree(root: string): TargetEntry[] {
  const entries: TargetEntry[] = [];
  const walk = (folder: string, parent: string): void => {
    for (const name of readdirSync(folder).sort()) {
      const file = path.join(folder, name);
      const relative = `${parent}${name}`;
      const stats = lstatSync(file);
      const mode = stats.mode & 0o777;
      if (stats.isSymbolicLink()) {
        entries.push({
          path: relative,
          target: readlinkSync(file),
          type: "link",
        });
      } else if (stats.isDirectory()) {
        entries.push({ mode, path: relative, type: "directory" });
        walk(file, `${relative}/`);
      } else {
        entries.push({
          basePath: relative,
          file,
          mode,
          path: relative,
          type: "file",
        });
      }
    }
  };
  walk(root, "");
  return entries;
}

/** Where Squirrel puts a package entry in the app's folder, if it does. */
export function installedPathOf(entry: string): string | undefined {
  const match = /^lib\/[^/]+\/(.+)$/.exec(entry);
  if (!match) return undefined;
  const installed = match[1].split("/").map(decodeURIComponent).join("/");
  // Squirrel renames these launchers and keeps them outside that folder.
  return installed.includes("_ExecutionStub.exe") ? undefined : installed;
}

async function mapInParallel<Item, Result>(
  items: readonly Item[],
  run: (item: Item) => Promise<Result>,
): Promise<Result[]> {
  const results: Result[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: PARALLEL_SEGMENTS }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await run(items[index]);
      }
    }),
  );
  return results;
}

/**
 * Places in the old file a segment may have come from: the same offset, the
 * same distance from the end, and the same share of the file.
 */
function baseRanges(
  offset: number,
  size: number,
  newSize: number,
  oldSize: number,
): { length: number; offset: number }[] {
  const ranges = new Map<number, { length: number; offset: number }>();
  for (const origin of [
    offset,
    offset + oldSize - newSize,
    Math.round((offset / newSize) * oldSize),
  ]) {
    const start = Math.max(0, Math.min(origin, oldSize) - DELTA_MARGIN_BYTES);
    const end = Math.min(oldSize, origin + size + DELTA_MARGIN_BYTES);
    if (end > start) ranges.set(start, { length: end - start, offset: start });
  }
  return [...ranges.values()];
}

/** Overlapping ranges that cover the whole old file. */
function everyBaseRange(oldSize: number): { length: number; offset: number }[] {
  const ranges: { length: number; offset: number }[] = [];
  for (let offset = 0; offset < oldSize; offset += DELTA_SEGMENT_BYTES)
    ranges.push({
      length: Math.min(
        DELTA_SEGMENT_BYTES + 2 * DELTA_MARGIN_BYTES,
        oldSize - offset,
      ),
      offset,
    });
  return ranges;
}

export interface CreateDeltaOptions {
  /** The installed files of the older version. */
  base: readonly SourceFile[];
  compress: CompressSegment;
  from: string;
  layout: DeltaHeader["layout"];
  output: string;
  target: readonly TargetEntry[];
  to: string;
}

/** Writes the patch that turns `base` into `target`; see updateDelta.ts. */
export async function createDelta(
  options: CreateDeltaOptions,
): Promise<DeltaHeader> {
  const baseByPath = new Map(options.base.map((item) => [item.path, item]));
  const baseByHash = new Map<string, string>();
  const baseHashes = new Map<string, string>();
  for (const item of options.base) {
    const sha256 = await sha256Of(item.file);
    baseHashes.set(item.path, sha256);
    baseByHash.set(sha256, item.path);
  }

  const entries: DeltaEntry[] = [];
  const payload: Buffer[] = [];
  let payloadBytes = 0;
  let totalSize = 0;
  for (const entry of options.target) {
    if (entry.type !== "file") {
      entries.push(entry);
      continue;
    }
    const { size } = lstatSync(entry.file);
    const sha256 = await sha256Of(entry.file);
    totalSize += size;
    const described = {
      mode: entry.mode,
      path: entry.path,
      sha256,
      size,
      type: "file",
    } as const;
    const copy =
      baseHashes.get(entry.basePath) === sha256
        ? entry.basePath
        : baseByHash.get(sha256);
    if (copy !== undefined) {
      entries.push({ ...described, copy });
      continue;
    }
    const base = baseByPath.get(entry.basePath);
    const baseSize = base ? lstatSync(base.file).size : 0;
    const offsets: number[] = [];
    for (let offset = 0; offset < size; offset += DELTA_SEGMENT_BYTES)
      offsets.push(offset);
    const frames = await mapInParallel(offsets, async (offset) => {
      const length = Math.min(DELTA_SEGMENT_BYTES, size - offset);
      const data = readRange(entry.file, offset, length);
      const found: {
        best?: { frame: Buffer; range?: { length: number; offset: number } };
      } = {};
      const isAbove = (share: number): boolean =>
        !found.best || found.best.frame.byteLength > length / share;
      const offer = (
        frame: Buffer,
        range?: { length: number; offset: number },
      ): void => {
        if (!found.best || frame.byteLength < found.best.frame.byteLength)
          found.best = { frame, range };
      };
      if (base) {
        const consider = async (
          ranges: readonly { length: number; offset: number }[],
        ): Promise<void> => {
          for (const range of ranges) {
            if (!isAbove(GOOD_MATCH)) return;
            offer(
              await options.compress(
                data,
                readRange(base.file, range.offset, range.length),
              ),
              range,
            );
          }
        };
        await consider(baseRanges(offset, length, size, baseSize));
        // Much was added or removed before it: look through the whole file.
        if (isAbove(POOR_MATCH)) await consider(everyBaseRange(baseSize));
      }
      // A file that is new, or has little in common with the old one.
      if (isAbove(POOR_MATCH)) offer(await options.compress(data));
      if (!found.best) throw new Error(`Nothing compressed ${entry.path}`);
      return { ...found.best, size: length };
    });
    const segments = frames.map(({ frame, range, size: length }) => {
      const segment: DeltaSegment = {
        ...(range && base ? { base: { ...range, path: base.path } } : {}),
        length: frame.byteLength,
        offset: payloadBytes,
        size: length,
      };
      payload.push(frame);
      payloadBytes += frame.byteLength;
      return segment;
    });
    entries.push({ ...described, segments });
  }

  const header: DeltaHeader = {
    entries,
    format: DELTA_FORMAT,
    from: options.from,
    layout: options.layout,
    size: totalSize,
    to: options.to,
  };
  const raw = Buffer.from(JSON.stringify(header), "utf8");
  const compressed = zstdCompressSync(raw);
  const lengths = Buffer.alloc(8);
  lengths.writeUInt32LE(compressed.byteLength, 0);
  lengths.writeUInt32LE(raw.byteLength, 4);
  const output = createWriteStream(options.output);
  for (const part of [DELTA_MAGIC, lengths, compressed, ...payload])
    if (!output.write(part)) await once(output, "drain");
  output.end();
  await once(output, "finish");
  return header;
}
