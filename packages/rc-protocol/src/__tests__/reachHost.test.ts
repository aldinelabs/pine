import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAccountRoom } from "../directory";
import { createAnswer, verifyOffer, type OfferEnvelope } from "../handshake";
import { generateIdentity, type Identity } from "../identity";
import { fromBase64Url, randomBytes, toBase64Url } from "../encoding";
import { isCommittedTo, matchCode, readNonce } from "../matchCode";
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

/** A host that goes through the digits as Pine does, then `decide`s. */
function listenWithDigits(
  decide: Answering,
  { hostNonce = randomBytes(32), confirms = true } = {},
) {
  const offers = new Map<string, OfferEnvelope>();
  const codes: string[] = [];
  const revealed: string[] = [];
  listen(
    (offer, send) => {
      offers.set(offer.session, offer);
      return send({
        type: "challenge",
        session: offer.session,
        nonce: toBase64Url(hostNonce),
      });
    },
    vi.fn((message: Record<string, unknown>) => {
      if (message.type !== "reveal") return;
      const offer = offers.get(message.session as string)!;
      const clientNonce = readNonce(message.nonce)!;
      revealed.push(offer.session);
      void (async () => {
        expect(
          await isCommittedTo(
            fromBase64Url(offer.commitment!),
            offer.session,
            clientNonce,
          ),
        ).toBe(true);
        codes.push(
          await matchCode({
            session: offer.session,
            hostKey: host.publicKey,
            clientKey: device.publicKey,
            hostNonce,
            clientNonce,
          }),
        );
        const send = (reply: Record<string, unknown>) => hostRoom!.send(reply);
        if (confirms)
          await send({ type: "confirming", session: offer.session });
        await decide(offer, send);
      })();
    }),
  );
  return { codes, revealed };
}

it("shows the host's digits while someone decides", async () => {
  const stages: LinkStage[] = [];
  const { codes } = listenWithDigits(answerAs(host));
  await expect(reach({ onStage: (stage) => stages.push(stage) })).resolves.toBe(
    peer,
  );
  expect(codes).toHaveLength(1);
  expect(stages).toContainEqual({ stage: "confirming", code: codes[0] });
});

it("shows no digits before the host has checked its nonce", async () => {
  const stages: LinkStage[] = [];
  const { revealed } = listenWithDigits(() => Promise.resolve(), {
    confirms: false,
  });
  await expect(
    reach({
      answerTimeoutMs: 200,
      onStage: (stage) => stages.push(stage),
    }),
  ).rejects.toMatchObject({ reason: "failed" });
  expect(revealed).toHaveLength(1);
  expect(stages.map(({ stage }) => stage)).not.toContain("confirming");
});

it("keeps its nonce from a host that sends none", async () => {
  const onOther = vi.fn();
  listen(
    (offer, send) => send({ type: "challenge", session: offer.session }),
    onOther,
  );
  await expect(reach()).rejects.toMatchObject({ reason: "failed" });
  expect(onOther).not.toHaveBeenCalledWith(
    expect.objectContaining({ type: "reveal" }),
  );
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
  const withdrawn = vi.fn();
  const giveUp = new AbortController();
  listenWithDigits(() => Promise.resolve());
  const heard = hostRoom!;
  const { onMessage } = heard["options"];
  heard["options"].onMessage = (message) => {
    if (message.type === "withdrawn") withdrawn();
    onMessage(message);
  };
  await expect(
    reach({
      signal: giveUp.signal,
      onStage: ({ stage }) => stage === "confirming" && giveUp.abort(),
    }),
  ).rejects.toMatchObject({ reason: "cancelled" });
  await vi.waitFor(() => expect(withdrawn).toHaveBeenCalled());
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
