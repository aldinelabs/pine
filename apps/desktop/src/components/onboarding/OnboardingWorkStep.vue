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
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { useApprovalModes } from "@/composables/useApprovalModes";
import type { PineApprovalMode } from "@/shared/agent";
import {
  isPineTechnicalBackground,
  isPineWorkStyle,
  type PineTechnicalBackground,
  type PineWorkStyle,
} from "@/shared/userProfile";

/** The approval mode is the first conversation's, so it goes with starting one. */
defineProps<{ hasApproval: boolean }>();
const approvalMode = defineModel<PineApprovalMode>("approvalMode");
const workStyle = defineModel<PineWorkStyle>("workStyle", { required: true });
const technicalBackground = defineModel<PineTechnicalBackground>(
  "technicalBackground",
  { required: true },
);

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
/** Clicking the chosen one again reports nothing, which keeps it. */
function setWorkStyle(value: unknown): void {
  if (isPineWorkStyle(value)) workStyle.value = value;
}
function setTechnicalBackground(value: unknown): void {
  if (typeof value === "string" && isPineTechnicalBackground(value))
    technicalBackground.value = value;
}
</script>

<template>
  <FieldGroup class="gap-6">
    <Field v-if="hasApproval">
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

    <Field>
      <FieldTitle :id="`${id}-style`">
        {{ t("preferences.userProfileWorkStyleLabel") }}
      </FieldTitle>
      <ToggleGroup
        data-testid="onboarding-work-style"
        type="single"
        variant="outline"
        size="sm"
        :spacing="2"
        class="w-full"
        :model-value="workStyle"
        :aria-labelledby="`${id}-style`"
        @update:model-value="setWorkStyle"
      >
        <ToggleGroupItem value="takeover" class="flex-1">
          {{ t("preferences.userProfileWorkStyleTakeover") }}
        </ToggleGroupItem>
        <ToggleGroupItem value="collaborate" class="flex-1">
          {{ t("preferences.userProfileWorkStyleCollaborate") }}
        </ToggleGroupItem>
      </ToggleGroup>
      <FieldDescription>
        {{
          t(
            workStyle === "collaborate"
              ? "preferences.userProfileWorkStyleCollaborateDescription"
              : "preferences.userProfileWorkStyleTakeoverDescription",
          )
        }}
      </FieldDescription>
    </Field>

    <Field>
      <FieldTitle :id="`${id}-background`">
        {{ t("preferences.userProfileTechLabel") }}
      </FieldTitle>
      <ToggleGroup
        data-testid="onboarding-background"
        type="single"
        variant="outline"
        size="sm"
        :spacing="2"
        class="w-full"
        :model-value="technicalBackground"
        :aria-labelledby="`${id}-background`"
        @update:model-value="setTechnicalBackground"
      >
        <ToggleGroupItem value="general-user" class="flex-1">
          {{ t("preferences.userProfileTechGeneral") }}
        </ToggleGroupItem>
        <ToggleGroupItem value="professional-user" class="flex-1">
          {{ t("preferences.userProfileTechProfessional") }}
        </ToggleGroupItem>
      </ToggleGroup>
      <FieldDescription>
        {{
          t(
            technicalBackground === "general-user"
              ? "preferences.userProfileTechGeneralDescription"
              : "preferences.userProfileTechProfessionalDescription",
          )
        }}
      </FieldDescription>
    </Field>
  </FieldGroup>
</template>
