import type { AssistantMessage } from "@earendil-works/pi-ai";
import type { SessionEntry } from "@earendil-works/pi-coding-agent";

export const RECOMMENDED_COMPACTION_CONTEXT_RATIO = 0.8;
export const RECOMMENDED_COMPACTION_HARD_LIMIT = 400_000;

/** Returns the cache hit rate for the latest assistant request in the session. */
export function getLatestCacheHitRate(
  entries: readonly SessionEntry[],
): number | null {
  let latestCacheHitRate: number | undefined;

  for (const entry of entries) {
    if (entry.type !== "message" || entry.message.role !== "assistant") {
      continue;
    }
    latestCacheHitRate = cacheHitRateForMessage(entry.message);
  }

  return latestCacheHitRate ?? null;
}

/** The latest assistant response on a session branch. */
export function getLatestResponse(
  branch: readonly SessionEntry[],
): AssistantMessage | undefined {
  for (let index = branch.length - 1; index >= 0; index -= 1) {
    const entry = branch[index];
    if (entry?.type === "message" && entry.message.role === "assistant")
      return entry.message;
  }
  return undefined;
}

function cacheHitRateForMessage(message: AssistantMessage): number | undefined {
  const promptTokens =
    message.usage.input + message.usage.cacheRead + message.usage.cacheWrite;
  return promptTokens > 0
    ? (message.usage.cacheRead / promptTokens) * 100
    : undefined;
}

export function recommendedCompactionReserveTokens(
  contextWindow: number,
): number {
  const triggerTokens = Math.min(
    Math.floor(contextWindow * RECOMMENDED_COMPACTION_CONTEXT_RATIO),
    RECOMMENDED_COMPACTION_HARD_LIMIT,
  );
  return Math.max(0, contextWindow - triggerTokens);
}
