<script setup lang="ts">
import { useI18n } from "vue-i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import type { OctavoUsageShare } from "@/shared/aldineAccount";

/**
 * What an allowance was used for, as parts of the fill of its bar. The shares
 * are of the use, so they do not add up to the bar's percentage.
 */
defineProps<{ breakdown: OctavoUsageShare[] }>();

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
  other: "bg-muted-foreground",
};

const { t } = useI18n();
const { formatPercent } = useOctavoAllowanceFormat();

const kindName = (kind: OctavoUsageShare["kind"]) =>
  t(`preferences.aldineAccount.usageKind.${kind}`);
const shareText = (share: number) =>
  share < 1 ? `<${formatPercent(1)}` : formatPercent(share);
</script>

<template>
  <!-- Without hoverable content, the way to a neighbour is not held for the open tooltip. -->
  <TooltipProvider :delay-duration="0" disable-hoverable-content>
    <ul
      data-testid="octavo-usage-breakdown"
      class="flex size-full gap-px"
      :aria-label="t('preferences.aldineAccount.breakdown')"
    >
      <Tooltip v-for="{ kind, share } in breakdown" :key="kind">
        <!-- A small share stays wide enough to point at, and the area to point at is taller than the bar. -->
        <TooltipTrigger
          as="li"
          tabindex="0"
          :data-kind="kind"
          :aria-label="`${kindName(kind)} ${shareText(share)}`"
          class="focus-visible:ring-ring relative min-w-[min(4px,10%)] basis-0 outline-none first:rounded-l-full group-data-full/fill:last:rounded-r-full after:absolute after:inset-x-0 after:-inset-y-1.5 focus-visible:z-10 focus-visible:ring-2"
          :class="KIND_COLORS[kind]"
          :style="{ flexGrow: share }"
        />
        <TooltipContent side="top" :side-offset="6">
          <span>{{ kindName(kind) }}</span>
          <span class="tabular-nums">{{ shareText(share) }}</span>
        </TooltipContent>
      </Tooltip>
    </ul>
  </TooltipProvider>
</template>
