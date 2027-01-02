<script setup lang="ts">
import { CpuIcon, DatabaseZapIcon, ShieldOffIcon } from "@lucide/vue";
import { computed, ref, useId, watch } from "vue";
import { useI18n } from "vue-i18n";
import HintBar from "@/components/help/HintBar.vue";
import OctavoNoticeHint from "@/components/octavo/OctavoNoticeHint.vue";
import OctavoTrialHint from "@/components/octavo/OctavoTrialHint.vue";
import OctavoUsageHint from "@/components/octavo/OctavoUsageHint.vue";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { CacheLossControl } from "@/composables/useCacheLoss";
import { useOnboardingStore } from "@/stores/onboarding";
import { useYoloConfirmationStore } from "@/stores/yoloConfirmation";

/**
 * Between the conversation and the composer: what a change made in passing,
 * such as with the wheels, brings with it. Unlike a dialog they leave the
 * conversation in reach, and go by themselves when the change is undone.
 */
const props = defineProps<{
  cacheLoss: CacheLossControl;
  /** YOLO was just picked on the wheel. */
  showsYolo: boolean;
  /** The conversation uses the models of the user's Octavo account. */
  usesOctavo?: boolean;
  /** Set while the conversation uses a test model of Octavo's. */
  octavoTestModelId?: string;
  /** The conversation is on screen and has begun. */
  followsOctavoUsage?: boolean;
  isRunning?: boolean;
}>();
const emit = defineEmits<{ dismissYolo: [] }>();

const { t } = useI18n();
const onboarding = useOnboardingStore();

const yoloConfirmation = useYoloConfirmationStore();
const dontShowAgain = ref(false);
const dontShowAgainId = useId();
watch(
  () => props.showsYolo,
  (shows) => {
    if (shows) dontShowAgain.value = false;
    // Holds however the hint goes.
    else if (dontShowAgain.value) yoloConfirmation.turnOff();
  },
);

const loss = computed(() => props.cacheLoss.loss.value);
/** Kept while the hint folds away. */
const cacheText = ref("");
watch(
  () =>
    loss.value &&
    t("project.cacheLoss.switched", { model: loss.value.model }) +
      t(`project.cacheLoss.${loss.value.kind}`),
  (text) => {
    if (text) cacheText.value = text;
  },
  { immediate: true },
);
const isCacheLossShown = computed(() => loss.value !== undefined);
</script>

<template>
  <div
    data-slot="session-hints"
    class="mx-auto w-full max-w-[var(--session-composer-max-width)] px-[var(--session-composer-gutter)]"
  >
    <!-- Stays until a model is connected: without one nothing can be sent. -->
    <HintBar
      data-slot="connect-model-hint"
      class="mb-2"
      :shown="onboarding.needsModel"
      appear
    >
      <template #icon><CpuIcon /></template>
      {{ t("onboarding.hint.text") }}
      <template #actions>
        <Button
          data-slot="connect-model-hint-action"
          type="button"
          variant="outline"
          size="xs"
          aria-haspopup="dialog"
          @click="onboarding.connectModel()"
        >
          {{ t("onboarding.hint.action") }}
        </Button>
      </template>
    </HintBar>
    <OctavoNoticeHint class="mb-2" :active="usesOctavo === true" />
    <OctavoTrialHint
      class="mb-2"
      :can-begin="usesOctavo === true && octavoTestModelId === undefined"
    />
    <OctavoUsageHint
      class="mb-2"
      :active="usesOctavo === true && followsOctavoUsage === true"
      :test-model-id="octavoTestModelId"
      :is-running="isRunning === true"
    />
    <HintBar
      data-slot="yolo-hint"
      tone="danger"
      class="mb-2"
      :shown="showsYolo"
      appear
    >
      <template #icon><ShieldOffIcon /></template>
      {{ t("project.composer.approval.yoloHint") }}
      <template #actions>
        <span class="me-2 flex items-center gap-1.5">
          <Checkbox
            :id="dontShowAgainId"
            v-model="dontShowAgain"
            data-slot="yolo-hint-dont-show-again"
          />
          <Label
            :for="dontShowAgainId"
            class="text-xs font-normal text-muted-foreground"
          >
            {{ t("project.composer.approval.yoloDontShowAgain") }}
          </Label>
        </span>
        <Button
          data-slot="yolo-hint-dismiss"
          type="button"
          variant="ghost"
          size="xs"
          @click="emit('dismissYolo')"
        >
          {{ t("help.hintDismiss") }}
        </Button>
      </template>
    </HintBar>
    <HintBar
      data-slot="cache-loss-hint"
      tone="warning"
      class="mb-2"
      :shown="isCacheLossShown"
      appear
    >
      <template #icon><DatabaseZapIcon /></template>
      {{ cacheText }}
      <template #actions>
        <Button
          data-slot="cache-loss-switch-back"
          type="button"
          variant="outline"
          size="xs"
          @click="cacheLoss.switchBack()"
        >
          {{ t("project.cacheLoss.switchBack") }}
        </Button>
        <Button
          data-slot="cache-loss-dismiss"
          type="button"
          variant="ghost"
          size="xs"
          @click="cacheLoss.note()"
        >
          {{ t("help.hintDismiss") }}
        </Button>
      </template>
    </HintBar>
  </div>
</template>
