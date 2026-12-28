import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAccountRoom } from "../directory";
import { createAnswer, verifyOffer, type OfferEnvelope } from "../handshake";
import { generateIdentity, type Identity } from "../identity";
import { matchCode } from "../matchCode";
import {
  isHostListening,
  reachHost,
  type LinkStage,
  type ReachHostOptions,
} from "../reachHost";
import { SignalingRoom, type Fetch } from "../signaling";
import { signalingFetch } from "./signalingFetch";

const signaling = "https://signal.example";
let host: Identity;
let device: Identity;
let room: string;
let fetch: Fetch;
let hostRoom: SignalingRoom | undefined;
const peer = {
  offer: vi.fn(() => Promise.resolve("offer-sdp")),
  accept: vi.fn(() => Promise.resolve()),
  close: vi.fn(),
};

beforeEach(async () => {
  host = await generateIdentity();
  device = await generateIdentity();
  room = createAccountRoom();
  fetch = signalingFetch();
  vi.clearAllMocks();
});
afterEach(() => hostRoom?.stop());

type Answering = (
  offer: OfferEnvelope,
  send: (message: Record<string, unknown>) => Promise<unknown>,
) => Promise<unknown>;

function listen(answer: Answering, onOther = vi.fn()): void {
  hostRoom = new SignalingRoom({
    origin: signaling,
    room,
    role: "host",
    fetch,
    onMessage: (message) => {
      if (message.type === "offer")
        void answer(message.offer as OfferEnvelope, (reply) =>
          hostRoom!.send(reply),
        );
      else onOther(message);
    },
  });
  hostRoom.start();
}

const reach = (options: Partial<ReachHostOptions<typeof peer>> = {}) =>
  reachHost({
    signaling,
    room,
    identity: device,
    hostKey: host.publicKey,
    as: { kind: "account" },
    fetch,
    createPeer: () => peer,
    ...options,
  });

const answerAs =
  (identity: Identity): Answering =>
  async (offer, send) =>
    send({
      type: "answer",
      answer: await createAnswer({
        identity,
        offer,
        sdp: "answer-sdp",
        now: Date.now(),
      }),
    });

it("connects with a signed account offer and no question", async () => {
  const kinds: unknown[] = [];
  listen(async (offer, send) => {
    kinds.push(
      await verifyOffer(offer, {
        hostKey: host.publicKey,
        now: Date.now(),
        isKnownClient: () => false,
      }),
    );
    await answerAs(host)(offer, send);
  });
  await expect(reach()).resolves.toBe(peer);
  expect(kinds).toMatchObject([{ ok: true, kind: "account" }]);
  expect(peer.accept).toHaveBeenCalledWith("answer-sdp");
  expect(peer.close).not.toHaveBeenCalled();
});

it("shows the code while someone decides", async () => {
  const stages: LinkStage[] = [];
  listen(async (offer, send) => {
    await send({ type: "confirming", session: offer.session });
    await answerAs(host)(offer, send);
  });
  await reach({ onStage: (stage) => stages.push(stage) });
  expect(stages).toContainEqual({
    stage: "confirming",
    code: await matchCode(host.publicKey, device.publicKey),
  });
});

it("refuses an answer signed with another key", async () => {
  listen(answerAs(await generateIdentity()));
  await expect(reach()).rejects.toMatchObject({ reason: "failed" });
  expect(peer.accept).not.toHaveBeenCalled();
  expect(peer.close).toHaveBeenCalled();
});

it("says why the host does not connect", async () => {
  await expect(reach()).rejects.toMatchObject({ reason: "offline" });
  listen((offer, send) => send({ type: "declined", session: offer.session }));
  await expect(reach()).rejects.toMatchObject({ reason: "declined" });
  hostRoom?.stop();
  listen((offer, send) =>
    send({ type: "unavailable", session: offer.session, reason: "outdated" }),
  );
  await expect(reach()).rejects.toMatchObject({ reason: "outdated" });
  hostRoom?.stop();
  // A host that does not know the account stays silent.
  listen(() => Promise.resolve());
  await expect(reach({ answerTimeoutMs: 20 })).rejects.toMatchObject({
    reason: "offline",
  });
});

it("ignores replies to someone else's offer", async () => {
  listen(async (offer, send) => {
    await send({ type: "declined", session: "other" });
    await answerAs(host)(offer, send);
  });
  await expect(reach()).resolves.toBe(peer);
});

it("takes the question back when the person gives up", async () => {
  const onOther = vi.fn();
  const giveUp = new AbortController();
  listen(
    (offer, send) => send({ type: "confirming", session: offer.session }),
    onOther,
  );
  await expect(
    reach({
      signal: giveUp.signal,
      onStage: ({ stage }) => stage === "confirming" && giveUp.abort(),
    }),
  ).rejects.toMatchObject({ reason: "cancelled" });
  await vi.waitFor(() =>
    expect(onOther).toHaveBeenCalledWith(
      expect.objectContaining({ type: "withdrawn" }),
    ),
  );
});

it("tells whether a host listens", async () => {
  const at = { signaling, room, fetch };
  expect(await isHostListening(at)).toBe(false);
  listen(() => Promise.resolve());
  expect(await isHostListening(at)).toBe(true);
  expect(
    await isHostListening({
      ...at,
      fetch: () => Promise.reject(new Error("offline")),
    }),
  ).toBeUndefined();
});
