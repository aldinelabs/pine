import type { AssistantMessage } from "@earendil-works/pi-ai";
import type { SessionEntry } from "@earendil-works/pi-coding-agent";
import {
  DEFAULT_PROMPT_CACHE_TTL_SECONDS,
  isOctavoProvider,
  type OctavoUsageFacts,
} from "../../shared/octavo";
import type { PinePromptCache } from "../../shared/sessions";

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

/**
 * The prompt cache the latest reply on a session branch left. Only Octavo's
 * runs out here, counted from the end of the reply: other providers do not say
 * how long they keep theirs.
 */
export function getPromptCache(
  branch: readonly SessionEntry[],
): PinePromptCache | null {
  let cache: PinePromptCache | undefined;
  let endedAt = 0;
  for (let index = branch.length - 1; index >= 0; index -= 1) {
    const entry = branch[index];
    if (entry?.type !== "message" || entry.message.role !== "assistant")
      continue;
    const { content, model, provider, stopReason, thinkingLevel, usage } =
      entry.message;
    const isStopped = stopReason === "aborted";
    // It may never have reached the model.
    if (stopReason === "error" || (isStopped && content.length === 0)) continue;
    if (!cache) {
      cache = {
        providerId: provider,
        modelId: model,
        ...(thinkingLevel ? { thinkingLevel } : {}),
        expiresAt: null,
      };
      endedAt = Date.parse(entry.timestamp);
      if (!isOctavoProvider(provider)) return cache;
    }
    // Octavo states the duration at the end, which a stopped reply never
    // reached: the one before it tells.
    if (isStopped) continue;
    const isSameModel =
      provider === cache.providerId && model === cache.modelId;
    return expiring(
      cache,
      endedAt,
      isSameModel ? (usage as OctavoUsageFacts).cacheTtlSeconds : undefined,
    );
  }
  return cache ? expiring(cache, endedAt) : null;
}

/** A provider that keeps no cache has none to run out. */
function expiring(
  cache: PinePromptCache,
  from: number,
  ttlSeconds = DEFAULT_PROMPT_CACHE_TTL_SECONDS,
): PinePromptCache {
  return {
    ...cache,
    expiresAt: ttlSeconds > 0 ? from + ttlSeconds * 1_000 : null,
  };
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
