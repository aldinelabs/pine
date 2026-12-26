import { promisify } from "node:util";
import { gzip } from "node:zlib";
import type { Fetch } from "@pine/tessera-client";

const compress = promisify(gzip);
/** What a new connection sends at once anyway, so compressing less saves no wait. */
const MIN_CHARACTERS = 14_000;

/**
 * Sends large requests to Octavo gzipped. A conversation goes out whole each
 * time, which from far away takes longer than the model needs to read it.
 */
export function gzipFetch(fetch: Fetch): Fetch {
  return async (url, init) => {
    if (typeof init?.body !== "string" || init.body.length < MIN_CHARACTERS)
      return fetch(url, init);
    const body = new Uint8Array(await compress(init.body));
    init.signal?.throwIfAborted();
    const headers = new Headers(init.headers);
    headers.set("Content-Encoding", "gzip");
    // That of the text, if a client stated it.
    headers.delete("Content-Length");
    return fetch(url, { ...init, headers, body });
  };
}
