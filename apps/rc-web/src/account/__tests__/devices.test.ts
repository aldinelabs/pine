import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadDevices } from "../devices";
import type { AccountDevice } from "../../accountDevices";
import type { StoredHost } from "../../store";

const mocks = vi.hoisted(() => ({
  token: undefined as string | undefined,
  hosts: [] as unknown[],
  known: undefined as unknown,
  writeRecord: vi.fn(),
  listDevices: vi.fn(),
  registerDevice: vi.fn(),
  isListening: vi.fn(),
}));
vi.mock("../session", () => ({ currentToken: () => mocks.token }));
vi.mock("../../store", () => ({
  listHosts: async () => mocks.hosts,
  readRecord: async () => mocks.known,
  writeRecord: mocks.writeRecord,
}));
vi.mock("../../accountDevices", () => ({
  DirectoryError: class extends Error {
    constructor(readonly reason: string) {
      super(reason);
    }
  },
  listDevices: mocks.listDevices,
  registerDevice: mocks.registerDevice,
  isListening: mocks.isListening,
}));

const device = (id: string, isOn = true): AccountDevice => ({
  id,
  name: id,
  kind: "desktop",
  createdAt: 1,
  lastSeenAt: 1,
  ...(isOn ? { host: { room: id, signaling: "https://signal.test" } } : {}),
});
const paired = (id: string, lastConnectedAt: number): StoredHost => ({
  id,
  name: id,
  signaling: "https://signal.test",
  roomSecret: "c2VjcmV0",
  pairedAt: 1,
  lastConnectedAt,
});
const load = (onRows = vi.fn()) =>
  loadDevices({
    sub: "me",
    identity: { publicKey: new Uint8Array([7]), privateKey: {} as CryptoKey },
    name: "iPhone",
    onRows,
  });

beforeEach(() => {
  mocks.token = "token";
  mocks.hosts = [];
  mocks.known = undefined;
  mocks.registerDevice.mockResolvedValue(undefined);
  mocks.isListening.mockResolvedValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

it("puts devices that are online first, then the ones used last", async () => {
  mocks.hosts = [paired("x-early", 1), paired("x-late", 2)];
  mocks.listDevices.mockResolvedValue([
    device("away"),
    device("off", false),
    device("here"),
  ]);
  mocks.isListening.mockImplementation(
    async (_: string, room: string) => room !== "away",
  );
  const { devices } = await load();
  expect(devices.map(({ id }) => id)).toEqual([
    "x-late",
    "x-early",
    "here",
    "away",
    "off",
  ]);
  expect(devices.at(-1)).toMatchObject({ isOnline: false });
});

it("counts a computer as online that forgot the pairing", async () => {
  mocks.hosts = [paired("mac", 1)];
  mocks.listDevices.mockResolvedValue([device("mac")]);
  mocks.isListening.mockImplementation(
    async (_: string, room: string) => room === "mac",
  );
  const { devices } = await load();
  expect(devices).toHaveLength(1);
  expect(devices[0]).toMatchObject({ isOnline: true });
});

it("does not wait for signaling that never answers", async () => {
  vi.useFakeTimers();
  mocks.listDevices.mockResolvedValue([device("mac")]);
  mocks.isListening.mockReturnValue(new Promise(() => undefined));
  const loading = load();
  await vi.advanceTimersByTimeAsync(3_000);
  expect((await loading).devices[0]).not.toHaveProperty("isOnline");
});

it("uses the last known list without a token, and says how long it is", async () => {
  mocks.token = undefined;
  mocks.known = [device("mac")];
  mocks.hosts = [paired("mac", 1), paired("old", 1)];
  const onRows = vi.fn();
  const { devices, problem } = await load(onRows);
  expect(onRows).toHaveBeenCalledWith(2);
  expect(devices).toHaveLength(2);
  expect(problem).toBeUndefined();
  expect(mocks.listDevices).not.toHaveBeenCalled();
});

it.each([
  ["signed-out", "signInExpired"],
  ["unreachable", "accountUnreachable"],
  ["rejected", "devicesFailed"],
] as const)("explains a directory that is %s", async (reason, problem) => {
  const { DirectoryError } = await import("../../accountDevices");
  mocks.known = [device("mac")];
  mocks.listDevices.mockRejectedValue(new DirectoryError(reason));
  const loaded = await load();
  expect(loaded.problem).toBe(problem);
  expect(loaded.devices).toHaveLength(1);
  expect(mocks.writeRecord).not.toHaveBeenCalled();
});

it("says when this browser could not be added to the account", async () => {
  const { DirectoryError } = await import("../../accountDevices");
  mocks.listDevices.mockResolvedValue([device("mac")]);
  mocks.registerDevice.mockRejectedValue(new DirectoryError("rejected"));
  const loaded = await load();
  expect(loaded.problem).toBe("devicesFailed");
  expect(loaded.devices).toHaveLength(1);
});
