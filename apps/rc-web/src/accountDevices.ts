import { SignalingRoom, type Identity } from "@pine/rc-protocol";
import { LinkError, type Link, type LinkStage } from "./link";

/**
 * The one place where this page meets the account's device directory and the
 * connection between devices of one account. `docs/account-sync.md` describes
 * both; the rest of the page knows only what this file exports.
 */

/** Aldine Account: signs people in and keeps the list of their devices. */
export const ACCOUNT_ORIGIN = new URL(
  import.meta.env.VITE_ALDINE_ACCOUNT_URL || "https://account.aldine.cn",
).origin;

export interface AccountDevice {
  /** The device's public key, base64url. */
  id: string;
  name: string;
  kind: "desktop" | "server" | "cloud" | "web";
  /** Present while Remote Control is on there. */
  host?: { room: string; signaling: string };
  createdAt: number;
  lastSeenAt: number;
}

/**
 * `signed-out`: the token is not accepted. `rejected`: understood and
 * refused. `unreachable`: no usable answer; try again later.
 */
export type DirectoryFailure = "signed-out" | "rejected" | "unreachable";

export class DirectoryError extends Error {
  constructor(
    readonly reason: DirectoryFailure,
    /** The directory's own word for it, when it gave one. */
    readonly code?: string,
  ) {
    super(code ?? reason);
  }
}

/** A token for the directory. `rejected` is one that it just refused. */
export type AccessToken = (rejected?: string) => Promise<string>;

export interface AccountLinkOptions {
  device: AccountDevice & Required<Pick<AccountDevice, "host">>;
  identity: Identity;
  onStage(stage: LinkStage): void;
  /**
   * Someone has to agree on the other device, and both show this number. It
   * comes from the handshake, some time after the connection began.
   */
  onCode(code: string): void;
  onControl(message: Record<string, unknown>): void;
  onClose(): void;
  signal: AbortSignal;
}

/** Every method may throw a `DirectoryError`. */
export async function listDevices(
  accessToken: AccessToken,
): Promise<AccountDevice[]> {
  void accessToken;
  throw new DirectoryError("unreachable");
}

/** Adds this browser to the account, so its computers can recognize it. */
export async function registerDevice(options: {
  accessToken: AccessToken;
  sub: string;
  identity: Identity;
  name: string;
  /** The person just signed in here, so a removed device may come back. */
  rejoin: boolean;
}): Promise<void> {
  void options;
  throw new DirectoryError("unreachable");
}

export async function removeDevice(
  accessToken: AccessToken,
  id: string,
): Promise<void> {
  void accessToken;
  void id;
  throw new DirectoryError("unreachable");
}

/** Throws a `LinkError`. The other device sends `paired` once it agreed. */
export async function connectDevice(
  options: AccountLinkOptions,
): Promise<Link> {
  void options;
  throw new LinkError("failed");
}

/**
 * Whether someone listens in the room. It does not join: that would push out
 * a device that is just connecting. Undefined when signaling is away.
 */
export async function isListening(
  signaling: string,
  room: string,
): Promise<boolean | undefined> {
  try {
    const { delivered } = await new SignalingRoom({
      origin: signaling,
      room,
      role: "client",
      fetch: (url, init) => fetch(url, init),
      onMessage: () => undefined,
    }).send({ type: "probe" });
    return delivered;
  } catch {
    return undefined;
  }
}
