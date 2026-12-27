// @vitest-environment node
import { createHash } from "node:crypto";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";
import { brotliCompressSync, gzipSync } from "node:zlib";
import type { OctavoError } from "@pine/tessera-client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { networkProxyRouteFor } from "../../agent/networkProxy";
import { OctavoConnection } from "../../agent/octavoConnection";
import { transcriptionOpener } from "../liveContextSocket";

let server: Server;
let url: string;
let requests: IncomingMessage[];
let sockets: Duplex[];
let received: Buffer[];
/** Answers instead of a WebSocket, first to last. */
let refusals: { status: number; body: unknown; encoding?: "gzip" | "br" }[];
let connection: OctavoConnection;

/** One unmasked text frame, shorter than 126 bytes. */
function textFrame(text: string): Buffer {
  const payload = Buffer.from(text);
  return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
}

/** The payload of one masked frame, shorter than 64 KiB. */
function unmask(frame: Buffer): Buffer {
  const short = frame[1] & 0x7f;
  const at = short === 126 ? 4 : 2;
  const length = short === 126 ? frame.readUInt16BE(2) : short;
  const mask = frame.subarray(at, at + 4);
  return Buffer.from(
    frame
      .subarray(at + 4, at + 4 + length)
      .map((byte, index) => byte ^ mask[index % 4]),
  );
}

beforeEach(async () => {
  requests = [];
  sockets = [];
  received = [];
  refusals = [];
  server = createServer();
  server.on("upgrade", (request, socket) => {
    requests.push(request);
    sockets.push(socket);
    socket.on("error", () => undefined);
    const refusal = refusals.shift();
    if (refusal) {
      const plain = Buffer.from(JSON.stringify(refusal.body));
      const { encoding } = refusal;
      const body =
        encoding === "gzip"
          ? gzipSync(plain)
          : encoding === "br"
            ? brotliCompressSync(plain)
            : plain;
      socket.write(
        [
          `HTTP/1.1 ${refusal.status} Refused`,
          "Content-Type: application/json",
          `Content-Length: ${body.length}`,
          ...(encoding ? [`Content-Encoding: ${encoding}`] : []),
          "",
          "",
        ].join("\r\n"),
      );
      socket.end(body);
      return;
    }
    const accept = createHash("sha1")
      .update(
        `${request.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`,
      )
      .digest("base64");
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    socket.on("data", (chunk: Buffer) => received.push(unmask(chunk)));
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  connection = new OctavoConnection(url, { proxyRoute: () => undefined });
});

afterEach(() => {
  for (const socket of sockets) socket.destroy();
  connection.close();
  server.close();
});

function open(
  accessToken: (rejected?: string) => Promise<string> = () =>
    Promise.resolve("token-1"),
) {
  const events: unknown[] = [];
  const handlers = {
    opened: vi.fn(),
    event: (event: unknown) => events.push(event),
    closed: vi.fn<(refusal?: OctavoError) => void>(),
  };
  const socket = transcriptionOpener({
    octavoUrl: url,
    connection,
    accessToken,
    appVersion: "1.2.3",
  })(handlers);
  return { socket, events, ...handlers };
}

describe("transcriptionOpener", () => {
  it("sends audio and hands over events until the connection ends", async () => {
    const { socket, events, opened, closed } = open();
    await vi.waitFor(() => expect(opened).toHaveBeenCalled());
    expect(requests[0].url).toBe("/v1/transcription");
    expect(requests[0].headers).toMatchObject({
      authorization: "Bearer token-1",
      "x-pine-version": "1.2.3",
    });
    socket.send(new Uint8Array([1, 2, 3, 4]));
    await vi.waitFor(() =>
      expect(received).toEqual([Buffer.from([1, 2, 3, 4])]),
    );
    sockets[0].write(textFrame('{"type":"ready"}'));
    sockets[0].write(textFrame("not json"));
    sockets[0].write(textFrame('{"type":"ended","reason":"finished"}'));
    await vi.waitFor(() =>
      expect(events).toEqual([
        { type: "ready" },
        { type: "ended", reason: "finished" },
      ]),
    );
    sockets[0].destroy();
    await vi.waitFor(() => expect(closed).toHaveBeenCalledTimes(1));
    expect(closed).toHaveBeenCalledWith(undefined);
  });

  it.each([undefined, "gzip", "br"] as const)(
    "tells why it was refused (%s)",
    async (encoding) => {
      refusals.push({
        status: 429,
        ...(encoding ? { encoding } : {}),
        body: {
          error: {
            code: "usage_limit_reached",
            message: "Used up.",
            type: "usage",
            resetsAt: "2027-01-01T00:00:00Z",
          },
        },
      });
      const { opened, closed } = open();
      await vi.waitFor(() => expect(closed).toHaveBeenCalled());
      expect(closed.mock.lastCall?.[0]).toMatchObject({
        code: "usage_limit_reached",
        resetsAt: "2027-01-01T00:00:00.000Z",
      });
      expect(opened).not.toHaveBeenCalled();
    },
  );

  it("tries once more with a new token", async () => {
    refusals.push({ status: 401, body: { error: { code: "invalid_token" } } });
    const accessToken = vi.fn((rejected?: string) =>
      Promise.resolve(rejected ? "token-2" : "token-1"),
    );
    const { opened } = open(accessToken);
    await vi.waitFor(() => expect(opened).toHaveBeenCalled());
    expect(accessToken).toHaveBeenLastCalledWith("token-1");
    expect(requests[1].headers.authorization).toBe("Bearer token-2");
  });

  it("closes without a reason when Octavo cannot be reached", async () => {
    server.close();
    const { closed } = open();
    await vi.waitFor(() => expect(closed).toHaveBeenCalled());
    expect(closed.mock.lastCall?.[0]).toBeUndefined();
  });

  it("closes at once when it is not needed any more", async () => {
    const { socket, opened, closed } = open();
    socket.close();
    expect(closed).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(opened).not.toHaveBeenCalled();
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it("goes through the proxy of the settings", async () => {
    const tunnels: string[] = [];
    const proxy = createServer();
    proxy.on("connect", (request, socket) => {
      tunnels.push(request.url ?? "");
      socket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
    });
    await new Promise<void>((resolve) =>
      proxy.listen(0, "127.0.0.1", () => resolve()),
    );
    const { port } = proxy.address() as AddressInfo;
    const route = networkProxyRouteFor(
      { mode: "manual", bypass: [], url: `http://127.0.0.1:${port}` },
      () => Promise.resolve("DIRECT"),
    );
    url = "http://octavo.invalid";
    connection = new OctavoConnection(url, { proxyRoute: () => route });
    const { closed } = open();
    await vi.waitFor(() => expect(closed).toHaveBeenCalled());
    expect(tunnels).toEqual(["octavo.invalid:80"]);
    proxy.close();
  });
});
