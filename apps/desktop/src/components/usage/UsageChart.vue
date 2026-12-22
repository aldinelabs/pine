<script setup lang="ts">
import { VisAxis, VisStackedBar, VisXYContainer } from "@unovis/vue";
import { computed, h, render } from "vue";
import { useI18n } from "vue-i18n";
import {
  ChartContainer,
  ChartCrosshair,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type { UsageBar } from "@/lib/usageSummary";

/** Stacked bars of what was used on each day, or in each month. */
const props = defineProps<{
  bars: UsageBar[];
  unit: "day" | "month";
  /** Name and colour of each part of a bar, from the bottom up. */
  series: { label: string; color: string }[];
  formatValue: (value: number) => string;
  formatTick: (value: number) => string;
  label: string;
}>();

/** More bars than this are too thin for a gap between their parts. */
const MAX_BARS_WITH_GAPS = 31;
const X_LABELS = 6;
const { locale } = useI18n();

const config = computed<ChartConfig>(() =>
  Object.fromEntries(
    props.series.map((item, index) => [`part-${index}`, item]),
  ),
);
const x = (_bar: UsageBar, index: number) => index;
const y = computed(() =>
  props.series.map((_item, index) => (bar: UsageBar) => bar.values[index] ?? 0),
);
const color = (_bar: UsageBar, index: number) => `var(--color-part-${index})`;
const barStyle = computed(() => {
  const style =
    props.bars.length > MAX_BARS_WITH_GAPS
      ? {}
      : { stroke: "var(--popover)", strokeWidth: "1px" };
  return () => style;
});

const formatDay = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale.value, options).format(
    new Date(`${day}T12:00:00`),
  );
const xTicks = computed(() => {
  const step = Math.max(1, Math.ceil(props.bars.length / X_LABELS));
  return props.bars.flatMap((_bar, index) =>
    index % step === Math.floor((step - 1) / 2) ? [index] : [],
  );
});
const xTick = (index: number) => {
  const bar = props.bars[Math.round(index)];
  if (!bar) return "";
  return formatDay(
    bar.day,
    props.unit === "month"
      ? { month: "short", year: "2-digit" }
      : { month: "numeric", day: "numeric" },
  );
};

/** `componentToString` keeps the first names and formats it was given. */
function tooltip(bar: UsageBar, position: number | Date): string {
  const day = formatDay(
    bar.day,
    props.unit === "month"
      ? { month: "long", year: "numeric" }
      : { dateStyle: "medium" },
  );
  const total = bar.values.reduce((sum, value) => sum + value, 0);
  const container = document.createElement("div");
  render(
    h(ChartTooltipContent, {
      config: config.value,
      // Those that were used, as they are stacked, from the top.
      payload: Object.fromEntries(
        bar.values
          .map((value, index) => [`part-${index}`, value] as const)
          .filter(([, value]) => value > 0)
          .reverse()
          .map(([key, value]) => [key, props.formatValue(value)]),
      ),
      x: position,
      labelFormatter: () => `${day} · ${props.formatValue(total)}`,
      class: "max-w-80 [&_.font-mono]:ps-4",
    }),
    container,
  );
  return container.innerHTML;
}
</script>

<template>
  <ChartContainer
    :config="config"
    cursor
    class="aspect-auto h-44"
    role="img"
    :aria-label="label"
  >
    <VisXYContainer
      :data="bars"
      :duration="0"
      :margin="{ left: 4, right: 4, top: 4 }"
    >
      <VisStackedBar
        :x="x"
        :y="y"
        :color="color"
        :bar-style="barStyle"
        :bar-max-width="24"
        :bar-padding="0.25"
        :rounded-corners="bars.length > MAX_BARS_WITH_GAPS ? 2 : 4"
      />
      <VisAxis
        type="x"
        :tick-line="false"
        :domain-line="false"
        :grid-line="false"
        :tick-values="xTicks"
        :tick-format="xTick"
      />
      <VisAxis
        type="y"
        :tick-line="false"
        :domain-line="false"
        :num-ticks="4"
        :tick-format="formatTick"
      />
      <ChartTooltip />
      <!-- It only takes `yStacked` in this spelling. -->
      <ChartCrosshair
        v-bind="{ yStacked: y }"
        :x="x"
        :template="tooltip"
        color="transparent"
        :duration="0"
      />
    </VisXYContainer>
  </ChartContainer>
</template>
