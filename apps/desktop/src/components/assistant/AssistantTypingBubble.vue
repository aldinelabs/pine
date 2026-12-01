<script setup lang="ts">
import { useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import { useHeightGlide } from "@/composables/useHeightGlide";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import ProjectToolCallMarker from "@/components/project/ProjectToolCallMarker.vue";
import type { AssistantActivityNote } from "./activity";
import AssistantTypingDots from "./AssistantTypingDots.vue";

/**
 * The Orchestrator typing, in place of its thinking and tool calls: three
 * dots, and a short note of what it is doing, in the words the tool's marker
 * uses elsewhere. It rises in as the user's message is sent, the way the
 * message itself rises into place.
 */
defineProps<{
  note?: AssistantActivityNote;
  reviewing?: boolean;
  awaitingApproval?: boolean;
}>();

const { t } = useI18n();
// A note coming, going or changing glides the bubble's width.
useHeightGlide(useTemplateRef("box"), useTemplateRef("line"), "width");
</script>

<template>
  <Bubble variant="muted" class="assistant-typing-rise max-w-[85%]">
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

<style scoped>
.assistant-typing-rise {
  /* The app's ease-out-expo and its 500ms; see lib/motion.ts. */
  animation: assistant-typing-rise 500ms cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes assistant-typing-rise {
  from {
    opacity: 0;
    transform: translateY(1.5rem);
  }
}

@media (prefers-reduced-motion: reduce) {
  .assistant-typing-rise {
    animation: none;
  }
}
</style>
