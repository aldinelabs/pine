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
import { octavoPaceWarning } from "@/lib/octavoPace";
import { preferenceStorage } from "@/lib/preferenceStorage";
import type { OctavoOffer } from "@/shared/octavo";
import { isFreeOctavoPlan, largerOctavoPlans } from "@/shared/octavoContent";
import { OCTAVO_USAGE_HINT_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

/**
 * Tells a conversation on the account's models that the allowance runs out
 * early or has run out, and what to buy on the present plan. Dismissing it
 * lasts until the next reset or until it gets worse.
 */
const props = defineProps<{
  /** The conversation is on screen and uses the account's models. */
  active: boolean;
  isRunning: boolean;
}>();

const RELOAD_MS = 5 * 60_000;
const { t } = useI18n();
const store = useAldineAccountStore();
const offers = useOctavoOfferStore();
const { formatPercent } = useOctavoAllowanceFormat();
const { content: octavo } = useOctavoContent();
const { formatResetShort, formatResetFull } = useOctavoResetFormat();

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

const warning = computed(() =>
  props.active && store.usage
    ? octavoPaceWarning(
        store.usage,
        store.usageUpdatedAt ?? Date.now(),
        octavo.value.usageHints,
      )
    : undefined,
);
const warningKey = computed(
  () =>
    warning.value &&
    `${warning.value.level} ${store.usage?.plan} ${warning.value.window.resetsAt}`,
);
const isShown = computed(
  () => warningKey.value !== undefined && warningKey.value !== dismissed.value,
);

/** Kept while the hint folds away. */
const content = ref({ text: "", reset: "", resetFull: "", isUsedUp: false });
watch(
  warning,
  (current) => {
    if (!current) return;
    const { level, window } = current;
    const resetAt = window.resetsAt ?? undefined;
    content.value = {
      text: t(`project.octavoUsage.${level}`, {
        used: formatPercent(window.usedPercent),
        left: formatPercent(100 - window.usedPercent),
      }),
      reset: formatResetShort(resetAt) ?? "",
      resetFull: formatResetFull({ resetAt }) ?? "",
      isUsedUp: level === "used-up",
    };
  },
  { immediate: true },
);

const actions = computed<{ offer: OctavoOffer; label: string }[]>(() => {
  const plan = store.usage?.plan ?? "";
  const next = largerOctavoPlans(octavo.value, plan)[0];
  return [
    ...(next
      ? [
          {
            offer: next.id,
            label: isFreeOctavoPlan(octavo.value, plan)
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
    :class="
      content.isUsedUp
        ? 'bg-destructive/10 dark:bg-destructive/20 [&_svg]:text-destructive'
        : 'bg-amber-500/10 dark:bg-amber-400/15 [&_svg]:text-amber-600 dark:[&_svg]:text-amber-400'
    "
  >
    <template #icon><GaugeIcon /></template>
    {{ content.text }}
    <span
      v-if="content.reset"
      class="text-muted-foreground inline-block"
      :title="content.resetFull"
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
