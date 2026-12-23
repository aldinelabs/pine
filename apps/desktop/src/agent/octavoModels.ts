import {
  getSupportedThinkingLevels,
  type Api,
  type Model,
} from "@earendil-works/pi-ai";
import { nameWithVariant, splitModelVariant } from "../shared/modelVariant";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "../shared/octavo";

type OctavoModel = Model<"openai-completions">;
type ThinkingLevels = NonNullable<OctavoModel["thinkingLevelMap"]>;

/** What Octavo reports about one model it offers; every part is optional. */
export interface OctavoModelFacts {
  contextWindow?: unknown;
  maxTokens?: unknown;
  reasoning?: unknown;
  vision?: boolean;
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

/**
 * Octavo states what each reply cost, and a guess beside that number would
 * only differ from it.
 */
const NO_PRICE = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
/** Names are worth a short wait; without them the models still work. */
const NAMES_TIMEOUT_MS = 4_000;
/** models.dev names these providers differently from Pi. */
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

/**
 * Describes an Octavo model in Pi's terms. A catalog that has its very id
 * says what it is; it is never guessed from part of it. Pi's entry for that
 * model supplies what it knows best (thinking levels, image limits, a context
 * window that stays in the normal price range); Octavo's figures cap the
 * limits, and stand alone for a model Pi lacks.
 */
export function describeOctavoModel(
  id: string,
  baseUrl: string,
  facts: OctavoModelFacts,
  known: KnownModels,
  listing?: ModelListing,
): OctavoModel {
  const { efforts } = facts;
  const { modelId, variant } = splitModelVariant(id);
  const byId =
    (listing && findListed(listing, known)) ?? known.findById(modelId);
  const match = byId ?? known.findByName(id);
  const isOpenAI = match?.provider === "openai";
  const reasoning =
    facts.reasoning === false
      ? false
      : efforts !== undefined || (match?.reasoning ?? facts.reasoning === true);

  return {
    id,
    // Names Octavo made up are in no catalog and show as they are.
    name:
      listing?.modelName ?? (byId ? nameWithVariant(byId.name, variant) : id),
    provider: OCTAVO_ACCOUNT_PROVIDER_ID,
    api: "openai-completions",
    baseUrl,
    reasoning,
    ...(reasoning
      ? {
          thinkingLevelMap: efforts
            ? statedLevels(efforts)
            : thinkingLevels(match),
        }
      : {}),
    input: inputs(facts.vision, match),
    ...(match?.inputLimits ? { inputLimits: match.inputLimits } : {}),
    ...(match?.promptCache ? { promptCache: match.promptCache } : {}),
    cost: NO_PRICE,
    contextWindow: lowest(
      UNKNOWN_CONTEXT_WINDOW,
      match?.contextWindow,
      facts.contextWindow,
    ),
    maxTokens: lowest(UNKNOWN_MAX_TOKENS, match?.maxTokens, facts.maxTokens),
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
        (match?.provider === "deepseek" ||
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

/** Without "none" among the efforts the model cannot stop reasoning. */
function statedLevels(efforts: ReadonlySet<string>): ThinkingLevels {
  return Object.fromEntries(
    LEVELS.map((level) => {
      const effort = level === "off" ? "none" : level;
      return [level, efforts.has(effort) ? effort : null];
    }),
  );
}

function thinkingLevels(match: Model<Api> | undefined): ThinkingLevels {
  // Nothing said about "none": off sends no effort rather than a bad one.
  if (!match?.reasoning)
    return {
      minimal: null,
      low: "low",
      medium: "medium",
      high: "high",
      xhigh: null,
      max: null,
    };
  const supported = new Set<string>(getSupportedThinkingLevels(match));
  const map: ThinkingLevels = {};
  for (const level of LEVELS) {
    const value = match.thinkingLevelMap?.[level];
    if (!supported.has(level)) map[level] = null;
    else if (level !== "off") {
      map[level] = value && EFFORTS.has(value) ? value : level;
    } else if (value === "none" || match.provider === "deepseek")
      map.off = "none";
  }
  return map;
}

function inputs(
  vision: boolean | undefined,
  match: Model<Api> | undefined,
): OctavoModel["input"] {
  if (vision === false) return ["text"];
  if (match) return match.input;
  return vision === true ? ["text", "image"] : ["text"];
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

function amount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
