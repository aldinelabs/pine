import { computed, type ComputedRef } from "vue";
import { useOctavoContent } from "@/composables/useOctavoContent";
import type { OctavoFeature } from "@/shared/octavoContent";
import { useAldineAccountStore } from "@/stores/aldineAccount";

/** What to say where the account's plan does not have a feature. */
export interface NeededPlan {
  /** The `id` of the smallest plan that has it. */
  plan: string;
  /** That in words, as Octavo puts it. */
  notice: string;
}

/**
 * The plan that a feature needs, when the account's does not have it; else
 * undefined, also while neither is known. Whoever shows it minds the
 * feature's flag: nothing of one that is off may show.
 */
export function usePlanFeature(
  feature: OctavoFeature,
): ComputedRef<NeededPlan | undefined> {
  const account = useAldineAccountStore();
  const { content, planName } = useOctavoContent();
  return computed(() => {
    const rule = content.value.features[feature];
    if (account.usage?.features?.[feature] !== false || !rule) return undefined;
    return {
      plan: rule.minPlan,
      notice: rule.notice ?? planName(rule.minPlan) ?? rule.minPlan,
    };
  });
}
