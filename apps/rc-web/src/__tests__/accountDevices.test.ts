import { afterEach, expect, it, vi } from "vitest";
import type { ReachHostOptions } from "@pine/rc-protocol";
import { connectDevice, registerDevice } from "../accountDevices";
import { LinkError, type LinkPeer } from "../link";

const reachHost = vi.hoisted(() => vi.fn());
const register = vi.hoisted(() => vi.fn());
vi.mock("@pine/rc-protocol", async (original) => ({
  ...(await original<typeof import("@pine/rc-protocol")>()),
  reachHost,
  DeviceDirectory: class {
    register = register;
  },
}));

afterEach(() => vi.resetAllMocks());

const identity = {
  publicKey: new Uint8Array([7]),
  privateKey: {} as CryptoKey,
};
const connect = (seen: string[] = []) =>
  connectDevice({
    device: {
      id: "Bw",
      name: "mac",
      kind: "desktop",
      createdAt: 1,
      lastSeenAt: 1,
      host: { room: "room", signaling: "https://signal.test" },
    },
    identity,
    onStage: (stage) => seen.push(stage),
    onCode: (code) => seen.push(code),
    onControl: vi.fn(),
    onClose: vi.fn(),
    signal: new AbortController().signal,
  });

it("tells the number apart from the stages", async () => {
  const link = {};
  reachHost.mockImplementation(async (options: ReachHostOptions<LinkPeer>) => {
    options.onStage?.({ stage: "waiting" });
    options.onStage?.({ stage: "confirming", code: "012345" });
    options.onStage?.({ stage: "connecting" });
    return { open: async () => link, close: vi.fn() };
  });
  const seen: string[] = [];
  expect(await connect(seen)).toBe(link);
  expect(seen).toEqual(["waiting", "012345", "connecting"]);
});

it("passes on why the computer turned it down", async () => {
  reachHost.mockRejectedValue(new LinkError("busy"));
  const error: unknown = await connect().catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(LinkError);
  expect(error).toMatchObject({ reason: "busy" });
});

it("closes a connection whose channel does not open", async () => {
  const close = vi.fn();
  const open = () => Promise.reject(new LinkError("failed"));
  reachHost.mockResolvedValue({ open, close });
  await expect(connect()).rejects.toMatchObject({ reason: "failed" });
  expect(close).toHaveBeenCalledOnce();
});

it("asks to rejoin only when told to", async () => {
  const options = { accessToken: vi.fn(), sub: "me", identity, name: "iPhone" };
  await registerDevice({ ...options, rejoin: true });
  await registerDevice({ ...options, rejoin: false });
  expect(register.mock.calls.map((call: unknown[]) => call[2])).toEqual([
    { name: "iPhone", kind: "web", rejoin: true },
    { name: "iPhone", kind: "web" },
  ]);
});
