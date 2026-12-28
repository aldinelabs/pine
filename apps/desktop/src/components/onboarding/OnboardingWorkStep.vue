<script setup lang="ts">
import { computed, useId } from "vue";
import { useI18n } from "vue-i18n";
import HelpGuideBadge from "@/components/help/HelpGuideBadge.vue";
import { Badge } from "@/components/ui/badge";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useApprovalModes } from "@/composables/useApprovalModes";
import type { PineApprovalMode } from "@/shared/agent";

const approvalMode = defineModel<PineApprovalMode>("approvalMode");

const { t } = useI18n();
const allModes = useApprovalModes(() => false);
/** YOLO asks to be confirmed, which the composer's own menu does. */
const modes = computed(() =>
  allModes.value.filter(({ value }) => value !== "YOLO"),
);
const id = useId();

function setApprovalMode(value: unknown): void {
  const mode = modes.value.find((option) => option.value === value);
  if (mode) approvalMode.value = mode.value;
}
</script>

<template>
  <FieldGroup class="gap-6">
    <Field>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <FieldTitle :id="`${id}-approval`">
          {{ t("onboarding.work.approvalLabel") }}
        </FieldTitle>
        <HelpGuideBadge
          topic="approval-modes"
          :step="1"
          :label="t('help.approvalModesGuide')"
        />
      </div>
      <RadioGroup
        data-testid="onboarding-approval"
        class="gap-2"
        :model-value="approvalMode"
        :aria-labelledby="`${id}-approval`"
        @update:model-value="setApprovalMode"
      >
        <FieldLabel
          v-for="mode in modes"
          :key="mode.value"
          :for="`${id}-${mode.value}`"
        >
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>
                {{ mode.label }}
                <Badge v-if="mode.value === 'auto-approve'" variant="secondary">
                  {{ t("onboarding.work.recommended") }}
                </Badge>
              </FieldTitle>
              <FieldDescription>{{ mode.description }}</FieldDescription>
            </FieldContent>
            <RadioGroupItem :id="`${id}-${mode.value}`" :value="mode.value" />
          </Field>
        </FieldLabel>
      </RadioGroup>
      <FieldDescription>
        {{ t("onboarding.work.approvalNote") }}
      </FieldDescription>
    </Field>
  </FieldGroup>
</template>
