import type { PineActivity, PineHost } from "../main/core/host";

/**
 * A Pine that another program runs, over the IPC channel it was started with.
 * The program learns when Pine has work, so it can stop it in between, says
 * which turns to take up after a stop that cut them off, and can provide
 * Octavo without a sign-in here.
 */
export type SupervisedMessage =
  | { type: "ready" }
  | { type: "activity"; activity: PineActivity }
  | { type: "access-token"; id: number; rejected?: string };

export type SupervisorMessage =
  | { type: "continue"; sessions: { sessionId: string; projectId: string }[] }
  | { type: "access-token"; id: number; token?: string };

export interface SupervisorChannel {
  send(message: SupervisedMessage): void;
  onMessage(listener: (message: unknown) => void): void;
}

const TOKEN_TIMEOUT_MS = 20_000;
const ACTIVITY_INTERVAL_MS = 1_000;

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
}

export class Supervision {
  private readonly tokens = new Map<
    number,
    (token: string | undefined) => void
  >();
  private nextToken = 1;
  private pine?: SupervisedPine;
  private timer?: ReturnType<typeof setInterval>;
  private reported = "";

  constructor(private readonly channel: SupervisorChannel) {
    channel.onMessage((message) => this.receive(message));
  }

  /** Octavo at the address the program names, with tokens it hands out. */
  octavoAccess(env: NodeJS.ProcessEnv): PineHost["octavoAccess"] {
    const octavoUrl = env.PINE_SUPERVISED_OCTAVO_URL;
    if (!octavoUrl) return undefined;
    return {
      octavoUrl,
      accessToken: (rejected?: string) => this.accessToken(rejected),
    };
  }

  /** Pine is up: report what it does from now on. */
  start(pine: SupervisedPine): void {
    this.pine = pine;
    this.channel.send({ type: "ready" });
    this.report();
    this.timer = setInterval(() => this.report(), ACTIVITY_INTERVAL_MS);
    this.timer.unref();
  }

  stop(): void {
    clearInterval(this.timer);
  }

  private report(): void {
    if (!this.pine) return;
    const activity = this.pine.activity();
    const text = JSON.stringify(activity);
    if (text === this.reported) return;
    this.reported = text;
    this.channel.send({ type: "activity", activity });
  }

  private accessToken(rejected?: string): Promise<string> {
    const id = this.nextToken;
    this.nextToken += 1;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish(undefined), TOKEN_TIMEOUT_MS);
      const finish = (token: string | undefined): void => {
        clearTimeout(timer);
        this.tokens.delete(id);
        if (token) resolve(token);
        else reject(new Error("Octavo is not available right now."));
      };
      this.tokens.set(id, finish);
      this.channel.send({
        type: "access-token",
        id,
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
