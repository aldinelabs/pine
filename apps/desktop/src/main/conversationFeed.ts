import type { PineSessionEvent } from "../shared/agent";
import type {
  DeviceConversation,
  DeviceConversationStatus,
} from "../shared/deviceConversations";

/** Where other devices of the account read this Pine's conversations. */
export const CONVERSATIONS_PATH = "/api/conversations";
const SETTLE_MS = 300;

interface SessionState {
  isRunning: boolean;
  isUnread: boolean;
  approvals: Set<string>;
  questions: Set<string>;
}

type Listener = (line: string) => void;

/**
 * This Pine's conversations and what each is doing, for other devices to list
 * beside their own. One JSON line holds the whole list, sent at first and
 * then after each change.
 */
export class ConversationFeed {
  private readonly states = new Map<string, SessionState>();
  private readonly listeners = new Set<Listener>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private listed: Array<Omit<DeviceConversation, "status">> | undefined;
  private lastLine = "";
  private isStale = false;
  private isSending = false;

  constructor(
    private readonly options: {
      list(): Promise<Array<Omit<DeviceConversation, "status">>>;
      /** Moved to another device, which lists it itself. */
      isElsewhere?(sessionId: string): boolean;
      settleMs?: number;
    },
  ) {}

  observe(event: PineSessionEvent): void {
    const state = this.states.get(event.sessionId) ?? {
      isRunning: false,
      isUnread: false,
      approvals: new Set(),
      questions: new Set(),
    };
    switch (event.type) {
      case "run-state": {
        const wasRunning = state.isRunning;
        state.isRunning =
          event.state === "running" || event.state === "aborting";
        if (!state.isRunning) {
          if (wasRunning) state.isUnread = true;
          state.approvals.clear();
          state.questions.clear();
        }
        break;
      }
      case "approval-request":
        state.approvals.add(event.requestId);
        break;
      case "approval-decided":
        state.approvals.delete(event.requestId);
        break;
      case "questionnaire-request":
        state.questions.add(event.requestId);
        break;
      case "questionnaire-decided":
        state.questions.delete(event.requestId);
        break;
      case "session-read":
        state.isUnread = false;
        break;
      case "session-updated":
        this.libraryChanged();
        return;
      case "session-reset":
        this.states.delete(event.sessionId);
        this.schedule();
        return;
      default:
        return;
    }
    this.states.set(event.sessionId, state);
    this.schedule();
  }

  /** Titles, projects or the conversations themselves are other ones now. */
  libraryChanged(): void {
    this.listed = undefined;
    this.schedule();
  }

  /** A conversation moved to another device, or here. */
  placesChanged(): void {
    this.schedule();
  }

  sessionsDeleted(sessionIds: readonly string[]): void {
    for (const id of sessionIds) this.states.delete(id);
    this.libraryChanged();
  }

  clear(): void {
    this.states.clear();
    this.listed = undefined;
    this.lastLine = "";
  }

  /** The list as it is and as it changes, until the reader leaves. */
  response(): Response {
    const encoder = new TextEncoder();
    let listener: Listener | undefined;
    const body = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start: (controller) => {
        listener = (line) => controller.enqueue(encoder.encode(`${line}\n`));
        this.listeners.add(listener);
        if (this.lastLine && !this.isStale) listener(this.lastLine);
        else this.schedule(0);
      },
      cancel: () => {
        if (listener) this.listeners.delete(listener);
        // Nobody follows the changes from here on, so this list grows old.
        if (this.listeners.size === 0) this.libraryChanged();
      },
    });
    return new Response(body, {
      headers: { "Content-Type": "application/x-ndjson" },
    });
  }

  /** Hears the list as it is and as it changes. Returns the unsubscribe. */
  follow(listener: (conversations: DeviceConversation[]) => void): () => void {
    const hear = (line: string) =>
      listener(
        (JSON.parse(line) as { conversations: DeviceConversation[] })
          .conversations,
      );
    this.listeners.add(hear);
    if (this.lastLine && !this.isStale) hear(this.lastLine);
    else this.schedule(0);
    return () => void this.listeners.delete(hear);
  }

  private statusOf(sessionId: string): DeviceConversationStatus {
    const state = this.states.get(sessionId);
    if (!state) return "idle";
    if (state.approvals.size > 0) return "approval";
    if (state.questions.size > 0) return "answer";
    if (state.isRunning) return "running";
    return state.isUnread ? "unread" : "idle";
  }

  private schedule(delay = this.options.settleMs ?? SETTLE_MS): void {
    this.isStale = true;
    if (this.listeners.size === 0 || this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      void this.send();
    }, delay);
    this.timer.unref?.();
  }

  private async send(): Promise<void> {
    // The one under way sees that things changed, and goes again.
    if (this.isSending) return;
    this.isSending = true;
    this.isStale = false;
    try {
      const listed = this.listed ?? (await this.options.list());
      if (!this.isStale) this.listed = listed;
      const line = JSON.stringify({
        conversations: listed
          .filter(({ sessionId }) => !this.options.isElsewhere?.(sessionId))
          .map((conversation) => ({
            ...conversation,
            status: this.statusOf(conversation.sessionId),
          })),
      });
      if (line !== this.lastLine) {
        this.lastLine = line;
        for (const listener of [...this.listeners]) listener(line);
      }
    } catch {
      // The next change tries again; readers keep what they have.
    } finally {
      this.isSending = false;
      if (this.isStale) this.schedule();
    }
  }
}
