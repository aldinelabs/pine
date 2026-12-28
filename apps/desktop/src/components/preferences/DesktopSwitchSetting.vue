<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import { Field, FieldDescription, FieldTitle } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import type { DesktopSwitch } from "@/shared/desktopSwitches";

const props = defineProps<{ name: DesktopSwitch; disabled?: boolean }>();

const { t } = useI18n();
const isOn = ref(true);
const isLoading = ref(true);
const isSaving = ref(false);
let stopListening: (() => void) | undefined;

onMounted(async () => {
  stopListening = window.pine.desktopSwitches!.onChanged((state) => {
    if (state.name === props.name) isOn.value = state.enabled;
  });
  try {
    isOn.value = await window.pine.desktopSwitches!.get(props.name);
  } catch (error) {
    handleError(error, {
      id: `preferences.${props.name}.load`,
      title: t("errors.desktopSwitches.loadTitle"),
      description: t("errors.desktopSwitches.description"),
    });
  } finally {
    isLoading.value = false;
  }
});

onBeforeUnmount(() => stopListening?.());

async function update(enabled: boolean): Promise<void> {
  if (enabled === isOn.value || isSaving.value) return;
  isSaving.value = true;
  try {
    isOn.value = await window.pine.desktopSwitches!.set({
      name: props.name,
      enabled,
    });
  } catch (error) {
    handleError(error, {
      id: `preferences.${props.name}.save`,
      title: t("errors.desktopSwitches.saveTitle"),
      description: t("errors.desktopSwitches.description"),
    });
  } finally {
    isSaving.value = false;
  }
}
</script>

<template>
  <Field orientation="horizontal">
    <div class="flex min-w-0 flex-1 flex-col gap-1">
      <FieldTitle :id="`pine-${name}-setting`">
        {{ t(`preferences.${name}.title`) }}
      </FieldTitle>
      <FieldDescription :id="`pine-${name}-description`">
        {{ t(`preferences.${name}.description`) }}
      </FieldDescription>
    </div>
    <Switch
      :data-testid="`pine-${name}-toggle`"
      :model-value="isOn"
      :disabled="disabled || isLoading || isSaving"
      :aria-labelledby="`pine-${name}-setting`"
      :aria-describedby="`pine-${name}-description`"
      @update:model-value="update"
    />
  </Field>
</template>
