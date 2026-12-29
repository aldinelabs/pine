// @vitest-environment node
import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, it } from "vitest";
import { OctavoConnection } from "../../../agent/octavoConnection";
import { syncTransport } from "../pineSync";

let server: Server;
let url: string;
let accepts: boolean;
const HELLO = '{"type":"keys"}';

beforeEach(async () => {
  accepts = true;
  server = createServer((request, response) => {
    let size = 0;
    request.on("data", (chunk: Buffer) => (size += chunk.length));
    request.on("end", () =>
      response
        .setHeader("Content-Type", "application/json")
        .end(JSON.stringify({ size, who: request.headers.authorization })),
    );
  });
  server.on("upgrade", (request, socket) => {
    if (!accepts || request.headers.authorization !== "Bearer t")
      return socket.end(
        "HTTP/1.1 401 Unauthorized\r\nContent-Length: 0\r\n\r\n",
      );
    const accept = createHash("sha1")
      .update(
        `${request.headers["sec-websocket-key"]}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`,
      )
      .digest("base64");
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`,
    );
    // At once, so nothing may be missed while the socket is handed over.
    socket.write(
      Buffer.concat([Buffer.from([0x81, HELLO.length]), Buffer.from(HELLO)]),
    );
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterEach(() => {
  server.closeAllConnections();
  server.close();
});

it("sends bytes and reads the answer", async () => {
  const { fetch } = syncTransport(new OctavoConnection(url));
  const response = await fetch(`${url}/v1/workspaces/w/chunks`, {
    method: "POST",
    headers: { Authorization: "Bearer t" },
    body: new Uint8Array(100_000),
  });
  expect(await response.json()).toEqual({ size: 100_000, who: "Bearer t" });
});

it("hands over the event socket before anything arrives on it", async () => {
  const { openSocket } = syncTransport(new OctavoConnection(url));
  const headers = { Authorization: "Bearer t" };
  const address = `${url.replace("http", "ws")}/v1/events`;
  const socket = await openSocket(address, headers);
  const heard = await new Promise((resolve) =>
    socket.addEventListener("message", ({ data }) => resolve(data)),
  );
  expect(heard).toBe(HELLO);
  socket.close();

  accepts = false;
  const refused = await openSocket(address, headers);
  await new Promise<void>((resolve) =>
    refused.addEventListener("close", resolve),
  );
});
