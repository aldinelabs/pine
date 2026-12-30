<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import HelpHint from "@/components/help/HelpHint.vue";
import { Field, FieldGroup, FieldTitle } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAutoApprovalStore } from "@/stores/autoApproval";
import { useModelsStore } from "@/stores/models";

const { t } = useI18n();
const store = useAutoApprovalStore();
const modelsStore = useModelsStore();
/** The one in use: Aldine's default needs a model of Octavo's. */
const strategy = computed(
  () => modelsStore.effectiveDecisions(store.settings).strategy,
);
const loadFailed = ref(false);
const disabled = computed(
  () => store.isLoading || store.isSaving || loadFailed.value,
);

onMounted(async () => {
  try {
    await store.load();
  } catch (error) {
    loadFailed.value = true;
    reportError(error);
  }
});

function reportError(error: unknown): void {
  handleError(error, {
    id: "auto-approval-settings",
    title: t("errors.autoApprovalSettings.title"),
    description: t("errors.autoApprovalSettings.description"),
  });
}

async function updateStrategy(value: unknown): Promise<void> {
  if (value !== "model" && value !== "decisions") return;
  if (disabled.value || value === strategy.value) return;
  try {
    await store.save({
      ...store.settings,
      strategy: value,
      strategyChosen: true,
    });
  } catch (error) {
    reportError(error);
  }
}
</script>

<template>
  <FieldGroup data-testid="pine-auto-approval-settings">
    <Field orientation="responsive" :data-disabled="disabled">
      <div class="flex min-w-0 flex-1 items-baseline gap-2">
        <FieldTitle id="pine-auto-approval-strategy-label">{{
          t("preferences.autoApprovalStrategy")
        }}</FieldTitle>
        <HelpHint
          :label="t('preferences.autoApprovalHelp')"
          :guide="{ topic: 'auto-approval-path' }"
        >
          {{
            t(
              strategy === "decisions"
                ? "preferences.autoApprovalDecisionsDescription"
                : "preferences.autoApprovalModelDescription",
            )
          }}
        </HelpHint>
      </div>
      <Select
        :model-value="strategy"
        :disabled="disabled"
        @update:model-value="updateStrategy"
      >
        <SelectTrigger
          class="w-fit"
          aria-labelledby="pine-auto-approval-strategy-label"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="model">{{
              t("preferences.autoApprovalModel")
            }}</SelectItem>
            <SelectItem value="decisions">{{
              t("preferences.autoApprovalDecisions")
            }}</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  </FieldGroup>
</template>
