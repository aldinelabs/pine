<script setup lang="ts">
import { useI18n } from "vue-i18n";
import OctavoBudgetRow from "@/components/octavo/OctavoBudgetRow.vue";
import { FieldDescription, FieldTitle } from "@/components/ui/field";
import { OCTAVO_PROVIDER_ID, type OctavoModelBudget } from "@/shared/octavo";
import { useModelsStore } from "@/stores/models";

/** The limits single models of the Octavo key have, under their heading. */
defineProps<{ budgets: OctavoModelBudget[] }>();

const { t } = useI18n();
const modelsStore = useModelsStore();

/** The name the model menu shows; a shared limit's pattern stays as it is. */
function displayName(id: string): string {
  return (
    modelsStore.models.find(
      (model) =>
        model.providerId === OCTAVO_PROVIDER_ID &&
        (model.id === id || model.id.endsWith(`/${id}`)),
    )?.name ?? id
  );
}
</script>

<template>
  <div data-testid="octavo-model-budgets" class="flex flex-col gap-3">
    <FieldTitle>{{ t("preferences.octavo.modelLimits") }}</FieldTitle>
    <ul class="flex flex-col gap-4">
      <li v-for="budget in budgets" :key="budget.model">
        <OctavoBudgetRow :name="displayName(budget.model)" :budget="budget" />
      </li>
    </ul>
    <FieldDescription>
      {{ t("preferences.octavo.otherModels") }}
    </FieldDescription>
  </div>
</template>
