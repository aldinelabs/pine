import { computed, type ComputedRef } from "vue";
import { useOctavoContent } from "@/composables/useOctavoContent";
import { useAccountSyncStore } from "@/stores/accountSync";

/**
 * The smallest plan with more cloud storage than the account has, for where
 * its room is used up; undefined where none has more, or Octavo does not say.
 */
export function useRoomierPlan(): ComputedRef<
  { plan: string; name: string } | undefined
> {
  const sync = useAccountSyncStore();
  const { content, planName } = useOctavoContent();
  return computed(() => {
    const limit = sync.status?.usage?.limit;
    const room = content.value.features.projectSync?.storageBytes;
    // Without any room it is the feature that is missing, said on its own.
    if (!sync.hasProjects || !limit || !room) return undefined;
    const plan = Object.entries(room)
      .filter(([, bytes]) => bytes > limit)
      .sort(([, one], [, other]) => one - other)[0]?.[0];
    return plan ? { plan, name: planName(plan) ?? plan } : undefined;
  });
}
