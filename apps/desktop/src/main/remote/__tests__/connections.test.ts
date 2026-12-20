// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  createOffer,
  deriveRoomId,
  generateIdentity,
  randomBytes,
  type Identity,
} from "@pine/rc-protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PeerHandle } from "../peer";
import { RemoteHost } from "../rcHost";
import { RemoteControlStore } from "../rcStore";
import { startFakeSignaling } from "./fakeSignaling";

/** A native connection, which must be closed whatever happens to the offer. */
class FakePeer implements PeerHandle {
  closed = false;
  answer = () => Promise.resolve("v=0");
  onChannel = () => undefined;
  onState = () => undefined;
  close = () => {
    this.closed = true;
  };
}

let directory: string;
let store: RemoteControlStore;
let signaling: Awaited<ReturnType<typeof startFakeSignaling>>;
let host: RemoteHost;
let device: Identity;
let room: string;
let peers: FakePeer[];
/** Holds the relay list back until called, one per offer being answered. */
let relays: Array<() => void>;
const releasePeers = vi.fn();

beforeEach(async () => {
  peers = [];
  relays = [];
  releasePeers.mockReset();
  directory = await mkdtemp(path.join(tmpdir(), "pine-rc-connections-"));
  signaling = await startFakeSignaling();
  const file = path.join(directory, "remote-control.json");
  await writeFile(file, JSON.stringify({ signaling: signaling.origin }));
  store = new RemoteControlStore(file);
  await store.load();
  device = await generateIdentity();
  const secret = randomBytes(32);
  room = await deriveRoomId(secret, "device");
  await store.addDevice(device.publicKey, "Phone", secret, Date.now());
  host = new RemoteHost({
    store,
    fetch: async (url, init) => {
      if (String(url).includes("/turn"))
        await new Promise<void>((resolve) => relays.push(resolve));
      return fetch(url, init);
    },
    web: () => ({ origin: "http://127.0.0.1:1", cookie: () => undefined }),
    pageOrigin: "https://rc.aldine.cn",
    version: "0.29.0",
    approve: () => Promise.resolve(true),
    createPeer: () => {
      const peer = new FakePeer();
      peers.push(peer);
      return Promise.resolve(peer);
    },
    releasePeers,
  });
  await host.enable();
});

afterEach(async () => {
  host.stop();
  for (const release of relays) release();
  await signaling.close();
  await rm(directory, { recursive: true, force: true });
});

async function sendOffer(): Promise<void> {
  const identity = await store.hostIdentity();
  const offer = await createOffer({
    identity: device,
    hostKey: identity.publicKey,
    sdp: "v=0",
    now: Date.now(),
  });
  await fetch(`${signaling.origin}/rc/v1/rooms/${room}/messages?role=client`, {
    method: "POST",
    body: JSON.stringify({ type: "offer", offer }),
  });
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

describe("a device's connections", () => {
  it("keeps one when two offers arrive together, and closes it at the end", async () => {
    await sendOffer();
    await sendOffer();
    await vi.waitFor(() => expect(relays).toHaveLength(2));
    for (const release of relays) release();
    await vi.waitFor(() => expect(peers.length).toBeGreaterThan(0));
    await settle();
    expect(peers.filter((peer) => !peer.closed)).toHaveLength(1);

    host.stop();
    expect(peers.filter((peer) => !peer.closed)).toEqual([]);
  });

  it("opens none for an offer still being answered when it stops", async () => {
    await sendOffer();
    await vi.waitFor(() => expect(relays).toHaveLength(1));
    host.stop();
    relays[0]();
    await settle();
    expect(peers.filter((peer) => !peer.closed)).toEqual([]);
  });

  it("opens none for a device removed while its offer is answered", async () => {
    await sendOffer();
    await vi.waitFor(() => expect(relays).toHaveLength(1));
    await host.removeDevice(host.status().devices[0].id);
    relays[0]();
    await settle();
    expect(peers.filter((peer) => !peer.closed)).toEqual([]);
  });

  it("frees the native library once every connection is closed", async () => {
    await sendOffer();
    await vi.waitFor(() => expect(relays).toHaveLength(1));
    relays[0]();
    await vi.waitFor(() => expect(peers).toHaveLength(1));
    await settle();
    releasePeers.mockImplementation(() =>
      expect(peers.every((peer) => peer.closed)).toBe(true),
    );
    host.dispose();
    expect(releasePeers).toHaveBeenCalledOnce();
  });
});
