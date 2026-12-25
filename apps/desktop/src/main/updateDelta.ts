import { createHash, type Hash } from "node:crypto";
import {
  chmodSync,
  closeSync,
  constants as fsConstants,
  copyFileSync,
  fstatSync,
  mkdirSync,
  openSync,
  readSync,
  rmSync,
  symlinkSync,
  writeSync,
} from "node:fs";
import path from "node:path";
import {
  constants as zlibConstants,
  crc32,
  deflateRawSync,
  zstdDecompressSync,
} from "node:zlib";

/*
 * The delta package: everything needed to build one version of Pine from the
 * files of another that is already installed. `scripts/create-delta.mjs`
 * writes it; this module reads it, both in Pine and in the release workflow,
 * so it imports nothing but Node and uses only syntax Node can strip.
 *
 * Layout: MAGIC, the header's compressed and raw length (uint32 LE each), the
 * header (zstd-compressed JSON), then the payload the segments point into.
 * Each segment is one zstd frame. With a `base`, that range of an installed
 * file is its dictionary; small ranges keep memory far below the size of
 * app.asar.
 */
export const DELTA_FORMAT = 1;
export const DELTA_MAGIC = Buffer.from("PINEDLT1", "latin1");
/** Bytes of a file per segment, and of its base on either side of it. */
export const DELTA_SEGMENT_BYTES = 32 * 1024 * 1024;
export const DELTA_MARGIN_BYTES = 32 * 1024 * 1024;
/** Enough for a segment and the whole of its base. */
export const DELTA_WINDOW_LOG = 28;

const MAX_HEADER_BYTES = 64 * 1024 * 1024;
const COPY_CHUNK_BYTES = 8 * 1024 * 1024;

export interface DeltaSegment {
  base?: { length: number; offset: number; path: string };
  length: number;
  /** Where the frame starts in the payload. */
  offset: number;
  /** Bytes it restores. */
  size: number;
}

export type DeltaEntry =
  | { mode: number; path: string; type: "directory" }
  | { path: string; target: string; type: "link" }
  | {
      /** An installed file with the same content, used as it is. */
      copy?: string;
      mode: number;
      path: string;
      segments?: DeltaSegment[];
      sha256: string;
      size: number;
      type: "file";
    };

export interface DeltaHeader {
  entries: DeltaEntry[];
  format: typeof DELTA_FORMAT;
  from: string;
  /** What the entries build: a macOS app folder or a Squirrel package. */
  layout: "app" | "nupkg";
  /** Total bytes of the files it builds. */
  size: number;
  to: string;
}

export interface ApplyDeltaRequest {
  /** The installed Pine.app, or the folder with Pine.exe. */
  baseDirectory: string;
  deltaPath: string;
  /** The folder or package to create; whatever is there is replaced. */
  output: string;
}

function readExactly(
  descriptor: number,
  position: number,
  target: Buffer,
): Buffer {
  let read = 0;
  while (read < target.byteLength) {
    const bytes = readSync(
      descriptor,
      target,
      read,
      target.byteLength - read,
      position + read,
    );
    if (bytes === 0) throw new Error("The update patch or its base is short");
    read += bytes;
  }
  return target;
}

function writeFully(descriptor: number, data: Uint8Array): void {
  let written = 0;
  while (written < data.byteLength)
    written += writeSync(descriptor, data, written);
}

/** Relative, with forward slashes, and never leaving its root. */
function isInside(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    !/[\\\0]/.test(value) &&
    !/^[a-z]:/i.test(value) &&
    value
      .split("/")
      .every((part) => part !== "" && part !== ".." && part !== ".")
  );
}

function isCount(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

function isSegment(value: DeltaSegment): boolean {
  return (
    isCount(value.length) &&
    isCount(value.offset) &&
    isCount(value.size) &&
    value.size <= DELTA_SEGMENT_BYTES &&
    (value.base === undefined ||
      (isInside(value.base.path) &&
        isCount(value.base.offset) &&
        isCount(value.base.length) &&
        value.base.length <= DELTA_SEGMENT_BYTES + 2 * DELTA_MARGIN_BYTES))
  );
}

function isEntry(entry: DeltaEntry): boolean {
  if (!isInside(entry.path)) return false;
  if (entry.type === "directory") return isCount(entry.mode);
  if (entry.type === "link")
    return (
      typeof entry.target === "string" &&
      !path.posix.isAbsolute(entry.target) &&
      !path.posix
        .join(path.posix.dirname(entry.path), entry.target)
        .startsWith("..")
    );
  return (
    entry.type === "file" &&
    isCount(entry.mode) &&
    isCount(entry.size) &&
    /^[a-f0-9]{64}$/.test(entry.sha256) &&
    (entry.copy === undefined
      ? Array.isArray(entry.segments) && entry.segments.every(isSegment)
      : isInside(entry.copy))
  );
}

export function readDeltaHeader(descriptor: number): {
  header: DeltaHeader;
  payloadOffset: number;
} {
  const prefix = readExactly(
    descriptor,
    0,
    Buffer.alloc(DELTA_MAGIC.byteLength + 8),
  );
  if (!prefix.subarray(0, DELTA_MAGIC.byteLength).equals(DELTA_MAGIC))
    throw new Error("Not an update patch");
  const compressedLength = prefix.readUInt32LE(DELTA_MAGIC.byteLength);
  const length = prefix.readUInt32LE(DELTA_MAGIC.byteLength + 4);
  if (compressedLength > MAX_HEADER_BYTES || length > MAX_HEADER_BYTES)
    throw new Error("The update patch header is too large");
  const header = JSON.parse(
    zstdDecompressSync(
      readExactly(
        descriptor,
        prefix.byteLength,
        Buffer.allocUnsafeSlow(compressedLength),
      ),
      { maxOutputLength: length },
    ).toString("utf8"),
  ) as DeltaHeader;
  if (
    header.format !== DELTA_FORMAT ||
    !["app", "nupkg"].includes(header.layout) ||
    !isCount(header.size) ||
    !Array.isArray(header.entries) ||
    !header.entries.every(isEntry)
  )
    throw new Error("Unsupported update patch");
  return { header, payloadOffset: prefix.byteLength + compressedLength };
}

/** Builds the new version from the installed one, checking every file. */
export function applyDelta(request: ApplyDeltaRequest): DeltaHeader {
  const patch = openSync(request.deltaPath, "r");
  try {
    const { header, payloadOffset } = readDeltaHeader(patch);
    const fromBase = (file: string): string =>
      path.join(request.baseDirectory, ...file.split("/"));
    rmSync(request.output, { force: true, recursive: true });
    const sink =
      header.layout === "app"
        ? new DirectorySink(request.output)
        : new PackageSink(request.output);
    // One buffer for every base range, so memory stays flat.
    const dictionary = Buffer.allocUnsafeSlow(
      DELTA_SEGMENT_BYTES + 2 * DELTA_MARGIN_BYTES,
    );
    const restore = function* (
      segments: readonly DeltaSegment[],
    ): Generator<Buffer> {
      let base: { descriptor: number; path: string } | undefined;
      try {
        for (const segment of segments) {
          if (segment.base && segment.base.path !== base?.path) {
            if (base) closeSync(base.descriptor);
            base = undefined;
            base = {
              descriptor: openSync(fromBase(segment.base.path), "r"),
              path: segment.base.path,
            };
          }
          const frame = readExactly(
            patch,
            payloadOffset + segment.offset,
            Buffer.allocUnsafeSlow(segment.length),
          );
          yield zstdDecompressSync(frame, {
            ...(segment.base && base
              ? {
                  dictionary: readExactly(
                    base.descriptor,
                    segment.base.offset,
                    dictionary.subarray(0, segment.base.length),
                  ),
                }
              : {}),
            maxOutputLength: Math.max(1, segment.size),
            params: { [zlibConstants.ZSTD_d_windowLogMax]: DELTA_WINDOW_LOG },
          });
        }
      } finally {
        if (base) closeSync(base.descriptor);
      }
    };
    try {
      for (const entry of header.entries) {
        if (entry.type !== "file") {
          sink.addSpecial(entry);
          continue;
        }
        const hash = createHash("sha256");
        const size =
          entry.copy === undefined
            ? sink.addFile(entry, restore(entry.segments ?? []), hash)
            : sink.addCopy(entry, fromBase(entry.copy), hash);
        if (size !== entry.size || hash.digest("hex") !== entry.sha256)
          throw new Error(`The update patch does not fit: ${entry.path}`);
      }
      sink.finish();
    } catch (error) {
      sink.discard();
      throw error;
    }
    return header;
  } finally {
    closeSync(patch);
  }
}

function* readChunks(file: string): Generator<Buffer> {
  const descriptor = openSync(file, "r");
  try {
    const { size } = fstatSync(descriptor);
    const buffer = Buffer.allocUnsafeSlow(Math.min(size, COPY_CHUNK_BYTES));
    for (let offset = 0; offset < size; offset += buffer.byteLength)
      yield readExactly(
        descriptor,
        offset,
        buffer.subarray(0, Math.min(buffer.byteLength, size - offset)),
      );
  } finally {
    closeSync(descriptor);
  }
}

type FileEntry = Extract<DeltaEntry, { type: "file" }>;

interface Sink {
  /** An installed file, unchanged. Returns its size. */
  addCopy(entry: FileEntry, source: string, hash: Hash): number;
  addFile(entry: FileEntry, chunks: Iterable<Buffer>, hash: Hash): number;
  addSpecial(entry: Exclude<DeltaEntry, FileEntry>): void;
  discard(): void;
  finish(): void;
}

/** Builds Pine.app. */
class DirectorySink implements Sink {
  private readonly directories: { mode: number; path: string }[] = [];
  private readonly root: string;

  constructor(root: string) {
    this.root = root;
    mkdirSync(root, { recursive: true });
  }

  private resolve(file: string): string {
    return path.join(this.root, ...file.split("/"));
  }

  addSpecial(entry: Exclude<DeltaEntry, FileEntry>): void {
    const target = this.resolve(entry.path);
    if (entry.type === "link") {
      symlinkSync(entry.target, target);
      return;
    }
    mkdirSync(target);
    this.directories.push({ mode: entry.mode, path: target });
  }

  addCopy(entry: FileEntry, source: string, hash: Hash): number {
    const target = this.resolve(entry.path);
    // APFS clones share their blocks, so this costs neither time nor space.
    copyFileSync(
      source,
      target,
      fsConstants.COPYFILE_EXCL | fsConstants.COPYFILE_FICLONE,
    );
    chmodSync(target, entry.mode);
    let size = 0;
    for (const chunk of readChunks(target)) {
      hash.update(chunk);
      size += chunk.byteLength;
    }
    return size;
  }

  addFile(entry: FileEntry, chunks: Iterable<Buffer>, hash: Hash): number {
    const target = this.resolve(entry.path);
    const descriptor = openSync(target, "wx", 0o600);
    let size = 0;
    try {
      for (const chunk of chunks) {
        hash.update(chunk);
        writeFully(descriptor, chunk);
        size += chunk.byteLength;
      }
    } finally {
      closeSync(descriptor);
    }
    chmodSync(target, entry.mode);
    return size;
  }

  finish(): void {
    // Last, and deepest first: a read-only folder takes no more files.
    for (const directory of this.directories.reverse())
      chmodSync(directory.path, directory.mode);
  }

  discard(): void {
    rmSync(this.root, { force: true, recursive: true });
  }
}

/** 1980-01-01, the earliest date a ZIP file can hold. */
const ZIP_DATE = 0x21;
const ZIP_LIMIT = 0xffffffff;

/**
 * Builds the .nupkg Squirrel installs: a ZIP file with the same entries as the
 * released one. Compressed lightly, as Squirrel keeps it on disk.
 */
class PackageSink implements Sink {
  private readonly descriptor: number;
  private readonly directory: Buffer[] = [];
  private offset = 0;
  private readonly output: string;

  constructor(output: string) {
    this.output = output;
    mkdirSync(path.dirname(output), { recursive: true });
    this.descriptor = openSync(output, "wx", 0o600);
  }

  addSpecial(): void {
    throw new Error("A Windows update patch holds only files");
  }

  addCopy(entry: FileEntry, source: string, hash: Hash): number {
    return this.addFile(entry, readChunks(source), hash);
  }

  addFile(entry: FileEntry, chunks: Iterable<Buffer>, hash: Hash): number {
    const name = Buffer.from(entry.path, "utf8");
    const start = this.offset;
    // Written again once the sizes and the checksum are known.
    this.write(this.localHeader(name, 0, 0, 0));
    let checksum = 0;
    let size = 0;
    let compressed = 0;
    const deflated = (chunk: Buffer, last: boolean): void => {
      // A sync flush ends on a byte, so the parts join into one stream.
      const part = deflateRawSync(chunk, {
        finishFlush: last ? zlibConstants.Z_FINISH : zlibConstants.Z_SYNC_FLUSH,
        level: 1,
      });
      this.write(part);
      compressed += part.byteLength;
    };
    for (const chunk of chunks) {
      hash.update(chunk);
      checksum = crc32(chunk, checksum);
      size += chunk.byteLength;
      deflated(chunk, false);
    }
    deflated(Buffer.alloc(0), true);
    if (size > ZIP_LIMIT || this.offset > ZIP_LIMIT)
      throw new Error("The Windows update package is too large");
    const header = this.localHeader(name, checksum, compressed, size);
    writeSync(this.descriptor, header, 0, header.byteLength, start);

    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50, 0);
    record.writeUInt16LE(20, 4);
    header.copy(record, 6, 4, 28);
    record.writeUInt32LE(start, 42);
    this.directory.push(record, name);
    return size;
  }

  private localHeader(
    name: Buffer,
    checksum: number,
    compressed: number,
    size: number,
  ): Buffer {
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    // UTF-8 names.
    header.writeUInt16LE(0x0800, 6);
    header.writeUInt16LE(8, 8);
    header.writeUInt16LE(ZIP_DATE, 12);
    header.writeUInt32LE(checksum, 14);
    header.writeUInt32LE(compressed, 18);
    header.writeUInt32LE(size, 22);
    header.writeUInt16LE(name.byteLength, 26);
    return Buffer.concat([header, name]);
  }

  /** Always at the end: positioned writes elsewhere do not move it. */
  private write(data: Buffer): void {
    let written = 0;
    while (written < data.byteLength)
      written += writeSync(
        this.descriptor,
        data,
        written,
        data.byteLength - written,
        this.offset + written,
      );
    this.offset += data.byteLength;
  }

  finish(): void {
    const start = this.offset;
    const records = Buffer.concat(this.directory);
    const count = this.directory.length / 2;
    if (count > 0xffff)
      throw new Error("The Windows update has too many files");
    this.write(records);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(count, 8);
    end.writeUInt16LE(count, 10);
    end.writeUInt32LE(records.byteLength, 12);
    end.writeUInt32LE(start, 16);
    this.write(end);
    closeSync(this.descriptor);
  }

  discard(): void {
    try {
      closeSync(this.descriptor);
    } catch {
      // Already closed.
    }
    rmSync(this.output, { force: true });
  }
}
