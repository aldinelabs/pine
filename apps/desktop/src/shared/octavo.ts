/** Aldine's inference service, used by signing in to an Aldine Account. */
export const OCTAVO_PROVIDER_NAME = "Octavo by Aldine";
export const OCTAVO_ACCOUNT_PROVIDER_ID = "octavo-account";
export const OCTAVO_ACCOUNT_PROVIDER_NAME = "Octavo (Aldine Account)";
/**
 * Octavo with a key, which Pine offered before there were accounts. Saved
 * keys, conversations and usage records still name it.
 */
export const RETIRED_OCTAVO_PROVIDER_ID = "octavo";

/** Aldine's own service leads every model list. */
export function isOctavoProvider(providerId: string): boolean {
  return providerId === OCTAVO_ACCOUNT_PROVIDER_ID;
}

/**
 * What Octavo states with a reply's token counts beyond what Pi reads. It is
 * saved in the reply's `usage`, which is never sent to a model.
 */
export interface OctavoUsageFacts {
  /** How long the provider that answered keeps the prompt cache; 0 if not at all. */
  cacheTtlSeconds?: number;
}
/** Assumed when a reply does not say how long the prompt cache is kept. */
export const DEFAULT_PROMPT_CACHE_TTL_SECONDS = 300;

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

/** Sent while the user writes a message to one of Octavo's models. */
export const PREPARE_OCTAVO_CHANNEL = "octavo:prepare" as const;
export const DISCOVER_OCTAVO_MODELS_CHANNEL = "octavo:discover-models" as const;

/** `connected` is false while signed out, so there is no list to read again. */
export interface DiscoverOctavoModelsResult {
  connected: boolean;
}
