<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { Badge } from "@/components/ui/badge";
import type { PineModelTier } from "@/shared/models";

/** What Octavo marks a model as, shown beside its name. */
defineProps<{ tier: PineModelTier | undefined }>();
const { t } = useI18n();

const COLORS: Record<PineModelTier, string> = {
  default: "bg-sky-500/15 text-sky-800 dark:bg-sky-400/20 dark:text-sky-200",
  light:
    "bg-emerald-500/15 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200",
  flagship:
    "bg-violet-500/15 text-violet-800 dark:bg-violet-400/25 dark:text-violet-200",
};
</script>

<template>
  <Badge
    v-if="tier"
    variant="secondary"
    data-testid="model-tier"
    :class="COLORS[tier]"
  >
    {{ t(`models.tiers.${tier}`) }}
  </Badge>
</template>
