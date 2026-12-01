import {
  defineTool,
  type ToolDefinition,
} from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { STAY_QUIET_TOOL_NAME } from "../../shared/assistant";
import {
  contentBlocksToText,
  parseMessageBlocks,
  sessionNoticeOf,
} from "../../shared/sessions";

/** A session entry, as much of it as the turn's start needs. */
export interface QuietEntry {
  type: string;
  message?: unknown;
  customType?: string;
  details?: unknown;
}

function isNotice(entry: QuietEntry): boolean {
  return !!(sessionNoticeOf(entry) ?? sessionNoticeOf(entry.message));
}

function role(entry: QuietEntry): unknown {
  return entry.type === "message"
    ? (entry.message as { role?: unknown } | undefined)?.role
    : undefined;
}

function wroteText(entry: QuietEntry): boolean {
  return (
    role(entry) === "assistant" &&
    contentBlocksToText(
      parseMessageBlocks(entry.message).filter(
        (block) => block.type === "text",
      ),
    ).trim() !== ""
  );
}

/**
 * Whether the turn now running may end without a message, and whether it
 * has written one already. A report's notice starts a turn it may keep
 * quiet; a user still waiting for an answer (no reply written since their
 * message, even if reports came in meanwhile) keeps every turn speaking.
 */
export function quietTurnOf(entries: readonly QuietEntry[]): {
  startedBy: "report" | "user" | "unknown";
  wrote: boolean;
} {
  let lastUser = -1;
  let lastNotice = -1;
  entries.forEach((entry, index) => {
    if (role(entry) === "user") lastUser = index;
    else if (isNotice(entry)) lastNotice = index;
  });
  const wroteSince = (from: number, to = entries.length) =>
    entries.slice(from + 1, to).some(wroteText);
  const wrote = wroteSince(Math.max(lastUser, lastNotice));
  if (lastNotice < 0)
    return { startedBy: lastUser < 0 ? "unknown" : "user", wrote };
  if (lastUser > lastNotice) return { startedBy: "user", wrote };
  // Reports that came in before the user had their answer.
  if (lastUser >= 0 && !wroteSince(lastUser))
    return { startedBy: "user", wrote };
  return { startedBy: "report", wrote };
}

export const STAY_QUIET_REFUSED =
  "The user started this turn and is waiting for your answer. Reply to them.";
export const STAY_QUIET_ALREADY_SENT =
  "What you wrote this turn was already sent to the user. The turn ends here.";
export const STAY_QUIET_HELD =
  "Held: the user was not messaged. Tell them about it the next time you write.";

/**
 * Ends a turn a report started without a message to the user. It ends the
 * turn at once (`terminate`), so nothing is written after it.
 */
export function createStayQuietToolDefinition(): ToolDefinition {
  return defineTool({
    name: STAY_QUIET_TOOL_NAME,
    label: "Stay Quiet",
    description:
      "End this turn without messaging the user. Only for a turn a report started (a dispatched session's, or an automation run's), when the report needs nothing from them yet, such as while other sessions of the same request still run. Call it in a step of its own, as the only tool call, after every other tool you called has returned; never beside another tool call. Write nothing else this turn. Never for a turn the user started: answer them.",
    parameters: Type.Object({}),
    executionMode: "sequential",
    execute: (_toolCallId, _params, _signal, _onUpdate, ctx) => {
      const turn = quietTurnOf(ctx.sessionManager.getBranch());
      if (turn.startedBy === "user")
        return Promise.reject(new Error(STAY_QUIET_REFUSED));
      return Promise.resolve({
        content: [
          {
            type: "text" as const,
            text: turn.wrote ? STAY_QUIET_ALREADY_SENT : STAY_QUIET_HELD,
          },
        ],
        details: { quiet: !turn.wrote },
        terminate: true,
      });
    },
  });
}
