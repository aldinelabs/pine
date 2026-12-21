<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { Badge } from "@/components/ui/badge";
import { useOctavoAllowanceFormat } from "@/composables/useOctavoAllowanceFormat";
import type { OctavoUsageShare } from "@/shared/aldineAccount";

/** What an allowance was used for: shares of the use, so they do not add up to its bar. */
defineProps<{ breakdown: OctavoUsageShare[] }>();

/** One for each kind, so that it keeps its colour whatever its place. */
const KIND_COLORS: Record<OctavoUsageShare["kind"], string> = {
  chat: "bg-sky-500/15 text-sky-800 dark:bg-sky-400/20 dark:text-sky-200",
  image:
    "bg-violet-500/15 text-violet-800 dark:bg-violet-400/25 dark:text-violet-200",
  video: "bg-pink-500/15 text-pink-800 dark:bg-pink-400/20 dark:text-pink-200",
  decisions:
    "bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200",
  search:
    "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200",
  extract:
    "bg-teal-500/15 text-teal-800 dark:bg-teal-400/20 dark:text-teal-200",
  other: "",
};

const { t } = useI18n();
const { formatPercent } = useOctavoAllowanceFormat();
</script>

<template>
  <dl
    data-testid="octavo-usage-breakdown"
    class="flex min-w-0 flex-wrap gap-1.5"
    :title="t('preferences.aldineAccount.breakdown')"
    :aria-label="t('preferences.aldineAccount.breakdown')"
  >
    <Badge
      v-for="{ kind, share } in breakdown"
      :key="kind"
      as="div"
      variant="secondary"
      class="gap-1.5"
      :class="KIND_COLORS[kind]"
    >
      <dt>{{ t(`preferences.aldineAccount.usageKind.${kind}`) }}</dt>
      <dd class="tabular-nums">
        {{ share < 1 ? `<${formatPercent(1)}` : formatPercent(share) }}
      </dd>
    </Badge>
  </dl>
</template>
