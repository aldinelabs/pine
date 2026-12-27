<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { octavoUsageParts } from "@/lib/octavoUsageParts";
import type { OctavoUsageShare } from "@/shared/aldineAccount";

/**
 * What an allowance was used for, as parts of the fill of its bar. While the
 * fill is too short to point at its parts, it is plain and lists them all.
 */
const props = defineProps<{
  breakdown: OctavoUsageShare[];
  usedPercent: number;
}>();

/** From here on, even the smallest parts are wide enough to point at. */
const MIN_DIVIDED_PERCENT = 10;

/**
 * One for each kind, so that it keeps its colour whatever its place. Any two
 * can be neighbours, so they were picked to stay apart in both themes, also
 * for colour-blind people.
 */
const KIND_COLORS: Record<OctavoUsageShare["kind"], string> = {
  chat: "bg-sky-400",
  image: "bg-violet-500",
  video: "bg-pink-600",
  decisions: "bg-amber-500",
  search: "bg-emerald-400",
  extract: "bg-orange-600",
  transcription: "bg-teal-600",
  other: "bg-muted-foreground",
};

const { locale, t } = useI18n();

const parts = computed(() => {
  const format = (percent: number) =>
    new Intl.NumberFormat(locale.value, {
      style: "percent",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(percent / 100);
  return octavoUsageParts(props.breakdown, props.usedPercent).map(
    ({ kind, percent }, index) => ({
      kind,
      share: props.breakdown[index].share,
      name: t(`preferences.aldineAccount.usageKind.${kind}`),
      text: percent < 0.1 ? `<${format(0.1)}` : format(percent),
    }),
  );
});
const isDivided = computed(() => props.usedPercent >= MIN_DIVIDED_PERCENT);
const summary = computed(() =>
  [
    t("preferences.aldineAccount.breakdown"),
    ...parts.value.map(({ name, text }) => `${name} ${text}`),
  ].join("\n"),
);
</script>

<template>
  <!-- Without hoverable content, the way to a neighbour is not held for the open tooltip. -->
  <TooltipProvider :delay-duration="0" disable-hoverable-content>
    <ul
      v-if="isDivided"
      data-testid="octavo-usage-breakdown"
      class="flex size-full gap-px"
      :aria-label="t('preferences.aldineAccount.breakdown')"
    >
      <Tooltip v-for="{ kind, share, name, text } in parts" :key="kind">
        <!-- A small share stays wide enough to point at, and the area to point at is taller than the bar. -->
        <TooltipTrigger
          as="li"
          tabindex="0"
          :data-kind="kind"
          :aria-label="`${name} ${text}`"
          class="focus-visible:ring-ring relative min-w-[min(4px,10%)] basis-0 outline-none first:rounded-l-full group-data-full/fill:last:rounded-r-full after:absolute after:inset-x-0 after:-inset-y-1.5 focus-visible:z-10 focus-visible:ring-2"
          :class="KIND_COLORS[kind]"
          :style="{ flexGrow: share }"
        />
        <TooltipContent side="top" :side-offset="6">
          <span>{{ name }}</span>
          <span class="tabular-nums">{{ text }}</span>
        </TooltipContent>
      </Tooltip>
    </ul>
    <Tooltip v-else>
      <!-- The area to point at reaches past the fill, which can be a few pixels wide. -->
      <TooltipTrigger
        as="div"
        role="img"
        tabindex="0"
        data-testid="octavo-usage-summary"
        :aria-label="summary"
        class="bg-primary focus-visible:ring-ring relative size-full rounded-l-full outline-none after:absolute after:-inset-x-2.5 after:-inset-y-1.5 focus-visible:ring-2"
      />
      <TooltipContent side="top" :side-offset="6" :aria-label="summary">
        <dl class="grid grid-cols-[auto_auto] gap-x-4 gap-y-1">
          <template v-for="{ kind, name, text } in parts" :key="kind">
            <dt>{{ name }}</dt>
            <dd class="text-end tabular-nums">{{ text }}</dd>
          </template>
        </dl>
      </TooltipContent>
    </Tooltip>
  </TooltipProvider>
</template>
