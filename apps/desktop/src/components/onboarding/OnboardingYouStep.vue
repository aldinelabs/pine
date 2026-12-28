<script setup lang="ts">
import { computed, useId } from "vue";
import { useI18n } from "vue-i18n";
import UserProfileAddressField from "@/components/preferences/UserProfileAddressField.vue";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldTitle,
} from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  isPineCommunicationStyle,
  isPineTechnicalBackground,
  isPineWorkStyle,
} from "@/shared/userProfile";
import type { ProfileChoices } from "./profileChoices";

/** The choices from Settings › User profile that shape every reply. */
const choices = defineModel<ProfileChoices>({ required: true });

const { t } = useI18n();
const id = useId();

/** Clicking the chosen one again reports nothing, which keeps it. */
function choose(value: unknown): void {
  if (typeof value !== "string") return;
  if (isPineCommunicationStyle(value)) choices.value.communicationStyle = value;
  else if (isPineTechnicalBackground(value))
    choices.value.technicalBackground = value;
  else if (isPineWorkStyle(value)) choices.value.workStyle = value;
}

const fields = computed(() => [
  {
    name: "communication-style",
    label: t("preferences.userProfileStyleLabel"),
    value: choices.value.communicationStyle,
    options: [
      {
        value: "calm-professional",
        label: t("preferences.userProfileStyleCalm"),
        description: t("preferences.userProfileStyleCalmDescription"),
      },
      {
        value: "neutral",
        label: t("preferences.userProfileStyleNeutral"),
        description: t("preferences.userProfileStyleNeutralDescription"),
      },
      {
        value: "warm-friendly",
        label: t("preferences.userProfileStyleWarm"),
        description: t("preferences.userProfileStyleWarmDescription"),
      },
    ],
  },
  {
    name: "background",
    label: t("preferences.userProfileTechLabel"),
    value: choices.value.technicalBackground,
    options: [
      {
        value: "general-user",
        label: t("preferences.userProfileTechGeneral"),
        description: t("preferences.userProfileTechGeneralDescription"),
      },
      {
        value: "professional-user",
        label: t("preferences.userProfileTechProfessional"),
        description: t("preferences.userProfileTechProfessionalDescription"),
      },
    ],
  },
  {
    name: "work-style",
    label: t("preferences.userProfileWorkStyleLabel"),
    value: choices.value.workStyle,
    options: [
      {
        value: "takeover",
        label: t("preferences.userProfileWorkStyleTakeover"),
        description: t("preferences.userProfileWorkStyleTakeoverDescription"),
      },
      {
        value: "collaborate",
        label: t("preferences.userProfileWorkStyleCollaborate"),
        description: t(
          "preferences.userProfileWorkStyleCollaborateDescription",
        ),
      },
    ],
  },
]);
</script>

<template>
  <FieldGroup class="gap-6">
    <UserProfileAddressField
      v-model:nickname="choices.nickname"
      v-model:pronouns="choices.pronouns"
      v-model:custom-pronouns="choices.customPronouns"
      id-prefix="onboarding"
    />
    <Field v-for="field in fields" :key="field.name">
      <FieldTitle :id="`${id}-${field.name}`">{{ field.label }}</FieldTitle>
      <ToggleGroup
        :data-testid="`onboarding-${field.name}`"
        type="single"
        variant="outline"
        size="sm"
        :spacing="2"
        class="w-full max-sm:flex-wrap"
        :model-value="field.value"
        :aria-labelledby="`${id}-${field.name}`"
        @update:model-value="choose"
      >
        <ToggleGroupItem
          v-for="option in field.options"
          :key="option.value"
          :value="option.value"
          class="flex-1 max-sm:shrink-0 max-sm:basis-auto"
        >
          {{ option.label }}
        </ToggleGroupItem>
      </ToggleGroup>
      <FieldDescription>
        {{
          field.options.find(({ value }) => value === field.value)?.description
        }}
      </FieldDescription>
    </Field>
  </FieldGroup>
</template>
