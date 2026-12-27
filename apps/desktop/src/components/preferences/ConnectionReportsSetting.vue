<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import { Field, FieldDescription, FieldTitle } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_CONNECTION_REPORTS_ENABLED } from "@/shared/connectionReports";

/** Whether Pine tells Octavo which of its addresses could be reached. */
const { t } = useI18n();
const enabled = ref(DEFAULT_CONNECTION_REPORTS_ENABLED);
const isLoading = ref(true);
const isSaving = ref(false);

onMounted(async () => {
  try {
    enabled.value = await window.pine.getConnectionReports();
  } catch (error) {
    handleError(error, {
      id: "preferences.connection-reports.load",
      title: t("preferences.connectionReports.loadFailed"),
    });
  } finally {
    isLoading.value = false;
  }
});

async function update(next: boolean): Promise<void> {
  if (isLoading.value || isSaving.value || next === enabled.value) return;
  const previous = enabled.value;
  enabled.value = next;
  isSaving.value = true;
  try {
    enabled.value = (
      await window.pine.setConnectionReports({ enabled: next })
    ).enabled;
  } catch (error) {
    enabled.value = previous;
    handleError(error, {
      id: "preferences.connection-reports.save",
      title: t("preferences.connectionReports.saveFailed"),
    });
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <Field orientation="horizontal">
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <FieldTitle id="pine-connection-reports-setting">
        {{ t("preferences.connectionReports.title") }}
      </FieldTitle>
      <FieldDescription id="pine-connection-reports-description">
        {{ t("preferences.connectionReports.description") }}
      </FieldDescription>
    </div>
    <Switch
      data-testid="pine-connection-reports-toggle"
      :model-value="enabled"
      :disabled="isLoading || isSaving"
      aria-labelledby="pine-connection-reports-setting"
      aria-describedby="pine-connection-reports-description"
      @update:model-value="(value: boolean) => void update(value)"
    />
  </Field>
</template>
