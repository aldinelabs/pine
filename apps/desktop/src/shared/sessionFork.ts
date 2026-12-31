/**
 * A copy of a conversation the user makes to take it another way. It holds the
 * original's entries as they were written, so what the model was sent before
 * is sent again unchanged, and one message after them that says it is a copy.
 */

/** Custom message type telling the model its conversation is a copy. */
export const PINE_SESSION_FORK_MESSAGE = "pine.session-fork" as const;

export const SESSION_FORK_NOTICE =
  "<pine_notice>\nThis session is a fork: the user made a copy of another session, and everything above happened there. The original still exists and may go on separately, so check the current state of files and anything else the work above touched before relying on it. Its sub-sessions and background tasks stayed with the original, so you cannot reach the ones mentioned above. Take your direction from the user's messages below; work left unfinished above may still be running in the original.\n</pine_notice>";

/** The fields of a stored session entry that place it in the conversation. */
export interface ForkableEntry {
  type: string;
  id?: string;
  parentId?: string | null;
  message?: {
    role?: string;
    content?: unknown;
    stopReason?: unknown;
    toolCallId?: unknown;
  };
}

function toolCallIds(content: unknown): string[] {
  if (!Array.isArray(content)) return [];
  return content.flatMap((part: { type?: unknown; id?: unknown }) =>
    part?.type === "toolCall" && typeof part.id === "string" ? [part.id] : [],
  );
}

/**
 * The entries a copy takes: all of them, except a tool step still under way at
 * the end of the conversation, whose calls have no result yet. Its results
 * will only reach the original.
 */
export function withoutUnfinishedStep<T extends ForkableEntry>(
  entries: readonly T[],
): T[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const answered = new Set<unknown>();
  // Back along the active branch, to the latest response.
  for (
    let entry = entries.at(-1);
    entry;
    entry = entry.parentId ? byId.get(entry.parentId) : undefined
  ) {
    const message = entry.type === "message" ? entry.message : undefined;
    if (message?.role === "toolResult") answered.add(message.toolCallId);
    if (message?.role === "user") break;
    if (message?.role !== "assistant") continue;
    // The calls of a failed or stopped response are never run or replayed.
    const unfinished =
      message.stopReason !== "error" &&
      message.stopReason !== "aborted" &&
      toolCallIds(message.content).some((id) => !answered.has(id));
    return unfinished ? entries.slice(0, entries.indexOf(entry)) : [...entries];
  }
  return [...entries];
}
