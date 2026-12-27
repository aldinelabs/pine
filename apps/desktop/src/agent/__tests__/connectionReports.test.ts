// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo, Socket } from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { buildConnector } from "undici";
import { ConnectionReports, isPublicAddress } from "../connectionReports";

const DAY = 24 * 60 * 60_000;
const ONE = "104.26.4.10";
const TWO = "104.26.5.10";
const NEW = "104.26.12.1";

let directory: string;
let file: string;
let server: Server;
let origin: string;
/** What was sent, and the addresses connected to. */
let bodies: unknown[];
let requests: string[];
let headers: Record<string, unknown>;
let connected: string[];
let refused: Set<string>;
let answer: { status: number; body: string };
let now: number;
let reports: ConnectionReports;

const start = () =>
  new ConnectionReports(file, {
    origin,
    now: () => now,
    // Every address is this computer, unless it is refused.
    connectorFor: (address) => {
      const connect = buildConnector({
        lookup: (_hostname, options, found) => {
          if (options.all) found(null, [{ address: "127.0.0.1", family: 4 }]);
          else found(null, "127.0.0.1", 4);
        },
      });
      return (options, callback) => {
        connected.push(address);
        if (!refused.has(address)) return connect(options, callback);
        setTimeout(() => callback(new Error("reset"), null), 1);
        return { destroy: () => undefined } as unknown as Socket;
      };
    },
  });

beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "pine-reports-"));
  file = path.join(directory, "connection-reports.json");
  bodies = [];
  requests = [];
  connected = [];
  refused = new Set();
  answer = { status: 200, body: '{"candidate":null}' };
  now = 1_000 * DAY;
  server = createServer((request, response) => {
    requests.push(`${request.method} ${request.url}`);
    headers = request.headers;
    let text = "";
    request.on("data", (chunk) => (text += String(chunk)));
    request.on("end", () => {
      bodies.push(JSON.parse(text));
      response.writeHead(answer.status, { "Content-Type": "application/json" });
      response.end(answer.body);
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  origin = `http://octavo.test:${(server.address() as AddressInfo).port}`;
  reports = start();
});
afterEach(async () => {
  await reports.stop();
  server.closeAllConnections();
  server.close();
  await rm(directory, { recursive: true, force: true });
});

it("sends a day's results once, to the address that answered", async () => {
  reports.add([{ address: TWO }, { address: ONE, ms: 300.4 }], ONE);
  reports.add([{ address: ONE, ms: 900 }], ONE);
  await reports.settled();
  expect(bodies).toEqual([]);

  now += DAY;
  reports.add([{ address: ONE, ms: 380 }], ONE);
  reports.add([{ address: ONE, ms: 500 }], ONE);
  await reports.settled();
  expect(requests).toEqual(["POST /v1/connection-reports"]);
  expect(bodies).toEqual([
    {
      results: [
        { address: TWO, ok: 0, failed: 1 },
        { address: ONE, ok: 3, failed: 0, ms: 380 },
      ],
    },
  ]);
  expect(connected).toEqual([ONE]);
  // Nothing that names the user or the computer.
  expect(Object.keys(headers).sort()).toEqual(
    [
      "accept",
      "accept-encoding",
      "accept-language",
      "connection",
      "content-length",
      "content-type",
      "host",
      "user-agent",
    ].sort(),
  );

  // The next one tells only what is new since.
  now += DAY;
  reports.add([{ address: TWO, ms: 100 }], TWO);
  await reports.settled();
  expect(bodies[1]).toEqual({
    results: [
      { address: ONE, ok: 1, failed: 0, ms: 500 },
      { address: TWO, ok: 1, failed: 0, ms: 100 },
    ],
  });
});

it("keeps results and the day across restarts", async () => {
  reports.add([{ address: ONE, ms: 100 }], ONE);
  await reports.settled();
  now += DAY / 2;
  reports = start();
  reports.add([{ address: ONE, ms: 200 }], ONE);
  await reports.settled();
  expect(bodies).toEqual([]);
  now += DAY / 2;
  reports = start();
  reports.add([{ address: ONE, ms: 300 }], ONE);
  await reports.settled();
  expect(bodies).toEqual([
    { results: [{ address: ONE, ok: 3, failed: 0, ms: 200 }] },
  ]);
  reports = start();
  reports.add([{ address: ONE, ms: 300 }], ONE);
  await reports.settled();
  expect(bodies).toHaveLength(1);
});

it("waits for a connection before it sends", async () => {
  reports.add([{ address: ONE, ms: 100 }], ONE);
  now += DAY;
  reports.add([{ address: TWO }]);
  await reports.settled();
  expect(bodies).toEqual([]);
});

it.each([
  { how: "works", refuse: false, result: { ok: 1, failed: 0 } },
  { how: "fails", refuse: true, result: { ok: 0, failed: 1 } },
])("tries the candidate once, and tells next time that it $how", async (it) => {
  answer.body = JSON.stringify({ candidate: NEW });
  if (it.refuse) refused.add(NEW);
  reports.add([{ address: ONE, ms: 100 }], ONE);
  await reports.settled();
  now += DAY;
  reports.add([], ONE);
  reports.add([{ address: ONE, ms: 100 }], ONE);
  await reports.settled();
  expect(connected).toEqual([ONE, NEW]);
  answer.body = '{"candidate":null}';
  now += DAY;
  reports.add([], ONE);
  await reports.settled();
  expect(connected).toEqual([ONE, NEW, ONE]);
  expect((bodies[1] as { results: unknown[] }).results[0]).toMatchObject({
    address: NEW,
    ...it.result,
  });
});

it.each([
  { status: 404, body: `{"candidate":"${NEW}"}` },
  { status: 200, body: "not json" },
  { status: 200, body: "null" },
  { status: 200, body: '{"candidate":"127.0.0.1"}' },
  { status: 200, body: '{"candidate":"example.com"}' },
])("asks nothing more of $status $body", async (each) => {
  answer = each;
  reports.add([{ address: ONE, ms: 100 }], ONE);
  await reports.settled();
  now += DAY;
  reports.add([{ address: ONE, ms: 100 }], ONE);
  reports.add([{ address: ONE, ms: 100 }], ONE);
  await reports.settled();
  expect(bodies).toHaveLength(1);
  expect(connected).toEqual([ONE]);
});

it("counts and sends nothing once stopped", async () => {
  reports.add([{ address: ONE, ms: 100 }], ONE);
  await reports.settled();
  const before = await readFile(file, "utf8");
  await reports.stop();
  now += DAY;
  reports.add([{ address: ONE, ms: 100 }], ONE);
  await reports.settled();
  expect(await readFile(file, "utf8")).toBe(before);
  expect(bodies).toEqual([]);
  expect(reports.follows([ONE])).toBe(false);
});

it("starts over from a file it cannot read, or a clock set back", async () => {
  await writeFile(file, "{");
  reports.add([{ address: ONE, ms: 100 }], ONE);
  await reports.settled();
  now -= 100 * DAY;
  reports.add([{ address: ONE, ms: 100 }], ONE);
  await reports.settled();
  expect(bodies).toEqual([]);
  now += DAY;
  reports.add([{ address: ONE, ms: 100 }], ONE);
  await reports.settled();
  expect(bodies).toHaveLength(1);
});

it("keeps to the limits of a report", async () => {
  const many = Array.from({ length: 20 }, (_, index) => ({
    address: `104.26.0.${index + 1}`,
  }));
  reports.add(many);
  reports.add(Array.from({ length: 1_200 }, () => ({ address: ONE })));
  reports.add(Array.from({ length: 1_200 }, () => many[0]));
  await reports.settled();
  now += DAY;
  reports.add([], ONE);
  await reports.settled();
  const { results } = bodies[0] as { results: unknown[] };
  expect(results).toHaveLength(16);
  expect(results[0]).toEqual({ address: "104.26.0.1", ok: 0, failed: 1_000 });
});

it("covers Aldine's Octavo only, and public addresses only", () => {
  const real = new ConnectionReports(file);
  expect(real.covers("https://octavo.aldinelabs.com")).toBe(true);
  expect(real.covers("https://octavo.example.com")).toBe(false);
  expect(real.covers("http://octavo.aldinelabs.com")).toBe(false);
  expect(real.follows([ONE, TWO])).toBe(true);
  // A proxy app that answers every DNS question itself.
  expect(real.follows([ONE, "198.18.0.7"])).toBe(false);
});

it.each([
  ["104.26.4.10", true],
  ["2606:4700::6812:1", true],
  ["10.0.0.1", false],
  ["100.64.0.1", false],
  ["169.254.169.254", false],
  ["224.0.0.1", false],
  ["255.255.255.255", false],
  ["::1", false],
  ["fe80::1", false],
  ["fd00::1", false],
  ["::ffff:10.0.0.1", false],
  ["2001:db8::1", false],
  ["2606:4700::1%en0", false],
  ["104.26.4", false],
  ["octavo.aldinelabs.com", false],
  [null, false],
])("takes %s as public: %s", (address, isPublic) => {
  expect(isPublicAddress(address)).toBe(isPublic);
});
