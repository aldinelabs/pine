// @vitest-environment node
import http, { type Server } from "node:http";
import net, { type AddressInfo, type Server as NetServer } from "node:net";
import { gzipSync } from "node:zlib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_NETWORK_PROXY_SETTINGS } from "../../shared/networkProxy";
import { applyNetworkProxy, networkProxyRoute } from "../networkProxy";
import { parseSystemProxies } from "../systemProxy";

const NONE = { ...DEFAULT_NETWORK_PROXY_SETTINGS, mode: "none" as const };
let origin: Server;
let proxy: Server;
let socks: NetServer;
let proxied: string[];
/** What the system says for each host; direct for all others. */
let system: Record<string, string>;
const resolve = vi.fn((url: string) =>
  Promise.resolve(system[new URL(url).hostname] ?? "DIRECT"),
);

const listen = (server: NetServer) =>
  new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
const hostOf = (server: NetServer) =>
  `127.0.0.1:${(server.address() as AddressInfo).port}`;
const connectToOrigin = (client: net.Socket, onConnect: () => void) => {
  const upstream = net.connect(
    (origin.address() as AddressInfo).port,
    "127.0.0.1",
    () => {
      onConnect();
      upstream.pipe(client).pipe(upstream);
    },
  );
  upstream.on("error", () => client.destroy());
  client.on("error", () => upstream.destroy());
};
/** The response's text, or undefined when the host could not be reached. */
const read = (url: string, init?: RequestInit) =>
  fetch(url, { signal: AbortSignal.timeout(5_000), ...init }).then(
    (response) => response.text(),
    () => undefined,
  );

beforeEach(async () => {
  proxied = [];
  system = {};
  resolve.mockClear();
  const answer: http.RequestListener = (request, response) => {
    let body = "";
    request.on("data", (chunk: Buffer) => (body += chunk.toString()));
    request.on("end", () => {
      response.setHeader("Content-Encoding", "gzip");
      response.end(gzipSync(`origin${body}`));
    });
  };
  origin = http.createServer(answer);
  proxy = http.createServer((request, response) => {
    proxied.push(`http ${new URL(request.url ?? "").hostname}`);
    answer(request, response);
  });
  proxy.on("connect", (request, client: net.Socket) => {
    proxied.push(`http ${(request.url ?? "").split(":")[0]}`);
    connectToOrigin(client, () => client.write("HTTP/1.1 200 OK\r\n\r\n"));
  });
  // Just enough of SOCKS5: no sign-in, one CONNECT to a host by name.
  socks = net.createServer((client) => {
    client.once("data", () => {
      client.write(Buffer.from([5, 0]));
      client.once("data", (request) => {
        proxied.push(`socks ${request.subarray(5, 5 + request[4]).toString()}`);
        connectToOrigin(client, () =>
          client.write(Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0])),
        );
      });
    });
  });
  await Promise.all([origin, proxy, socks].map(listen));
});

afterEach(() => {
  applyNetworkProxy(NONE);
  vi.unstubAllEnvs();
  for (const server of [origin, proxy]) server.closeAllConnections();
  for (const server of [origin, proxy, socks]) server.close();
});

it("reads the system's list of proxies", () => {
  expect(parseSystemProxies("DIRECT")).toEqual([undefined]);
  expect(
    parseSystemProxies(
      "PROXY a.test:80; HTTPS b.test:443;SOCKS5 c.test:1080; SOCKS [::1]:1; DIRECT",
    ),
  ).toEqual([
    "http://a.test:80",
    "https://b.test:443",
    "socks5://c.test:1080",
    "socks5://[::1]:1",
    undefined,
  ]);
  // Nothing Pine can use leaves the direct way.
  expect(parseSystemProxies("QUIC a.test:443")).toEqual([undefined]);
  expect(parseSystemProxies("")).toEqual([undefined]);
});

describe("following the system", () => {
  beforeEach(() => applyNetworkProxy(DEFAULT_NETWORK_PROXY_SETTINGS, resolve));

  it("asks for each host and notices a change at once", async () => {
    system["model.invalid"] = `PROXY ${hostOf(proxy)}`;
    expect(await read("http://model.invalid/v1?key=1")).toBe("origin");
    expect(await read("http://other.invalid/")).toBeUndefined();
    expect(proxied).toEqual(["http model.invalid"]);
    // Only the host is named, never the path.
    expect(resolve).toHaveBeenNthCalledWith(1, "http://model.invalid/");

    system = {};
    expect(await read("http://model.invalid/")).toBeUndefined();
    system["model.invalid"] = `SOCKS5 ${hostOf(socks)}`;
    expect(await read("http://model.invalid/")).toBe("origin");
    expect(proxied).toEqual(["http model.invalid", "socks model.invalid"]);
  });

  it("goes on to the next proxy when one cannot be reached", async () => {
    system["model.invalid"] = `PROXY 127.0.0.1:1; PROXY ${hostOf(proxy)}`;
    expect(
      await read("http://model.invalid/", { method: "POST", body: " sent" }),
    ).toBe("origin sent");
    expect(proxied).toEqual(["http model.invalid"]);

    system["model.invalid"] = "PROXY 127.0.0.1:1";
    expect(await read("http://model.invalid/")).toBeUndefined();
  });

  it("reaches this computer without asking, and others when nothing answers", async () => {
    expect(await read(`http://${hostOf(origin)}/`)).toBe("origin");
    expect(resolve).not.toHaveBeenCalled();
    resolve.mockRejectedValueOnce(new Error("gone"));
    expect(await read("http://model.invalid/")).toBeUndefined();
    expect(proxied).toEqual([]);
  });

  it("opens WebSockets through the proxy", async () => {
    system["model.invalid"] = `PROXY ${hostOf(proxy)}`;
    await new Promise((done) => {
      const socket = new WebSocket("ws://model.invalid/");
      socket.onerror = done;
      socket.onclose = done;
    });
    expect(proxied).toEqual(["http model.invalid"]);
  });

  it("stops when another way is chosen", async () => {
    system["model.invalid"] = `PROXY ${hostOf(proxy)}`;
    applyNetworkProxy(NONE, resolve);
    expect(networkProxyRoute()).toBeUndefined();
    expect(await read("http://model.invalid/")).toBeUndefined();
    expect(resolve).not.toHaveBeenCalled();
  });
});

it("takes a server's proxy from its environment", async () => {
  for (const name of ["http_proxy", "https_proxy", "HTTPS_PROXY", "no_proxy"])
    vi.stubEnv(name, undefined);
  vi.stubEnv("HTTP_PROXY", `http://${hostOf(proxy)}`);
  vi.stubEnv("NO_PROXY", "direct.invalid");
  applyNetworkProxy(DEFAULT_NETWORK_PROXY_SETTINGS);
  expect(await read("http://model.invalid/")).toBe("origin");
  expect(await read("http://direct.invalid/")).toBeUndefined();
  expect(await read(`http://${hostOf(origin)}/`)).toBe("origin");
  expect(proxied).toEqual(["http model.invalid"]);

  applyNetworkProxy(NONE);
  expect(await read("http://model.invalid/")).toBeUndefined();
});
