<script setup lang="ts">
import { CheckIcon } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import type { OnboardingStep } from "@/stores/onboarding";

/** Where the setup is: its steps in order, with a check mark on those done. */
defineProps<{
  steps: readonly OnboardingStep[];
  current: OnboardingStep;
  done: Record<OnboardingStep, boolean>;
}>();
const { t } = useI18n();
</script>

<template>
  <ol class="flex" data-slot="onboarding-steps">
    <li
      v-for="(step, index) in steps"
      :key="step"
      :data-step="step"
      :data-done="done[step]"
      :aria-current="step === current ? 'step' : undefined"
      :class="[
        'flex items-center gap-2.5 text-sm font-medium transition-colors',
        step === current ? 'text-foreground' : 'text-muted-foreground',
      ]"
    >
      <span
        :class="[
          'flex size-6 items-center justify-center rounded-full text-xs tabular-nums transition-colors [&_svg]:size-3.5',
          step === current ? 'bg-primary text-primary-foreground' : 'bg-muted',
        ]"
      >
        <CheckIcon v-if="done[step]" :aria-label="t('help.done')" />
        <template v-else>{{ index + 1 }}</template>
      </span>
      {{ t(`onboarding.steps.${step}`) }}
    </li>
  </ol>
</template>
