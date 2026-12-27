import type {
  PineAssistantMessageUpdate,
  PineSessionEvent,
} from "../shared/agent";
import type { WebSessionSnapshot } from "../shared/webControl";

interface MessageState {
  event: Extract<PineSessionEvent, { type: "message-start" | "message-end" }>;
  blocks: Map<number, PineAssistantMessageUpdate>;
}

interface SessionState {
  projectId: string;
  values: Map<string, PineSessionEvent>;
  messages: Map<string, MessageState>;
}

/** Compact live state, independent of network connections and persisted history. */
export class WebSessionState {
  private readonly sessions = new Map<string, SessionState>();

  forget(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  clear(): void {
    this.sessions.clear();
  }

  observe(projectId: string, event: PineSessionEvent): void {
    const state = this.sessions.get(event.sessionId) ?? {
      projectId,
      values: new Map(),
      messages: new Map(),
    };
    state.projectId = projectId;
    this.sessions.set(event.sessionId, state);
    const previousRun = state.values.get("run-state");
    if (
      event.type === "run-state" &&
      event.state === "running" &&
      previousRun?.type === "run-state" &&
      (previousRun.state === "idle" || previousRun.state === "failed")
    ) {
      state.messages.clear();
      for (const key of state.values.keys())
        if (/^(tool|decision|review):/.test(key)) state.values.delete(key);
    }
    // A closed message is already in history under another id; replaying it
    // would show it twice.
    if (event.type === "message-end") {
      state.messages.delete(event.messageId);
      return;
    }
    if (event.type === "message-start") {
      state.messages.set(event.messageId, { event, blocks: new Map() });
      return;
    }
    if (event.type === "message-update") {
      const message = state.messages.get(event.messageId);
      if (!message) return;
      for (const update of event.updates) {
        const previous = message.blocks.get(update.contentIndex);
        if (update.type === "text-delta") {
          const text = previous && "text" in previous ? previous.text : "";
          message.blocks.set(update.contentIndex, {
            type: "text-start",
            contentIndex: update.contentIndex,
            text: text + update.delta,
          });
        } else if (update.type === "thinking-delta") {
          const thinking =
            previous && "thinking" in previous ? previous.thinking : "";
          message.blocks.set(update.contentIndex, {
            type: "thinking-start",
            contentIndex: update.contentIndex,
            thinking: thinking + update.delta,
          });
        } else if (update.type === "tool-call-delta") {
          if (previous && "id" in previous && update.input !== undefined)
            message.blocks.set(update.contentIndex, {
              ...previous,
              input: update.input,
            });
        } else message.blocks.set(update.contentIndex, update);
      }
      return;
    }
    if (event.type === "approval-explanation") {
      // Fold the late explanation into the card a reconnecting client replays.
      const key = `approval:${event.requestId}`;
      const previous = state.values.get(key);
      if (previous?.type === "approval-request")
        state.values.set(key, {
          ...previous,
          explanationPending: false,
          ...(event.explanation ? { explanation: event.explanation } : {}),
        });
      return;
    }
    if (event.type === "approval-decided")
      state.values.delete(`approval:${event.requestId}`);
    if (event.type === "questionnaire-decided")
      state.values.delete(`questionnaire:${event.requestId}`);
    if (
      event.type === "tool-end" ||
      event.type === "approval-request" ||
      event.type === "approval-decided"
    )
      state.values.delete(`review:${event.toolCallId}`);
    // A finished tool is in history; a running one keeps when it started.
    if (event.type === "tool-end") {
      state.values.delete(`tool:${event.toolCallId}`);
      return;
    }
    if (event.type === "tool-start" || event.type === "tool-update") {
      const previous = state.values.get(`tool:${event.toolCallId}`);
      state.values.set(`tool:${event.toolCallId}`, {
        ...event,
        startedAt:
          (previous?.type === "tool-start" || previous?.type === "tool-update"
            ? previous.startedAt
            : undefined) ?? new Date().toISOString(),
      });
      return;
    }
    if (
      event.type === "run-state" &&
      (event.state === "idle" || event.state === "failed")
    ) {
      // Nothing runs once the run is idle: a tool whose end never came was
      // cut off by a stop, and replaying it would show it running again.
      for (const key of state.values.keys())
        if (/^(approval|questionnaire|review|tool):/.test(key))
          state.values.delete(key);
    }
    // Output of a run the user read is behind them once another starts or ends.
    if (event.type === "run-state") state.values.delete("session-read");
    const key = retainedKey(event);
    if (key) state.values.set(key, event);
  }

  snapshots(
    liveProject: (sessionId: string) => string | undefined,
  ): WebSessionSnapshot[] {
    const snapshots: WebSessionSnapshot[] = [];
    for (const [sessionId, state] of this.sessions) {
      const projectId = liveProject(sessionId);
      if (!projectId) {
        this.sessions.delete(sessionId);
        continue;
      }
      const events: PineSessionEvent[] = [];
      const runState = state.values.get("run-state");
      if (runState) events.push(runState);
      for (const message of state.messages.values()) {
        events.push(message.event);
        if (message.blocks.size)
          events.push({
            type: "message-update",
            sessionId,
            messageId: message.event.messageId,
            updates: [...message.blocks.values()].sort(
              (a, b) => a.contentIndex - b.contentIndex,
            ),
          });
      }
      events.push(
        ...[...state.values.values()].filter((event) => event !== runState),
      );
      snapshots.push({ sessionId, projectId, events });
    }
    return snapshots;
  }
}

/**
 * Where an event lives in the snapshot, or null when replaying it on reconnect
 * would repeat a one-off effect. Exhaustive so a new event type must choose.
 */
function retainedKey(event: PineSessionEvent): string | null {
  switch (event.type) {
    case "approval-request":
      return `approval:${event.requestId}`;
    case "questionnaire-request":
      return `questionnaire:${event.requestId}`;
    case "tool-review":
      return `review:${event.toolCallId}`;
    case "tool-start":
    case "tool-update":
    case "tool-end":
      return `tool:${event.toolCallId}`;
    case "approval-decided":
      return `decision:${event.toolCallId}`;
    case "present-file":
      return `file:${event.toolCallId}`;
    case "workbench-command":
      return `workbench:${event.toolCallId}`;
    case "compaction-start":
    case "compaction-end":
      return "compaction";
    case "run-state":
    case "session-error":
    case "session-updated":
    case "run-queue":
    case "run-retry":
    case "context-usage":
    case "steering-queue":
    case "background-tasks":
    case "session-read":
      return event.type;
    // Messages are tracked separately; the rest are one-off notifications.
    case "message-start":
    case "message-end":
    case "message-update":
    case "reply-suggestions":
    case "questionnaire-decided":
    case "approval-explanation":
    case "workbench-state-request":
    case "open-guide":
    case "session-teleported":
    case "session-reset":
      return null;
    default: {
      const unhandled: never = event;
      return unhandled;
    }
  }
}
