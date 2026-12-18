<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import DialogScrollArea from "@/components/dialogs/DialogScrollArea.vue";
import MarkdownContent from "@/components/markdown/MarkdownContent.vue";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import { useMountedWhileOpen } from "@/composables/useMountedWhileOpen";
import { PHONE_FULLSCREEN_DIALOG } from "@/lib/dialogLayout";
import ProjectLiveThinkingPanel from "./ProjectLiveThinkingPanel.vue";
import ProjectWorkThinkingLabel from "./ProjectWorkThinkingLabel.vue";

/**
 * One thinking run in a work block. While it is written, its running time
 * stands above a panel that streams the whole text; once it ends, the time
 * crossfades into a single line of the text as the panel folds up into it.
 * The line is cut off at the end and opens the whole run in a dialog. It
 * shows no icon, so among the tool steps, each led by its kind icon, the
 * model's own thoughts read apart from what it did; an empty icon slot keeps
 * its text in line with theirs.
 */
const props = defineProps<{
  thinking: string;
  /** Still being written. */
  streaming?: boolean;
  startedAt?: number;
}>();
const { t } = useI18n();
const open = ref(false);
const isStreaming = computed(() => !!props.streaming);
/** Matches the 500ms grid-rows collapse transition below. */
const isPanelMounted = useMountedWhileOpen(isStreaming, 500);

/** The run as one line of plain text, without Markdown marks. */
const line = computed(() =>
  props.thinking
    .replace(/[*_`#>~]+/g, "")
    .replace(/\s+/g, " ")
    .trim(),
);
</script>

<template>
  <div data-slot="work-thinking" class="relative">
    <!-- The old row stays where it was while the two crossfade. `!` wins over
         the markers' own position and color transition. -->
    <Transition
      enter-active-class="transition-opacity! duration-250 ease-out-expo motion-reduce:transition-none"
      enter-from-class="opacity-0"
      leave-active-class="pointer-events-none absolute! inset-x-0 top-0 transition-opacity duration-250 ease-out-expo motion-reduce:transition-none"
      leave-to-class="opacity-0"
    >
      <Marker
        v-if="isStreaming"
        key="timer"
        data-slot="work-thinking-timer"
        class="py-1"
      >
        <MarkerIcon />
        <MarkerContent class="truncate">
          <ProjectWorkThinkingLabel active :started-at="startedAt" />
        </MarkerContent>
      </Marker>
      <Marker
        v-else
        key="line"
        as="button"
        type="button"
        data-slot="work-thinking-line"
        class="-mx-1.5 w-[calc(100%+0.75rem)] cursor-pointer rounded-md px-1.5 py-1 transition-colors hover:bg-muted/60 active:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
        :title="line"
        @click="open = true"
      >
        <MarkerIcon data-slot="work-thinking-icon-slot" />
        <MarkerContent class="truncate">{{ line }}</MarkerContent>
      </Marker>
    </Transition>
    <div
      v-if="isPanelMounted"
      data-slot="work-thinking-fold"
      class="grid pl-6 transition-[grid-template-rows,opacity] duration-500 ease-out-expo motion-reduce:transition-none"
      :class="
        isStreaming
          ? 'grid-rows-[1fr] opacity-100'
          : 'grid-rows-[0fr] opacity-0'
      "
      :aria-hidden="!isStreaming"
    >
      <div class="min-h-0 overflow-hidden">
        <ProjectLiveThinkingPanel
          :thinking="thinking"
          :streaming="isStreaming"
        />
      </div>
    </div>
  </div>
  <Dialog v-model:open="open">
    <DialogContent
      :class="[
        'flex h-[70dvh] flex-col overflow-hidden sm:max-w-2xl',
        PHONE_FULLSCREEN_DIALOG,
      ]"
      data-testid="work-thinking-dialog"
    >
      <DialogHeader class="shrink-0 pr-8">
        <DialogTitle>{{ t("project.transcript.thinking") }}</DialogTitle>
        <DialogDescription class="sr-only">{{
          t("project.transcript.workBlock.thinkingDialogDescription")
        }}</DialogDescription>
      </DialogHeader>
      <DialogScrollArea class="flex-1" viewport-class="scroll-fade-y">
        <MarkdownContent
          :source="thinking"
          final
          class="text-sm text-muted-foreground"
        />
      </DialogScrollArea>
    </DialogContent>
  </Dialog>
</template>
