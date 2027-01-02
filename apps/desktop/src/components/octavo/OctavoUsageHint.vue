<script setup lang="ts">
import { GaugeIcon } from "@lucide/vue";
import { useIntervalFn } from "@vueuse/core";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import HintBar from "@/components/help/HintBar.vue";
import { Button } from "@/components/ui/button";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import { useOctavoContent } from "@/composables/useOctavoContent";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import { allowancePaceWarning, octavoPaceWarning } from "@/lib/octavoPace";
import { preferenceStorage } from "@/lib/preferenceStorage";
import type { OctavoOffer } from "@/shared/octavo";
import { isFreeOctavoPlan, largerOctavoPlans } from "@/shared/octavoContent";
import { OCTAVO_USAGE_HINT_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

/**
 * Tells a conversation on the account's models that the allowance runs out
 * early or has run out, and what to buy on the present plan. Dismissing it
 * lasts until the next reset or until it gets worse. On a test model it is
 * about that model's own limit, which nothing can be bought for.
 */
const props = defineProps<{
  /** The conversation is on screen and uses the account's models. */
  active: boolean;
  isRunning: boolean;
  /** Set while the conversation uses a test model. */
  testModelId?: string;
}>();

const RELOAD_MS = 5 * 60_000;
const { t } = useI18n();
const store = useAldineAccountStore();
const offers = useOctavoOfferStore();
const { formatPercent } = useOctavoAllowanceFormat();
const { content: octavo } = useOctavoContent();
const { formatResetShort, formatResetFull, formatResetTime } =
  useOctavoResetFormat();

// Each run may have used much; a long one is followed while it lasts.
watch(
  () => [props.active, props.isRunning, store.isSignedIn] as const,
  ([active]) => {
    if (!active) return;
    void store.connect();
    void store.loadUsage();
  },
  { immediate: true },
);
const reload = useIntervalFn(() => void store.loadUsage(), RELOAD_MS, {
  immediate: false,
});
watch(
  () => props.active && props.isRunning,
  (follows) => (follows ? reload.resume() : reload.pause()),
  { immediate: true },
);

function readDismissed(): string | null {
  try {
    return preferenceStorage.getItem(OCTAVO_USAGE_HINT_PREFERENCE_KEY);
  } catch {
    return null;
  }
}
const dismissed = ref(readDismissed());

const testModel = computed(() =>
  store.usage?.testModels?.find(
    ({ kind, id }) => kind === "chat" && id === props.testModelId,
  ),
);
const warning = computed(() => {
  if (!props.active || !store.usage) return undefined;
  const now = store.usageUpdatedAt ?? Date.now();
  const { usageHints } = octavo.value;
  if (props.testModelId === undefined)
    return octavoPaceWarning(store.usage, now, usageHints);
  return testModel.value
    ? allowancePaceWarning(testModel.value, now, usageHints)
    : undefined;
});
const warningKey = computed(
  () =>
    warning.value &&
    `${warning.value.level} ${props.testModelId ?? store.usage?.plan} ${warning.value.window.resetsAt}`,
);
const isShown = computed(
  () => warningKey.value !== undefined && warningKey.value !== dismissed.value,
);

const isTrying = computed(() => store.usage?.trial?.state === "active");

/** Kept while the hint folds away. */
const content = ref({
  text: "",
  reset: "",
  resetFull: "",
  isUsedUp: false,
  canBuy: false,
});
watch(
  warning,
  (current) => {
    if (!current) return;
    const { level, window } = current;
    const resetAt = window.resetsAt ?? undefined;
    const figures = {
      used: formatPercent(window.usedPercent),
      left: formatPercent(100 - window.usedPercent),
    };
    const model = testModel.value?.name;
    // The allowance of a trial does not come back.
    const ends =
      model === undefined && isTrying.value && resetAt
        ? t("preferences.aldineAccount.trial.allowanceEnds", {
            date: formatResetTime(resetAt) ?? "",
          })
        : undefined;
    content.value = {
      text:
        model === undefined
          ? t(`project.octavoUsage.${level}`, figures)
          : t(`project.octavoUsage.testModel.${level}`, { ...figures, model }),
      reset: ends ?? formatResetShort(resetAt) ?? "",
      resetFull: ends ? "" : (formatResetFull({ resetAt }) ?? ""),
      isUsedUp: level === "used-up",
      canBuy: model === undefined,
    };
  },
  { immediate: true },
);

const actions = computed<{ offer: OctavoOffer; label: string }[]>(() => {
  if (!content.value.canBuy) return [];
  const plan = store.usage?.plan ?? "";
  // During a trial, its own plan is what there is to subscribe to.
  const next = isTrying.value
    ? octavo.value.plans.find(({ id }) => id === plan)
    : largerOctavoPlans(octavo.value, plan)[0];
  return [
    ...(next
      ? [
          {
            offer: next.id,
            label:
              isTrying.value || isFreeOctavoPlan(octavo.value, plan)
                ? t("project.octavoUsage.subscribe")
                : t("preferences.aldineAccount.upgrade", { plan: next.name }),
          },
        ]
      : []),
    { offer: "credits", label: t("project.octavoUsage.buyCredits") },
  ];
});

function dismiss(): void {
  const key = warningKey.value;
  if (!key) return;
  dismissed.value = key;
  try {
    preferenceStorage.setItem(OCTAVO_USAGE_HINT_PREFERENCE_KEY, key);
  } catch {
    // Dismissed for this window when storage is unavailable.
  }
}
</script>

<template>
  <HintBar
    data-slot="octavo-usage-hint"
    :shown="isShown"
    appear
    :tone="content.isUsedUp ? 'danger' : 'warning'"
  >
    <template #icon><GaugeIcon /></template>
    {{ content.text }}
    <span
      v-if="content.reset"
      class="text-muted-foreground inline-block"
      :title="content.resetFull || undefined"
    >
      {{ content.reset }}
    </span>
    <template #actions>
      <Button
        v-for="{ offer, label } in actions"
        :key="offer"
        :data-testid="`octavo-usage-hint-${offer}`"
        type="button"
        variant="outline"
        size="xs"
        aria-haspopup="dialog"
        @click="offers.shown = offer"
      >
        {{ label }}
      </Button>
      <Button
        data-testid="octavo-usage-hint-dismiss"
        type="button"
        variant="ghost"
        size="xs"
        @click="dismiss"
      >
        {{ t("help.hintDismiss") }}
      </Button>
    </template>
  </HintBar>
</template>
