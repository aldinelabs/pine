// Only this part of the client: the rest needs Node.js, which the windows and
// their preload script do not have. A type is all it takes from the others.
import {
  completeOctavoContent,
  type OctavoContent,
  type OctavoServedContent,
} from "@pine/tessera-client/content";

export {
  completeOctavoContent,
  type OctavoContent,
  type OctavoChangeNote,
  type OctavoContentFeature,
  type OctavoContentPlan,
  type OctavoPlanModel,
  type OctavoServedContent,
  type OctavoUsageHints,
} from "@pine/tessera-client/content";
export type { OctavoFeature, OctavoReferralRules } from "@pine/tessera-client";

export const GET_OCTAVO_CONTENT_CHANNEL = "octavo:content" as const;

export interface OctavoContentRequest {
  /** One of Pine's languages, such as "en-US". */
  locale: string;
  /** Asks Octavo, unless its last answer still holds. */
  refresh?: boolean;
}

/**
 * What Pine shows until Octavo's content was read for the first time. The
 * texts, which depend on the language, are added by the interface.
 */
export const BUILT_IN_OCTAVO_CONTENT: OctavoContent = {
  plans: [
    { id: "free", name: "Free", paid: false, timesFree: 1 },
    { id: "plus", name: "Plus", paid: true, timesFree: 10 },
    { id: "pro", name: "Pro", paid: true, timesFree: 20 },
    { id: "max", name: "Max", paid: true, timesFree: 40 },
  ].map((plan) => ({ ...plan, usage: null, prices: null })),
  notes: { planValue: null, planPrice: null, credits: null },
  modelNotices: {},
  changeNotes: [],
  usageHints: {
    lowPercent: 90,
    fastFromPercent: 50,
    fastFactor: 1.5,
    littleLeftPercent: 20,
  },
  // Which plan opens what is Octavo's to say: without it nothing is held back.
  features: {},
  models: [],
};

/** The part of the content that the agent goes by; no language changes it. */
export interface OctavoPlanFacts {
  /** From the smallest to the largest. */
  plans: { id: string; name: string; paid: boolean }[];
  littleLeftPercent: number;
  /** The models that not every plan has, each with the smallest that does. */
  models?: { id: string; minPlan: string }[];
}

export function octavoPlanFacts(served?: OctavoServedContent): OctavoPlanFacts {
  const content = completeOctavoContent(served, BUILT_IN_OCTAVO_CONTENT);
  return {
    plans: content.plans.map(({ id, name, paid }) => ({ id, name, paid })),
    littleLeftPercent: content.usageHints.littleLeftPercent,
    models: content.models.map(({ id, minPlan }) => ({ id, minPlan })),
  };
}

/** A plan that is not listed is newer or no longer sold, and so a paid one. */
export function isFreeOctavoPlan(
  { plans }: Pick<OctavoPlanFacts, "plans">,
  id: string,
): boolean {
  const plan = plans.find((listed) => listed.id === id);
  return plan ? !plan.paid : id === "free";
}

/** The paid plans above one, the nearest first; none for an unknown plan. */
export function largerOctavoPlans<Plan extends { id: string; paid: boolean }>(
  { plans }: { plans: readonly Plan[] },
  id: string,
): Plan[] {
  const index = plans.findIndex((plan) => plan.id === id);
  return index < 0 ? [] : plans.slice(index + 1).filter(({ paid }) => paid);
}
