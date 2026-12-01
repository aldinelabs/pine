import type { PineToolCall } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";
import { isRunningTool } from "@/components/project/toolKinds";
import { isDispatchToolCall } from "./dispatchEntry";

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
 * leaves out thinking and tool calls (save its dispatch cards) and the text
 * still being typed.
 */
export function showsInAssistantView(message: ActivityMessage): boolean {
  if (message.role !== "assistant") return true;
  return message.blocks.some((block, index) => {
    if (block.type === "thinking") return false;
    if (block.type === "toolCall") return isDispatchToolCall(block.toolCall);
    if (block.type === "text")
      return block.text.trim() !== "" && isWrittenText(message, index);
    return true;
  });
}

/** What the Orchestrator's typing bubble says it is doing. */
export type AssistantActivityNote =
  { kind: "thinking" } | { kind: "tool"; toolCall: PineToolCall };

export interface AssistantActivity {
  /** The typing bubble shows. */
  typing: boolean;
  note?: AssistantActivityNote;
}

/**
 * While the Orchestrator's turn runs it is typing, and the bubble notes what
 * it is doing now: thinking, or the tool it is using. A reply it has just
 * finished with nothing left to run ends the turn, so the bubble goes as the
 * reply appears rather than lingering under it.
 */
export function assistantActivity(
  messages: readonly ActivityMessage[],
  isRunning: boolean,
): AssistantActivity {
  if (!isRunning) return { typing: false };
  const last = messages.at(-1);
  if (!last || last.role !== "assistant") return { typing: true };
  for (let index = last.blocks.length - 1; index >= 0; index -= 1) {
    const block = last.blocks[index];
    if (block.type === "toolCall" && isRunningTool(block.toolCall))
      return {
        typing: true,
        note: { kind: "tool", toolCall: block.toolCall },
      };
  }
  const tail = last.blocks.at(-1);
  if (last.status === "complete") return { typing: tail?.type !== "text" };
  if (tail?.type === "thinking")
    return { typing: true, note: { kind: "thinking" } };
  return { typing: true };
}
