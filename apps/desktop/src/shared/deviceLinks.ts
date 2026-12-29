import type { AccountDevice } from "@pine/account-sync";
import type { AccountDeviceView } from "./accountSync";

export const GET_DEVICE_LINK_REQUESTS_CHANNEL = "device-links:requests";
/**
 * Where a device's Pine appears to be in its own window. No such site exists:
 * the window's session answers for it, and `https` makes the page a secure
 * context.
 */
export const DEVICE_ORIGIN = "https://device.pine.invalid";

export const ANSWER_DEVICE_LINK_REQUEST_CHANNEL = "device-links:answer";
export const DEVICE_LINK_REQUESTS_CHANGED_CHANNEL =
  "device-links:requests-changed";
export const GET_ACCOUNT_DEVICES_CHANNEL = "device-links:devices";
export const REMOVE_ACCOUNT_DEVICE_CHANNEL = "device-links:remove";
export const OPEN_ACCOUNT_DEVICE_CHANNEL = "device-links:open";

/** Another device of the account that waits for someone to agree. */
export interface DeviceLinkRequest {
  id: string;
  name: string;
  kind: AccountDevice["kind"];
  /** Six digits that the other device shows as well. */
  code: string;
}

export interface AnswerDeviceLinkRequest {
  id: string;
  allow: boolean;
}

export type AccountDevicesResult =
  | { status: "ready"; devices: AccountDeviceView[] }
  | { status: "signed-out" }
  /** The list could not be read; trying again may work. */
  | { status: "failed" };

/** Why another device's Pine is not on screen. */
export const DEVICE_LINK_PROBLEMS = [
  /** This computer or the signaling service is offline. */
  "network",
  /** Pine is closed there, or that computer sleeps. */
  "offline",
  "remote-off",
  "declined",
  /** Another device is being asked about there, or too many asked. */
  "busy",
  /** Browser access is off there. */
  "unavailable",
  "outdated",
  /** That Pine is signed out. */
  "signed-out",
  /** This Pine is signed out. */
  "not-signed-in",
  /** One of the two is no longer in the account's list. */
  "removed",
  /** Pine Cloud: the account cannot use it. */
  "not-allowed",
  /** Pine Cloud: Octavo's allowance is used up. */
  "used-up",
  /** Pine Cloud: the machine did not start. */
  "not-started",
  "failed",
] as const;
export type DeviceLinkProblem = (typeof DEVICE_LINK_PROBLEMS)[number];

export interface DeviceLinkText {
  title: string;
  description: string;
}

/** What the device's window says until Pine shows in it, already translated. */
export interface DeviceWindowTexts {
  locale: string;
  retry: string;
  connecting: DeviceLinkText;
  /** Shown above the six digits. */
  confirming: DeviceLinkText;
  problems: Record<DeviceLinkProblem, DeviceLinkText>;
}

export interface OpenAccountDeviceRequest {
  id: string;
  name: string;
  texts: DeviceWindowTexts;
  /** The page of its Pine to show, such as `/?a=b#/c`; else the last one. */
  path?: string;
}

/**
 * The account's other devices. A browser gets only the requests, which it may
 * answer for the computer it is connected to.
 */
export interface PineDeviceLinksApi {
  requests(): Promise<DeviceLinkRequest[]>;
  answer(answer: AnswerDeviceLinkRequest): Promise<void>;
  onRequestsChanged(
    listener: (requests: DeviceLinkRequest[]) => void,
  ): () => void;
  devices(): Promise<AccountDevicesResult>;
  remove(id: string): Promise<AccountDevicesResult>;
  /** Opens the device's Pine in a window of its own. */
  open(request: OpenAccountDeviceRequest): Promise<void>;
}
