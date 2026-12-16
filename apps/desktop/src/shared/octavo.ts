/** Octavo is Pine's own inference service: an OpenAI-compatible gateway. */
export const OCTAVO_PROVIDER_ID = "octavo";
export const OCTAVO_PROVIDER_NAME = "Octavo by Aldine";

export const GET_OCTAVO_USAGE_CHANNEL = "octavo:usage" as const;
export const DISCOVER_OCTAVO_MODELS_CHANNEL = "octavo:discover-models" as const;

/** `connected` is false without a key, so there is no list to read again. */
export interface DiscoverOctavoModelsResult {
  connected: boolean;
}

/** What one Octavo key has used and may use; amounts are in US dollars. */
export interface OctavoUsage {
  keyName?: string;
  spent: number;
  /** null when the key has no spending limit. */
  limit: number | null;
  /** How often the limit resets, as Octavo writes it ("30d"). */
  resetPeriod?: string;
  /** ISO time of the next reset. */
  resetAt?: string;
  requestsPerMinute?: number;
  tokensPerMinute?: number;
}

/**
 * `invalid-key`: Octavo does not know the key. `not-allowed`: the key works
 * for models but may not read its own usage. `unavailable`: anything else,
 * such as no network. None of them says anything about the remaining limit.
 */
export type OctavoUsageProblem = "invalid-key" | "not-allowed" | "unavailable";

export type OctavoUsageResult =
  | { status: "ready"; usage: OctavoUsage }
  | { status: "not-connected" }
  | { status: "failed"; problem: OctavoUsageProblem };
