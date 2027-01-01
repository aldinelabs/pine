<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { useRoomierPlan } from "@/composables/useRoomierPlan";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

/** Where the cloud storage is full: the plan with more of it, if one has. */
const emit = defineEmits<{ leave: [] }>();
const { t } = useI18n();
const offer = useOctavoOfferStore();
const roomier = useRoomierPlan();

function viewPlans(plan: string): void {
  emit("leave");
  offer.shown = plan;
}
</script>

<template>
  <div
    v-if="roomier"
    class="flex flex-wrap items-center justify-between gap-2"
    data-testid="more-room"
  >
    <span class="text-sm text-muted-foreground">
      {{ t("sync.details.moreRoom", { plan: roomier.name }) }}
    </span>
    <Button
      type="button"
      variant="outline"
      size="sm"
      @click="viewPlans(roomier.plan)"
    >
      {{ t("preferences.aldineAccount.viewPlans") }}
    </Button>
  </div>
</template>
