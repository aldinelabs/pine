import {
  getSupportedThinkingLevels,
  type Api,
  type Model,
} from "@earendil-works/pi-ai";
import { nameWithVariant, splitModelVariant } from "../shared/modelVariant";
import { OCTAVO_PROVIDER_ID } from "../shared/octavo";

type Fields = Record<string, unknown>;
type OctavoModel = Model<"openai-completions">;
type Cost = OctavoModel["cost"];
type ThinkingLevels = NonNullable<OctavoModel["thinkingLevelMap"]>;

/** What Octavo reports about one model it offers; every part is optional. */
export interface OctavoModelFacts {
  /** The entry of `/v1/models`: limits and kind. */
  listed?: Fields;
  /** The `model_info` of `/v1/model/info`: limits, prices and abilities. */
  info?: Fields;
  /** The `litellm_params` of `/v1/model/info`: what runs behind the name. */
  params?: Fields;
  /** Every reasoning effort the model takes; outranks what a catalog says. */
  efforts?: ReadonlySet<string>;
}

/** Pi's catalog, for what Octavo does not report in Pi's terms. */
export interface KnownModels {
  find: (providerId: string, modelId: string) => Model<Api> | undefined;
  /** The maker's own entry for an id, with or without the maker before it. */
  findById: (modelId: string) => Model<Api> | undefined;
  /** An entry with exactly this display name. */
  findByName: (name: string) => Model<Api> | undefined;
}

/** The models.dev entry whose id is an Octavo model's id. */
export interface ModelListing {
  /** Maker and model, as in "openai/gpt-6". */
  sourceId: string;
  modelName: string;
  maxTokens?: number;
}

/** Pi's own defaults for a model it knows nothing about. */
const UNKNOWN_CONTEXT_WINDOW = 128_000;
const UNKNOWN_MAX_TOKENS = 16_384;

const CHAT_MODES = new Set(["chat", "responses"]);
/** Octavo's gateway and models.dev name these providers differently from Pi. */
const PI_PROVIDER_IDS: Record<string, string> = {
  gemini: "google",
  moonshot: "moonshotai",
  zhipuai: "zai",
};
/** The effort names the gateway takes for every provider behind it. */
const EFFORTS = new Set([
  "none",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
]);
const LEVELS = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
] as const;

export function isChatModel({ listed, info }: OctavoModelFacts): boolean {
  const mode = listed?.mode ?? info?.mode;
  return typeof mode !== "string" || CHAT_MODES.has(mode);
}

/**
 * Describes an Octavo model in Pi's terms. What runs behind the id is taken
 * from Octavo, else from a catalog that has that very id; it is never guessed
 * from part of it. Pi's entry for that model
 * supplies what it knows best (thinking levels, image limits, a context window
 * that stays in the normal price range); Octavo's figures cap the limits, set
 * the prices it actually charges, and stand alone for a model Pi lacks.
 */
export function describeOctavoModel(
  id: string,
  baseUrl: string,
  facts: OctavoModelFacts,
  known: KnownModels,
  listing?: ModelListing,
  previousName?: string,
): OctavoModel {
  const { listed, info, params, efforts } = facts;
  const upstream = upstreamModels(info, params);
  const { modelId, variant } = splitModelVariant(id);
  const byId =
    (listing && findListed(listing, known)) ?? known.findById(modelId);
  const match =
    upstream
      .map(({ provider, model }) => known.find(provider, model))
      .find(Boolean) ??
    byId ??
    known.findByName(id);
  const route = upstream[0]?.provider ?? match?.provider;
  const isOpenAI = match?.provider === "openai";
  const reasoning =
    info?.supports_reasoning === false
      ? false
      : efforts !== undefined ||
        (match?.reasoning ?? info?.supports_reasoning === true);

  return {
    id,
    // Names Octavo made up are in no catalog and show as they are.
    name:
      listing?.modelName ??
      previousName ??
      (byId ? nameWithVariant(byId.name, variant) : id),
    provider: OCTAVO_PROVIDER_ID,
    api: "openai-completions",
    baseUrl,
    reasoning,
    ...(reasoning
      ? {
          thinkingLevelMap: efforts
            ? statedLevels(efforts)
            : thinkingLevels(info, match, route),
        }
      : {}),
    input: inputs(info, match),
    ...(match?.inputLimits ? { inputLimits: match.inputLimits } : {}),
    ...(match?.promptCache ? { promptCache: match.promptCache } : {}),
    cost: prices(info, match),
    contextWindow: lowest(
      UNKNOWN_CONTEXT_WINDOW,
      match?.contextWindow,
      listed?.max_input_tokens ?? info?.max_input_tokens,
    ),
    maxTokens: lowest(
      UNKNOWN_MAX_TOKENS,
      match?.maxTokens,
      listed?.max_output_tokens ?? info?.max_output_tokens,
    ),
    compat: {
      // The gateway takes OpenAI's parameters for every provider and refuses,
      // or passes on unread, the ones a provider lacks.
      supportsStore: false,
      thinkingFormat: "openai",
      supportsReasoningEffort: reasoning,
      maxTokensField: isOpenAI ? "max_completion_tokens" : "max_tokens",
      promptCacheKeyMode: isOpenAI ? "enabled" : "disabled",
      supportsLongCacheRetention: isOpenAI,
      // DeepSeek wants its earlier reasoning back on every assistant message.
      requiresReasoningContentOnAssistantMessages:
        reasoning &&
        (route === "deepseek" ||
          match?.provider === "deepseek" ||
          listing?.sourceId.startsWith("deepseek/") === true),
    },
  };
}

/**
 * The maker's entry, or OpenRouter's for the same id: a maker can sell a model
 * under another name, as DeepSeek does with "deepseek-flash".
 */
function findListed(
  { sourceId, maxTokens }: ModelListing,
  known: KnownModels,
): Model<Api> | undefined {
  const slash = sourceId.indexOf("/");
  const provider = sourceId.slice(0, slash);
  const own = known.find(
    PI_PROVIDER_IDS[provider] ?? provider,
    sourceId.slice(slash + 1),
  );
  if (own) return own;
  const routed = known.find("openrouter", sourceId);
  // OpenRouter states most of the context when nobody told it the limit.
  return routed && maxTokens
    ? { ...routed, maxTokens: Math.min(routed.maxTokens, maxTokens) }
    : routed;
}

/** The models Octavo says run behind a name, as Pi would identify them. */
function upstreamModels(
  info: Fields | undefined,
  params: Fields | undefined,
): { provider: string; model: string }[] {
  const listedProvider = text(
    params?.custom_llm_provider ?? info?.litellm_provider,
  );
  return [info?.base_model, params?.model, info?.key].flatMap((value) => {
    const reference = text(value);
    if (!reference) return [];
    const slash = reference.indexOf("/");
    const provider = slash < 0 ? listedProvider : reference.slice(0, slash);
    if (!provider) return [];
    return [
      {
        provider: PI_PROVIDER_IDS[provider] ?? provider,
        model: reference.slice(slash + 1).replace(/^responses\//, ""),
      },
    ];
  });
}

/** Without "none" among the efforts the model cannot stop reasoning. */
function statedLevels(efforts: ReadonlySet<string>): ThinkingLevels {
  return Object.fromEntries(
    LEVELS.map((level) => {
      const effort = level === "off" ? "none" : level;
      return [level, efforts.has(effort) ? effort : null];
    }),
  );
}

function thinkingLevels(
  info: Fields | undefined,
  match: Model<Api> | undefined,
  route: string | undefined,
): ThinkingLevels {
  const takesNone = info?.supports_none_reasoning_effort;
  if (match?.reasoning) {
    const supported = new Set<string>(getSupportedThinkingLevels(match));
    const map: ThinkingLevels = {};
    for (const level of LEVELS) {
      const value = match.thinkingLevelMap?.[level];
      if (!supported.has(level)) map[level] = null;
      else if (level !== "off") {
        map[level] = value && EFFORTS.has(value) ? value : level;
      } else if (value === "none" || takesNone === true || route === "deepseek")
        map.off = "none";
    }
    return map;
  }
  const listed = Array.isArray(info?.reasoning_effort_levels)
    ? new Set<unknown>(info.reasoning_effort_levels)
    : undefined;
  const map: ThinkingLevels = {};
  for (const level of LEVELS) {
    const effort = level === "off" ? "none" : level;
    const flag = info?.[`supports_${effort}_reasoning_effort`];
    const isCommon = level === "low" || level === "medium" || level === "high";
    if (
      listed
        ? listed.has(effort)
        : flag === true || (isCommon && flag !== false)
    )
      map[level] = effort;
    // Nothing said about "none": off sends no effort rather than a bad one.
    else if (level !== "off" || listed || flag === false) map[level] = null;
  }
  return map;
}

function inputs(
  info: Fields | undefined,
  match: Model<Api> | undefined,
): OctavoModel["input"] {
  if (info?.supports_vision === false) return ["text"];
  if (match) return match.input;
  return info?.supports_vision === true ? ["text", "image"] : ["text"];
}

/** Octavo prices one token; Pi prices a million. */
function prices(info: Fields | undefined, match: Model<Api> | undefined): Cost {
  const fallback = match?.cost ?? {
    input: 0,
    output: 0,
    cacheRead: 0,
    cacheWrite: 0,
  };
  const base = rates(info, "");
  // The gateway reports a price it does not know as zero.
  if (!base || (base.input === 0 && base.output === 0)) return fallback;
  const tiers = Object.keys(info ?? {})
    .flatMap((key) => {
      const size = /^input_cost_per_token_above_(\d+)k_tokens$/.exec(key)?.[1];
      const tier = size && rates(info, `_above_${size}k_tokens`, base);
      return tier ? [{ inputTokensAbove: Number(size) * 1_000, ...tier }] : [];
    })
    .sort((a, b) => a.inputTokensAbove - b.inputTokensAbove);
  return { ...base, ...(tiers.length > 0 ? { tiers } : {}) };
}

type Rates = Pick<Cost, "input" | "output" | "cacheRead" | "cacheWrite">;

function rates(
  info: Fields | undefined,
  suffix: string,
  base?: Rates,
): Rates | undefined {
  const price = (name: string): number | undefined => {
    const value = amount(info?.[`${name}${suffix}`]);
    // Rounding drops the noise of scaling a fraction such as 1e-7.
    return value === undefined
      ? undefined
      : Number((value * 1_000_000).toPrecision(12));
  };
  const input = price("input_cost_per_token");
  const output = price("output_cost_per_token") ?? base?.output;
  if (input === undefined || output === undefined) return undefined;
  return {
    input,
    output,
    cacheRead: price("cache_read_input_token_cost") ?? base?.cacheRead ?? input,
    cacheWrite:
      price("cache_creation_input_token_cost") ?? base?.cacheWrite ?? input,
  };
}

/** The lower of both limits, so neither side refuses a request. */
function lowest(
  unknown: number,
  known: number | undefined,
  reported: unknown,
): number {
  const limit = amount(reported);
  const limits = [known, limit].filter(
    (value) => value !== undefined && value > 0,
  );
  return limits.length > 0 ? Math.min(...(limits as number[])) : unknown;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

function amount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
}
