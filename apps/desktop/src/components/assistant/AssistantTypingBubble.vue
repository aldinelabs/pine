<script setup lang="ts">
import { onMounted, useTemplateRef, type ComponentPublicInstance } from "vue";
import { useI18n } from "vue-i18n";
import { useHeightGlide } from "@/composables/useHeightGlide";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import ProjectToolCallMarker from "@/components/project/ProjectToolCallMarker.vue";
import type { AssistantActivityNote } from "./activity";
import AssistantTypingDots from "./AssistantTypingDots.vue";

/**
 * The Orchestrator typing, in place of its thinking and tool calls: three
 * dots, and a short note of what it is doing, in the words the tool's marker
 * uses elsewhere. It rises from the composer into place as the user's
 * message does when sent, on the same curve and clock as that scroll.
 */
defineProps<{
  note?: AssistantActivityNote;
  reviewing?: boolean;
  awaitingApproval?: boolean;
}>();

const { t } = useI18n();
// A note coming, going or changing glides the bubble's width.
useHeightGlide(useTemplateRef("box"), useTemplateRef("line"), "width");

const bubble = useTemplateRef<ComponentPublicInstance>("bubble");
onMounted(() => {
  const element = bubble.value?.$el as HTMLElement | undefined;
  if (!element || typeof element.animate !== "function") return;
  if (prefersReducedMotion()) return;
  const composer = element
    .closest(".session-layout")
    ?.querySelector('[data-slot="session-composer"]');
  if (!composer) return;
  // Shown while the sent message still scrolls up, it rides that scroll;
  // shown after it, it makes the same trip from the composer itself.
  const rise =
    composer.getBoundingClientRect().top - element.getBoundingClientRect().top;
  if (rise <= 1) return;
  element
    .animate([{ transform: `translateY(${rise}px)` }, { transform: "none" }], {
      duration: DURATION_MS,
      easing: EASE_OUT_EXPO,
    })
    .finished?.catch(() => {});
});
</script>

<template>
  <Bubble ref="bubble" variant="muted" class="max-w-[85%]">
    <BubbleContent
      role="status"
      :aria-label="t('assistant.typing')"
      data-testid="assistant-typing"
    >
      <!-- The line keeps its natural width, so the glide reads it while
           the box is narrower; a note too long for the bubble is clipped. -->
      <div ref="box" class="max-w-full overflow-hidden">
        <div ref="line" class="flex w-max items-center gap-2">
          <AssistantTypingDots />
          <span
            v-if="note"
            data-slot="assistant-typing-note"
            class="text-xs whitespace-nowrap text-muted-foreground"
          >
            <template v-if="note.kind === 'thinking'">{{
              t("assistant.thinking")
            }}</template>
            <ProjectToolCallMarker
              v-else
              label-only
              :tool-call="note.toolCall"
              :reviewing="reviewing"
              :awaiting-approval="awaitingApproval"
            />
          </span>
        </div>
      </div>
    </BubbleContent>
  </Bubble>
</template>
