import {
  createProvider,
  type Api,
  type ApiKeyAuth,
  type Model,
  type Provider,
} from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import {
  OCTAVO_PROVIDER_ID,
  type OctavoUsage,
  type OctavoUsageResult,
} from "../shared/octavo";

const OCTAVO_URL = "https://api.aldine.cn/octavo";
export const OCTAVO_BASE_URL = `${OCTAVO_URL}/v1`;
const OCTAVO_KEY_INFO_URL = `${OCTAVO_URL}/key/info`;
const REQUEST_TIMEOUT_MS = 10_000;

/** Pi's own defaults for a model it knows nothing about. */
const UNKNOWN_CONTEXT_WINDOW = 128_000;
const UNKNOWN_MAX_TOKENS = 16_384;

class OctavoHttpError extends Error {
  constructor(readonly status: number) {
    super(`Octavo returned HTTP ${status}.`);
  }
}

export interface OctavoProviderOptions {
  /** The catalog entry with exactly this display name, when Pine has one. */
  findModelByName: (name: string) => Model<Api> | undefined;
}

/**
 * Octavo as a Pi provider. The key is stored like any other provider's, and
 * the model list is whatever Octavo offers that key.
 */
export function octavoProvider(
  options: OctavoProviderOptions,
): Provider<"openai-completions"> {
  return createProvider({
    id: OCTAVO_PROVIDER_ID,
    name: "Octavo",
    baseUrl: OCTAVO_BASE_URL,
    auth: { apiKey: octavoKeyAuth },
    models: [],
    api: openAICompletionsApi(),
    fetchModels: async ({ credential, baseUrl, signal }) => {
      const key =
        credential?.type === "api_key" ? credential.key?.trim() : undefined;
      if (!key) return [];
      // The context's URL includes an override in models.json, so the key
      // only goes where it is configured to go.
      const url = baseUrl ?? OCTAVO_BASE_URL;
      const ids = await fetchModelIds(url, key, signal);
      return ids.map((id) => octavoModel(id, url, options.findModelByName(id)));
    },
  });
}

const octavoKeyAuth: ApiKeyAuth = {
  name: "Octavo API key",
  login: async (interaction) => {
    interaction.signal.throwIfAborted();
    const key = (
      await interaction.prompt({
        type: "secret",
        message: "Enter Octavo API key",
      })
    ).trim();
    try {
      await fetchModelIds(OCTAVO_BASE_URL, key, interaction.signal);
    } catch (error) {
      interaction.signal.throwIfAborted();
      // Any other failure says nothing about the key, so it is still saved.
      if (error instanceof OctavoHttpError && error.status === 401) {
        throw new Error("Octavo did not accept this key.", { cause: error });
      }
    }
    return { type: "api_key", key };
  },
  resolve: ({ credential }) =>
    Promise.resolve(
      credential?.key
        ? { auth: { apiKey: credential.key }, source: "stored credential" }
        : undefined,
    ),
};

/**
 * Octavo lists names only. A model that carries the same display name as one
 * Pine already knows takes its limits, thinking levels and prices from there;
 * any other model gets plain text defaults rather than a guess.
 */
function octavoModel(
  id: string,
  baseUrl: string,
  known: Model<Api> | undefined,
): Model<"openai-completions"> {
  return {
    id,
    name: id,
    provider: OCTAVO_PROVIDER_ID,
    api: "openai-completions",
    baseUrl,
    reasoning: known?.reasoning ?? false,
    ...(known?.thinkingLevelMap
      ? { thinkingLevelMap: known.thinkingLevelMap }
      : {}),
    input: known?.input ?? ["text"],
    cost: known?.cost ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    contextWindow: known?.contextWindow ?? UNKNOWN_CONTEXT_WINDOW,
    maxTokens: known?.maxTokens ?? UNKNOWN_MAX_TOKENS,
  };
}

async function getJson(
  url: string,
  key: string,
  signal?: AbortSignal,
): Promise<unknown> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const response = await fetch(url, {
    headers: { Accept: "application/json", Authorization: `Bearer ${key}` },
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new OctavoHttpError(response.status);
  }
  return response.json();
}

async function fetchModelIds(
  baseUrl: string,
  key: string,
  signal?: AbortSignal,
): Promise<string[]> {
  const body = await getJson(`${baseUrl}/models`, key, signal);
  if (!isRecord(body) || !Array.isArray(body.data)) {
    throw new Error("Octavo returned an invalid model list.");
  }
  const ids = body.data.flatMap((entry: unknown) =>
    isRecord(entry) && typeof entry.id === "string" && entry.id
      ? [entry.id]
      : [],
  );
  return [...new Set(ids)];
}

/** Reads what `key` has used. Never throws, and never reports a guess. */
export async function fetchOctavoUsage(
  key: string,
): Promise<OctavoUsageResult> {
  try {
    const usage = parseUsage(await getJson(OCTAVO_KEY_INFO_URL, key));
    return usage
      ? { status: "ready", usage }
      : { status: "failed", problem: "unavailable" };
  } catch (error) {
    const status = error instanceof OctavoHttpError ? error.status : undefined;
    return {
      status: "failed",
      problem:
        status === 401
          ? "invalid-key"
          : status === 403
            ? "not-allowed"
            : "unavailable",
    };
  }
}

function parseUsage(body: unknown): OctavoUsage | undefined {
  const info = isRecord(body) ? body.info : undefined;
  if (!isRecord(info)) return undefined;
  const spent = amount(info.spend);
  const limit = info.max_budget == null ? null : amount(info.max_budget);
  // A missing figure must not read as "nothing used" or "no limit".
  if (spent === undefined || limit === undefined) return undefined;
  const resetAt =
    typeof info.budget_reset_at === "string"
      ? new Date(info.budget_reset_at)
      : undefined;
  const requestsPerMinute = amount(info.rpm_limit);
  const tokensPerMinute = amount(info.tpm_limit);
  return {
    ...(typeof info.key_alias === "string" && info.key_alias
      ? { keyName: info.key_alias }
      : {}),
    spent,
    limit,
    ...(typeof info.budget_duration === "string" && info.budget_duration
      ? { resetPeriod: info.budget_duration }
      : {}),
    ...(resetAt && !Number.isNaN(resetAt.getTime())
      ? { resetAt: resetAt.toISOString() }
      : {}),
    ...(requestsPerMinute === undefined ? {} : { requestsPerMinute }),
    ...(tokensPerMinute === undefined ? {} : { tokensPerMinute }),
  };
}

function amount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
