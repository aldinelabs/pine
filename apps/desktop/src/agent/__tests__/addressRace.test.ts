// @vitest-environment node
import type { Socket } from "node:net";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { buildConnector } from "undici";
import { AddressRace, type AddressRaceOptions } from "../addressRace";

/** What each address does: ready after so long, an error after so long, or nothing. */
let addresses: Record<string, { ready?: number; fails?: number }>;
let tried: string[];
let destroyed: string[];

function race(options: AddressRaceOptions = {}) {
  return new AddressRace({
    resolve: () =>
      Promise.resolve([
        { address: "a", family: 4 },
        { address: "b", family: 4 },
      ]),
    connectorFor:
      (address) => (_options: unknown, callback: buildConnector.Callback) => {
        tried.push(address);
        const socket = {
          address,
          destroy: () => destroyed.push(address),
        } as unknown as Socket;
        const { ready, fails } = addresses[address] ?? {};
        if (ready !== undefined)
          setTimeout(() => callback(null, socket), ready);
        if (fails !== undefined)
          setTimeout(
            () => callback(new Error(`${address} failed`), null),
            fails,
          );
        return socket;
      },
    ...options,
  });
}

/** The address a connection was made to. */
async function connect(from: AddressRace): Promise<string> {
  const result = new Promise<string>((resolve, reject) =>
    from.connect(
      { hostname: "octavo.test", protocol: "https:", port: "443" },
      (error, socket) =>
        error
          ? reject(error)
          : resolve((socket as unknown as { address: string }).address),
    ),
  );
  result.catch(() => undefined);
  await vi.advanceTimersByTimeAsync(5_000);
  return result;
}

beforeEach(() => {
  vi.useFakeTimers();
  addresses = {};
  tried = [];
  destroyed = [];
});
afterEach(() => {
  vi.useRealTimers();
});

it("asks one address only while it is quick to answer", async () => {
  addresses = { a: { ready: 200 }, b: { ready: 10 } };
  expect(await connect(race())).toBe("a");
  expect(tried).toEqual(["a"]);
});

it("goes on without waiting for a silent address, and remembers the other", async () => {
  addresses = { b: { ready: 200 } };
  const from = race();
  expect(await connect(from)).toBe("b");
  expect(destroyed).toEqual(["a"]);
  tried = [];
  expect(await connect(from)).toBe("b");
  expect(tried).toEqual(["b"]);
});

it("goes on at once from an address that refuses", async () => {
  addresses = { a: { fails: 10 }, b: { ready: 10 } };
  expect(await connect(race())).toBe("b");
  expect(destroyed).toEqual([]);
});

it("lets go of a connection that is ready too late", async () => {
  addresses = { a: { ready: 700 }, b: { ready: 200 } };
  expect(await connect(race())).toBe("b");
  expect(destroyed).toEqual(["a", "a"]);
});

it("turns to the spare addresses last, or when the name is not found", async () => {
  addresses = { c: { ready: 10 } };
  expect(await connect(race({ spares: ["c"] }))).toBe("c");
  expect(tried).toEqual(["a", "b", "c"]);
  const lost = { resolve: () => Promise.reject(new Error("not found")) };
  expect(await connect(race({ ...lost, spares: ["c"] }))).toBe("c");
  await expect(connect(race(lost))).rejects.toThrow("not found");
});

it("says why the first address failed when all do", async () => {
  addresses = { a: { fails: 10 }, b: { fails: 10 } };
  await expect(connect(race())).rejects.toThrow("a failed");
});

it("tries an address whose connections broke last, for a while", async () => {
  let now = 0;
  addresses = { a: { ready: 10 }, b: { ready: 10 } };
  const from = race({ now: () => now });
  expect(await connect(from)).toBe("a");
  from.avoidCurrent();
  expect(await connect(from)).toBe("b");
  from.avoidCurrent();
  now += 11 * 60_000;
  expect(await connect(from)).toBe("a");
});

it("lets address families take turns", async () => {
  addresses = { six2: { ready: 10 } };
  await connect(
    race({
      resolve: () =>
        Promise.resolve([
          { address: "six1", family: 6 },
          { address: "six2", family: 6 },
          { address: "four", family: 4 },
        ]),
    }),
  );
  expect(tried).toEqual(["six1", "four", "six2"]);
});

/** DNS that lists `c` under the spare host, after a while. */
const withSpareHost = (listed: () => string[], after = 0) => {
  const asked: string[] = [];
  const resolve = async (hostname: string) => {
    asked.push(hostname);
    if (hostname !== "spare.test") return [{ address: "a", family: 4 }];
    await new Promise((done) => setTimeout(done, after));
    return listed().map((address) => ({ address, family: 4 }));
  };
  return {
    asked,
    options: { resolve, spareHost: "spare.test", spares: ["z"] },
  };
};

it("tries what DNS lists as spares before those it knows itself", async () => {
  addresses = { z: { ready: 10 } };
  const { options } = withSpareHost(() => ["c", "d"]);
  expect(await connect(race(options))).toBe("z");
  expect(tried).toEqual(["a", "c", "d", "z"]);
});

it("hears of new spares without a restart, and asks only now and then", async () => {
  let now = 0;
  let listed = ["c"];
  addresses = { a: { ready: 10 } };
  const { asked, options } = withSpareHost(() => listed);
  const from = race({ ...options, now: () => now });
  await connect(from);
  await connect(from);
  expect(asked.filter((host) => host === "spare.test")).toHaveLength(1);
  listed = ["d"];
  now += 11 * 60_000;
  await connect(from);
  addresses = { d: { ready: 10 } };
  expect(await connect(from)).toBe("d");
});

it("does not wait long for the spares, nor need them", async () => {
  addresses = { a: { ready: 10 } };
  const { options } = withSpareHost(() => ["c"], 60_000);
  expect(await connect(race(options))).toBe("a");
  const failing = {
    ...options,
    resolve: (hostname: string) =>
      hostname === "spare.test"
        ? Promise.reject(new Error("not found"))
        : Promise.resolve([{ address: "a", family: 4 }]),
  };
  expect(await connect(race(failing))).toBe("a");
});
