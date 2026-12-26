<script setup lang="ts">
import { useIntervalFn, useNow } from "@vueuse/core";
import { computed, type HTMLAttributes } from "vue";
import { useI18n } from "vue-i18n";
import { Progress } from "@/components/ui/progress";
import { octavoElapsedPercent, octavoUsedPercent } from "@/lib/octavoPeriod";
import { cn } from "@/lib/utils";

/**
 * How much of an Octavo limit is used, with a line at what even use would come
 * to by now in its reset period. Its track is the muted color, which is also
 * a hovered row's; such a row sets `--usage-bar-track` to keep it visible.
 * The default slot takes the place of the plain fill, over the used part.
 */
const props = defineProps<{
  /** What the limit is of, for screen readers. */
  label: string;
  spent: number;
  limit: number;
  resetPeriod?: string;
  resetAt?: string;
  startAt?: string;
  /** Dots cut the bar into this many equal parts, such as the days of a week. */
  parts?: number;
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

const dots = computed(() =>
  Array.from(
    { length: Math.max(0, (props.parts ?? 1) - 1) },
    (_, index) => ((index + 1) / props.parts!) * 100,
  ),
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
    :class="cn('relative h-2 w-full', props.class)"
  >
    <Progress
      :model-value="used"
      :get-value-text="valueText"
      :aria-label="label"
      class="h-full bg-(--usage-bar-track,var(--muted))"
      :class="
        $slots.default
          ? '[&_[data-slot=progress-indicator]]:hidden'
          : used >= 100
            ? '[&_[data-slot=progress-indicator]]:bg-destructive'
            : ''
      "
    />
    <div
      v-if="$slots.default"
      data-slot="octavo-usage-fill"
      :data-full="used >= 100 ? '' : undefined"
      class="group/fill absolute inset-y-0 left-0 transition-[width]"
      :style="{ width: `${used}%` }"
    >
      <slot />
    </div>
    <span
      v-for="at in dots"
      :key="at"
      data-slot="octavo-usage-dot"
      aria-hidden="true"
      class="pointer-events-none absolute top-1/2 size-0.75 -translate-1/2 rounded-full"
      :class="
        at < used
          ? 'bg-(--usage-bar-track,var(--muted))'
          : 'bg-muted-foreground/60'
      "
      :style="{ left: `${at}%` }"
    />
    <template v-if="projected !== undefined">
      <!-- Track showing on both sides keeps the line apart from the fill. -->
      <div
        class="pointer-events-none absolute inset-y-0 bg-(--usage-bar-track,var(--muted)) w-1.5 -translate-x-1/2"
        :style="{ left: `${projected}%` }"
      />
      <div
        data-slot="octavo-usage-projected"
        class="bg-foreground pointer-events-none absolute -inset-y-0.5 w-0.5 -translate-x-1/2 rounded-full"
        :style="{ left: `${projected}%` }"
      />
    </template>
  </div>
</template>
