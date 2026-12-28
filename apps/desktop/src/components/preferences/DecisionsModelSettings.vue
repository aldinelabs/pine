<script setup lang="ts">
import { CpuIcon } from "@lucide/vue";
import { computed, onMounted, ref } from "vue";
import { I18nT, useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import ModelPickerDialog from "@/components/models/ModelPickerDialog.vue";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldTitle } from "@/components/ui/field";
import { useModelNotices } from "@/composables/useModelNotices";
import { isOctavoProvider } from "@/shared/octavo";
import { followsOctavo } from "@/shared/octavoDefaults";
import { DEFAULT_AUTO_APPROVAL_SETTINGS } from "@/shared/preferences";
import { useAutoApprovalStore } from "@/stores/autoApproval";
import { useModelsStore } from "@/stores/models";
import AutomaticModelBadge from "./AutomaticModelBadge.vue";
import OctavoInUseIcon from "./OctavoInUseIcon.vue";
import SettingsLink from "./SettingsLink.vue";

const { t } = useI18n();
const store = useAutoApprovalStore();
const modelsStore = useModelsStore();
const modelNotices = useModelNotices();
const isModelPickerOpen = ref(false);
const pickerView = ref<"models" | "providers">("models");
const loadFailed = ref(false);
const disabled = computed(
  () =>
    store.settings.strategy !== "decisions" ||
    store.isLoading ||
    store.isSaving ||
    loadFailed.value,
);
const settings = computed(() => modelsStore.effectiveDecisions(store.settings));
const providerId = computed(
  () => settings.value.decisionsProviderId ?? "openrouter",
);
const isConfigured = computed(() =>
  modelsStore.providers.some(
    (provider) => provider.id === providerId.value && provider.configured,
  ),
);
/** The default does the work: nothing else was picked, or it is gone. */
const isDefault = computed(() => {
  const saved = store.settings;
  return (
    !followsOctavo({ ...saved, providerId: saved.decisionsProviderId }) &&
    (settings.value.decisionsModel !== saved.decisionsModel ||
      (!saved.decisionsProviderId &&
        saved.decisionsModel === DEFAULT_AUTO_APPROVAL_SETTINGS.decisionsModel))
  );
});
const modelSummary = computed(() => {
  const model = modelsStore.decisionsModels.find(
    (candidate) =>
      candidate.providerId === providerId.value &&
      candidate.id === settings.value.decisionsModel,
  );
  return [
    model?.name ?? settings.value.decisionsModel,
    ...modelNotices(model),
  ].join(" · ");
});

function openPicker(view: "models" | "providers"): void {
  pickerView.value = view;
  isModelPickerOpen.value = true;
}

onMounted(async () => {
  try {
    await store.load();
  } catch (error) {
    loadFailed.value = true;
    handleError(error, {
      id: "auto-approval-settings",
      title: t("errors.autoApprovalSettings.title"),
      description: t("errors.autoApprovalSettings.description"),
    });
  }
});
</script>

<template>
  <Field orientation="responsive" :data-disabled="disabled">
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <FieldTitle id="pine-decisions-model-label" class="flex-wrap">
        <OctavoInUseIcon :model="isConfigured ? { providerId } : undefined" />
        {{ t("preferences.decisionsModel") }}
        <AutomaticModelBadge
          v-if="isConfigured && isDefault"
          source="default"
        />
      </FieldTitle>
      <FieldDescription v-if="isConfigured">{{
        modelSummary
      }}</FieldDescription>
      <FieldDescription v-else-if="isOctavoProvider(providerId)">{{
        t("preferences.decisionsSignedOut")
      }}</FieldDescription>
      <FieldDescription v-else>
        <I18nT keypath="preferences.decisionsCredentialMissing" scope="global">
          <template #link>
            <SettingsLink
              data-testid="pine-decisions-manage-providers-link"
              @click="openPicker('providers')"
              >{{ t("models.picker.manageServiceOrModel") }}</SettingsLink
            >
          </template>
        </I18nT>
      </FieldDescription>
    </div>
    <Button
      data-testid="pine-decisions-model-button"
      variant="outline"
      size="sm"
      :disabled="disabled"
      aria-labelledby="pine-decisions-model-label"
      @click="openPicker('models')"
    >
      <CpuIcon data-icon="inline-start" />
      {{ t("preferences.selectDecisionsModel") }}
    </Button>
  </Field>
  <ModelPickerDialog
    v-model:open="isModelPickerOpen"
    purpose="decisions"
    :initial-view="pickerView"
  />
</template>
