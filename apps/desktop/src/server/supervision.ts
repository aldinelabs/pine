import path from "node:path";
import type { DeviceConversation } from "../shared/deviceConversations";
import type {
  PineActivity,
  PineCloudMachine,
  PineHost,
} from "../main/core/host";

/**
 * A Pine that another program runs, over the IPC channel it was started with.
 * The program learns when Pine has work, so it can stop it in between, says
 * which turns to take up after a stop that cut them off, and can provide
 * Octavo and the account's sync without a sign-in here.
 */
export type SupervisedMessage =
  | { type: "ready" }
  | { type: "activity"; activity: PineActivity }
  | { type: "access-token"; id: number; resource?: string; rejected?: string }
  /** The list as `/api/conversations` has it, whenever it changes. */
  | { type: "conversations"; conversations: DeviceConversation[] }
  /** Whether the account's key is missing here, and whether sync is at work. */
  | { type: "sync"; isLocked: boolean; isBusy: boolean }
  | { type: "settled"; id: number };

export type SupervisorMessage =
  | { type: "continue"; sessions: { sessionId: string; projectId: string }[] }
  | { type: "access-token"; id: number; token?: string }
  /** Before a stop: start nothing new, finish sync, then say `settled`. */
  | { type: "settle"; id: number };

export interface SupervisorChannel {
  send(message: SupervisedMessage): void;
  onMessage(listener: (message: unknown) => void): void;
}

const TOKEN_TIMEOUT_MS = 20_000;
const ACTIVITY_INTERVAL_MS = 1_000;
/** The account's machine in the cloud, wherever a device is named. */
const CLOUD_DEVICE_ID = "pine-cloud";
const CLOUD_DEVICE_NAME = "Pine Cloud";

/** The channel to the program that started Pine, when it asked for one. */
export function supervisorChannel(
  env: NodeJS.ProcessEnv,
): SupervisorChannel | undefined {
  if (env.PINE_SUPERVISED !== "1" || !process.send) return undefined;
  return {
    send: (message) => process.send?.(message),
    onMessage: (listener) => process.on("message", listener),
  };
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : undefined;
}

/** What `supervise` needs of Pine. */
export interface SupervisedPine {
  activity(): PineActivity;
  continueCutOff(projectId: string, sessionId: string): Promise<void>;
  conversations: {
    follow(listener: (conversations: DeviceConversation[]) => void): () => void;
  };
  /** Undefined where nothing syncs. */
  syncActivity(): { isLocked: boolean; isBusy: boolean } | undefined;
  settle(): Promise<void>;
}

export class Supervision {
  private readonly tokens = new Map<
    number,
    (token: string | undefined) => void
  >();
  private nextToken = 1;
  private pine?: SupervisedPine;
  private timer?: ReturnType<typeof setInterval>;
  /** What was last sent, by the type of the message. */
  private readonly reported = new Map<string, string>();
  private stopFollowing?: () => void;
  private syncToken?: Promise<string>;

  constructor(private readonly channel: SupervisorChannel) {
    channel.onMessage((message) => this.receive(message));
  }

  /** Octavo at the address the program names, with tokens it hands out. */
  octavoAccess(env: NodeJS.ProcessEnv): PineHost["octavoAccess"] {
    const octavoUrl = env.PINE_SUPERVISED_OCTAVO_URL;
    if (!octavoUrl) return undefined;
    return {
      octavoUrl,
      accessToken: (rejected?: string) => this.accessToken({ rejected }),
    };
  }

  /**
   * The account's sync at the address the program names. What the service
   * wants to see is asked for over the channel, as other programs here can
   * read the environment.
   */
  cloudMachine(
    env: NodeJS.ProcessEnv,
    homeDirectory: string,
  ): PineCloudMachine | undefined {
    const syncUrl = env.PINE_SUPERVISED_SYNC_URL?.replace(/\/+$/, "");
    const accountId = env.PINE_SUPERVISED_ACCOUNT;
    if (!syncUrl || !accountId) return undefined;
    return {
      deviceId: CLOUD_DEVICE_ID,
      name: CLOUD_DEVICE_NAME,
      accountId,
      syncUrl,
      projectsDirectory: path.join(homeDirectory, "projects"),
      accessToken: (rejected) => this.syncAccess(syncUrl, rejected),
    };
  }

  /** One value does for the whole run, unless the service rejects it. */
  private async syncAccess(
    resource: string,
    rejected?: string,
  ): Promise<string> {
    const pending = (this.syncToken ??= this.accessToken({ resource }));
    try {
      const token = await pending;
      if (token !== rejected) return token;
      if (this.syncToken === pending)
        this.syncToken = this.accessToken({ resource, rejected });
      return await this.syncToken;
    } catch (error) {
      this.syncToken = undefined;
      throw error;
    }
  }

  /** Pine is up: report what it does from now on. */
  start(pine: SupervisedPine): void {
    this.pine = pine;
    this.channel.send({ type: "ready" });
    this.report();
    this.stopFollowing = pine.conversations.follow((conversations) =>
      this.channel.send({ type: "conversations", conversations }),
    );
    this.timer = setInterval(() => this.report(), ACTIVITY_INTERVAL_MS);
    this.timer.unref();
  }

  stop(): void {
    clearInterval(this.timer);
    this.stopFollowing?.();
  }

  private report(): void {
    if (!this.pine) return;
    this.sendChange({ type: "activity", activity: this.pine.activity() });
    const sync = this.pine.syncActivity();
    if (sync) this.sendChange({ type: "sync", ...sync });
  }

  private sendChange(message: SupervisedMessage): void {
    const text = JSON.stringify(message);
    if (text === this.reported.get(message.type)) return;
    this.reported.set(message.type, text);
    this.channel.send(message);
  }

  private accessToken({
    resource,
    rejected,
  }: {
    resource?: string;
    rejected?: string;
  }): Promise<string> {
    const id = this.nextToken;
    this.nextToken += 1;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish(undefined), TOKEN_TIMEOUT_MS);
      const finish = (token: string | undefined): void => {
        clearTimeout(timer);
        this.tokens.delete(id);
        if (token) resolve(token);
        else
          reject(
            new Error(
              resource
                ? "Sync is not available right now."
                : "Octavo is not available right now.",
            ),
          );
      };
      this.tokens.set(id, finish);
      this.channel.send({
        type: "access-token",
        id,
        ...(resource ? { resource } : {}),
        ...(rejected ? { rejected } : {}),
      });
    });
  }

  private receive(value: unknown): void {
    const message = record(value);
    if (message?.type === "access-token" && typeof message.id === "number")
      this.tokens.get(message.id)?.(
        typeof message.token === "string" ? message.token : undefined,
      );
    if (message?.type === "continue" && Array.isArray(message.sessions))
      void this.continueSessions(message.sessions);
    if (message?.type === "settle" && typeof message.id === "number")
      void this.settle(message.id);
  }

  /** Always answers: the program goes on either way, only later without it. */
  private async settle(id: number): Promise<void> {
    try {
      await this.pine?.settle();
    } catch (error) {
      console.error(
        "The last round of sync did not finish.",
        error instanceof Error ? error.message : error,
      );
    }
    this.report();
    this.channel.send({ type: "settled", id });
  }

  private async continueSessions(sessions: unknown[]): Promise<void> {
    for (const item of sessions) {
      const session = record(item);
      if (
        !this.pine ||
        typeof session?.sessionId !== "string" ||
        typeof session.projectId !== "string"
      )
        continue;
      // One session that cannot go on must not hold up the others.
      await this.pine
        .continueCutOff(session.projectId, session.sessionId)
        .catch((error: unknown) =>
          console.error(
            "A turn that was cut off could not be continued.",
            error instanceof Error ? error.message : error,
          ),
        );
    }
    this.report();
  }
}
