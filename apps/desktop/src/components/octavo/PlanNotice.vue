<script setup lang="ts">
import { LockIcon } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import type { NeededPlan } from "@/composables/usePlanFeature";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

/** A feature that the account's plan lacks, and the way to one with it. */
const props = defineProps<{ title: string; needed: NeededPlan }>();
/** Whatever covers the settings closes first. */
const emit = defineEmits<{ leave: [] }>();
const { t } = useI18n();
const offer = useOctavoOfferStore();

function viewPlans(): void {
  emit("leave");
  offer.shown = props.needed.plan;
}
</script>

<template>
  <Item variant="outline" role="status" data-testid="plan-notice">
    <ItemMedia variant="icon"><LockIcon /></ItemMedia>
    <ItemContent class="min-w-48">
      <ItemTitle>{{ title }}</ItemTitle>
      <ItemDescription class="line-clamp-none">
        {{ needed.notice }}
      </ItemDescription>
    </ItemContent>
    <ItemActions class="ml-auto">
      <Button type="button" variant="outline" size="sm" @click="viewPlans">
        {{ t("preferences.aldineAccount.viewPlans") }}
      </Button>
    </ItemActions>
  </Item>
</template>
