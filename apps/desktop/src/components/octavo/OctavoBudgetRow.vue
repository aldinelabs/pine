<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import OctavoUsageBar from "@/components/octavo/OctavoUsageBar.vue";
import { FieldDescription } from "@/components/ui/field";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import type { OctavoModelBudget } from "@/shared/octavo";
import { useCurrencyStore } from "@/stores/currency";
import { octavoUsedPercent } from "@/stores/octavo";

/** One Octavo limit: what is left of it, a bar, and how it resets. */
const props = defineProps<{
  name: string;
  budget: Omit<OctavoModelBudget, "model">;
  /** The key's own limit rather than one model's. */
  wholeKey?: boolean;
}>();

const { t } = useI18n();
const currencyStore = useCurrencyStore();
const { formatResetTime, formatPeriod } = useOctavoResetFormat();

const isLimitReached = computed(
  () => octavoUsedPercent(props.budget.spent, props.budget.limit) >= 100,
);

const details = computed(() => {
  const { spent, limit, resetPeriod, resetAt } = props.budget;
  const resetTime = formatResetTime(resetAt);
  return [
    `${currencyStore.format(spent, 2)} / ${currencyStore.format(limit, 2)}`,
    formatPeriod(resetPeriod),
    resetTime
      ? t("preferences.octavo.resetsOn", { date: resetTime })
      : undefined,
  ]
    .filter(Boolean)
    .join(" · ");
});
</script>

<template>
  <div class="flex flex-col gap-1.5 text-sm">
    <div class="flex items-baseline justify-between gap-4">
      <span class="min-w-0 break-words">{{ name }}</span>
      <span
        class="shrink-0 tabular-nums"
        :class="isLimitReached ? 'text-destructive' : ''"
      >
        {{
          t("preferences.octavo.remainingAmount", {
            amount: currencyStore.format(budget.remaining, 2),
          })
        }}
      </span>
    </div>
    <OctavoUsageBar
      :spent="budget.spent"
      :limit="budget.limit"
      :reset-period="budget.resetPeriod"
      :reset-at="budget.resetAt"
      :whole-key="wholeKey"
      :label="name"
      class="h-1.5"
    />
    <FieldDescription class="tabular-nums">{{ details }}</FieldDescription>
  </div>
</template>
