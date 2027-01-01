import { computed, type ComputedRef } from "vue";
import { useOctavoContent } from "@/composables/useOctavoContent";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import type { OctavoPlanModel } from "@/shared/octavoContent";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useModelsStore } from "@/stores/models";

/**
 * The Octavo models that the account's plan lacks: Octavo's content names them
 * with the smallest plan that has each, and the account's own list leaves them
 * out.
 */
export function usePlanModels(): {
  lacked: ComputedRef<OctavoPlanModel[]>;
  planName: (id: string) => string;
} {
  const account = useAldineAccountStore();
  const modelsStore = useModelsStore();
  const { content, planName } = useOctavoContent();

  const lacked = computed(() => {
    const listed = new Set(
      [
        modelsStore.models,
        modelsStore.imageModels,
        modelsStore.videoModels,
        modelsStore.decisionsModels,
      ].flatMap((models) =>
        models
          .filter(({ providerId }) => providerId === OCTAVO_ACCOUNT_PROVIDER_ID)
          .map(({ id }) => id),
      ),
    );
    // Without the account's list there is nothing to compare with.
    if (listed.size === 0) return [];
    const plans = content.value.plans.map(({ id }) => id);
    const own = plans.indexOf(account.usage?.plan ?? "");
    return content.value.models.filter(
      ({ id, minPlan }) =>
        !listed.has(id) && (own < 0 || own < plans.indexOf(minPlan)),
    );
  });

  return { lacked, planName: (id) => planName(id) ?? id };
}
