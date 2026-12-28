import {
  FALLBACK_ICE,
  GATHER_MAX_MS,
  ReplayGuard,
  SignalingRoom,
  createAnswer,
  createPairing,
  decodeFrame,
  deriveRoomId,
  encodeFrame,
  fingerprint,
  fromBase64Url,
  MATCH_NONCE_BYTES,
  isCommittedTo,
  matchCode,
  readNonce,
  pairingUrl,
  randomBytes,
  toBase64Url,
  toDeviceId,
  verifyOffer,
  type AccountDevice,
  type Fetch,
  type OfferEnvelope,
  type OfferResult,
} from "@pine/rc-protocol";
import { needsUpdateForRemote } from "../../shared/remoteCompatibility";
import type { RemoteStatus } from "../../shared/remoteControl";
import { isValidVersion } from "../../shared/semver";
import {
  nodePeer,
  releasePeers,
  type ChannelHandle,
  type PeerFactory,
  type PeerHandle,
} from "./peer";
import type { AccountDevices } from "./accountDevices";
import { LinkRequests } from "./linkRequests";
import type { AccountMembership, RemoteControlStore } from "./rcStore";
import { Tunnel } from "./tunnel";

const CONNECT_TIMEOUT_MS = 30_000;
/** Written by the page's build, `apps/rc-web/vite.config.ts`. */
const PAGE_VERSION_PATH = "/version.json";
const VERSION_CHECK_INTERVAL_MS = 30 * 60_000;
const VERSION_CHECK_TIMEOUT_MS = 10_000;
/** How soon a device taken out of the account loses its connection. */
const MEMBER_CHECK_INTERVAL_MS = 5 * 60_000;
/** A device that connects waits no longer than this for the directory. */
const MEMBER_CHECK_TIMEOUT_MS = 4_000;
/** Until the device sends its own name. */
const DEFAULT_DEVICE_NAME = "Device";

export interface PairingRequest {
  /** Fingerprint of the device's key, for the person to recognise. */
  fingerprint: string;
}

export interface RemoteHostOptions {
  store: RemoteControlStore;
  fetch: Fetch;
  /** The local web server's origin and cookie, or nothing while it is off. */
  web: () => { origin: string; cookie: () => string | undefined } | undefined;
  /** Where devices open the Pine page, such as https://rc.aldine.cn. */
  pageOrigin: string;
  /** This computer's name, which the device shows in its list. */
  hostName?: string;
  /** Asks the person at this computer whether a new device may pair. */
  approve: (request: PairingRequest) => Promise<boolean>;
  /**
   * Whether someone is signed in to Aldine Account. Left out where Remote
   * Control needs no account: nothing is asked for.
   */
  signedIn?: () => boolean;
  /** The account's other devices, which may ask to connect without a code. */
  account?: AccountDevices;
  /** Devices of the account wait for an answer, or none does any more. */
  onRequests?(): void;
  /** Whether a conversation is in YOLO, where Pine never asks anything. */
  asksNothing?(): boolean;
  /** This Pine's version. */
  version: string;
  /**
   * The newest version Pine can install here, or undefined where Pine cannot
   * update itself. Without it, versions are not compared.
   */
  releasedVersion?: () => Promise<string | undefined>;
  createPeer?: PeerFactory;
  /** Frees what `createPeer` made, before the process ends. */
  releasePeers?: () => void;
  now?: () => number;
  /** Called whenever what the settings page shows has changed. */
  onChange?(): void;
  backoff?: (attempt: number) => number;
  gatherTimeoutMs?: number;
  connectTimeoutMs?: number;
  confirmTimeoutMs?: number;
  memberCheckIntervalMs?: number;
}

interface Pairing {
  secret: Uint8Array;
  room: SignalingRoom;
  expiresAt: number;
  url: string;
  timer: ReturnType<typeof setTimeout>;
  /** A device is waiting for the person to approve it. */
  busy: boolean;
}

interface Connection {
  peer: PeerHandle;
  channel?: ChannelHandle;
  tunnel?: Tunnel;
  timer: ReturnType<typeof setTimeout>;
  closed: boolean;
}

type RoomKind =
  | { kind: "pairing" }
  | { kind: "device"; deviceId: string }
  /** Where devices of the account that are not paired yet ask. */
  | { kind: "account" };

type AccountOffer = Extract<OfferResult, { kind: "account" }>;

/** A device whose offer is being answered. */
interface Caller {
  id: string;
  key: Uint8Array;
  /** Set when it gets a new room secret, and is saved, once connected. */
  pairing?: { name: string; account?: AccountMembership };
}

/**
 * Lets paired devices reach this computer's local web server without port
 * forwarding. It listens in each device's room (and in the QR code's room while
 * pairing), checks every offer against the keys it knows, and for a verified
 * one builds a WebRTC connection whose DataChannel feeds the tunnel.
 */
export class RemoteHost {
  private readonly deviceRooms = new Map<string, SignalingRoom>();
  private readonly connections = new Map<string, Connection>();
  /** The newest offer each device is being answered for. */
  private readonly answering = new Map<string, symbol>();
  private readonly replay = new ReplayGuard();
  private pairing: Pairing | undefined;
  private stopped = true;
  private hostFingerprintCache: string | undefined;
  private outdated: RemoteStatus["outdated"];
  private versionTimer: ReturnType<typeof setInterval> | undefined;
  private memberTimer: ReturnType<typeof setInterval> | undefined;
  private accountRoom: { id: string; room: SignalingRoom } | undefined;
  /** Devices of the account that wait for someone to agree. */
  readonly requests: LinkRequests;

  constructor(private readonly options: RemoteHostOptions) {
    this.requests = new LinkRequests({
      onChange: () => options.onRequests?.(),
      timeoutMs: options.confirmTimeoutMs,
    });
  }

  private now(): number {
    return (this.options.now ?? Date.now)();
  }

  private changed(): void {
    this.options.onChange?.();
  }

  private get needsAccount(): boolean {
    return this.options.signedIn?.() === false;
  }

  /** Why no device may connect or pair for now, though Remote Control is on. */
  private get pause(): "signed-out" | "outdated" | undefined {
    if (this.needsAccount) return "signed-out";
    return this.outdated ? "outdated" : undefined;
  }

  /**
   * Someone signed in or out. Signing out pauses Remote Control like an
   * outdated Pine does: it stays on and paired, and signing in resumes it.
   */
  accountChanged(): void {
    void this.followAccount().catch((error: unknown) =>
      console.error("Remote Control did not follow the account.", error),
    );
    if (!this.options.signedIn) return;
    if (this.needsAccount) {
      this.cancelPairing();
      this.dropAll();
    }
    this.changed();
  }

  /**
   * What was agreed to within an account ends with it; signing in again, even
   * to the same one, asks anew.
   */
  private async followAccount(): Promise<void> {
    const { account, store } = this.options;
    if (!account) return;
    this.requests.cancelAll();
    await this.forgetAccounts(account.userId);
    if (!account.userId) await store.setMembership(undefined);
    await this.syncRooms();
    account.accountChanged();
  }

  /** Disconnects and forgets the account's devices, except those of `keep`. */
  private async forgetAccounts(keep?: string): Promise<void> {
    const { store } = this.options;
    const before = store.devices();
    await store.forgetAccounts(keep);
    const forgotten = before.filter(({ id }) => !store.device(id));
    for (const { id } of forgotten) this.drop(id);
    if (forgotten.length > 0) this.changed();
  }

  /**
   * Someone took this device out of the account, perhaps because it is lost:
   * Remote Control goes off here until the person turns it on again.
   */
  async takenOut(): Promise<void> {
    await this.options.store.takeOut();
    this.stop();
    this.changed();
  }

  /** This device is in the account anew, so every device of it asks again. */
  async membershipEnded(): Promise<void> {
    this.requests.cancelAll();
    await this.forgetAccounts();
    await this.syncRooms();
  }

  /** Disconnects devices that are no longer in the account. */
  async checkMembers(): Promise<void> {
    const { account, store } = this.options;
    const userId = account?.userId;
    if (!account || !userId) return;
    const members = await account.list();
    if (account.userId !== userId) return;
    for (const device of store.devices()) {
      if (device.account?.userId !== userId) continue;
      const member = members.find(({ id }) => id === device.id);
      if (member?.createdAt !== device.account.createdAt)
        await this.removeDevice(device.id);
    }
  }

  /** Starts listening for paired devices if Remote Control is on. */
  async start(): Promise<void> {
    this.stopped = false;
    if (!this.options.store.enabled) return;
    void this.checkVersion();
    clearInterval(this.versionTimer);
    this.versionTimer = setInterval(
      () => void this.checkVersion(),
      VERSION_CHECK_INTERVAL_MS,
    );
    this.versionTimer.unref?.();
    clearInterval(this.memberTimer);
    this.memberTimer = setInterval(() => {
      const { store } = this.options;
      if ([...this.connections.keys()].some((id) => store.device(id)?.account))
        void this.checkMembers().catch(() => undefined);
    }, this.options.memberCheckIntervalMs ?? MEMBER_CHECK_INTERVAL_MS);
    this.memberTimer.unref?.();
    await this.syncRooms();
  }

  /**
   * Pauses Remote Control while this Pine is too old for the remote page, and
   * resumes it once it is not. When either version cannot be read, the last
   * result stands. Devices' rooms stay open, so a device hears why.
   */
  async checkVersion(): Promise<void> {
    const { releasedVersion, version } = this.options;
    if (!releasedVersion || this.stopped || !this.options.store.enabled) return;
    let page: string | undefined;
    let released: string | undefined;
    try {
      [page, released] = await Promise.all([
        this.pageVersion(),
        releasedVersion(),
      ]);
    } catch {
      return;
    }
    if (!page || !released || this.stopped) return;
    const outdated = needsUpdateForRemote({
      installed: version,
      page,
      released,
    });
    if (!outdated && !this.outdated) return;
    this.outdated = outdated
      ? { installedVersion: version, pageVersion: page }
      : undefined;
    if (outdated) {
      this.cancelPairing();
      this.dropAll();
    }
    this.changed();
  }

  /** The version of the page devices open. */
  private async pageVersion(): Promise<string | undefined> {
    const response = await this.options.fetch(
      new URL(PAGE_VERSION_PATH, this.options.pageOrigin).href,
      {
        cache: "no-store",
        signal: AbortSignal.timeout(VERSION_CHECK_TIMEOUT_MS),
      },
    );
    if (!response.ok) return undefined;
    const body = (await response.json()) as { version?: unknown } | null;
    return typeof body?.version === "string" && isValidVersion(body.version)
      ? body.version
      : undefined;
  }

  async enable(): Promise<void> {
    if (this.needsAccount) throw new Error("Sign in to Aldine Account first.");
    await this.options.store.setEnabled(true);
    await this.start();
    this.options.account?.update({ rejoin: true });
    this.changed();
  }

  async disable(): Promise<void> {
    await this.options.store.setEnabled(false);
    this.stop();
    this.options.account?.update();
    this.changed();
  }

  /** Closes every connection and room; the app is quitting or it was turned off. */
  stop(): void {
    this.stopped = true;
    clearInterval(this.versionTimer);
    clearInterval(this.memberTimer);
    this.requests.cancelAll();
    this.cancelPairing();
    this.closeAccountRoom();
    for (const room of this.deviceRooms.values()) room.stop();
    this.deviceRooms.clear();
    this.dropAll();
  }

  /**
   * Stops for good, as the process is about to end. A connection the native
   * library still holds then would block or crash the exit.
   */
  dispose(): void {
    this.stop();
    (this.options.releasePeers ?? releasePeers)();
  }

  status(): RemoteStatus {
    return {
      enabled: this.options.store.enabled,
      ...(this.pairing
        ? {
            pairing: {
              url: this.pairing.url,
              expiresAt: this.pairing.expiresAt,
              fingerprint: this.hostFingerprintCache ?? "",
            },
          }
        : {}),
      devices: this.options.store.devices().map((device) => ({
        id: device.id,
        name: device.name,
        pairedAt: device.pairedAt,
        ...(device.lastSeenAt === undefined
          ? {}
          : { lastSeenAt: device.lastSeenAt }),
        online: Boolean(this.connections.get(device.id)?.channel),
      })),
      webAccessOn: this.options.web() !== undefined,
      ...(this.options.store.enabled && this.outdated
        ? { outdated: this.outdated }
        : {}),
      ...(this.needsAccount ? { needsAccount: true } : {}),
      ...(this.options.store.isTakenOut ? { takenOut: true } : {}),
    };
  }

  /** Shows a QR code that one device can scan within a few minutes. */
  async startPairing(): Promise<void> {
    if (!this.options.store.enabled || this.stopped)
      throw new Error("Turn Remote Control on first.");
    if (this.needsAccount) throw new Error("Sign in to Aldine Account first.");
    if (this.outdated) throw new Error("Update Pine before pairing a device.");
    this.cancelPairing();
    const identity = await this.options.store.hostIdentity();
    this.hostFingerprintCache = await fingerprint(identity.publicKey);
    const offer = createPairing(
      identity.publicKey,
      this.options.store.signaling,
      this.now(),
    );
    const secret = fromBase64Url(offer.secret);
    const room = this.openRoom(
      this.options.store.signaling,
      await deriveRoomId(secret, "pairing"),
      { kind: "pairing" },
    );
    this.pairing = {
      secret,
      room,
      expiresAt: offer.expiresAt,
      url: pairingUrl(this.options.pageOrigin, offer),
      timer: setTimeout(
        () => this.cancelPairing(),
        offer.expiresAt - this.now(),
      ),
      busy: false,
    };
    this.pairing.timer.unref?.();
    room.start();
    this.changed();
  }

  cancelPairing(): void {
    if (!this.pairing) return;
    clearTimeout(this.pairing.timer);
    this.pairing.room.stop();
    this.pairing = undefined;
    this.changed();
  }

  async renameDevice(id: string, name: string): Promise<void> {
    await this.options.store.rename(id, name);
    this.changed();
  }

  async removeDevice(id: string): Promise<void> {
    await this.options.store.removeDevice(id);
    this.drop(id);
    await this.syncRooms();
    this.changed();
  }

  private closeAccountRoom(): void {
    this.accountRoom?.room.stop();
    this.accountRoom = undefined;
  }

  private async syncAccountRoom(): Promise<void> {
    const { account, store } = this.options;
    if (!account?.userId) return this.closeAccountRoom();
    const id = await store.accountRoom();
    if (this.stopped || !account.userId || this.accountRoom?.id === id) return;
    this.closeAccountRoom();
    const room = this.openRoom(store.signaling, id, { kind: "account" });
    this.accountRoom = { id, room };
    room.start();
  }

  /** Keeps one open room per paired device, the account's, and no others. */
  private async syncRooms(): Promise<void> {
    if (this.stopped || !this.options.store.enabled) return;
    await this.syncAccountRoom();
    const wanted = new Set(this.options.store.devices().map((d) => d.id));
    for (const [id, room] of this.deviceRooms)
      if (!wanted.has(id)) {
        room.stop();
        this.deviceRooms.delete(id);
      }
    for (const id of wanted) {
      if (this.deviceRooms.has(id)) continue;
      const secret = this.options.store.roomSecret(id);
      if (!secret) continue;
      const room = this.openRoom(
        this.options.store.signaling,
        await deriveRoomId(secret, "device"),
        { kind: "device", deviceId: id },
      );
      this.deviceRooms.set(id, room);
      room.start();
    }
  }

  /**
   * Whether a paired device may still connect. One that paired within the
   * account has to be in it; when the directory cannot tell, what was agreed
   * to stands, and a late answer still disconnects it.
   */
  private async isStillWelcome(id: string): Promise<boolean> {
    const { store, account } = this.options;
    const paired = store.device(id);
    if (!paired?.account) return paired !== undefined;
    if (account?.userId !== paired.account.userId) return false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      this.checkMembers().catch(() => undefined),
      new Promise((resolve) => {
        timer = setTimeout(resolve, MEMBER_CHECK_TIMEOUT_MS);
      }),
    ]);
    clearTimeout(timer);
    return store.device(id) !== undefined;
  }

  /** Whether the person agreed to this device before, as it is now. */
  private isAgreedTo(member: AccountDevice, userId: string): boolean {
    const paired = this.options.store.device(member.id);
    if (!paired) return false;
    const { account } = paired;
    return (
      !account ||
      (account.userId === userId && account.createdAt === member.createdAt)
    );
  }

  /**
   * A device that says it is in the account. Undefined when it is not, or
   * when it may not connect; then it has been told what it may know.
   */
  private async admit(
    room: SignalingRoom,
    offer: OfferEnvelope,
    { clientKey: key, commitment }: AccountOffer,
    hostKey: Uint8Array,
  ): Promise<Caller | undefined> {
    const { account, store } = this.options;
    const userId = account?.userId;
    if (!account || !userId) return undefined;
    const member = await account.member(toDeviceId(key)).catch(() => undefined);
    // Not in the account, or that cannot be told: a stranger learns nothing.
    if (!member || this.stopped || account.userId !== userId) return undefined;
    if (this.pause || !this.options.web()) {
      await this.refuse(room, offer, this.pause);
      return undefined;
    }
    const caller: Caller = {
      id: member.id,
      key,
      pairing: {
        name: member.name || DEFAULT_DEVICE_NAME,
        account: { userId, createdAt: member.createdAt },
      },
    };
    if (this.isAgreedTo(member, userId)) {
      // One that paired by QR code stays that way, with the name it has.
      const { name, account: before } = store.device(member.id)!;
      return { ...caller, pairing: { name, account: before } };
    }
    if (this.options.asksNothing?.()) return caller;
    const { session } = offer;
    const revealed = this.requests.begin(member.id, session);
    if (!revealed) {
      await this.refuse(room, offer, "busy");
      return undefined;
    }
    const hostNonce = randomBytes(MATCH_NONCE_BYTES);
    await room
      .send({ type: "challenge", session, nonce: toBase64Url(hostNonce) })
      .catch(() => undefined);
    const clientNonce = readNonce(await revealed);
    // Without the nonce it committed to there is nothing to show or to say.
    if (
      !clientNonce ||
      !(await isCommittedTo(commitment, session, clientNonce))
    ) {
      this.requests.drop(session);
      return undefined;
    }
    const answer = this.requests.ask(session, {
      name: member.name,
      kind: member.kind,
      code: await matchCode({
        session,
        hostKey,
        clientKey: key,
        hostNonce,
        clientNonce,
      }),
    });
    await room.send({ type: "confirming", session }).catch(() => undefined);
    const decided = await answer;
    if (this.stopped || account.userId !== userId || decided === "gone")
      return undefined;
    if (decided === "allowed") return caller;
    await room
      .send({ type: "declined", session: offer.session })
      .catch(() => undefined);
    return undefined;
  }

  private openRoom(
    origin: string,
    room: string,
    context: RoomKind,
  ): SignalingRoom {
    const signaling: SignalingRoom = new SignalingRoom({
      origin,
      room,
      role: "host",
      fetch: this.options.fetch,
      backoff: this.options.backoff,
      onMessage: (message) => {
        if (message.type === "offer")
          void this.onOffer(signaling, context, message.offer).catch(
            () => undefined,
          );
        else if (message.type === "withdrawn" && context.kind === "account")
          this.requests.withdraw(message.session);
        else if (message.type === "reveal" && context.kind === "account")
          this.requests.reveal(message.session, message.nonce);
      },
    });
    return signaling;
  }

  private async onOffer(
    room: SignalingRoom,
    context: RoomKind,
    raw: unknown,
  ): Promise<void> {
    if (this.stopped) return;
    const identity = await this.options.store.hostIdentity();
    const now = this.now();
    const pairing = context.kind === "pairing" ? this.pairing : undefined;
    if (context.kind === "pairing" && (!pairing || pairing.busy)) return;
    const result: OfferResult = await verifyOffer(raw, {
      hostKey: identity.publicKey,
      now,
      isKnownClient: (key) => this.options.store.isKnown(key),
      pairingSecret: pairing?.secret,
    });
    // Anything that fails is dropped without an answer, so a stranger learns nothing.
    if (!result.ok) return;
    const offer = raw as OfferEnvelope;
    if (!this.replay.accept(offer.session, now)) return;
    // Each kind of offer counts only in the room that is meant for it.
    const expected = {
      pairing: "pairing",
      device: "known",
      account: "account",
    };
    if (result.kind !== expected[context.kind]) return;
    const deviceId = toDeviceId(result.clientKey);
    if (context.kind === "device") {
      if (deviceId !== context.deviceId) return;
      if (!(await this.isStillWelcome(deviceId)) || this.stopped) return;
    }
    let caller: Caller = { id: deviceId, key: result.clientKey };
    if (result.kind === "account") {
      const admitted = await this.admit(
        room,
        offer,
        result,
        identity.publicKey,
      );
      if (!admitted) return;
      caller = admitted;
    }

    const web = this.options.web();
    if (this.pause || !web) {
      await this.refuse(room, offer, this.pause);
      return;
    }
    if (result.kind === "pairing" && pairing) {
      pairing.busy = true;
      let allowed = false;
      try {
        allowed = await this.options.approve({
          fingerprint: await fingerprint(result.clientKey),
        });
      } finally {
        pairing.busy = false;
      }
      if (this.pause) {
        await this.refuse(room, offer, this.pause);
        return;
      }
      if (!allowed || this.pairing !== pairing) {
        await room
          .send({ type: "declined", session: offer.session })
          .catch(() => undefined);
        return;
      }
      caller.pairing = { name: DEFAULT_DEVICE_NAME };
    }

    this.drop(deviceId);
    const attempt = Symbol(deviceId);
    this.answering.set(deviceId, attempt);
    const ice = (await room.turn()) ?? FALLBACK_ICE;
    // A newer offer, or an end to this device's access, came in meanwhile.
    if (this.answering.get(deviceId) !== attempt) return;
    let peer;
    try {
      peer = await (this.options.createPeer ?? nodePeer)(ice);
    } catch {
      if (this.answering.get(deviceId) !== attempt) return;
      this.answering.delete(deviceId);
      // The WebRTC library is missing or will not load on this computer.
      await room
        .send({ type: "unavailable", session: offer.session })
        .catch(() => undefined);
      return;
    }
    if (this.answering.get(deviceId) !== attempt) {
      peer.close();
      return;
    }
    this.answering.delete(deviceId);
    const connection: Connection = {
      peer,
      closed: false,
      timer: setTimeout(
        () => this.drop(deviceId),
        this.options.connectTimeoutMs ?? CONNECT_TIMEOUT_MS,
      ),
    };
    connection.timer.unref?.();
    this.connections.set(deviceId, connection);
    peer.onState((state) => {
      if (state === "closed") this.drop(deviceId, connection);
    });
    peer.onChannel((channel) =>
      this.attach(connection, channel, web, caller, now),
    );
    try {
      const sdp = await peer.answer(
        offer.sdp,
        this.options.gatherTimeoutMs ?? GATHER_MAX_MS,
      );
      await room.send({
        type: "answer",
        answer: await createAnswer({ identity, offer, sdp, now: this.now() }),
      });
    } catch {
      this.drop(deviceId, connection);
    }
  }

  /** Pages that do not know the reason still show that they cannot connect. */
  private async refuse(
    room: SignalingRoom,
    offer: OfferEnvelope,
    reason?: RemoteHost["pause"] | "busy",
  ): Promise<void> {
    await room
      .send({
        type: "unavailable",
        session: offer.session,
        ...(reason ? { reason } : {}),
      })
      .catch(() => undefined);
  }

  private attach(
    connection: Connection,
    channel: ChannelHandle,
    web: NonNullable<ReturnType<RemoteHostOptions["web"]>>,
    caller: Caller,
    now: number,
  ): void {
    const deviceId = caller.id;
    if (connection.channel || connection.closed) {
      channel.close();
      return;
    }
    connection.channel = channel;
    const tunnel = new Tunnel(channel, {
      origin: web.origin,
      cookie: web.cookie,
    });
    connection.tunnel = tunnel;
    // A channel the device created may already be open when it is announced.
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      clearTimeout(connection.timer);
      void this.opened(connection, channel, caller, now);
    };
    channel.onOpen(start);
    if (channel.isOpen()) start();
    channel.onMessage((bytes) => {
      let frame;
      try {
        frame = decodeFrame(bytes);
      } catch {
        this.drop(deviceId, connection);
        return;
      }
      if (frame.type !== "control") tunnel.handle(frame);
      else void this.control(deviceId, frame.message);
    });
    channel.onClosed(() => this.drop(deviceId, connection));
  }

  /** The device names itself once; a name the person chose is kept. */
  private async control(
    deviceId: string,
    message: Record<string, unknown>,
  ): Promise<void> {
    if (message.type !== "name" || typeof message.name !== "string") return;
    const name = message.name.trim().slice(0, 40);
    const device = this.options.store.device(deviceId);
    if (!name || device?.name !== DEFAULT_DEVICE_NAME) return;
    await this.renameDevice(deviceId, name).catch(() => undefined);
  }

  /** A new device is paired only once the channel is up and it has its secret. */
  private async opened(
    connection: Connection,
    channel: ChannelHandle,
    { id: deviceId, key, pairing }: Caller,
    now: number,
  ): Promise<void> {
    try {
      if (pairing) {
        const roomSecret = randomBytes(32);
        channel.send(
          encodeFrame({
            type: "control",
            stream: 0,
            message: {
              type: "paired",
              roomSecret: toBase64Url(roomSecret),
              ...(this.options.hostName
                ? { hostName: this.options.hostName }
                : {}),
            },
          }),
        );
        await this.options.store.addDevice(
          key,
          pairing.name,
          roomSecret,
          now,
          pairing.account,
        );
        if (!pairing.account) this.cancelPairing();
        // Its former room, if it had one, went with the former secret.
        this.deviceRooms.get(deviceId)?.stop();
        this.deviceRooms.delete(deviceId);
        await this.syncRooms();
      } else {
        await this.options.store.touch(deviceId, this.now());
      }
      this.changed();
    } catch {
      this.drop(deviceId, connection);
    }
  }

  private dropAll(): void {
    this.answering.clear();
    for (const id of [...this.connections.keys()]) this.drop(id);
  }

  private drop(deviceId: string, only?: Connection): void {
    if (!only) this.answering.delete(deviceId);
    const connection = this.connections.get(deviceId);
    if (!connection || (only && connection !== only)) return;
    this.connections.delete(deviceId);
    connection.closed = true;
    clearTimeout(connection.timer);
    connection.tunnel?.close();
    connection.channel?.close();
    connection.peer.close();
    this.changed();
  }
}
