<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { Badge } from "@/components/ui/badge";
import type { PineModelTier } from "@/shared/models";

/** What Octavo marks a model as, shown beside its name. */
const props = defineProps<{
  tier: PineModelTier | undefined;
  isTest?: boolean;
}>();
const { t } = useI18n();
const mark = computed(() => (props.isTest ? "test" : props.tier));

const COLORS: Record<PineModelTier | "test", string> = {
  default: "bg-sky-500/15 text-sky-800 dark:bg-sky-400/20 dark:text-sky-200",
  light:
    "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200",
  flagship:
    "bg-violet-500/15 text-violet-800 dark:bg-violet-400/25 dark:text-violet-200",
  test: "bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200",
};
</script>

<template>
  <Badge
    v-if="mark"
    variant="secondary"
    data-testid="model-tier"
    :class="COLORS[mark]"
  >
    {{ t(`models.tiers.${mark}`) }}
  </Badge>
</template>
