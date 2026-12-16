import { randomUUID } from "node:crypto";
import {
  createProvider,
  type ApiKeyAuth,
  type Model,
  type Provider,
  type ProviderStreams,
  type StreamOptions,
} from "@earendil-works/pi-ai";
import { openAICompletionsApi } from "@earendil-works/pi-ai/api/openai-completions.lazy";
import {
  OCTAVO_PROVIDER_ID,
  OCTAVO_PROVIDER_NAME,
  type OctavoUsage,
  type OctavoUsageResult,
} from "../shared/octavo";
import {
  describeOctavoModel,
  isChatModel,
  type KnownModels,
  type OctavoModelFacts,
} from "./octavoModels";

const OCTAVO_URL = "https://api.aldine.cn/octavo";
export const OCTAVO_BASE_URL = `${OCTAVO_URL}/v1`;
const OCTAVO_KEY_INFO_URL = `${OCTAVO_URL}/key/info`;
const REQUEST_TIMEOUT_MS = 10_000;
const SESSION_HEADER = "x-litellm-session-id";

class OctavoHttpError extends Error {
  constructor(readonly status: number) {
    super(`Octavo returned HTTP ${status}.`);
  }
}

/**
 * Octavo as a Pi provider. The key is stored like any other provider's, and
 * the model list is whatever Octavo offers that key.
 */
export function octavoProvider(
  known: KnownModels,
): Provider<"openai-completions"> {
  return createProvider({
    id: OCTAVO_PROVIDER_ID,
    name: OCTAVO_PROVIDER_NAME,
    baseUrl: OCTAVO_BASE_URL,
    auth: { apiKey: octavoKeyAuth },
    models: [],
    api: withSessionHeader(openAICompletionsApi()),
    fetchModels: async ({ credential, baseUrl, signal, stored }) => {
      const key =
        credential?.type === "api_key" ? credential.key?.trim() : undefined;
      if (!key) return [];
      // The context's URL includes an override in models.json, so the key
      // only goes where it is configured to go.
      const url = baseUrl ?? OCTAVO_BASE_URL;
      const [listed, details] = await Promise.all([
        fetchModelList(url, key, signal),
        fetchModelDetails(url, key, signal),
      ]);
      return [...listed].flatMap(([id, entry]) => {
        // Without details for now, what was known about the model still holds.
        const previous = details
          ? undefined
          : stored?.models.find(
              (model): model is Model<"openai-completions"> =>
                model.id === id && model.provider === OCTAVO_PROVIDER_ID,
            );
        if (previous) return [previous];
        const facts = { listed: entry, ...details?.get(id) };
        return isChatModel(facts)
          ? [describeOctavoModel(id, url, facts, known)]
          : [];
      });
    },
  });
}

/**
 * Octavo routes a conversation's requests by this header. A one-off call such
 * as a title belongs to no conversation, so it gets an id of its own.
 */
function withSessionHeader(streams: ProviderStreams): ProviderStreams {
  const headersFor = (options?: StreamOptions) => ({
    [SESSION_HEADER]: options?.sessionId ?? randomUUID(),
    ...options?.headers,
  });
  return {
    ...streams,
    stream: (model, context, options) =>
      streams.stream(model, context, {
        ...options,
        headers: headersFor(options),
      }),
    streamSimple: (model, context, options) =>
      streams.streamSimple(model, context, {
        ...options,
        headers: headersFor(options),
      }),
  };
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
      await fetchModelList(OCTAVO_BASE_URL, key, interaction.signal);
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

async function fetchModelList(
  baseUrl: string,
  key: string,
  signal?: AbortSignal,
): Promise<Map<string, Record<string, unknown>>> {
  const entries = dataOf(await getJson(`${baseUrl}/models`, key, signal));
  if (!entries) throw new Error("Octavo returned an invalid model list.");
  return new Map(
    entries.flatMap((entry) =>
      typeof entry.id === "string" && entry.id ? [[entry.id, entry]] : [],
    ),
  );
}

/**
 * What Octavo knows about each model beyond its name. Empty when the key may
 * not ask; undefined when the answer is only missing this time.
 */
async function fetchModelDetails(
  baseUrl: string,
  key: string,
  signal?: AbortSignal,
): Promise<Map<string, OctavoModelFacts> | undefined> {
  const details = new Map<string, OctavoModelFacts>();
  try {
    const body = await getJson(`${baseUrl}/model/info`, key, signal);
    for (const entry of dataOf(body) ?? []) {
      const id = entry.model_name;
      // Several servers can stand behind one name; the first describes it.
      if (typeof id !== "string" || details.has(id)) continue;
      details.set(id, {
        ...(isRecord(entry.model_info) ? { info: entry.model_info } : {}),
        ...(isRecord(entry.litellm_params)
          ? { params: entry.litellm_params }
          : {}),
      });
    }
    return details;
  } catch (error) {
    const refused =
      error instanceof OctavoHttpError &&
      [401, 403, 404].includes(error.status);
    return refused ? details : undefined;
  }
}

function dataOf(body: unknown): Record<string, unknown>[] | undefined {
  return isRecord(body) && Array.isArray(body.data)
    ? body.data.filter(isRecord)
    : undefined;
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
