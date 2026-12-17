import { computed, type ComputedRef } from "vue";
import { artifactsOfBlocks, type CallArtifacts } from "@/shared/artifacts";
import { useSessionStore, type PineTranscriptMessage } from "@/stores/session";

/**
 * One message's artifacts. Transcript messages are immutable records, so a
 * streaming update only rescans the message it replaced.
 */
const artifactsByMessage = new WeakMap<PineTranscriptMessage, CallArtifacts>();

function messageArtifacts(message: PineTranscriptMessage): CallArtifacts {
  const cached = artifactsByMessage.get(message);
  if (cached) return cached;
  const found = artifactsOfBlocks(message.blocks);
  artifactsByMessage.set(message, found);
  return found;
}

/**
 * The artifacts of the active session's whole transcript by message, oldest
 * first: the messages not loaded yet, then the loaded ones.
 */
export function useArtifactChunks(): ComputedRef<readonly CallArtifacts[]> {
  const sessionStore = useSessionStore();
  return computed(() => [
    ...sessionStore.earlierArtifacts,
    ...sessionStore.messages.map(messageArtifacts),
  ]);
}

/**
 * How many completed submissions of each path the active session's transcript
 * holds. A new count means the agent submitted the file again.
 */
export function useSubmissionCounts(): ComputedRef<
  ReadonlyMap<string, number>
> {
  const chunks = useArtifactChunks();
  return computed(() => {
    const counts = new Map<string, number>();
    for (const { submitted } of chunks.value)
      for (const artifact of submitted)
        counts.set(artifact.path, (counts.get(artifact.path) ?? 0) + 1);
    return counts;
  });
}
