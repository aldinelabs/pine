<script setup lang="ts">
import { useIntervalFn, useNow } from "@vueuse/core";
import { computed, type HTMLAttributes } from "vue";
import { useI18n } from "vue-i18n";
import { Progress } from "@/components/ui/progress";
import { octavoElapsedPercent } from "@/lib/octavoPeriod";
import { cn } from "@/lib/utils";
import { octavoUsedPercent } from "@/stores/octavo";

/**
 * How much of an Octavo limit is used, against what even use would come to by
 * now in its reset period. Below that, the room left up to it is green behind
 * the bar; above it, the part beyond is red.
 */
const props = defineProps<{
  /** What the limit is of, for screen readers. */
  label: string;
  spent: number;
  limit: number;
  resetPeriod?: string;
  resetAt?: string;
  /** The key's own limit rather than one model's. */
  wholeKey?: boolean;
  class?: HTMLAttributes["class"];
}>();

const { locale, t } = useI18n();
const now = useNow({
  scheduler: (update) => useIntervalFn(update, 60_000),
});

const used = computed(() => octavoUsedPercent(props.spent, props.limit));
const projected = computed(() =>
  props.limit > 0
    ? octavoElapsedPercent(props, now.value.getTime())
    : undefined,
);
const isOver = computed(
  () => projected.value !== undefined && used.value > projected.value,
);

function valueText(): string {
  const format = (percent: number) =>
    new Intl.NumberFormat(locale.value, {
      style: "percent",
      maximumFractionDigits: 0,
    }).format(percent / 100);
  return projected.value === undefined
    ? format(used.value)
    : t("preferences.octavo.usedOfProjected", {
        used: format(used.value),
        projected: format(projected.value),
      });
}
</script>

<template>
  <div
    data-slot="octavo-usage-bar"
    :class="
      cn(
        'bg-muted relative h-2 w-full overflow-hidden rounded-2xl',
        props.class,
      )
    "
  >
    <div
      v-if="projected !== undefined && !isOver"
      data-slot="octavo-usage-projected"
      class="bg-success/50 absolute inset-y-0 left-0"
      :style="{ width: `${projected}%` }"
    />
    <Progress
      :model-value="used"
      :get-value-text="valueText"
      :aria-label="label"
      class="h-full rounded-none bg-transparent"
      :class="
        projected === undefined && used >= 100
          ? '[&_[data-slot=progress-indicator]]:bg-destructive'
          : ''
      "
    />
    <div
      v-if="projected !== undefined && isOver"
      data-slot="octavo-usage-over"
      class="bg-destructive absolute inset-y-0"
      :style="{ left: `${projected}%`, width: `${used - projected}%` }"
    />
  </div>
</template>
