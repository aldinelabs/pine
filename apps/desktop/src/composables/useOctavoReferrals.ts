import { computed } from "vue";
import { useOctavoContent } from "@/composables/useOctavoContent";
import { useAldineAccountStore } from "@/stores/aldineAccount";

/**
 * Inviting friends, for an account that can do so or already did. Undefined
 * otherwise, and then nothing in Pine speaks of it.
 */
export function useOctavoReferrals() {
  const store = useAldineAccountStore();
  const { content } = useOctavoContent();
  const isOffered = computed(
    () => store.isSignedIn && content.value.referrals !== undefined,
  );
  const shown = computed(() => {
    const rules = content.value.referrals;
    const { referrals } = store;
    return rules &&
      store.isSignedIn &&
      referrals &&
      (referrals.canInvite || referrals.friends.length > 0)
      ? { rules, referrals }
      : undefined;
  });
  return { isOffered, shown };
}
