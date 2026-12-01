import type { PineTranscriptMessage } from "@/stores/session";
import {
  dispatchEntryOfNotice,
  dispatchEntryOfToolCall,
  isDispatchToolCall,
  type AssistantDispatchEntry,
} from "./dispatchEntry";
import { isWrittenText } from "./activity";

type LayoutMessage = Pick<
  PineTranscriptMessage,
  "id" | "role" | "status" | "blocks"
>;

/** A dispatch or a dispatched session's report, as a pill in a reply. */
export interface DispatchPill {
  key: string;
  entry: AssistantDispatchEntry;
}

export interface MessagePills {
  /** Inset at the top of the message's first reply bubble. */
  top: DispatchPill[];
  /** Inset at the bottom of its last reply bubble. */
  bottom: DispatchPill[];
}

export interface DispatchLayout {
  pills: Map<string, MessagePills>;
  /**
   * Dispatch calls (by tool call id) and reports (by message id) drawn in
   * a reply, or held back until the reply they belong to is written: they
   * show no card of their own.
   */
  placed: Set<string>;
}

type Step =
  | { kind: "turn" }
  | { kind: "reply"; messageId: string }
  | { kind: "dispatch"; pill: DispatchPill; id: string }
  | { kind: "report"; pill: DispatchPill; id: string };

function stepsOf(messages: readonly LayoutMessage[]): Step[] {
  const steps: Step[] = [];
  for (const message of messages) {
    if (message.role === "user") {
      steps.push({ kind: "turn" });
      continue;
    }
    message.blocks.forEach((block, index) => {
      if (
        block.type === "text" &&
        block.text.trim() !== "" &&
        isWrittenText(message, index)
      )
        steps.push({ kind: "reply", messageId: message.id });
      else if (block.type === "toolCall" && isDispatchToolCall(block.toolCall))
        steps.push({
          kind: "dispatch",
          id: block.toolCall.id,
          pill: {
            key: `dispatch:${block.toolCall.id}`,
            entry: dispatchEntryOfToolCall(block.toolCall),
          },
        });
      else if (block.type === "sessionNotice")
        steps.push({
          kind: "report",
          id: message.id,
          pill: {
            key: `report:${message.id}`,
            entry: dispatchEntryOfNotice(block.notice),
          },
        });
    });
  }
  return steps;
}

/**
 * Where each dispatch and report shows in the Orchestrator's conversation.
 * A dispatch is always followed by a reply, so it sits atop that reply; one
 * made after the turn's last words sits beneath them. A report always draws
 * a reply, so it sits atop the reply it drew. While the turn still runs and
 * that reply is not written, it waits (the typing bubble notes it); one with
 * no reply to sit in at all keeps a card of its own.
 */
export function dispatchLayout(
  messages: readonly LayoutMessage[],
  isRunning: boolean,
): DispatchLayout {
  const steps = stepsOf(messages);
  const pills = new Map<string, MessagePills>();
  const placed = new Set<string>();
  const pillsOf = (messageId: string): MessagePills => {
    let entry = pills.get(messageId);
    if (!entry) {
      entry = { top: [], bottom: [] };
      pills.set(messageId, entry);
    }
    return entry;
  };
  let lastTurn = -1;
  steps.forEach((step, at) => {
    if (step.kind === "turn") lastTurn = at;
  });

  steps.forEach((step, at) => {
    if (step.kind !== "dispatch" && step.kind !== "report") return;
    let next: string | undefined;
    for (let ahead = at + 1; ahead < steps.length; ahead += 1) {
      const candidate = steps[ahead];
      if (candidate.kind === "turn") break;
      if (candidate.kind === "reply") {
        next = candidate.messageId;
        break;
      }
    }
    if (next) {
      pillsOf(next).top.push(step.pill);
      placed.add(step.id);
      return;
    }
    // The reply it belongs to is still to come.
    if (isRunning && at > lastTurn) {
      placed.add(step.id);
      return;
    }
    if (step.kind === "report") return;
    for (let back = at - 1; back >= 0; back -= 1) {
      const candidate = steps[back];
      if (candidate.kind === "turn") break;
      if (candidate.kind === "reply") {
        pillsOf(candidate.messageId).bottom.push(step.pill);
        placed.add(step.id);
        return;
      }
    }
  });
  return { pills, placed };
}
