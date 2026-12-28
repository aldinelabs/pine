import {
  DeviceDirectory,
  fromBase64Url,
  isHostListening,
  reachHost,
  type AccountDevice,
  type Identity,
} from "@pine/rc-protocol";
import {
  LinkError,
  createPeer,
  type Link,
  type LinkFailure,
  type LinkStage,
} from "./link";

/**
 * The one place where this page meets the account's device directory and the
 * connection between devices of one account. `docs/account-sync.md` describes
 * both; the rest of the page knows only what this file exports.
 */

/** Aldine Account: signs people in and keeps the list of their devices. */
export const ACCOUNT_ORIGIN = new URL(
  import.meta.env.VITE_ALDINE_ACCOUNT_URL || "https://account.aldine.cn",
).origin;

export { DirectoryError, type AccountDevice } from "@pine/rc-protocol";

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

const request = (url: string, init?: RequestInit) => fetch(url, init);

const directory = (accessToken: AccessToken) =>
  new DeviceDirectory({ origin: ACCOUNT_ORIGIN, fetch: request, accessToken });

/** Every method may throw a `DirectoryError`. */
export function listDevices(
  accessToken: AccessToken,
): Promise<AccountDevice[]> {
  return directory(accessToken).list();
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
  const { accessToken, sub, identity, name, rejoin } = options;
  const registration = {
    name,
    kind: "web" as const,
    ...(rejoin ? { rejoin } : {}),
  };
  await directory(accessToken).register(identity, sub, registration);
}

export function removeDevice(
  accessToken: AccessToken,
  id: string,
): Promise<void> {
  return directory(accessToken).remove(id);
}

/** Throws a `LinkError`. The other device sends `paired` once it agreed. */
export async function connectDevice(
  options: AccountLinkOptions,
): Promise<Link> {
  const { host, id } = options.device;
  try {
    const peer = await reachHost({
      signaling: host.signaling,
      room: host.room,
      identity: options.identity,
      hostKey: fromBase64Url(id),
      as: { kind: "account" },
      fetch: request,
      createPeer,
      onStage: (progress) =>
        progress.stage === "confirming"
          ? options.onCode(progress.code)
          : options.onStage(progress.stage),
      signal: options.signal,
    });
    try {
      return await peer.open(options);
    } catch (error) {
      peer.close();
      throw error;
    }
  } catch (error) {
    // The package has a `LinkError` of its own, with the same reasons.
    const reason = (error as { reason?: LinkFailure | "cancelled" }).reason;
    throw new LinkError(!reason || reason === "cancelled" ? "failed" : reason);
  }
}

/**
 * Whether someone listens in the room. It does not join: that would push out
 * a device that is just connecting. Undefined when signaling is away.
 */
export function isListening(
  signaling: string,
  room: string,
): Promise<boolean | undefined> {
  return isHostListening({ signaling, room, fetch: request });
}
