<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { Field, FieldDescription, FieldTitle } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useModelsStore } from "@/stores/models";

/** Whether the composer's Model menu lists Octavo's models beside favorites. */
const { t } = useI18n();
const modelsStore = useModelsStore();
</script>

<template>
  <Field orientation="horizontal">
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <FieldTitle id="pine-octavo-in-model-menu-setting">
        {{ t("preferences.octavoInModelMenu.title") }}
      </FieldTitle>
      <FieldDescription id="pine-octavo-in-model-menu-description">
        {{ t("preferences.octavoInModelMenu.description") }}
      </FieldDescription>
    </div>
    <Switch
      data-testid="pine-octavo-in-model-menu-toggle"
      :model-value="modelsStore.isOctavoInMenu"
      aria-labelledby="pine-octavo-in-model-menu-setting"
      aria-describedby="pine-octavo-in-model-menu-description"
      @update:model-value="modelsStore.setOctavoInMenu"
    />
  </Field>
</template>
