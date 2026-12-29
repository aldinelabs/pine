import type { PineAttachment } from "./attachments";
import type { AccountDevice } from "@pine/account-sync";
import type { SyncResult } from "./accountSyncApi";
import type { DeviceLinkProblem } from "./deviceLinks";
import type { CloudStatus } from "./pineCloud";

export const GET_DEVICE_CONVERSATIONS_CHANNEL = "device-conversations:list";
export const DEVICE_CONVERSATIONS_CHANGED_CHANNEL =
  "device-conversations:changed";
export const HOLD_DEVICE_CHANNEL = "device-conversations:hold";
export const RELEASE_DEVICE_CHANNEL = "device-conversations:release";
export const RETRY_DEVICE_CHANNEL = "device-conversations:retry";
export const SEND_FILES_TO_DEVICE_CHANNEL = "device-conversations:send-files";
export const USE_DEVICE_CHANNEL = "device-conversations:use";
export const UNLOCK_CLOUD_CHANNEL = "device-conversations:unlock-cloud";

/**
 * Where a device's Pine appears to be: `pine-device://<32 hex digits>`, one
 * origin for each device. Only this app answers for it. Nothing listens on
 * the network, so no other program or web page can use it.
 */
export const DEVICE_PROTOCOL = "pine-device";

/**
 * For `<iframe sandbox>`: no pop-ups, no dialogs and no way to navigate the
 * window. The main process enforces the same.
 */
export const DEVICE_FRAME_SANDBOX =
  "allow-scripts allow-same-origin allow-forms allow-downloads";
/** For `<iframe allow>`: it may copy, but not read the clipboard or record. */
export const DEVICE_FRAME_ALLOW = "clipboard-write; fullscreen";

/** What a conversation waits for wins over a run, which wins over unread. */
export const DEVICE_CONVERSATION_STATUSES = [
  "approval",
  "answer",
  "running",
  "unread",
  "idle",
] as const;
export type DeviceConversationStatus =
  (typeof DEVICE_CONVERSATION_STATUSES)[number];

/** A conversation on another device, enough to list it. */
export interface DeviceConversation {
  sessionId: string;
  projectId: string;
  projectName: string;
  /** Empty while the conversation has none. */
  title: string;
  /** ISO time of its latest message. */
  updatedAt: string;
  status: DeviceConversationStatus;
  /** Set for a sub-session: the conversation it belongs to. */
  parentSessionId?: string;
}

export type DeviceConnection =
  | { state: "connecting" }
  /** Someone has to agree on the other device, which shows the same digits. */
  | { state: "confirming"; code: string }
  | { state: "connected" }
  /** Lost a moment ago and coming back; the frame stays as it is. */
  | { state: "reconnecting" }
  | { state: "failed"; problem: DeviceLinkProblem };

/** One device this computer has connected to before, with what is on it. */
export interface DeviceConversations {
  deviceId: string;
  name: string;
  kind: AccountDevice["kind"];
  /** The frame's address begins with it, and its messages come from it. */
  origin: string;
  connection: DeviceConnection;
  /**
   * Whether its Pine can show one conversation alone. `no`: too old, so only
   * the whole Pine in its own window works. `unknown` until it was reached.
   */
  canEmbed: "yes" | "no" | "unknown";
  /** Newest first. The last ones known while the device is away. */
  conversations: DeviceConversation[];
  /** When `conversations` last came from the device, in epoch ms. */
  listedAt?: number;
  /** What the machine does, for Pine Cloud. Asleep, it is connected too. */
  cloud?: CloudStatus;
}

export interface HoldDeviceRequest {
  deviceId: string;
  /** The caller's own id for the tab. Holding again with it changes nothing. */
  holder: string;
}

export interface SendFilesToDeviceRequest {
  deviceId: string;
  /** The project on that device in which the files will be used. */
  projectId: string;
  /** Files on this computer that this window may already read. */
  paths: string[];
}

/**
 * Conversations on the account's other devices. Desktop windows only: a
 * browser has no such API.
 */
export interface PineDeviceConversationsApi {
  /**
   * The devices and their conversations. From then on this window hears of
   * changes, and paired devices stay connected for as long as it is open.
   * Nobody is asked anything on the other device. Calling it again, such as
   * when the window gets the focus, also tries devices that were away.
   */
  list(): Promise<DeviceConversations[]>;
  onChanged(listener: (devices: DeviceConversations[]) => void): () => void;
  /**
   * A tab shows the device. Connects, and asks to be let in on a device that
   * is new, so call it only for something the person did. All tabs and the
   * device's own window share one connection, which ends with the last.
   */
  hold(request: HoldDeviceRequest): Promise<DeviceConversations>;
  release(holder: string): Promise<void>;
  /** The person asks to try a failed connection again. */
  retry(deviceId: string): Promise<void>;
  /** A person uses the device's page, which keeps Pine Cloud awake. */
  use(deviceId: string): Promise<void>;
  /**
   * Lets Pine Cloud open what the account's private key seals. The service
   * that runs it can read that from then on.
   */
  unlockCloud(): Promise<SyncResult>;
  /**
   * Copies files of a draft to the device. The attachments are the device's,
   * to hand to its frame, and mean nothing on this computer.
   */
  sendFiles(request: SendFilesToDeviceRequest): Promise<PineAttachment[]>;
}
