import type {
  DeviceConnection,
  DeviceConversation,
} from "./deviceConversations";

/**
 * Pine Cloud is one more device of the account: a machine that sleeps while
 * nobody needs it. See "Pine 云端" in `docs/account-sync.md`.
 */
export const PINE_CLOUD_ID = "pine-cloud";
/** For logs and other devices; the interface has its own word for it. */
export const PINE_CLOUD_NAME = "Pine Cloud";

export const CLOUD_MACHINE_STATES = [
  "asleep",
  "waking",
  "awake",
  "stopping",
  /** Octavo's allowance is used up, so it was saved and stopped. */
  "empty",
  /** It could not be started. */
  "failed",
] as const;
export type CloudMachineState = (typeof CLOUD_MACHINE_STATES)[number];

/** What the service says of the machine without waking it. */
export interface CloudMachineView {
  state: CloudMachineState;
  /** Absent until it ran once; the last ones known while it sleeps. */
  conversations?: DeviceConversation[];
  /** The account is private, and the machine cannot open its key yet. */
  isLocked?: boolean;
}

/** The machine as the interface needs it. */
export type CloudStatus = Pick<CloudMachineView, "state" | "isLocked">;

/**
 * How a page of Pine Cloud stands: reaching the service is not enough, the
 * machine has to run as well.
 */
export function cloudConnection(
  connection: DeviceConnection,
  cloud: CloudStatus | undefined,
): DeviceConnection {
  if (connection.state !== "connected" || !cloud) return connection;
  switch (cloud.state) {
    case "awake":
      return connection;
    case "empty":
      return { state: "failed", problem: "used-up" };
    case "failed":
      return { state: "failed", problem: "not-started" };
    default:
      return { state: "connecting" };
  }
}
