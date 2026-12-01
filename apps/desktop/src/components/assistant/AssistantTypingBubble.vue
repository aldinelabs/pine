<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import ProjectToolCallMarker from "@/components/project/ProjectToolCallMarker.vue";
import type { AssistantActivityNote } from "./activity";
import AssistantTypingDots from "./AssistantTypingDots.vue";

/**
 * The Orchestrator typing, in place of its thinking and tool calls: three
 * dots, and a short note of what it is doing, in the words the tool's marker
 * uses elsewhere.
 */
defineProps<{
  note?: AssistantActivityNote;
  reviewing?: boolean;
  awaitingApproval?: boolean;
}>();

const { t } = useI18n();
</script>

<template>
  <Bubble variant="muted" class="max-w-[85%]">
    <BubbleContent
      role="status"
      :aria-label="t('assistant.typing')"
      data-testid="assistant-typing"
      class="flex items-center gap-2"
    >
      <AssistantTypingDots />
      <span
        v-if="note"
        data-slot="assistant-typing-note"
        class="min-w-0 truncate text-xs text-muted-foreground"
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
    </BubbleContent>
  </Bubble>
</template>
