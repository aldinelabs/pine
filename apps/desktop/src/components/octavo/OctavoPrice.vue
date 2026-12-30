<script setup lang="ts">
import { useI18n } from "vue-i18n";

/** A price; one that a discount of this account lowers has the full one struck. */
defineProps<{
  /** What this account pays. */
  price: string;
  /** What others pay, when that is more. */
  full?: string;
}>();
const { t } = useI18n();
</script>

<template>
  <!-- Many screen readers do not tell what is struck through. -->
  <span v-if="full" class="sr-only">
    {{ t("preferences.aldineAccount.fullPrice", { price: full }) }}
  </span>
  <del v-if="full" aria-hidden="true" class="opacity-70">{{ full }}</del>
  <span :class="full && 'text-foreground'">{{ price }}</span>
</template>
