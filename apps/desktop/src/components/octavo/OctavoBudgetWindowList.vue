<script setup lang="ts">
import { useI18n } from "vue-i18n";
import OctavoBudgetRow from "@/components/octavo/OctavoBudgetRow.vue";
import { FieldDescription, FieldTitle } from "@/components/ui/field";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import type { OctavoBudgetWindow } from "@/shared/octavo";

/** The limits the Octavo key has per stretch of time, under their heading. */
defineProps<{ windows: OctavoBudgetWindow[] }>();

const { t } = useI18n();
const { formatWindow } = useOctavoResetFormat();
</script>

<template>
  <div data-testid="octavo-budget-windows" class="flex flex-col gap-3">
    <FieldTitle>{{ t("preferences.octavo.windows") }}</FieldTitle>
    <ul class="flex flex-col gap-4">
      <li v-for="(budget, index) in windows" :key="index">
        <OctavoBudgetRow
          :name="formatWindow(budget.resetPeriod)"
          :budget="budget"
          whole-key
        />
      </li>
    </ul>
    <FieldDescription>
      {{ t("preferences.octavo.windowsNote") }}
    </FieldDescription>
  </div>
</template>
