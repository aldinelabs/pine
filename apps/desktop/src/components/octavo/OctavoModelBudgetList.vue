<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { FieldDescription, FieldTitle } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import type { OctavoModelBudget } from "@/shared/octavo";
import { useCurrencyStore } from "@/stores/currency";
import { octavoUsedPercent } from "@/stores/octavo";

/** The limits single models of the Octavo key have, under their heading. */
const props = defineProps<{ budgets: OctavoModelBudget[] }>();

const { t } = useI18n();
const currencyStore = useCurrencyStore();
const { formatResetTime, formatPeriod } = useOctavoResetFormat();

const rows = computed(() =>
  props.budgets.map((budget) => {
    const usedPercent = octavoUsedPercent(budget.spent, budget.limit);
    const resetTime = formatResetTime(budget.resetAt);
    return {
      model: budget.model,
      usedPercent,
      isLimitReached: usedPercent >= 100,
      remaining: t("preferences.octavo.remainingAmount", {
        amount: currencyStore.format(budget.remaining, 2),
      }),
      details: [
        `${currencyStore.format(budget.spent, 2)} / ${currencyStore.format(budget.limit, 2)}`,
        formatPeriod(budget.resetPeriod),
        resetTime
          ? t("preferences.octavo.resetsOn", { date: resetTime })
          : undefined,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  }),
);
</script>

<template>
  <div data-testid="octavo-model-budgets" class="flex flex-col gap-3">
    <FieldTitle>{{ t("preferences.octavo.modelLimits") }}</FieldTitle>
    <ul class="flex flex-col gap-4">
      <li
        v-for="row in rows"
        :key="row.model"
        class="flex flex-col gap-1.5 text-sm"
      >
        <div class="flex items-baseline justify-between gap-4">
          <span class="min-w-0 break-words">{{ row.model }}</span>
          <span
            class="shrink-0 tabular-nums"
            :class="row.isLimitReached ? 'text-destructive' : ''"
          >
            {{ row.remaining }}
          </span>
        </div>
        <Progress
          :model-value="row.usedPercent"
          :aria-label="row.model"
          class="h-1.5"
          :class="
            row.isLimitReached
              ? '[&_[data-slot=progress-indicator]]:bg-destructive'
              : ''
          "
        />
        <FieldDescription class="tabular-nums">
          {{ row.details }}
        </FieldDescription>
      </li>
    </ul>
  </div>
</template>
