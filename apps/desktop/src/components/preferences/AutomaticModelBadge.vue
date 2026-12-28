<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { Badge } from "@/components/ui/badge";
import type { PineAutomaticSelection } from "@/shared/models";

/** Beside a kind of work the user picked no model for: what it follows. */
defineProps<{
  source: PineAutomaticSelection["automatic"] | "title";
}>();

const { t } = useI18n();
</script>

<template>
  <Badge v-if="source" data-testid="automatic-model" variant="secondary">
    {{ t(`preferences.automaticModel.${source}`) }}
  </Badge>
</template>
