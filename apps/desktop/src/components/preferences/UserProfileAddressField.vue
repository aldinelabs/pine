<script setup lang="ts">
import { nextTick } from "vue";
import { useI18n } from "vue-i18n";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  isPinePronouns,
  PINE_CUSTOM_PRONOUNS_MAX_LENGTH,
  PINE_PRONOUNS,
  type PinePronouns,
} from "@/shared/userProfile";

/** What Pine calls the user, with their pronouns inside the same bar. */
const props = defineProps<{ idPrefix: string }>();
const nickname = defineModel<string>("nickname", { required: true });
const pronouns = defineModel<PinePronouns>("pronouns", { required: true });
const customPronouns = defineModel<string>("customPronouns", {
  required: true,
});

const { t } = useI18n();
const PRONOUN_LABEL_KEYS = {
  unspecified: "preferences.userProfilePronounsUnspecified",
  he: "preferences.userProfilePronounsHe",
  she: "preferences.userProfilePronounsShe",
  they: "preferences.userProfilePronounsThey",
  custom: "preferences.userProfilePronounsCustom",
} as const satisfies Record<PinePronouns, string>;

// Set when the user switches to Custom, so the Select's close does not
// hand focus back to its trigger instead of the field that just appeared.
let focusCustomPronounsOnClose = false;

function focusCustomPronounsInput(): void {
  document.getElementById(`${props.idPrefix}-custom-pronouns`)?.focus();
}

function updatePronouns(value: unknown): void {
  if (!isPinePronouns(value)) return;
  const switchedToCustom = value === "custom" && pronouns.value !== "custom";
  pronouns.value = value;
  if (switchedToCustom) {
    focusCustomPronounsOnClose = true;
    void nextTick(focusCustomPronounsInput);
  }
}

function onPronounsCloseAutoFocus(event: Event): void {
  if (!focusCustomPronounsOnClose) return;
  focusCustomPronounsOnClose = false;
  if (pronouns.value === "custom") {
    event.preventDefault();
    focusCustomPronounsInput();
  }
}
</script>

<template>
  <Field>
    <FieldLabel :for="`${idPrefix}-nickname`">
      {{ t("preferences.userProfileAddressLabel") }}
    </FieldLabel>
    <InputGroup :data-testid="`${idPrefix}-address`">
      <InputGroupInput
        :id="`${idPrefix}-nickname`"
        v-model="nickname"
        maxlength="100"
        autocomplete="nickname"
        :placeholder="t('preferences.userProfileNicknamePlaceholder')"
      />
      <!-- 4px inset from the bar's outer edge on top, right and bottom (3px
         plus its 1px border); the trigger's full rounding (14px) is the bar's
         18px minus that inset. -->
      <InputGroupAddon
        align="inline-end"
        class="py-0 pr-[3px] has-[>button]:mr-0"
      >
        <Select :model-value="pronouns" @update:model-value="updatePronouns">
          <SelectTrigger
            :data-testid="`${idPrefix}-pronouns-select`"
            size="sm"
            class="hover:bg-foreground/5 data-[state=open]:bg-foreground/5 dark:hover:bg-foreground/10 dark:data-[state=open]:bg-foreground/10 text-foreground h-7 max-w-40 rounded-full bg-transparent px-3 dark:bg-transparent"
            :aria-label="t('preferences.userProfilePronounsLabel')"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent @close-auto-focus="onPronounsCloseAutoFocus">
            <SelectGroup>
              <SelectItem
                v-for="option in PINE_PRONOUNS"
                :key="option"
                :value="option"
              >
                {{ t(PRONOUN_LABEL_KEYS[option]) }}
              </SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
      </InputGroupAddon>
    </InputGroup>
    <Input
      v-if="pronouns === 'custom'"
      :id="`${idPrefix}-custom-pronouns`"
      v-model="customPronouns"
      :maxlength="PINE_CUSTOM_PRONOUNS_MAX_LENGTH"
      autocomplete="off"
      :aria-label="t('preferences.userProfilePronounsCustomLabel')"
      :placeholder="t('preferences.userProfilePronounsCustomPlaceholder')"
    />
    <FieldDescription>
      {{ t("preferences.userProfileAddressDescription") }}
    </FieldDescription>
  </Field>
</template>
