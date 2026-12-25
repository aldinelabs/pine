// @vitest-environment node
import { createHash } from "node:crypto";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DownloadConnectionError, downloadResumable } from "../updateDownload";

const content = Buffer.from(
  Array.from({ length: 5000 }, (_, index) => index % 251),
);
const expected = {
  algorithm: "sha256",
  digest: createHash("sha256").update(content).digest("hex"),
  size: content.byteLength,
} as const;

describe("resumable download", () => {
  let folder: string;
  let destination: string;
  let server: Server | undefined;
  const ranges: (string | undefined)[] = [];

  beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), "pine-download-"));
    destination = path.join(folder, "update.bin");
    ranges.length = 0;
  });
  afterEach(async () => {
    server?.closeAllConnections();
    server?.close();
    server = undefined;
    await rm(folder, { force: true, recursive: true });
  });

  async function start(listener: RequestListener, onProgress = vi.fn()) {
    server = createServer((request, response) => {
      ranges.push(request.headers.range);
      listener(request, response);
    });
    await new Promise<void>((resolve) =>
      server?.listen(0, "127.0.0.1", resolve),
    );
    const { port } = server.address() as AddressInfo;
    return () =>
      downloadResumable({
        destination,
        expected,
        fetch,
        onProgress,
        retryDelaysMs: [1, 1],
        stallTimeoutMs: 100,
        url: `http://127.0.0.1:${port}/update.bin`,
      });
  }

  /** Answers ranges like R2, sending at most `limit` bytes per request. */
  const serve =
    (limit = Infinity, end: "destroy" | "hang" = "destroy"): RequestListener =>
    (request, response) => {
      const offset = Number(
        /^bytes=(\d+)-$/.exec(request.headers.range ?? "")?.[1] ?? 0,
      );
      const body = content.subarray(offset);
      response.writeHead(offset > 0 ? 206 : 200, {
        "content-length": body.byteLength,
        ...(offset > 0
          ? {
              "content-range": `bytes ${offset}-${content.byteLength - 1}/${content.byteLength}`,
            }
          : {}),
      });
      if (body.byteLength <= limit) {
        response.end(body);
        return;
      }
      response.write(body.subarray(0, limit), () => {
        if (end === "destroy") setTimeout(() => response.destroy(), 10);
      });
    };

  it("continues after every lost connection, however many there are", async () => {
    const onProgress = vi.fn();
    const download = await start(serve(700), onProgress);
    await download();
    expect(await readFile(destination)).toEqual(content);
    expect(await readdir(folder)).toEqual(["update.bin"]);
    expect(ranges.length).toBeGreaterThan(3);
    expect(ranges[1]).toMatch(/^bytes=[1-9]\d*-$/);
    expect(onProgress).toHaveBeenLastCalledWith(content.byteLength);
    // A finished file is recognised and not downloaded again.
    const requests = ranges.length;
    await download();
    expect(ranges).toHaveLength(requests);
  });

  it("treats a connection that stays silent as lost", async () => {
    const download = await start(serve(2000, "hang"));
    await download();
    expect(await readFile(destination)).toEqual(content);
    expect(ranges.length).toBeGreaterThan(2);
  });

  it("gives up when nothing more arrives and keeps what did", async () => {
    let broken = false;
    const working = serve(1500);
    const download = await start((request, response) => {
      if (broken) response.destroy();
      else working(request, response);
      broken = true;
    });
    await expect(download()).rejects.toBeInstanceOf(DownloadConnectionError);
    const partial = await readFile(`${destination}.part`);
    expect(partial.byteLength).toBeGreaterThan(0);

    server?.removeAllListeners("request");
    server?.on("request", (request, response) => {
      ranges.push(request.headers.range);
      serve()(request, response);
    });
    ranges.length = 0;
    await download();
    expect(ranges).toEqual([`bytes=${partial.byteLength}-`]);
    expect(await readFile(destination)).toEqual(content);
  });

  it("starts over when the server ignores the range or refuses it", async () => {
    await writeFile(`${destination}.part`, content.subarray(0, 100));
    const download = await start((_request, response) => {
      response.end(content);
    });
    await download();
    expect(await readFile(destination)).toEqual(content);

    await rm(destination);
    await writeFile(`${destination}.part`, content.subarray(0, 100));
    server?.removeAllListeners("request");
    server?.on("request", (request, response) => {
      if (request.headers.range) response.writeHead(416).end();
      else response.end(content);
    });
    await download();
    expect(await readFile(destination)).toEqual(content);
  });

  it("downloads again when a part kept on disk was damaged", async () => {
    await writeFile(`${destination}.part`, Buffer.alloc(100, 9));
    const download = await start(serve());
    await download();
    expect(ranges).toEqual(["bytes=100-", undefined]);
    expect(await readFile(destination)).toEqual(content);
  });

  it("rejects wrong content without keeping it", async () => {
    const download = await start((_request, response) => {
      response.end(Buffer.alloc(content.byteLength));
    });
    await expect(download()).rejects.toThrow("integrity check");
    expect(await readdir(folder)).toEqual([]);
  });

  it("does not repeat a request the server refuses for good", async () => {
    const download = await start((_request, response) => {
      response.writeHead(404).end();
    });
    await expect(download()).rejects.toThrow("HTTP 404");
    expect(ranges).toHaveLength(1);
  });
});
