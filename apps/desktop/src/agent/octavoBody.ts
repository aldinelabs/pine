import { createHash, randomBytes } from "node:crypto";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import type { Fetch } from "@pine/tessera-client";

const compress = promisify(gzip);
/** What a new connection sends at once anyway, so sending less saves no wait. */
const MIN_BYTES = 14_000;
/** Octavo keeps no larger request to build on. */
const MAX_KEPT_BYTES = 8_000_000;
/** All conversations together; the ones used longest ago go first. */
const MAX_REMEMBERED_BYTES = 48_000_000;
/** Octavo may forget a little before Pine's clock says so. */
const MARGIN_MS = 5_000;

interface SentBody {
  id: string;
  key: string;
  bytes: Buffer;
  until: number;
}

/** The last request of each conversation that Octavo said it still has. */
export class SentBodies {
  private readonly bodies = new Map<string, SentBody>();

  find(conversation: string): SentBody | undefined {
    const body = this.bodies.get(conversation);
    if (body && body.until > Date.now()) return body;
    this.bodies.delete(conversation);
    return undefined;
  }

  remember(conversation: string, body: SentBody): void {
    this.bodies.delete(conversation);
    this.bodies.set(conversation, body);
    let size = 0;
    for (const { bytes } of this.bodies.values()) size += bytes.byteLength;
    for (const [oldest, { bytes }] of this.bodies) {
      if (size <= MAX_REMEMBERED_BYTES) break;
      this.bodies.delete(oldest);
      size -= bytes.byteLength;
    }
  }

  forget(conversation: string): void {
    this.bodies.delete(conversation);
  }
}

/** How many bytes both begin and end with, without counting any twice. */
function shared(before: Buffer, next: Buffer): { start: number; end: number } {
  const most = Math.min(before.byteLength, next.byteLength);
  let start = 0;
  while (start < most && before[start] === next[start]) start += 1;
  let end = 0;
  while (
    end < most - start &&
    before[before.byteLength - 1 - end] === next[next.byteLength - 1 - end]
  )
    end += 1;
  return { start, end };
}

/**
 * Sends large requests to Octavo in as few bytes as it takes. A conversation
 * goes out whole each time though only its end is new, which from far away
 * takes longer than the model needs to read it. So it is gzipped, and where
 * Octavo still has the request before, only the difference is sent.
 */
export function slimFetch(
  fetch: Fetch,
  conversation?: { id: string; sent: SentBodies },
): Fetch {
  return async (url, init) => {
    if (typeof init?.body !== "string") return fetch(url, init);
    const bytes = Buffer.from(init.body);
    if (bytes.byteLength < MIN_BYTES) return fetch(url, init);

    const send = async (part: Buffer, extra: Record<string, string>) => {
      const headers = new Headers(init.headers);
      // That of the text, if a client stated it.
      headers.delete("Content-Length");
      for (const [name, value] of Object.entries(extra))
        headers.set(name, value);
      const isLarge = part.byteLength >= MIN_BYTES;
      if (isLarge) headers.set("Content-Encoding", "gzip");
      const body = new Uint8Array(isLarge ? await compress(part) : part);
      init.signal?.throwIfAborted();
      return fetch(url, { ...init, headers, body });
    };
    if (!conversation || bytes.byteLength > MAX_KEPT_BYTES)
      return send(bytes, {});

    const { sent } = conversation;
    const before = sent.find(conversation.id);
    const id = createHash("sha256").update(bytes).digest("hex");
    const key = before?.key ?? randomBytes(32).toString("base64url");
    const names = { "X-Octavo-Body-Id": id, "X-Octavo-Body-Key": key };
    let response: Response | undefined;
    if (before) {
      const { start, end } = shared(before.bytes, bytes);
      const part = bytes.subarray(start, bytes.byteLength - end);
      if (part.byteLength < bytes.byteLength / 2) {
        response = await send(part, {
          ...names,
          "X-Octavo-Body-Base": `${before.id} ${start} ${end}`,
        });
        // Octavo no longer has it, which can happen at any time.
        if (response.status === 409) {
          sent.forget(conversation.id);
          await response.body?.cancel().catch(() => undefined);
          response = undefined;
        }
      }
    }
    response ??= await send(bytes, names);
    const seconds = Number(response.headers.get("X-Octavo-Body-Kept"));
    if (response.ok && seconds > 0)
      sent.remember(conversation.id, {
        id,
        key,
        bytes,
        until: Date.now() + seconds * 1_000 - MARGIN_MS,
      });
    return response;
  };
}
