import { beforeEach, expect, it, vi } from "vitest";
import {
  createAccountRoom,
  DeviceDirectory,
  signRegistration,
  verifyRegistration,
} from "../directory";
import { generateIdentity, toDeviceId, type Identity } from "../identity";

const accessToken = vi.fn((rejected?: string) =>
  Promise.resolve(rejected ? "new" : "old"),
);
const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
const directory = new DeviceDirectory({
  origin: "https://account.example",
  fetch,
  accessToken,
});
let identity: Identity;

beforeEach(async () => {
  vi.clearAllMocks();
  identity = await generateIdentity();
});

const entry = (more: object = {}) => ({
  id: toDeviceId(identity.publicKey),
  name: "Mac",
  kind: "desktop",
  createdAt: 1,
  lastSeenAt: 2,
  ...more,
});

it("comes back after a removal only when told to", async () => {
  fetch.mockImplementation(() => Promise.resolve(Response.json(entry())));
  const device = { name: "Mac", kind: "desktop" } as const;
  await directory.register(identity, "user-1", device);
  await directory.register(identity, "user-1", device, { rejoin: true });
  const bodies = fetch.mock.calls.map(
    ([, init]) => JSON.parse(init!.body as string) as object,
  );
  expect(bodies[0]).not.toHaveProperty("rejoin");
  expect(bodies[1]).toMatchObject({ ...device, rejoin: true });
});

it("registers with a signature over the exact body", async () => {
  fetch.mockResolvedValue(Response.json(entry()));
  await directory.register(identity, "user-1", {
    name: "Mac",
    kind: "desktop",
  });
  const [url, init] = fetch.mock.calls[0]!;
  const headers = init!.headers as Record<string, string>;
  expect(url).toBe(`https://account.example/api/devices/${entry().id}`);
  expect(headers.Authorization).toBe("Bearer old");
  const signed = {
    sub: "user-1",
    id: entry().id,
    time: headers["X-Device-Time"]!,
    signature: headers["X-Device-Signature"]!,
    body: String(init!.body),
  };
  expect(await verifyRegistration(signed)).toBe(true);
  expect(await verifyRegistration({ ...signed, sub: "user-2" })).toBe(false);
  expect(await verifyRegistration({ ...signed, body: "{}" })).toBe(false);
  expect(await verifyRegistration({ ...signed, time: "1" })).toBe(false);
});

it("signs the text that the document fixes", async () => {
  const headers = await signRegistration(identity, {
    sub: "u",
    body: "{}",
    now: 12,
  });
  const text = `pine-device/1\nu\n${entry().id}\n12\nRBNvo1WzZ4oRRq0W9-hknpT7T8If536DEMBg9hyq_4o`;
  const key = await crypto.subtle.importKey(
    "raw",
    identity.publicKey,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"],
  );
  const signature = Uint8Array.from(
    atob(headers["X-Device-Signature"].replace(/-/g, "+").replace(/_/g, "/")),
    (char) => char.charCodeAt(0),
  );
  expect(
    await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      signature,
      new TextEncoder().encode(text),
    ),
  ).toBe(true);
});

it("leaves out entries and addresses that make no sense", async () => {
  const room = createAccountRoom();
  fetch.mockResolvedValue(
    Response.json({
      devices: [
        entry({ host: { room, signaling: "https://signal.example" } }),
        entry({ host: { room, signaling: "http://signal.example" } }),
        entry({ host: { room: "../x", signaling: "https://signal.example" } }),
        entry({ id: "short" }),
        entry({ kind: "toaster" }),
        null,
      ],
    }),
  );
  const devices = await directory.list();
  expect(devices.map((device) => device.host?.room)).toEqual([
    room,
    undefined,
    undefined,
  ]);
});

it("renews a refused token once", async () => {
  fetch.mockResolvedValueOnce(new Response(null, { status: 401 }));
  fetch.mockResolvedValueOnce(Response.json({ devices: [] }));
  await expect(directory.list()).resolves.toEqual([]);
  expect(accessToken).toHaveBeenLastCalledWith("old");
  fetch.mockImplementation(() =>
    Promise.resolve(new Response(null, { status: 401 })),
  );
  await expect(directory.list()).rejects.toMatchObject({
    reason: "signed-out",
  });
});

it("tells a refusal from an outage", async () => {
  fetch.mockResolvedValueOnce(
    Response.json({ error: { code: "too_many_devices" } }, { status: 409 }),
  );
  await expect(
    directory.register(identity, "u", { name: "Mac", kind: "desktop" }),
  ).rejects.toMatchObject({ reason: "rejected", code: "too_many_devices" });
  fetch.mockRejectedValueOnce(new Error("offline"));
  await expect(directory.list()).rejects.toMatchObject({
    reason: "unreachable",
  });
  fetch.mockResolvedValueOnce(new Response(null, { status: 404 }));
  await expect(directory.remove(entry().id)).resolves.toBeUndefined();
});
