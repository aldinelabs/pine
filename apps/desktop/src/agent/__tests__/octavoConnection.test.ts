// @vitest-environment node
import { createServer, type Server } from "node:http";
import net, { type AddressInfo, type Socket } from "node:net";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { applyNetworkProxy } from "../networkProxy";
import { ConnectionReports } from "../connectionReports";
import { OctavoConnection } from "../octavoConnection";

let server: Server;
let sockets: Socket[];
let requests: string[];
/** Leaves requests on the connections open so far without an answer. */
let deaf: Set<Socket>;
let now: number;
let connection: OctavoConnection;
let url: string;

beforeEach(async () => {
  sockets = [];
  requests = [];
  deaf = new Set();
  now = 1_000_000;
  server = createServer((request, response) => {
    if (deaf.has(request.socket)) return;
    requests.push(request.url ?? "");
    request.resume().on("end", () => {
      response.setHeader("Content-Type", "text/plain");
      response.end("answer");
    });
  });
  server.keepAliveTimeout = 60_000;
  server.on("connection", (socket) => sockets.push(socket));
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  connection = new OctavoConnection(url, { now: () => now });
});
afterEach(() => {
  applyNetworkProxy({ mode: "none", url: "", bypass: [] });
  connection.close();
  server.closeAllConnections();
  server.close();
});

const ask = async () => {
  const response = await connection.fetch(`${url}/chat`, {
    method: "POST",
    body: "x",
  });
  // What callers check for.
  expect(response).toBeInstanceOf(Response);
  const text = await response.text();
  await new Promise((resolve) => setTimeout(resolve, 5));
  return text;
};

it("sends one request after another on the same connection", async () => {
  expect(await ask()).toBe("answer");
  now += 20_000;
  expect(await ask()).toBe("answer");
  expect(sockets).toHaveLength(1);
  expect(requests).toEqual(["/chat", "/chat"]);
});

it("makes sure of a connection that was quiet for a while", async () => {
  await ask();
  now += 60_000;
  expect(await ask()).toBe("answer");
  expect(requests).toEqual(["/chat", "/health", "/chat"]);
  expect(sockets).toHaveLength(1);
});

it("connects anew when the quiet connection is dead", async () => {
  await ask();
  deaf = new Set(sockets);
  now += 60_000;
  expect(await ask()).toBe("answer");
  expect(requests).toEqual(["/chat", "/chat"]);
  expect(sockets).toHaveLength(2);
});

it("opens a connection ahead of a request, and only when there is none", async () => {
  await connection.prepare();
  await connection.prepare();
  expect(requests).toEqual(["/health"]);
  await ask();
  expect(sockets).toHaveLength(1);
});

it("does not mind when nothing can be reached ahead of time", async () => {
  const lost = new OctavoConnection("http://127.0.0.1:9", { now: () => now });
  await expect(lost.prepare()).resolves.toBeUndefined();
});

it("follows a change of the proxy", async () => {
  await ask();
  const tunnelled: string[] = [];
  const proxy = createServer();
  proxy.on("connect", (request, client: Socket) => {
    tunnelled.push(request.url ?? "");
    const upstream = net.connect(
      (server.address() as AddressInfo).port,
      "127.0.0.1",
      () => {
        client.write("HTTP/1.1 200 OK\r\n\r\n");
        upstream.pipe(client).pipe(upstream);
      },
    );
    upstream.on("error", () => client.destroy());
    client.on("error", () => upstream.destroy());
  });
  await new Promise<void>((resolve) =>
    proxy.listen(0, "127.0.0.1", () => resolve()),
  );
  try {
    applyNetworkProxy({
      mode: "manual",
      url: `http://127.0.0.1:${(proxy.address() as AddressInfo).port}`,
      bypass: [],
    });
    const response = await connection.fetch("http://octavo.invalid/chat");
    expect(await response.text()).toBe("answer");
    expect(tunnelled).toEqual(["octavo.invalid:80"]);

    // The system's proxy can change without a word to this class.
    let system = "DIRECT";
    applyNetworkProxy({ mode: "system", url: "", bypass: [] }, () =>
      Promise.resolve(system),
    );
    await expect(
      connection.fetch("http://octavo.invalid/chat"),
    ).rejects.toThrow();
    system = `PROXY 127.0.0.1:${(proxy.address() as AddressInfo).port}`;
    const next = await connection.fetch("http://octavo.invalid/chat");
    expect(await next.text()).toBe("answer");
    expect(tunnelled).toHaveLength(2);
  } finally {
    connection.close();
    proxy.closeAllConnections();
    proxy.close();
  }
});

it("goes by another address once a connection breaks", async () => {
  const broken = net.createServer((socket) =>
    socket.once("data", () => socket.destroy()),
  );
  const { port } = server.address() as AddressInfo;
  await new Promise<void>((resolve) => broken.listen(port, "::1", resolve));
  const named = new OctavoConnection(`http://octavo.invalid:${port}`, {
    now: () => now,
    resolve: () =>
      Promise.resolve([
        { address: "::1", family: 6 },
        { address: "127.0.0.1", family: 4 },
      ]),
  });
  try {
    const url = `http://octavo.invalid:${port}/chat`;
    await expect(named.fetch(url)).rejects.toThrow();
    const response = await named.fetch(url);
    expect(await response.text()).toBe("answer");
  } finally {
    named.close();
    broken.close();
  }
});

it("counts direct connections to a covered Octavo, and no others", async () => {
  const { port } = server.address() as AddressInfo;
  const origin = `http://octavo.invalid:${port}`;
  const reports = new ConnectionReports("/nowhere/reports.json", { origin });
  vi.spyOn(reports, "follows").mockReturnValue(true);
  const add = vi.spyOn(reports, "add").mockReturnValue();
  const options = {
    resolve: () => Promise.resolve([{ address: "127.0.0.1", family: 4 }]),
    reports: () => reports,
  };
  const covered = new OctavoConnection(origin, options);
  const other = new OctavoConnection(`http://other.invalid:${port}`, options);
  try {
    await (await other.fetch(`http://other.invalid:${port}/chat`)).text();
    expect(add).not.toHaveBeenCalled();
    await (await covered.fetch(`${origin}/chat`)).text();
    expect(add).toHaveBeenCalledOnce();
    expect(add.mock.calls[0]?.[1]).toBe("127.0.0.1");

    applyNetworkProxy({
      mode: "manual",
      url: "http://127.0.0.1:9",
      bypass: [],
    });
    await expect(covered.fetch(`${origin}/chat`)).rejects.toThrow();
    applyNetworkProxy({ mode: "system", url: "", bypass: [] }, () =>
      Promise.resolve("PROXY 127.0.0.1:9"),
    );
    await expect(covered.fetch(`${origin}/chat`)).rejects.toThrow();
    expect(add).toHaveBeenCalledOnce();
  } finally {
    covered.close();
    other.close();
  }
});
