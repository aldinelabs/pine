import type { PineToolCall } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";
import { isRunningTool } from "@/components/project/toolKinds";
import { STAY_QUIET_TOOL_NAME } from "@/shared/assistant";

type ActivityMessage = Pick<
  PineTranscriptMessage,
  "role" | "status" | "blocks"
>;

/**
 * Whether a reply's text block has been written. The Orchestrator's
 * conversation shows a reply only once written: the block an unfinished
 * message ends with is still being typed.
 */
export function isWrittenText(
  message: ActivityMessage,
  index: number,
): boolean {
  return message.status === "complete" || index < message.blocks.length - 1;
}

/**
 * Whether a message shows anything in the Orchestrator's conversation, which
 * shows only its written replies: thinking, tool calls (dispatches
 * included), reports and the text still being typed are left out, and the
 * typing bubble notes them while they happen. Its compactions are left out
 * too: the conversation reads as one, and recall reaches what left the view.
 */
export function showsInAssistantView(message: ActivityMessage): boolean {
  if (message.role !== "assistant") return true;
  return message.blocks.some((block, index) => {
    if (
      block.type === "thinking" ||
      block.type === "toolCall" ||
      block.type === "sessionNotice" ||
      block.type === "compaction"
    )
      return false;
    if (block.type === "text")
      return block.text.trim() !== "" && isWrittenText(message, index);
    return true;
  });
}

/**
 * Whether all a message shows in the Orchestrator's conversation is reply
 * bubbles, so it can join the bubbles of the messages around it.
 */
export function showsOnlyReplies(message: ActivityMessage): boolean {
  if (message.role !== "assistant") return false;
  let replies = 0;
  for (const [index, block] of message.blocks.entries()) {
    if (
      block.type === "thinking" ||
      block.type === "toolCall" ||
      block.type === "sessionNotice" ||
      block.type === "compaction"
    )
      continue;
    if (block.type === "text") {
      if (block.text.trim() !== "" && isWrittenText(message, index))
        replies += 1;
      continue;
    }
    return false;
  }
  return replies > 0;
}

/** What the Orchestrator's typing bubble says it is doing. */
export type AssistantActivityNote =
  { kind: "thinking" } | { kind: "tool"; toolCall: PineToolCall };

export interface AssistantActivity {
  /** The typing bubble shows. */
  typing: boolean;
  /**
   * The turn ended without a message (the Orchestrator stayed quiet), so the
   * typing bubble leaves the way it came rather than giving way to a reply.
   */
  quiet?: boolean;
  note?: AssistantActivityNote;
}

/**
 * The latest step of the turn the bubble can name: thinking, or a tool call
 * as it is now (running, then done). It stays until the next step replaces
 * it, so a tool that finishes at once is still seen.
 */
function latestNote(
  messages: readonly ActivityMessage[],
): AssistantActivityNote | undefined {
  for (let at = messages.length - 1; at >= 0; at -= 1) {
    const message = messages[at];
    if (message.role !== "assistant") return undefined;
    for (let index = message.blocks.length - 1; index >= 0; index -= 1) {
      const block = message.blocks[index];
      // A report's notice starts a turn of its own.
      if (block.type === "sessionNotice") return undefined;
      if (block.type === "toolCall")
        return { kind: "tool", toolCall: block.toolCall };
      if (block.type === "thinking") return { kind: "thinking" };
    }
  }
  return undefined;
}

/**
 * While the Orchestrator's turn runs it is typing, and the bubble notes its
 * latest step. A reply it has just finished with nothing left to run ends
 * the turn, so the bubble goes as the reply appears rather than lingering
 * under it.
 */
export function assistantActivity(
  messages: readonly ActivityMessage[],
  isRunning: boolean,
): AssistantActivity {
  const note = latestNote(messages);
  if (
    note?.kind === "tool" &&
    note.toolCall.name === STAY_QUIET_TOOL_NAME &&
    note.toolCall.status !== "error"
  )
    return { typing: false, quiet: true };
  if (!isRunning) return { typing: false };
  const last = messages.at(-1);
  // A conversation's first message arrives just after its turn starts; the
  // bubble waits for it, or that message would push the bubble aside.
  if (!last) return { typing: false };
  if (
    last.role === "assistant" &&
    last.status === "complete" &&
    last.blocks.at(-1)?.type === "text" &&
    !last.blocks.some(
      (block) => block.type === "toolCall" && isRunningTool(block.toolCall),
    )
  )
    return { typing: false };
  return note ? { typing: true, note } : { typing: true };
}
