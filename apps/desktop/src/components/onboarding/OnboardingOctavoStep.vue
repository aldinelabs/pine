<script setup lang="ts">
import { useI18n } from "vue-i18n";
import OctavoSetupRows from "@/components/octavo/OctavoSetupRows.vue";
import { Button } from "@/components/ui/button";
import { Item } from "@/components/ui/item";
import { useOctavoSetupStore } from "@/stores/octavoSetup";

/** Tells which models Pine uses since signing in, already applied. */
const emit = defineEmits<{ retry: [] }>();
const { t } = useI18n();
const store = useOctavoSetupStore();
</script>

<template>
  <div class="flex flex-col items-start gap-4">
    <Item
      variant="outline"
      class="w-full"
      :aria-busy="store.adoption === 'applying'"
    >
      <OctavoSetupRows class="w-full" />
    </Item>
    <Button
      v-if="store.adoption === 'failed'"
      data-testid="onboarding-octavo-retry"
      type="button"
      variant="outline"
      @click="emit('retry')"
    >
      {{ t("onboarding.octavo.retry") }}
    </Button>
  </div>
</template>
