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
