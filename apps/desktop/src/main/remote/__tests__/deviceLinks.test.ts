// @vitest-environment node
import { createServer, type Server } from "node:http";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  DeviceDirectory,
  SignalingRoom,
  createOffer,
  generateIdentity,
  matchCode,
  randomBytes,
  readNonce,
  toBase64Url,
  toDeviceId,
  type Identity,
  type OfferEnvelope,
} from "@pine/rc-protocol";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AccountDevices } from "../accountDevices";
import type { DeviceLinkState } from "../deviceLink";
import { DeviceLinks, type DeviceUse } from "../deviceLinks";
import { RemoteHost } from "../rcHost";
import { RemoteControlStore } from "../rcStore";
import { FakeDirectory } from "./fakeDirectory";
import { startFakeSignaling } from "./fakeSignaling";
import { until } from "./phoneSim";

const COOKIE = "pine_web_1=signed";
const WAIT = 8_000;

let directory: string;
let accounts: FakeDirectory;
let signaling: Awaited<ReturnType<typeof startFakeSignaling>>;
let web: Server;
let pines: Pine[];
let rooms: SignalingRoom[];

/** What one computer runs, with an account that a test signs in and out. */
class Pine {
  userId: string | undefined;
  isInYolo = false;
  hasCloudFeatures = true;
  store!: RemoteControlStore;
  account!: AccountDevices;
  host!: RemoteHost;
  links!: DeviceLinks;

  static async start(name: string, userId: string | undefined, isOn = false) {
    const pine = new Pine();
    pine.userId = userId;
    const file = path.join(directory, `${name}.json`);
    await writeFile(file, JSON.stringify({ signaling: signaling.origin }));
    pine.store = new RemoteControlStore(file);
    await pine.store.load();
    pine.account = new AccountDevices({
      store: pine.store,
      directory: new DeviceDirectory({
        origin: accounts.origin,
        fetch: accounts.fetch,
        accessToken: () => Promise.resolve(pine.userId!),
      }),
      userId: () => pine.userId,
      isOn: () => pine.hasCloudFeatures,
      name,
      kind: "desktop",
      onRemoved: () => void pine.host.takenOut(),
      onRenewed: () => void pine.host.membershipEnded(),
    });
    pine.host = new RemoteHost({
      store: pine.store,
      fetch,
      web: () => ({
        origin: `http://127.0.0.1:${(web.address() as AddressInfo).port}`,
        cookie: () => COOKIE,
      }),
      pageOrigin: "https://rc.aldine.cn",
      version: "0.44.1",
      hostName: name,
      approve: () => Promise.resolve(true),
      account: pine.account,
      asksNothing: () => pine.isInYolo,
      backoff: () => 5,
      gatherTimeoutMs: 3000,
    });
    pine.links = new DeviceLinks({
      store: pine.store,
      account: pine.account,
      host: pine.host,
      fetch,
    });
    pines.push(pine);
    if (isOn) await pine.host.enable();
    pine.account.start();
    await pine.account.ensureRegistered();
    return pine;
  }

  id() {
    return this.account.ownId();
  }

  async signIn(userId: string | undefined) {
    this.userId = userId;
    this.host.accountChanged();
    this.links.accountChanged();
    await until(() => this.store.membership?.userId === userId, WAIT);
  }

  stop() {
    this.links.closeAll();
    this.account.stop();
    this.host.stop();
  }
}

beforeEach(async () => {
  pines = [];
  rooms = [];
  accounts = new FakeDirectory();
  directory = await mkdtemp(path.join(tmpdir(), "pine-device-links-"));
  signaling = await startFakeSignaling();
  web = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      if (request.headers.cookie !== COOKIE) {
        response.writeHead(401).end();
        return;
      }
      response.writeHead(200, { "Content-Type": "text/plain" });
      response.end(
        `${request.method} ${request.url} ${Buffer.concat(chunks).toString()}`,
      );
    });
  });
  await new Promise<void>((resolve) => web.listen(0, "127.0.0.1", resolve));
});

afterEach(async () => {
  for (const room of rooms) room.stop();
  for (const pine of pines) pine.stop();
  web.closeAllConnections();
  await new Promise((resolve) => web.close(resolve));
  await signaling.close();
  await rm(directory, { recursive: true, force: true, maxRetries: 5 });
});

/** Opens another device and remembers everything its window would hear. */
function open(from: Pine, id: string) {
  const states: DeviceLinkState[] = [];
  const link = from.links.connect(id, (state) => states.push(state));
  return { link, states };
}

const reaches = (link: DeviceUse, state: DeviceLinkState["state"]) =>
  until(() => link.state.state === state, WAIT);

async function ask(desk: Pine, laptop: Pine) {
  const opened = open(laptop, await desk.id());
  expect(await until(() => desk.host.requests.list().length > 0, WAIT)).toBe(
    true,
  );
  return { ...opened, request: desk.host.requests.list()[0] };
}

async function connect(desk: Pine, laptop: Pine) {
  const { link, states, request } = await ask(desk, laptop);
  desk.host.requests.answer(request.id, true);
  expect(await reaches(link, "connected")).toBe(true);
  return { link, states };
}

const nonce = randomBytes(32);

/** Speaks in the desk's room for the account's devices, as anyone could. */
async function stranger(desk: Pine, { shows = nonce } = {}) {
  const heard: Array<Record<string, unknown>> = [];
  let isOpen = false;
  const room = new SignalingRoom({
    origin: signaling.origin,
    room: await desk.store.accountRoom(),
    role: "client",
    fetch,
    onMessage: (message) => {
      heard.push(message);
      if (message.type === "challenge")
        void room.send({
          type: "reveal",
          session: message.session,
          nonce: toBase64Url(shows),
        });
    },
    onState: (state) => (isOpen = state === "open"),
  });
  rooms.push(room);
  room.start();
  await until(() => isOpen, WAIT);
  return {
    heard,
    offer: async (identity: Identity, change: Partial<OfferEnvelope> = {}) => {
      const offer = await createOffer({
        identity,
        hostKey: (await desk.store.hostIdentity()).publicKey,
        sdp: "v=0",
        now: Date.now(),
        account: { nonce },
      });
      const sent = { ...offer, ...change };
      await room.send({ type: "offer", offer: sent });
      return sent;
    },
    resend: (offer: OfferEnvelope) => room.send({ type: "offer", offer }),
  };
}

/** Long enough for an offer that is going to be answered to be. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 300));

describe("opening another device of the account", () => {
  it("asks there with the same digits, then answers with that Pine", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const { link, states, request } = await ask(desk, laptop);
    expect(request).toMatchObject({ name: "Laptop", kind: "desktop" });
    expect(await reaches(link, "confirming")).toBe(true);
    expect(link.state).toEqual({ state: "confirming", code: request.code });
    expect(desk.store.devices()).toEqual([]);

    desk.host.requests.answer(request.id, true);
    expect(await reaches(link, "connected")).toBe(true);
    expect(states.map(({ state }) => state)).toEqual([
      "connecting",
      "confirming",
      "connected",
    ]);
    const answer = await link.handle(
      new Request("https://device.test/api/rpc?a=1", {
        method: "POST",
        body: "hello",
        headers: { Cookie: "someone=else" },
      }),
    );
    expect(answer.status).toBe(200);
    expect(await answer.text()).toBe("POST /api/rpc?a=1 hello");
    expect(
      await until(() => desk.store.devices()[0]?.name === "Laptop", WAIT),
    ).toBe(true);
    expect(await laptop.links.devices()).toMatchObject({
      status: "ready",
      devices: [
        { name: "Desk", isPaired: true, isOnline: true, isThisDevice: false },
        { name: "Laptop", isOnline: true, isThisDevice: true },
      ],
    });
  }, 30_000);

  it("lets it in without asking while a conversation is in YOLO", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    desk.isInYolo = true;
    const { link, states } = open(laptop, await desk.id());
    expect(await reaches(link, "connected")).toBe(true);
    expect(states.map(({ state }) => state)).not.toContain("confirming");
    expect(desk.host.requests.list()).toEqual([]);
    expect(desk.store.devices()).toMatchObject([{ name: "Laptop" }]);
  });

  it("still answers no other account in YOLO", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const other = await Pine.start("Other", "bob");
    desk.isInYolo = true;
    const { heard, offer } = await stranger(desk);
    await offer(await other.store.hostIdentity());
    await offer(await generateIdentity());
    await settled();
    expect(heard).toEqual([]);
    expect(desk.store.devices()).toEqual([]);
  });

  it("asks nobody the second time", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const first = await connect(desk, laptop);
    laptop.links.disconnect(first.link);
    const second = open(laptop, await desk.id());
    expect(await reaches(second.link, "connected")).toBe(true);
    expect(second.states.map(({ state }) => state)).toEqual([
      "connecting",
      "connected",
    ]);
  }, 30_000);

  it("comes back by itself, and requests wait for it", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const { link, states } = await connect(desk, laptop);
    await until(() => desk.store.devices().length > 0, WAIT);
    desk.host.stop();
    expect(await reaches(link, "reconnecting")).toBe(true);
    const answer = link.handle(new Request("https://device.test/late"));
    await desk.host.start();
    expect(await (await answer).text()).toBe("GET /late ");
    expect(states.at(-1)).toEqual({ state: "connected" });
  }, 30_000);

  it("takes longer each time while connections end as soon as they are made", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const { link } = await connect(desk, laptop);
    await until(() => desk.store.devices().length > 0, WAIT);
    const waits: number[] = [];
    for (let time = 0; time < 2; time += 1) {
      desk.host.stop();
      expect(await reaches(link, "reconnecting")).toBe(true);
      const since = Date.now();
      await desk.host.start();
      expect(await reaches(link, "connected")).toBe(true);
      waits.push(Date.now() - since);
    }
    expect(waits[0]).toBeGreaterThan(400);
    expect(waits[1]).toBeGreaterThan(900);
  }, 30_000);

  it("shares one connection until the last one leaves", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const { link } = await connect(desk, laptop);
    const second = open(laptop, await desk.id());
    expect(second.link.state).toEqual({ state: "connected" });
    laptop.links.disconnect(link);
    const answer = await second.link.handle(new Request("https://d.test/x"));
    expect(await answer.text()).toBe("GET /x ");
    laptop.links.disconnect(second.link);
    expect(
      await until(() => !desk.host.status().devices[0]?.online, WAIT),
    ).toBe(true);
  }, 30_000);

  it("asks nobody for what no person wants to see", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const quiet = laptop.links.connect(await desk.id(), () => undefined, {
      isWanted: false,
    });
    expect(await reaches(quiet, "failed")).toBe(true);
    expect(desk.host.requests.list()).toEqual([]);
    // A person asks, then gives up; the other one goes on without asking.
    const { link } = await ask(desk, laptop);
    laptop.links.disconnect(link);
    expect(
      await until(() => desk.host.requests.list().length === 0, WAIT),
    ).toBe(true);
    expect(await reaches(quiet, "failed")).toBe(true);
    expect(desk.host.requests.list()).toEqual([]);
  }, 30_000);

  it("stops when the person there says no", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const { link, request } = await ask(desk, laptop);
    desk.host.requests.answer(request.id, false);
    expect(await reaches(link, "failed")).toBe(true);
    expect(link.state).toEqual({ state: "failed", problem: "declined" });
    expect(desk.store.devices()).toEqual([]);
    expect(
      (await link.handle(new Request("https://device.test/"))).status,
    ).toBe(503);
  }, 30_000);

  it("takes its question back when the window is closed", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const { link } = await ask(desk, laptop);
    await reaches(link, "confirming");
    laptop.links.disconnect(link);
    expect(
      await until(() => desk.host.requests.list().length === 0, WAIT),
    ).toBe(true);
  }, 30_000);

  it("says when Remote Control is off there, or Pine is closed", async () => {
    const desk = await Pine.start("Desk", "ann");
    const laptop = await Pine.start("Laptop", "ann");
    const off = open(laptop, await desk.id());
    expect(await reaches(off.link, "failed")).toBe(true);
    expect(off.link.state).toMatchObject({ problem: "remote-off" });
    await desk.host.enable();
    await desk.account.ensureRegistered();
    desk.host.stop();
    const closed = open(laptop, await desk.id());
    expect(await reaches(closed.link, "failed")).toBe(true);
    expect(closed.link.state).toMatchObject({ problem: "offline" });
  }, 30_000);
});

describe("leaving the account", () => {
  it("cuts a removed device off, and asks anew when it is back", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const { link } = await connect(desk, laptop);
    await until(() => desk.store.devices().length > 0, WAIT);
    await desk.links.remove(await laptop.id());
    expect(desk.store.devices()).toEqual([]);
    expect(await until(() => link.state.state !== "connected", WAIT)).toBe(
      true,
    );
    laptop.links.disconnect(link);
    // Neither a restart nor opening a device brings it back by itself.
    laptop.account.update();
    const refused = open(laptop, await desk.id());
    expect(await reaches(refused.link, "failed")).toBe(true);
    expect(refused.link.state).toMatchObject({ problem: "removed" });
    laptop.links.disconnect(refused.link);
    expect(desk.host.requests.list()).toEqual([]);

    await laptop.host.enable();
    await laptop.account.ensureRegistered();
    const again = await ask(desk, laptop);
    expect(again.link.state.state).not.toBe("connected");
  }, 30_000);

  it("turns Remote Control off on a device that was taken out", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const { link } = await connect(desk, laptop);
    await until(() => desk.store.devices().length > 0, WAIT);
    await laptop.links.remove(await desk.id());
    await desk.account.list();
    expect(await until(() => !desk.store.enabled, WAIT)).toBe(true);
    expect(desk.host.status()).toMatchObject({
      enabled: false,
      takenOut: true,
      devices: [],
    });
    expect(await until(() => link.state.state !== "connected", WAIT)).toBe(
      true,
    );
    // It says so after a restart as well, until it is turned on again.
    desk.account.update();
    await expect(desk.account.ensureRegistered()).rejects.toMatchObject({
      code: "device_removed",
    });
    expect(accounts.devices("ann").has(await desk.id())).toBe(false);

    await desk.host.enable();
    await desk.account.ensureRegistered();
    expect(desk.host.status()).not.toHaveProperty("takenOut");
    expect(accounts.devices("ann").has(await desk.id())).toBe(true);
  }, 30_000);

  it("stays when only its entry in the list went", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    accounts.devices("ann").delete(await desk.id());
    expect((await desk.account.list()).map(({ name }) => name)).toEqual([
      "Desk",
    ]);
    expect(desk.store.enabled).toBe(true);
  }, 30_000);

  it("ends what was agreed to when the host signs out", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const { link } = await connect(desk, laptop);
    await until(() => desk.store.devices().length > 0, WAIT);
    await desk.signIn(undefined);
    expect(await until(() => desk.store.devices().length === 0, WAIT)).toBe(
      true,
    );
    expect(await until(() => link.state.state !== "connected", WAIT)).toBe(
      true,
    );
  }, 30_000);

  it("lists a device again when someone signs in to it again", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    await desk.account.leave();
    await desk.signIn(undefined);
    expect(accounts.devices("ann").size).toBe(0);
    await desk.signIn("ann");
    expect(accounts.devices("ann").size).toBe(1);
  }, 30_000);

  it("closes the window's connection when this computer signs out", async () => {
    const desk = await Pine.start("Desk", "ann", true);
    const laptop = await Pine.start("Laptop", "ann");
    const { link } = await connect(desk, laptop);
    await laptop.signIn(undefined);
    expect(await reaches(link, "failed")).toBe(true);
    expect(link.state).toMatchObject({ problem: "not-signed-in" });
  }, 30_000);
});

describe("a request that is not what it says", () => {
  let desk: Pine;
  let laptop: Identity;

  beforeEach(async () => {
    desk = await Pine.start("Desk", "ann", true);
    laptop = await generateIdentity();
    accounts.devices("ann").set(toDeviceId(laptop.publicKey), {
      id: toDeviceId(laptop.publicKey),
      name: "Laptop",
      kind: "desktop",
      createdAt: 1,
      lastSeenAt: 1,
    });
  });

  it("is asked about only when it is genuine", async () => {
    const { offer, heard } = await stranger(desk);
    const { session } = await offer(laptop);
    expect(await until(() => heard.length > 1, WAIT)).toBe(true);
    expect(heard.map(({ type }) => type)).toEqual(["challenge", "confirming"]);
    expect(desk.host.requests.list()).toMatchObject([
      {
        name: "Laptop",
        code: await matchCode({
          session,
          hostKey: (await desk.store.hostIdentity()).publicKey,
          clientKey: laptop.publicKey,
          hostNonce: readNonce(heard[0].nonce)!,
          clientNonce: nonce,
        }),
      },
    ]);
  });

  it("is dropped without a word when the nonce is another one", async () => {
    const { offer, heard } = await stranger(desk, { shows: randomBytes(32) });
    await offer(laptop);
    expect(await until(() => heard.length > 0, WAIT)).toBe(true);
    await settled();
    expect(heard.map(({ type }) => type)).toEqual(["challenge"]);
    expect(desk.host.requests.list()).toEqual([]);
  });

  it("hears when someone is being asked about another", async () => {
    const other = await Pine.start("Other", "ann");
    await ask(desk, other);
    const { offer, heard } = await stranger(desk);
    await offer(laptop);
    expect(await until(() => heard.length > 0, WAIT)).toBe(true);
    expect(heard[0]).toMatchObject({ type: "unavailable", reason: "busy" });
    expect(desk.host.requests.list()).toMatchObject([{ name: "Other" }]);
  });

  it("is ignored from a device of another account", async () => {
    const other = await Pine.start("Other", "bob");
    const { offer, heard } = await stranger(desk);
    await offer(await other.store.hostIdentity());
    await settled();
    expect(heard).toEqual([]);
    expect(desk.host.requests.list()).toEqual([]);
  });

  it("is ignored when forged, changed or signed by another key", async () => {
    const { offer, heard } = await stranger(desk);
    const thief = await generateIdentity();
    await offer(thief, { clientKey: toDeviceId(laptop.publicKey) });
    await offer(laptop, { clientKey: toDeviceId(thief.publicKey) });
    await offer(laptop, { sdp: "v=0 changed" });
    await offer(laptop, { kind: undefined });
    await offer(laptop, { hostKey: toDeviceId(thief.publicKey) });
    await offer(laptop, { timestamp: Date.now() - 60 * 60_000 });
    await settled();
    expect(heard).toEqual([]);
    expect(desk.host.requests.list()).toEqual([]);
  });

  it("is asked about once when it is played back", async () => {
    const { offer, resend, heard } = await stranger(desk);
    const sent = await offer(laptop);
    await until(() => desk.host.requests.list().length > 0, WAIT);
    desk.host.requests.answer(desk.host.requests.list()[0].id, false);
    await until(() => heard.length === 3, WAIT);
    await resend(sent);
    await settled();
    expect(heard.map(({ type }) => type)).toEqual([
      "challenge",
      "confirming",
      "declined",
    ]);
    expect(desk.host.requests.list()).toEqual([]);
  });

  it("is ignored while the directory cannot say who it is", async () => {
    const { offer, heard } = await stranger(desk);
    accounts.isReachable = false;
    await offer(laptop);
    await settled();
    expect(heard).toEqual([]);
    expect(desk.host.requests.list()).toEqual([]);
  });
});

describe("without the cloud features", () => {
  const follow = (pine: Pine, isOn: boolean) => {
    pine.hasCloudFeatures = isOn;
    pine.host.accountChanged();
    pine.links.accountChanged();
  };

  it("is on no list and listens to no device of the account", async () => {
    const desk = await Pine.start("desk", "ann", true);
    const id = await desk.id();
    expect(accounts.devices("ann").has(id)).toBe(true);
    follow(desk, false);
    expect(desk.account.userId).toBeUndefined();
    await until(() => desk.store.membership === undefined, WAIT);
    // Pairing by code goes on.
    expect(desk.host.status().enabled).toBe(true);

    follow(desk, true);
    await until(() => desk.store.membership?.userId === "ann", WAIT);
  });

  it("does not bring a removed device back once they are there again", async () => {
    const desk = await Pine.start("desk", "ann", true);
    const laptop = await Pine.start("laptop", "ann");
    await laptop.links.remove(await desk.id());
    follow(desk, false);
    follow(desk, true);
    await desk.account.ensureRegistered().catch(() => undefined);
    expect(accounts.devices("ann").has(await desk.id())).toBe(false);
  });
});
