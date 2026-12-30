// @vitest-environment node
import type { Socket } from "node:net";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { buildConnector } from "undici";
import {
  AddressRace,
  attemptOf,
  lookupOf,
  type AddressAttempt,
  type AddressRaceOptions,
} from "../addressRace";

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

/** Attempts as they are counted, and the address in use when they were. */
function observed(follows = true) {
  const attempts: AddressAttempt[] = [];
  const inUse: (string | undefined)[] = [];
  return {
    attempts,
    inUse,
    options: {
      observer: () => ({
        follows: () => follows,
        add: (added: readonly AddressAttempt[], connectedTo?: string) => {
          attempts.push(...added);
          inUse.push(connectedTo);
        },
      }),
    },
  };
}

it("counts the connection it made, and how long it took", async () => {
  addresses = { a: { ready: 200 } };
  const { attempts, inUse, options } = observed();
  await connect(race(options));
  expect(attempts).toEqual([{ address: "a", ms: 200 }]);
  expect(inUse).toEqual(["a"]);
});

it("counts an address that was only slower as working", async () => {
  addresses = { a: { ready: 700 }, b: { ready: 200 } };
  const { attempts, options } = observed();
  expect(await connect(race(options))).toBe("b");
  expect(attempts).toEqual([
    { address: "b", ms: 200 },
    { address: "a", ms: 700 },
  ]);
  expect(destroyed).toEqual(["a"]);
});

it("counts a silent address as failed only after a fair wait", async () => {
  addresses = { b: { ready: 200 } };
  const { attempts, options } = observed();
  const from = race(options);
  const connecting = new Promise((resolve) =>
    from.connect(
      { hostname: "octavo.test", protocol: "https:", port: "443" },
      (_error, socket) => resolve(socket),
    ),
  );
  await vi.advanceTimersByTimeAsync(4_900);
  await connecting;
  expect(attempts).toEqual([{ address: "b", ms: 200 }]);
  expect(destroyed).toEqual([]);
  await vi.advanceTimersByTimeAsync(200);
  expect(attempts.slice(1)).toEqual([{ address: "a" }]);
  expect(destroyed).toEqual(["a"]);
});

it("counts an error before or after another address is ready", async () => {
  addresses = { a: { fails: 10 }, b: { ready: 10 } };
  const early = observed();
  await connect(race(early.options));
  expect(early.attempts).toEqual([{ address: "a" }, { address: "b", ms: 10 }]);
  addresses = { a: { fails: 900 }, b: { ready: 10 } };
  const late = observed();
  await connect(race(late.options));
  expect(late.attempts).toEqual([{ address: "b", ms: 10 }, { address: "a" }]);
});

it("counts nothing when no address answers, as without a network", async () => {
  addresses = { a: { fails: 10 }, b: { fails: 10 } };
  const { attempts, inUse, options } = observed();
  await expect(connect(race(options))).rejects.toThrow("a failed");
  expect(attempts).toEqual([]);
  expect(inUse).toEqual([]);
});

it("drops the slower attempts at once when nobody counts", async () => {
  addresses = { b: { ready: 200 } };
  const { attempts, options } = observed(false);
  const from = race(options);
  from.connect(
    { hostname: "octavo.test", protocol: "https:", port: "443" },
    () => undefined,
  );
  await vi.advanceTimersByTimeAsync(700);
  expect(destroyed).toEqual(["a"]);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(attempts).toEqual([]);
});

it("blames no address for this computer's network or its sleep", () => {
  const noRoute = Object.assign(new Error("no"), { code: "ENETUNREACH" });
  const reset = Object.assign(new Error("no"), { code: "ECONNRESET" });
  expect(attemptOf("a", 1, noRoute)).toBeUndefined();
  expect(attemptOf("a", 1, reset)).toEqual({ address: "a" });
  expect(attemptOf("a", 3_600_000)).toBeUndefined();
  expect(attemptOf("a", 3_600_000, reset)).toBeUndefined();
});

it("gives a connection its address only after it is set up", async () => {
  const found = vi.fn();
  lookupOf("192.0.2.1")("octavo.test", { all: true }, found);
  lookupOf("2001:db8::1")("octavo.test", {}, found);
  expect(found).not.toHaveBeenCalled();
  await new Promise<void>((resolve) => process.nextTick(resolve));
  expect(found.mock.calls).toEqual([
    [null, [{ address: "192.0.2.1", family: 4 }]],
    [null, "2001:db8::1", 6],
  ]);
});
