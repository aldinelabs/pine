<script setup lang="ts">
import { LightbulbIcon } from "@lucide/vue";
import {
  computed,
  getCurrentInstance,
  onBeforeUnmount,
  type HTMLAttributes,
} from "vue";
import { useI18n } from "vue-i18n";
import type { HelpTopicId } from "@/app/help";
import HintBar from "@/components/help/HintBar.vue";
import { Button } from "@/components/ui/button";
import {
  useFirstUseHintsStore,
  type FirstUseHintId,
} from "@/stores/firstUseHints";
import { useHelpStore } from "@/stores/help";

/**
 * A one-time hint: one line of text with Show me and Got it, set into the
 * interface right where a feature first appears. Either button dismisses it
 * for good. Where its moment appears several times, only the first place
 * shows it (see the store).
 */
const props = defineProps<{
  id: FirstUseHintId;
  text: string;
  guide: { topic: HelpTopicId; step?: number };
  class?: HTMLAttributes["class"];
}>();

const { t } = useI18n();
const hints = useFirstUseHintsStore();
const help = useHelpStore();
const holder = Symbol(props.id);

hints.claim(props.id, holder);
onBeforeUnmount(() => hints.release(holder));

const isShown = computed(() => hints.shows(props.id, holder));

/** Added to interface already on screen, so it folds in. */
const appear = getCurrentInstance()?.parent?.isMounted ?? false;
function showGuide(): void {
  hints.dismiss(props.id);
  help.openTopic(props.guide.topic, props.guide.step);
}
</script>

<template>
  <HintBar
    data-slot="first-use-hint"
    :data-hint="id"
    :shown="isShown"
    :appear="appear"
    :class="props.class"
  >
    <template #icon><LightbulbIcon /></template>
    {{ text }}
    <template #actions>
      <Button
        data-testid="first-use-hint-guide"
        type="button"
        variant="outline"
        size="xs"
        aria-haspopup="dialog"
        @click="showGuide"
      >
        {{ t("help.hintShowGuide") }}
      </Button>
      <Button
        data-testid="first-use-hint-dismiss"
        type="button"
        variant="ghost"
        size="xs"
        @click="hints.dismiss(id)"
      >
        {{ t("help.hintDismiss") }}
      </Button>
    </template>
  </HintBar>
</template>
