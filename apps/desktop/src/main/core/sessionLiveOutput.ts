import type { PineAgentEvent } from "../../shared/agent";
import type { AgentHostActivity } from "../../shared/sessions";

type LiveBlock =
  | { kind: "text"; text: string }
  | { kind: "thinking" }
  | { kind: "tool-call"; name: string };

interface LiveMessage {
  id: string;
  blocks: Map<number, LiveBlock>;
  /** The block the model wrote to last. */
  current?: LiveBlock;
}

interface LiveRun {
  message?: LiveMessage;
  /** Names of the tools running now, by call id. */
  tools: Map<string, string>;
  compacting: boolean;
}

/** What a running session is doing, and the reply it has not finished. */
export interface SessionLiveOutput {
  activity: AgentHostActivity;
  /** The message being written; it is not in the session file yet. */
  messageId?: string;
  /** That message as far as it goes, in the form `messageText` gives. */
  text: string;
}

/**
 * Follows what running sessions stream, so one session can read what another
 * is in the middle of. A message reaches the session file only once it is
 * complete; until then this is the only place main has it.
 */
export class SessionLiveOutputs {
  private readonly runs = new Map<string, LiveRun>();

  observe(event: PineAgentEvent): void {
    switch (event.type) {
      case "run-state":
        if (event.state === "idle" || event.state === "failed")
          this.runs.delete(event.sessionId);
        break;
      case "message-start":
        // User messages and notices start and end like replies do.
        if (isAssistantMessage(event.message))
          this.run(event.sessionId).message = {
            id: event.messageId,
            blocks: new Map(),
          };
        break;
      case "message-update": {
        const message = this.runs.get(event.sessionId)?.message;
        if (message?.id !== event.messageId) break;
        for (const update of event.updates) {
          const previous = message.blocks.get(update.contentIndex);
          const block = updatedBlock(previous, update);
          if (!block) continue;
          message.blocks.set(update.contentIndex, block);
          message.current = block;
        }
        break;
      }
      case "message-end": {
        const run = this.runs.get(event.sessionId);
        if (run?.message?.id === event.messageId) run.message = undefined;
        break;
      }
      case "tool-start":
        this.run(event.sessionId).tools.set(event.toolCallId, event.toolName);
        break;
      case "tool-end":
        this.runs.get(event.sessionId)?.tools.delete(event.toolCallId);
        break;
      case "compaction-start":
        this.run(event.sessionId).compacting = true;
        break;
      case "compaction-end": {
        const run = this.runs.get(event.sessionId);
        if (run) run.compacting = false;
        break;
      }
      default:
        break;
    }
  }

  get(sessionId: string): SessionLiveOutput {
    const run = this.runs.get(sessionId);
    const message = run?.message;
    return {
      activity: activityOf(run),
      ...(message ? { messageId: message.id } : {}),
      text: message ? textOf(message) : "",
    };
  }

  private run(sessionId: string): LiveRun {
    let run = this.runs.get(sessionId);
    if (!run) {
      run = { tools: new Map(), compacting: false };
      this.runs.set(sessionId, run);
    }
    return run;
  }
}

function isAssistantMessage(message: unknown): boolean {
  return (
    typeof message === "object" &&
    message !== null &&
    "role" in message &&
    message.role === "assistant"
  );
}

function updatedBlock(
  previous: LiveBlock | undefined,
  update: Extract<
    PineAgentEvent,
    { type: "message-update" }
  >["updates"][number],
): LiveBlock | undefined {
  switch (update.type) {
    case "text-start":
    case "text-end":
      return { kind: "text", text: update.text };
    case "text-delta":
      return {
        kind: "text",
        text: (previous?.kind === "text" ? previous.text : "") + update.delta,
      };
    case "thinking-start":
    case "thinking-delta":
    case "thinking-end":
      return { kind: "thinking" };
    case "tool-call-start":
    case "tool-call-end":
      return { kind: "tool-call", name: update.name };
    case "tool-call-delta":
      return previous;
  }
}

function activityOf(run: LiveRun | undefined): AgentHostActivity {
  if (run?.compacting) return { kind: "compacting" };
  const current = run?.message?.current;
  if (current?.kind === "text") return { kind: "writing" };
  if (current?.kind === "thinking") return { kind: "thinking" };
  if (current?.kind === "tool-call")
    return { kind: "calling-tool", tool: current.name };
  if (!run?.message && run?.tools.size)
    return { kind: "running-tools", tools: [...run.tools.values()] };
  return { kind: "waiting" };
}

function textOf(message: LiveMessage): string {
  return [...message.blocks.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, block]) =>
      block.kind === "text"
        ? block.text
        : block.kind === "tool-call"
          ? `[tool ${block.name}]`
          : "",
    )
    .filter(Boolean)
    .join("\n")
    .trim();
}
