import { type Bytes, concatBytes, utf8 } from "./encoding";
import { MOST_TRANSFER_BYTES, type SealedChunk } from "./types";

const LENGTH_BYTES = 4;

/** Each chunk: id length (1 byte), id, content length (4 bytes), content. */
export function encodeChunks(chunks: SealedChunk[]): Bytes {
  const parts: Uint8Array[] = [];
  for (const { id, data } of chunks) {
    const name = utf8(id);
    if (name.length === 0 || name.length > 255 || name.length !== id.length)
      throw new Error("Invalid chunk id.");
    const length = new Uint8Array(LENGTH_BYTES);
    new DataView(length.buffer).setUint32(0, data.length);
    parts.push(new Uint8Array([name.length]), name, length, data);
  }
  return concatBytes(...parts);
}

/** Throws when the bytes are not a whole number of chunks. */
export function decodeChunks(bytes: Uint8Array): SealedChunk[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: SealedChunk[] = [];
  let offset = 0;
  const take = (length: number): number => {
    const start = offset;
    offset += length;
    if (offset > bytes.length) throw new Error("Incomplete chunks.");
    return start;
  };
  while (offset < bytes.length) {
    const idLength = view.getUint8(take(1));
    const idStart = take(idLength);
    const id = String.fromCharCode(...bytes.subarray(idStart, offset));
    const length = view.getUint32(take(LENGTH_BYTES));
    const start = take(length);
    chunks.push({ id, data: bytes.slice(start, offset) });
  }
  return chunks;
}

/** Splits an upload so that each request, framing included, fits the limit. */
export function splitUpload(chunks: SealedChunk[]): SealedChunk[][] {
  const requests: SealedChunk[][] = [];
  let bytes = Infinity;
  for (const chunk of chunks) {
    const size = 1 + chunk.id.length + LENGTH_BYTES + chunk.data.length;
    if (bytes + size > MOST_TRANSFER_BYTES) {
      requests.push([]);
      bytes = 0;
    }
    requests.at(-1)!.push(chunk);
    bytes += size;
  }
  return requests;
}
