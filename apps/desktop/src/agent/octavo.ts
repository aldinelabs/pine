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
  type OctavoBudgetWindow,
  type OctavoModelBudget,
  type OctavoUsage,
  type OctavoUsageResult,
} from "../shared/octavo";
import {
  describeOctavoModel,
  isChatModel,
  type KnownModels,
  type ModelListing,
  type OctavoModelFacts,
} from "./octavoModels";
import { pineIdentityHeaders } from "./clientIdentity";

const OCTAVO_URL = "https://api.aldine.cn/octavo";
export const OCTAVO_BASE_URL = `${OCTAVO_URL}/v1`;
const OCTAVO_KEY_INFO_URL = `${OCTAVO_URL}/key/info`;
const REQUEST_TIMEOUT_MS = 10_000;
/** Names are worth a short wait; without them the models still work. */
const NAMES_TIMEOUT_MS = 4_000;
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
  lookup: (modelId: string) => Promise<ModelListing>,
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
      const listings = await fetchListings([...listed.keys()], lookup);
      return [...listed].flatMap(([id, entry]) => {
        const listing = listings.get(id);
        const previous = stored?.models.find(
          (model): model is Model<"openai-completions"> =>
            model.id === id && model.provider === OCTAVO_PROVIDER_ID,
        );
        // Without details for now, what was known about the model still holds.
        if (previous && !details)
          return [{ ...previous, name: listing?.modelName ?? previous.name }];
        const facts = { listed: entry, ...details?.get(id) };
        const previousName =
          previous && previous.name !== id ? previous.name : undefined;
        return isChatModel(facts)
          ? [describeOctavoModel(id, url, facts, known, listing, previousName)]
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
    headers: {
      ...pineIdentityHeaders(),
      Accept: "application/json",
      Authorization: `Bearer ${key}`,
    },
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

/** What models.dev has on these ids; nothing for one it lacks or while it is out of reach. */
export async function fetchListings(
  ids: string[],
  lookup: (modelId: string) => Promise<ModelListing>,
): Promise<Map<string, ModelListing>> {
  const found = new Map<string, ModelListing>();
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([
    Promise.all(
      ids.map((id) =>
        lookup(id).then(
          (listing) => found.set(id, listing),
          () => undefined,
        ),
      ),
    ),
    new Promise((resolve) => {
      timer = setTimeout(resolve, NAMES_TIMEOUT_MS);
    }),
  ]);
  clearTimeout(timer);
  return found;
}

export function dataOf(body: unknown): Record<string, unknown>[] | undefined {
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
  const resetAt = isoTime(info.budget_reset_at);
  const requestsPerMinute = amount(info.rpm_limit);
  const tokensPerMinute = amount(info.tpm_limit);
  const modelBudgets = parseModelBudgets(info);
  const budgetWindows = parseBudgetWindows(info);
  return {
    ...(typeof info.key_alias === "string" && info.key_alias
      ? { keyName: info.key_alias }
      : {}),
    spent,
    limit,
    ...(typeof info.budget_duration === "string" && info.budget_duration
      ? { resetPeriod: info.budget_duration }
      : {}),
    ...(resetAt ? { resetAt } : {}),
    ...(requestsPerMinute === undefined ? {} : { requestsPerMinute }),
    ...(tokensPerMinute === undefined ? {} : { tokensPerMinute }),
    ...(modelBudgets.length > 0 ? { modelBudgets } : {}),
    ...(budgetWindows.length > 0 ? { budgetWindows } : {}),
  };
}

/**
 * The limits single models have. They come beside the key's own limit, so
 * anything missing or malformed here is left out and never fails the usage.
 */
function parseModelBudgets(info: Record<string, unknown>): OctavoModelBudget[] {
  const limits = isRecord(info.model_max_budget) ? info.model_max_budget : {};
  const usage = isRecord(info.model_max_budget_usage)
    ? info.model_max_budget_usage
    : {};
  const models = new Set([...Object.keys(limits), ...Object.keys(usage)]);
  return [...models].flatMap((model) => {
    const config = isRecord(limits[model]) ? limits[model] : {};
    const used = isRecord(usage[model]) ? usage[model] : {};
    const limit = amount(used.budget_limit) ?? amount(config.max_budget);
    if (limit === undefined) return [];
    // Octavo lists no usage for a model the key has not called yet.
    const spent = amount(used.current_spend) ?? 0;
    const resetPeriod = text(used.time_period) ?? text(config.budget_duration);
    const resetAt = isoTime(used.budget_reset_at);
    return {
      model,
      limit,
      spent,
      remaining: remainingOf(limit, spent),
      ...(resetPeriod ? { resetPeriod } : {}),
      ...(resetAt ? { resetAt } : {}),
    };
  });
}

/** The key's limits per stretch of time; like the models', never a failure. */
function parseBudgetWindows(
  info: Record<string, unknown>,
): OctavoBudgetWindow[] {
  const windows = Array.isArray(info.budget_limits) ? info.budget_limits : [];
  const usage = isRecord(info.budget_limits_usage)
    ? info.budget_limits_usage
    : {};
  return windows.filter(isRecord).flatMap((config) => {
    const resetPeriod =
      text(config.budget_duration) ?? text(config.time_period);
    const limit = amount(config.max_budget) ?? amount(config.budget_limit);
    if (!resetPeriod || limit === undefined) return [];
    const used = isRecord(usage[resetPeriod]) ? usage[resetPeriod] : {};
    const spent = amount(used.current_spend) ?? 0;
    const resetAt =
      isoTime(config.reset_at) ??
      isoTime(used.budget_reset_at) ??
      isoTime(used.reset_at);
    return {
      limit,
      spent,
      remaining: remainingOf(limit, spent),
      resetPeriod,
      ...(resetAt ? { resetAt } : {}),
    };
  });
}

/** Rounded, so that binary fractions do not leave a stray remainder. */
function remainingOf(limit: number, spent: number): number {
  return Math.max(0, Math.round((limit - spent) * 1e6) / 1e6);
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

function isoTime(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? undefined : time.toISOString();
}

function amount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
