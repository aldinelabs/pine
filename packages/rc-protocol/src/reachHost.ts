import { type OfferEnvelope, createOffer, verifyAnswer } from "./handshake";
import type { Identity } from "./identity";
import { randomBytes, toBase64Url } from "./encoding";
import { MATCH_NONCE_BYTES, matchCode, readNonce } from "./matchCode";
import { type Fetch, type IceServer, SignalingRoom } from "./signaling";

/** Used when the signaling service has no relay to offer. */
export const FALLBACK_ICE: IceServer[] = [
  { urls: ["stun:stun.cloudflare.com:3478"] },
];
const SIGNALING_TIMEOUT_MS = 10_000;
const ANSWER_TIMEOUT_MS = 15_000;
/** How long someone may take to agree on the other screen. */
export const CONFIRM_TIMEOUT_MS = 120_000;

export type LinkFailure =
  /** The signaling service could not be reached. */
  | "network"
  /** Pine is closed there, or Remote Control is off. */
  | "offline"
  /** The person at the host said no. */
  | "declined"
  /** The host cannot accept devices right now. */
  | "unavailable"
  /** Someone is being asked there already, or was asked too often. */
  | "busy"
  /** The host's Pine is too old. */
  | "outdated"
  /** Nobody is signed in to Aldine Account in the host's Pine. */
  | "signed-out"
  /** The caller gave up. */
  | "cancelled"
  /** The devices could not reach each other, or the answer was not genuine. */
  | "failed";

export class LinkError extends Error {
  constructor(
    readonly reason: LinkFailure,
    options?: ErrorOptions,
  ) {
    super(reason, options);
    this.name = "LinkError";
  }
}

export type LinkStage =
  | { stage: "signaling" | "waiting" | "connecting" }
  /** Someone has to agree on the host; both screens show this code. */
  | { stage: "confirming"; code: string };

/** The part of a WebRTC connection that this needs; the caller makes it. */
export interface OfferingPeer {
  /** Its SDP once the connection candidates are gathered. */
  offer(): Promise<string>;
  accept(answerSdp: string): Promise<void>;
  close(): void;
}

export interface ReachHostOptions<Peer extends OfferingPeer> {
  signaling: string;
  /** The pair's own room, the QR code's, or `host.room` from the directory. */
  room: string;
  identity: Identity;
  /** The only key whose answer is accepted. */
  hostKey: Uint8Array;
  /**
   * `device`: paired before. `pairing`: from a QR code. `account`: found in
   * the account's directory, which may need someone to agree on the host.
   */
  as:
    | { kind: "device" }
    | { kind: "pairing"; secret: Uint8Array }
    | { kind: "account" };
  fetch: Fetch;
  createPeer(iceServers: IceServer[]): Peer | Promise<Peer>;
  onStage?(stage: LinkStage): void;
  signal?: AbortSignal;
  signalingTimeoutMs?: number;
  /** For an answer that needs nobody to agree. */
  answerTimeoutMs?: number;
  confirmTimeoutMs?: number;
}

type Message = Record<string, unknown>;

/** What a host says before its answer. */
const STEPS = new Set(["challenge", "confirming"]);

/** Why the host turned the offer down, or nothing when it did not. */
export function refusal(reply: Message): LinkFailure | undefined {
  if (reply.type === "declined") return "declined";
  if (reply.type !== "unavailable") return undefined;
  return reply.reason === "outdated" ||
    reply.reason === "signed-out" ||
    reply.reason === "busy"
    ? reply.reason
    : "unavailable";
}

/**
 * Whether a host listens in its room, without joining it: joining would push
 * out a device that is just connecting. Undefined when signaling is away.
 */
export async function isHostListening(options: {
  signaling: string;
  room: string;
  fetch: Fetch;
}): Promise<boolean | undefined> {
  const room = new SignalingRoom({
    origin: options.signaling,
    room: options.room,
    role: "client",
    fetch: options.fetch,
    onMessage: () => undefined,
  });
  try {
    // Hosts ignore messages that are not offers.
    return (await room.send({ type: "probe" })).delivered;
  } catch {
    return undefined;
  }
}

/**
 * Meets a host in a signaling room, sends an offer signed with this device's
 * key and checks the signed answer against the key it expects. Resolves with
 * the caller's connection once the answer is applied; the channel opens after
 * that. Rejects with a `LinkError` and the connection closed.
 */
export async function reachHost<Peer extends OfferingPeer>(
  options: ReachHostOptions<Peer>,
): Promise<Peer> {
  const { signal } = options;
  const messages: Message[] = [];
  let heard: () => void = () => undefined;
  let opened: () => void = () => undefined;
  const isOpen = new Promise<void>((resolve) => {
    opened = resolve;
  });
  const room = new SignalingRoom({
    origin: options.signaling,
    room: options.room,
    role: "client",
    fetch: options.fetch,
    onMessage: (message) => {
      messages.push(message);
      heard();
    },
    onState: (state) => state === "open" && opened(),
  });
  let peer: Peer | undefined;
  /** The offer someone is being asked about on the host. */
  let asked: OfferEnvelope | undefined;
  const wait = <T>(work: Promise<T>, ms: number, failure: LinkFailure) =>
    settle(work, ms, failure, signal);
  try {
    if (signal?.aborted) throw new LinkError("cancelled");
    options.onStage?.({ stage: "signaling" });
    room.start();
    const signalingMs = options.signalingTimeoutMs ?? SIGNALING_TIMEOUT_MS;
    await wait(isOpen, signalingMs, "network");
    const nonce = randomBytes(MATCH_NONCE_BYTES);
    peer = await options.createPeer((await room.turn()) ?? FALLBACK_ICE);
    const offer = await createOffer({
      identity: options.identity,
      hostKey: options.hostKey,
      sdp: await peer.offer(),
      now: Date.now(),
      ...(options.as.kind === "pairing"
        ? { pairingSecret: options.as.secret }
        : {}),
      ...(options.as.kind === "account" ? { account: { nonce } } : {}),
    });
    if (signal?.aborted) throw new LinkError("cancelled");
    const sent = await room.send({ type: "offer", offer }).catch(() => {
      throw new LinkError("network");
    });
    if (!sent.delivered) throw new LinkError("offline");
    options.onStage?.({ stage: "waiting" });

    /** The next message about this offer that `pick` accepts. */
    const next = (pick: (message: Message) => boolean) =>
      new Promise<Message>((resolve) => {
        heard = () => {
          const found = messages.find(
            (message) => isAbout(message, offer) && pick(message),
          );
          if (found) resolve(found);
        };
        heard();
      });
    /** The answer or a refusal, or one of the `steps` on the way there. */
    const nextReply = (steps: string[], ms: number, failure: LinkFailure) =>
      wait(
        next(
          ({ type }) =>
            !STEPS.has(String(type)) || steps.includes(String(type)),
        ),
        ms,
        failure,
      );
    const answerMs = options.answerTimeoutMs ?? ANSWER_TIMEOUT_MS;
    const confirmMs = options.confirmTimeoutMs ?? CONFIRM_TIMEOUT_MS;
    let heardReply = await nextReply(
      options.as.kind === "account" ? ["challenge"] : [],
      options.as.kind === "pairing" ? confirmMs : answerMs,
      "offline",
    );
    if (heardReply.type === "challenge") {
      const hostNonce = readNonce(heardReply.nonce);
      if (!hostNonce) throw new LinkError("failed");
      asked = offer;
      await room
        .send({
          type: "reveal",
          session: offer.session,
          nonce: toBase64Url(nonce),
        })
        .catch(() => {
          throw new LinkError("network");
        });
      // The host checks the commitment before anyone gets to see digits.
      heardReply = await nextReply(["confirming"], answerMs, "failed");
      if (heardReply.type === "confirming") {
        const code = await matchCode({
          session: offer.session,
          hostKey: options.hostKey,
          clientKey: options.identity.publicKey,
          hostNonce,
          clientNonce: nonce,
        });
        options.onStage?.({ stage: "confirming", code });
        heardReply = await nextReply([], confirmMs, "declined");
      }
      asked = undefined;
    }
    const refused = refusal(heardReply);
    if (refused) throw new LinkError(refused);
    const verified = await verifyAnswer(heardReply.answer, {
      offer,
      now: Date.now(),
    });
    if (!verified.ok) throw new LinkError("failed");
    if (signal?.aborted) throw new LinkError("cancelled");
    options.onStage?.({ stage: "connecting" });
    await peer.accept((heardReply.answer as { sdp: string }).sdp);
    return peer;
  } catch (error) {
    peer?.close();
    // So that the question goes away there. Losing this only leaves it open.
    if (asked)
      void room
        .send({ type: "withdrawn", session: asked.session })
        .catch(() => undefined);
    throw error instanceof LinkError
      ? error
      : new LinkError("failed", { cause: error });
  } finally {
    room.stop();
  }
}

/** Others may be in the room as well, so only replies to this offer count. */
function isAbout(message: Message, offer: OfferEnvelope): boolean {
  if (message.type === "answer")
    return (
      (message.answer as { session?: unknown } | undefined)?.session ===
      offer.session
    );
  return (
    (message.type === "declined" ||
      message.type === "unavailable" ||
      STEPS.has(String(message.type))) &&
    message.session === offer.session
  );
}

function settle<T>(
  work: Promise<T>,
  ms: number,
  failure: LinkFailure,
  signal: AbortSignal | undefined,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const finish = (act: () => void) => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      act();
    };
    const cancel = () => finish(() => reject(new LinkError("cancelled")));
    const timer = setTimeout(
      () => finish(() => reject(new LinkError(failure))),
      ms,
    );
    if (signal?.aborted) return cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    work.then(
      (value) => finish(() => resolve(value)),
      (error: unknown) =>
        finish(() =>
          reject(error instanceof Error ? error : new Error(String(error))),
        ),
    );
  });
}
