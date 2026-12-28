<script setup lang="ts">
import { useI18n } from "vue-i18n";
import DialogScrollArea from "@/components/dialogs/DialogScrollArea.vue";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PHONE_FULLSCREEN_DIALOG } from "@/lib/dialogLayout";
import { useOnboardingStore } from "@/stores/onboarding";
import OnboardingModelStep from "./OnboardingModelStep.vue";

/**
 * The setup's first step for the hint above the composer: a short errand on
 * the way to sending a message, so the conversation stays in view.
 */
const { t } = useI18n();
const store = useOnboardingStore();
</script>

<template>
  <Dialog
    :open="store.isOpen && store.isModelOnly"
    @update:open="(open) => !open && store.close()"
  >
    <!-- A click beside it would end a sign-in by accident. -->
    <DialogContent
      data-testid="connect-model"
      :class="[
        'flex max-h-[min(90vh,46rem)] flex-col gap-5 sm:max-w-xl',
        PHONE_FULLSCREEN_DIALOG,
      ]"
      @interact-outside="(event) => event.preventDefault()"
    >
      <DialogHeader class="text-pretty [line-break:strict]">
        <DialogTitle class="text-lg font-semibold">
          {{ t("onboarding.model.title") }}
        </DialogTitle>
        <DialogDescription>
          {{ t("onboarding.model.description") }}
        </DialogDescription>
      </DialogHeader>
      <DialogScrollArea
        class="flex-1"
        viewport-class="scroll-fade-y"
        content-class="pb-1 text-pretty [line-break:strict]"
      >
        <OnboardingModelStep />
      </DialogScrollArea>
      <DialogFooter>
        <Button
          data-testid="connect-model-close"
          type="button"
          :variant="store.hasModel ? 'default' : 'ghost'"
          @click="store.close()"
        >
          {{ store.hasModel ? t("common.done") : t("common.cancel") }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
