<script setup lang="ts">
import { DatabaseZapIcon, ShieldOffIcon } from "@lucide/vue";
import { computed, ref, useId, watch } from "vue";
import { useI18n } from "vue-i18n";
import HintBar from "@/components/help/HintBar.vue";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useCacheLoss } from "@/composables/useCacheLoss";
import { formatTokenCount } from "@/lib/format-token-count";
import type { PineContextUsage } from "@/shared/sessions";
import { useYoloConfirmationStore } from "@/stores/yoloConfirmation";

/**
 * Between the conversation and the composer: what a change made in passing,
 * such as with the wheels, brings with it. Unlike a dialog they leave the
 * conversation in reach, and go by themselves when the change is undone.
 */
const props = defineProps<{
  sessionId?: string;
  contextUsage: PineContextUsage | null;
  isRunning: boolean;
  /** YOLO was picked on the wheel and waits for a yes. */
  asksYolo: boolean;
}>();
const emit = defineEmits<{ answerYolo: [enable: boolean] }>();

const { t } = useI18n();

const yoloConfirmation = useYoloConfirmationStore();
const dontShowAgain = ref(false);
const dontShowAgainId = useId();
watch(
  () => props.asksYolo,
  (asks) => {
    if (asks) dontShowAgain.value = false;
  },
);
function answerYolo(enable: boolean): void {
  if (enable && dontShowAgain.value) yoloConfirmation.turnOff();
  emit("answerYolo", enable);
}

const { loss, dismiss, switchBack } = useCacheLoss({
  sessionId: () => props.sessionId,
  contextUsage: () => props.contextUsage,
  isRunning: () => props.isRunning,
});
/** Kept while the hint folds away. */
const cacheText = ref("");
watch(
  () =>
    loss.value &&
    t("project.cacheLoss.text", {
      model: loss.value.model,
      tokens: formatTokenCount(loss.value.tokens),
    }),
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
    <HintBar
      data-slot="yolo-hint"
      tone="danger"
      class="mb-2"
      :shown="asksYolo"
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
          data-slot="yolo-hint-enable"
          type="button"
          variant="destructive"
          size="xs"
          @click="answerYolo(true)"
        >
          {{ t("project.composer.approval.yoloConfirmAction") }}
        </Button>
        <Button
          data-slot="yolo-hint-cancel"
          type="button"
          variant="ghost"
          size="xs"
          @click="answerYolo(false)"
        >
          {{ t("common.cancel") }}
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
          @click="switchBack"
        >
          {{ t("project.cacheLoss.switchBack") }}
        </Button>
        <Button
          data-slot="cache-loss-dismiss"
          type="button"
          variant="ghost"
          size="xs"
          @click="dismiss"
        >
          {{ t("help.hintDismiss") }}
        </Button>
      </template>
    </HintBar>
  </div>
</template>
