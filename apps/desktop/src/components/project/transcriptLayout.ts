import { hasVisibleBlocks } from "@/lib/sessionStatus";
import type { PineContentBlock } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";

/**
 * When the model skips thinking and starts a turn directly with a tool call,
 * the turn reads as a continuation of the previous assistant turn, so the
 * transcript tightens the inter-turn gap down to the in-turn tool spacing
 * rhythm instead of the full message gap. A notice that a sub-session or
 * background task reports between turns gets the same rhythm, so a run of
 * them reads as one list of markers.
 */
export function collapsesTranscriptGap(
  messages: readonly Pick<PineTranscriptMessage, "role" | "blocks">[],
  index: number,
): boolean {
  const message = messages[index];
  if (message?.role !== "assistant") return false;
  const firstBlock: PineContentBlock | undefined = message.blocks[0];
  // Notices of sub-sessions and background tasks read like tool markers.
  if (
    firstBlock?.type !== "toolCall" &&
    firstBlock?.type !== "sessionNotice" &&
    firstBlock?.type !== "backgroundTask"
  )
    return false;
  return messages[index - 1]?.role === "assistant";
}

/**
 * Turn gap collapses to the in-turn tool spacing (gap-3) when the model
 * skips thinking and starts a turn directly with a tool call, cancelling the
 * MessageScrollerContent `gap-8` down to that rhythm.
 */
export const TOOL_CALL_TURN_MARGIN_CLASS = "-mt-5";

/**
 * Cancels the MessageScrollerContent `gap-8` in front of the tail assistant
 * message while it shows nothing yet (a reply that has started streaming but
 * holds only blank thinking or text), so it takes no room and does not push
 * the awaiting-response note down before its first visible content.
 */
export const EMPTY_MESSAGE_MARGIN_CLASS = "-mt-8";

/**
 * Cancels all but 2px of the MessageScrollerContent `gap-8` in front of an
 * Orchestrator reply joined to the reply bubble above it.
 */
export const JOINED_MESSAGE_MARGIN_CLASS = "-mt-7.5";

/** The spacing class of a transcript item, if it needs one. */
export function transcriptItemClass(
  messages: readonly Pick<PineTranscriptMessage, "role" | "blocks">[],
  index: number,
): string | undefined {
  // Only the tail can be a reply that has not shown anything yet; checking
  // it alone keeps the per-row cost flat while a reply streams.
  if (index === messages.length - 1) {
    const message = messages[index];
    if (message?.role === "assistant" && !hasVisibleBlocks(message.blocks))
      return EMPTY_MESSAGE_MARGIN_CLASS;
  }
  return collapsesTranscriptGap(messages, index)
    ? TOOL_CALL_TURN_MARGIN_CLASS
    : undefined;
}

/**
 * The message whose error offers Retry: the transcript's last one, once
 * nothing runs any more. Compressing the conversation after the failure
 * leaves the failed request to repeat, so its marker is passed over.
 */
export function retryableErrorMessage<
  T extends Pick<PineTranscriptMessage, "role" | "blocks">,
>(messages: readonly T[], isRunning: boolean): T | undefined {
  if (isRunning) return undefined;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (!message || message.role === "user") return undefined;
    if (message.blocks.every(({ type }) => type === "compaction")) continue;
    const block = message.blocks.at(-1);
    return block?.type === "error" && block.error.retryable
      ? message
      : undefined;
  }
  return undefined;
}

export interface TranscriptRenderState {
  expandedToolRuns: ReadonlySet<string>;
  reviewingToolCallIds: ReadonlySet<string>;
  awaitingApprovalToolCallIds: ReadonlySet<string>;
  isRunning: boolean;
  hasRewriteHandler: boolean;
}

/**
 * The slice of transcript-wide render state one message actually reads,
 * flattened to a string for `v-memo`. Expansion, review, and approval sets are
 * replaced wholesale whenever any tool call changes; memoizing on the sets
 * themselves re-rendered every message of a long transcript on each auto
 * expand/collapse. A message whose own tool calls keep the same membership
 * renders identically from the previous sets, so it can skip the update.
 */
export function transcriptMessageRenderSignature(
  message: Pick<PineTranscriptMessage, "id" | "role" | "blocks">,
  state: TranscriptRenderState,
): string {
  // Only the user-message editor reads the running state and rewrite hook.
  if (message.role === "user")
    return `${state.isRunning ? "running" : "idle"}:${state.hasRewriteHandler ? "rewrite" : ""}`;
  let signature = "";
  let previousWasToolCall = false;
  for (const block of message.blocks) {
    if (block.type !== "toolCall") {
      previousWasToolCall = false;
      continue;
    }
    const id = block.toolCall.id;
    // Runs are keyed by their first call (see useToolActivityExpansion).
    if (
      !previousWasToolCall &&
      state.expandedToolRuns.has(`${message.id}:${id}`)
    )
      signature += `e:${id}\n`;
    if (state.reviewingToolCallIds.has(id)) signature += `r:${id}\n`;
    if (state.awaitingApprovalToolCallIds.has(id)) signature += `a:${id}\n`;
    previousWasToolCall = true;
  }
  return signature;
}
