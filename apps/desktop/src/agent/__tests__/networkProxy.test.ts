// @vitest-environment node
import http, { type Server } from "node:http";
import net, { type AddressInfo } from "node:net";
import { afterEach, beforeEach, expect, it } from "vitest";
import { applyNetworkProxy, chromiumProxyConfig } from "../networkProxy";

const OFF = { mode: "none" as const, url: "", bypass: [] };
let origin: Server;
let proxy: Server;
let proxied: string[];

const listen = (server: Server) =>
  new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
const portOf = (server: Server) => (server.address() as AddressInfo).port;
const proxyUrl = () => `http://127.0.0.1:${portOf(proxy)}`;

/** The response's text, or undefined when the host could not be reached. */
const read = (url: string) =>
  fetch(url, { signal: AbortSignal.timeout(5_000) }).then(
    (response) => response.text(),
    () => undefined,
  );

beforeEach(async () => {
  proxied = [];
  origin = http.createServer((_request, response) => response.end("origin"));
  await listen(origin);
  // Node may tunnel plain HTTP or forward it, depending on its version.
  proxy = http.createServer((request, response) => {
    proxied.push(new URL(request.url ?? "").hostname);
    response.end("origin");
  });
  proxy.on("connect", (request, client) => {
    proxied.push((request.url ?? "").split(":")[0]);
    const upstream = net.connect(portOf(origin), "127.0.0.1", () => {
      client.write("HTTP/1.1 200 OK\r\n\r\n");
      upstream.pipe(client).pipe(upstream);
    });
    upstream.on("error", () => client.destroy());
    client.on("error", () => upstream.destroy());
  });
  await listen(proxy);
});

afterEach(() => {
  applyNetworkProxy(OFF);
  for (const server of [origin, proxy]) {
    server.close();
    server.closeAllConnections();
  }
});

it("sends requests through the proxy until it is turned off", async () => {
  const environment = { ...process.env };
  applyNetworkProxy({ mode: "manual", url: proxyUrl(), bypass: [] });
  expect(await read("http://model.invalid/")).toBe("origin");
  expect(proxied).toEqual(["model.invalid"]);
  // Commands Pine starts must not inherit it.
  expect(process.env).toEqual(environment);

  applyNetworkProxy({ mode: "none", url: proxyUrl(), bypass: [] });
  expect(await read("http://model.invalid/")).toBeUndefined();
  expect(proxied).toEqual(["model.invalid"]);
});

it("opens WebSockets through the proxy", async () => {
  applyNetworkProxy({ mode: "manual", url: proxyUrl(), bypass: [] });
  await new Promise((resolve) => {
    const socket = new WebSocket("ws://model.invalid/");
    socket.onerror = resolve;
    socket.onclose = resolve;
  });
  expect(proxied).toEqual(["model.invalid"]);
});

it("reaches this computer and the listed hosts directly", async () => {
  applyNetworkProxy({
    mode: "manual",
    url: proxyUrl(),
    bypass: ["direct.invalid"],
  });
  expect(await read(`http://127.0.0.1:${portOf(origin)}/`)).toBe("origin");
  expect(await read(`http://localhost:${portOf(origin)}/`)).toBe("origin");
  expect(await read("http://direct.invalid/")).toBeUndefined();
  expect(await read("http://api.direct.invalid/")).toBeUndefined();
  expect(proxied).toEqual([]);
  expect(await read("http://notdirect.invalid/")).toBe("origin");
  expect(proxied).toEqual(["notdirect.invalid"]);
});

it("tells Chromium the same", () => {
  expect(chromiumProxyConfig(OFF)).toEqual({ mode: "direct" });
  expect(chromiumProxyConfig({ ...OFF, mode: "system" })).toEqual({
    mode: "system",
  });
  expect(
    chromiumProxyConfig({
      mode: "manual",
      url: "http://127.0.0.1:7890",
      bypass: ["example.com", "192.168.1.10"],
    }),
  ).toEqual({
    mode: "fixed_servers",
    proxyRules: "http://127.0.0.1:7890",
    proxyBypassRules: "example.com;.example.com;192.168.1.10",
  });
});
