<script setup lang="ts">
import { BrainIcon } from "@lucide/vue";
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
import { PHONE_FULLSCREEN_DIALOG } from "@/lib/dialogLayout";

/**
 * One finished thinking run in a work block: a single line of its text,
 * cut off at the end, that opens the whole run in a dialog. It is a step
 * dimmer than the tool steps around it, so the model's own thoughts read
 * apart from what it did; pointing at it brings it up to their tone.
 */
const props = defineProps<{ thinking: string }>();
const { t } = useI18n();
const open = ref(false);

/** The run as one line of plain text, without Markdown marks. */
const line = computed(() =>
  props.thinking
    .replace(/[*_`#>~]+/g, "")
    .replace(/\s+/g, " ")
    .trim(),
);
</script>

<template>
  <Marker
    as="button"
    type="button"
    data-slot="work-thinking-line"
    class="-mx-1.5 w-[calc(100%+0.75rem)] cursor-pointer rounded-md px-1.5 py-1 text-muted-foreground/60 transition-colors hover:bg-muted/60 hover:text-muted-foreground focus-visible:text-muted-foreground active:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
    :title="line"
    @click="open = true"
  >
    <MarkerIcon><BrainIcon /></MarkerIcon>
    <MarkerContent class="truncate">{{ line }}</MarkerContent>
  </Marker>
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
