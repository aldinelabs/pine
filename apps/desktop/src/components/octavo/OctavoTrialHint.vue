<script setup lang="ts">
import { GiftIcon } from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import HintBar from "@/components/help/HintBar.vue";
import { Button } from "@/components/ui/button";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import { useOctavoContent } from "@/composables/useOctavoContent";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import { useOctavoOfferStore } from "@/stores/octavoOffer";
import { useOctavoTrialStore } from "@/stores/octavoTrial";

/**
 * Tells somebody who was invited that their trial begins with the first
 * message, when it ends, and once more on its last day.
 */
const props = defineProps<{
  /** The next message of this conversation would begin the trial. */
  canBegin: boolean;
}>();

const { t } = useI18n();
const store = useOctavoTrialStore();
const offers = useOctavoOfferStore();
const { planName } = useOctavoContent();
const { formatPercent } = useOctavoAllowanceFormat();
const { formatResetTime } = useOctavoResetFormat();

const hint = computed(() =>
  store.hint?.stage === "available" && !props.canBegin ? undefined : store.hint,
);
/** Kept while the hint folds away. */
const content = ref({ text: "", plan: "", isEnding: false });
watch(
  [hint, planName],
  ([current]) => {
    if (!current) return;
    const plan = planName(current.plan) ?? "Octavo";
    const date = formatResetTime(current.at) ?? "";
    content.value = {
      text:
        current.stage === "available"
          ? t("project.octavoTrial.available", { plan, days: current.days })
          : t(`project.octavoTrial.${current.stage}`, {
              plan,
              date,
              used: formatPercent(current.usedPercent),
            }),
      plan: current.plan,
      isEnding: current.stage === "ending",
    };
  },
  { immediate: true },
);
</script>

<template>
  <HintBar data-slot="octavo-trial-hint" :shown="hint !== undefined" appear>
    <template #icon><GiftIcon /></template>
    {{ content.text }}
    <template #actions>
      <Button
        v-if="content.isEnding"
        data-testid="octavo-trial-hint-plans"
        type="button"
        variant="outline"
        size="xs"
        aria-haspopup="dialog"
        @click="offers.shown = content.plan"
      >
        {{ t("preferences.aldineAccount.viewPlans") }}
      </Button>
      <Button
        data-testid="octavo-trial-hint-dismiss"
        type="button"
        variant="ghost"
        size="xs"
        @click="store.dismiss()"
      >
        {{ t("help.hintDismiss") }}
      </Button>
    </template>
  </HintBar>
</template>
