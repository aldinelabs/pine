/** Octavo is Aldine's inference service: an OpenAI-compatible gateway. */
export const OCTAVO_PROVIDER_ID = "octavo";
export const OCTAVO_PROVIDER_NAME = "Octavo by Aldine";

/**
 * Octavo through an Aldine Account instead of a key. It is a provider of its
 * own, so that a conversation always shows which of the two it uses, and
 * neither one's limits, prices or errors are taken for the other's.
 */
export const OCTAVO_ACCOUNT_PROVIDER_ID = "octavo-account";
export const OCTAVO_ACCOUNT_PROVIDER_NAME = "Octavo (Aldine Account)";

/** Aldine's own service, whichever way it is reached, leads every model list. */
export function isOctavoProvider(providerId: string): boolean {
  return (
    providerId === OCTAVO_PROVIDER_ID ||
    providerId === OCTAVO_ACCOUNT_PROVIDER_ID
  );
}

/** What can be bought in Settings › Octavo: the `id` of a plan, or "credits". */
export type OctavoOffer = string;

const PLAN_LINK = "pine://settings/octavo?plan=";

/** A link in a reply that opens Settings › Octavo at a plan. */
export function octavoPlanLink(plan: string): string {
  return `${PLAN_LINK}${encodeURIComponent(plan)}`;
}

/** The plan such a link names; undefined for any other link. */
export function planOfLink(href: string): string | undefined {
  const link = href.trim();
  if (!link.startsWith(PLAN_LINK)) return undefined;
  try {
    const plan = decodeURIComponent(link.slice(PLAN_LINK.length));
    return plan && octavoPlanLink(plan) === link ? plan : undefined;
  } catch {
    return undefined;
  }
}

export const GET_OCTAVO_USAGE_CHANNEL = "octavo:usage" as const;
export const DISCOVER_OCTAVO_MODELS_CHANNEL = "octavo:discover-models" as const;

/** `connected` is false without a key, so there is no list to read again. */
export interface DiscoverOctavoModelsResult {
  connected: boolean;
}

/** A spending limit and what is used of it; amounts are in US dollars. */
export interface OctavoLimit {
  limit: number;
  spent: number;
  remaining: number;
  /** How often the limit resets, as Octavo writes it ("30d"). */
  resetPeriod?: string;
  /** ISO time of the next reset; absent until Octavo has planned one. */
  resetAt?: string;
}

/** A limit Octavo keeps for one model of a key. */
export interface OctavoModelBudget extends OctavoLimit {
  /** As Octavo names the limit; see `findOctavoModelBudget`. */
  model: string;
}

/**
 * A limit on everything a key spends within one stretch of time, such as five
 * hours. A key can have several; using up any of them stops the key.
 */
export interface OctavoBudgetWindow extends OctavoLimit {
  resetPeriod: string;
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
  /** In Octavo's order; absent when no model has a limit of its own. */
  modelBudgets?: OctavoModelBudget[];
  /** In Octavo's order; absent when the key has none. */
  budgetWindows?: OctavoBudgetWindow[];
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

/**
 * The limit Octavo applies to a model. A limit can be set under the model's
 * name, under the name without its provider ("gpt-x" for "openai/gpt-x"), or
 * under a pattern such as "gpt-*" whose models share one limit; Octavo takes
 * them in that order, and the pattern that spells out the most.
 */
export function findOctavoModelBudget(
  budgets: OctavoModelBudget[],
  modelId: string,
): OctavoModelBudget | undefined {
  const names = [modelId, modelId.slice(modelId.lastIndexOf("/") + 1)];
  for (const name of names) {
    const named = budgets.find(({ model }) => model === name);
    if (named) return named;
  }
  return budgets
    .filter(
      ({ model }) =>
        model.includes("*") && names.some((name) => matches(model, name)),
    )
    .sort((a, b) => comparePatterns(a.model, b.model))[0];
}

/** Whether `name` as a whole fits `pattern`, where "*" is any text. */
function matches(pattern: string, name: string): boolean {
  const source = pattern
    .split("*")
    .map((piece) => piece.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${source}$`, "s").test(name);
}

/** More literal characters first, then fewer wildcards. */
function comparePatterns(a: string, b: string): number {
  const wildcards = (pattern: string) => pattern.split("*").length - 1;
  return (
    b.length - wildcards(b) - (a.length - wildcards(a)) ||
    wildcards(a) - wildcards(b)
  );
}
