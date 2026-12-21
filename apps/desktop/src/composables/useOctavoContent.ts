import { computed, watch, type ComputedRef } from "vue";
import { useI18n } from "vue-i18n";
import {
  BUILT_IN_OCTAVO_CONTENT,
  completeOctavoContent,
  type OctavoContent,
} from "@/shared/octavoContent";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useOctavoContentStore } from "@/stores/octavoContent";

/**
 * What Octavo wants shown about itself in the interface's language, with
 * Pine's own copy until Octavo has answered once. It is read as soon as
 * someone is signed in: without an account Pine shows none of it.
 */
export function useOctavoContent(): {
  content: ComputedRef<OctavoContent>;
  /** Octavo was not heard yet, so a missing price may still come. */
  isPending: ComputedRef<boolean>;
  planName: (id: string) => string | undefined;
  refresh: () => Promise<void>;
} {
  const { locale, t } = useI18n();
  const account = useAldineAccountStore();
  const store = useOctavoContentStore();
  watch(
    () => [account.isSignedIn, locale.value] as const,
    ([isSignedIn, language]) => {
      if (isSignedIn) void store.load(language);
    },
    { immediate: true },
  );

  const builtIn = computed<OctavoContent>(() => ({
    ...BUILT_IN_OCTAVO_CONTENT,
    plans: BUILT_IN_OCTAVO_CONTENT.plans.map((plan) => ({
      ...plan,
      usage: plan.paid
        ? t("preferences.aldineAccount.timesFree", { count: plan.timesFree })
        : t("preferences.aldineAccount.basicUsage"),
    })),
    notes: {
      planValue: t("preferences.aldineAccount.valueNote"),
      planPrice: t("preferences.aldineAccount.priceNote"),
      credits: t("preferences.aldineAccount.creditsNote"),
    },
    modelNotices: { retains_data: t("models.picker.retainsData") },
  }));
  const content = computed(() =>
    completeOctavoContent(store.served[locale.value], builtIn.value),
  );
  return {
    content,
    isPending: computed(() => !store.settled[locale.value]),
    planName: (id) => content.value.plans.find((plan) => plan.id === id)?.name,
    refresh: () => store.load(locale.value, { refresh: true }),
  };
}
