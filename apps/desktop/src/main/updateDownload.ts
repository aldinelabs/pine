import { createHash, type Hash } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, rename, rm } from "node:fs/promises";
import path from "node:path";

export interface ExpectedFile {
  algorithm: "sha1" | "sha256";
  digest: string;
  size: number;
}

export interface ResumableDownloadOptions {
  destination: string;
  expected: ExpectedFile;
  fetch: typeof fetch;
  onProgress: (transferredBytes: number) => void;
  /** Waits between attempts that brought nothing new; then it gives up. */
  retryDelaysMs?: readonly number[];
  /** How long a connection may stay silent before it counts as lost. */
  stallTimeoutMs?: number;
  url: string;
}

const STALL_TIMEOUT_MS = 60_000;
const RETRY_DELAYS_MS = [1_000, 2_000, 5_000, 10_000, 20_000] as const;
/** Refusals that may pass; any other 4xx is an answer, not a hiccup. */
const RETRIED_CLIENT_ERRORS = new Set([408, 425, 429]);

/** A lost or refused connection: trying again can help. */
export class DownloadConnectionError extends Error {}

async function hashInto(hash: Hash, file: string): Promise<number> {
  let bytes = 0;
  for await (const chunk of createReadStream(file) as AsyncIterable<Buffer>) {
    hash.update(chunk);
    bytes += chunk.byteLength;
  }
  return bytes;
}

async function matches(file: string, expected: ExpectedFile): Promise<boolean> {
  const hash = createHash(expected.algorithm);
  try {
    return (
      (await hashInto(hash, file)) === expected.size &&
      hash.digest("hex") === expected.digest
    );
  } catch {
    return false;
  }
}

/** Whether a 206 answer continues at `offset` of a file of `size` bytes. */
function continuesAt(
  response: Response,
  offset: number,
  size: number,
): boolean {
  const range = /^bytes (\d+)-\d+\/(\d+|\*)$/.exec(
    response.headers.get("content-range") ?? "",
  );
  return (
    range !== null &&
    Number(range[1]) === offset &&
    (range[2] === "*" || Number(range[2]) === size)
  );
}

/**
 * Downloads one file and verifies it. What arrives is kept in
 * `<destination>.part`, so a lost connection, a failed attempt or a restart of
 * Pine continues where it stopped. There is no limit on the total time: only
 * a connection that stays silent, again and again, fails the download.
 */
export async function downloadResumable(
  options: ResumableDownloadOptions,
): Promise<void> {
  const { destination, expected, onProgress } = options;
  if (await matches(destination, expected)) {
    onProgress(expected.size);
    return;
  }
  await mkdir(path.dirname(destination), { recursive: true });
  const partial = `${destination}.part`;
  let result = await transfer(options, partial);
  if (!result.verified && result.continuedEarlierPart) {
    // The part kept from an earlier attempt may have been damaged on disk.
    await rm(partial, { force: true });
    result = await transfer(options, partial);
  }
  if (!result.verified) {
    await rm(partial, { force: true });
    throw new Error("Downloaded update failed its integrity check");
  }
  await rename(partial, destination);
}

async function transfer(
  options: ResumableDownloadOptions,
  partial: string,
): Promise<{ continuedEarlierPart: boolean; verified: boolean }> {
  const { expected, onProgress } = options;
  const retryDelays = options.retryDelaysMs ?? RETRY_DELAYS_MS;
  const file = await open(partial, "a", 0o600);
  try {
    let hash = createHash(expected.algorithm);
    let offset = await hashInto(hash, partial);
    let continuedEarlierPart = offset > 0;
    const restart = async (): Promise<void> => {
      await file.truncate(0);
      hash = createHash(expected.algorithm);
      offset = 0;
      continuedEarlierPart = false;
    };
    if (offset > expected.size) await restart();
    if (offset > 0) onProgress(offset);

    let failures = 0;
    while (offset < expected.size) {
      const before = offset;
      try {
        await receive(options, offset, {
          restart,
          write: async (chunk) => {
            if (offset + chunk.byteLength > expected.size) {
              await restart();
              throw new Error("Update download exceeds the release size");
            }
            await file.appendFile(chunk);
            hash.update(chunk);
            offset += chunk.byteLength;
            onProgress(offset);
          },
        });
        if (offset < expected.size)
          throw new DownloadConnectionError("Update download ended early");
      } catch (error) {
        if (!(error instanceof DownloadConnectionError)) throw error;
        // Any progress starts the count again: slow is not broken.
        failures = offset > before ? 0 : failures + 1;
        if (failures > retryDelays.length) throw error;
        await new Promise((resolve) =>
          setTimeout(resolve, retryDelays[Math.max(0, failures - 1)] ?? 0),
        );
      }
    }
    return {
      continuedEarlierPart,
      verified: hash.digest("hex") === expected.digest,
    };
  } finally {
    await file.close();
  }
}

/** One request for everything from `offset` on. */
async function receive(
  options: ResumableDownloadOptions,
  offset: number,
  sink: {
    restart: () => Promise<void>;
    write: (chunk: Uint8Array) => Promise<void>;
  },
): Promise<void> {
  const { expected, url } = options;
  const connection = new AbortController();
  const stallTimeout = options.stallTimeoutMs ?? STALL_TIMEOUT_MS;
  /** Fails a wait on the network that brings nothing for too long. */
  const arriving = async <T>(wait: Promise<T>): Promise<T> => {
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        wait,
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(
            () => reject(new Error("no data arrived")),
            stallTimeout,
          );
        }),
      ]);
    } catch (error) {
      throw new DownloadConnectionError(
        `Update download was interrupted: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    const response = await arriving(
      options.fetch(url, {
        cache: "no-store",
        headers: {
          // Byte positions must mean the file's own bytes.
          "accept-encoding": "identity",
          ...(offset > 0 ? { range: `bytes=${offset}-` } : {}),
        },
        redirect: "error",
        signal: connection.signal,
      }),
    );
    if (response.status === 416) {
      await sink.restart();
      throw new DownloadConnectionError(
        "Update download could not be continued",
      );
    }
    if (!response.ok || !response.body) {
      const message = `Update download failed with HTTP ${response.status}`;
      throw response.status >= 500 || RETRIED_CLIENT_ERRORS.has(response.status)
        ? new DownloadConnectionError(message)
        : new Error(message);
    }
    if (offset > 0 && response.status !== 206) {
      // The server sends the whole file again.
      await sink.restart();
    } else if (offset > 0 && !continuesAt(response, offset, expected.size)) {
      await sink.restart();
      throw new DownloadConnectionError(
        "Update download could not be continued",
      );
    }
    const contentLength = Number(response.headers.get("content-length"));
    const remaining =
      response.status === 206 ? expected.size - offset : expected.size;
    if (contentLength > 0 && contentLength !== remaining)
      throw new Error("Update download size does not match the release");

    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await arriving(reader.read());
      if (done) return;
      await sink.write(value);
    }
  } finally {
    // Also ends a stalled request, whose read never settles.
    connection.abort();
  }
}
