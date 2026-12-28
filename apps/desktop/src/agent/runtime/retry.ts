import type { AgentSession } from "@earendil-works/pi-coding-agent";

/**
 * Custom message type that starts a run repeating a failed model request. Pi
 * can only start a run from a message, so this empty one is saved with the
 * session and always left out of the model's context.
 */
export const PINE_RETRY_MESSAGE = "pine.retry";

type BranchEntry = ReturnType<
  AgentSession["sessionManager"]["getBranch"]
>[number];

/** Starts a run that takes up a turn cut off when Pine itself was stopped. */
export const PINE_CUT_OFF_MESSAGE = "pine.cut-off";
export const CUT_OFF_NOTICE =
  "<pine_notice>\nPine was stopped and started again in the middle of this turn. Continue it from where it stopped. A tool call without a result may have run in part, so check what it changed before repeating it.\n</pine_notice>";

/** Whether a message only started a retry and carries nothing for the model. */
export function isRetryMessage(message: unknown): boolean {
  return (
    typeof message === "object" &&
    message !== null &&
    (message as { customType?: unknown }).customType === PINE_RETRY_MESSAGE
  );
}

/**
 * The failed response a retry repeats: the branch's latest response, if it
 * ended in an error. Pi never runs the tool calls of such a response, so the
 * context before it ends where the request was made.
 */
export function failedResponseEntry(
  branch: readonly BranchEntry[],
): BranchEntry | undefined {
  for (let index = branch.length - 1; index >= 0; index -= 1) {
    const entry = branch[index];
    if (entry?.type !== "message" || entry.message.role !== "assistant")
      continue;
    return entry.message.stopReason === "error" ? entry : undefined;
  }
  return undefined;
}

/**
 * Whether the branch ends inside a turn: a request or a tool result nobody
 * answered, or tool calls that were still running. Pi saves each message as it
 * ends, so this is what a session looks like after its process was killed.
 */
export function isCutOff(branch: readonly BranchEntry[]): boolean {
  for (let index = branch.length - 1; index >= 0; index -= 1) {
    const entry = branch[index];
    if (entry?.type === "custom_message" || entry?.type !== "message") {
      if (
        entry?.type === "custom_message" &&
        entry.customType === PINE_CUT_OFF_MESSAGE
      )
        return true;
      continue;
    }
    const { message } = entry;
    if (message.role === "user" || message.role === "toolResult") return true;
    if (message.role === "assistant") return message.stopReason === "toolUse";
  }
  return false;
}

/**
 * Take the failed response out of the model's context, the way Pi's own
 * automatic retry does. It stays in the session file and the transcript.
 */
export function omitFailedResponse(session: AgentSession): boolean {
  const manager = session.sessionManager;
  const branch = manager.getBranch();
  const failed = failedResponseEntry(branch);
  if (!failed) return false;
  // An automatic retry that was cancelled has already left it out.
  if (
    !branch.some(
      (entry) => entry.type === "context_edit" && entry.targetId === failed.id,
    )
  ) {
    manager.appendContextEdit(failed.id, null);
    session.refreshContext();
  }
  return true;
}
