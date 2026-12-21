<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { Badge } from "@/components/ui/badge";
import type { PineModelTier } from "@/shared/models";

/** What Octavo marks a model as, shown beside its name. */
defineProps<{ tier: PineModelTier | undefined }>();
const { t } = useI18n();
</script>

<template>
  <Badge v-if="tier" variant="outline" data-testid="model-tier">
    {{ t(`models.tiers.${tier}`) }}
  </Badge>
</template>
