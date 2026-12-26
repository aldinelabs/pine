<script setup lang="ts">
import { storeToRefs } from "pinia";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import DialogScrollArea from "@/components/dialogs/DialogScrollArea.vue";
import MarkdownContent from "@/components/markdown/MarkdownContent.vue";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { updateChangelogFor, type PineVersionNotes } from "@/shared/updates";
import { useUpdaterStore } from "@/stores/updater";

/**
 * What the new version brought, shown when Pine first opens after an update.
 * Closing it in one window closes it in all, for good.
 */
const { locale, t } = useI18n();
const updater = useUpdaterStore();
const { updatedNotes } = storeToRefs(updater);
/** Kept after closing, so the text stays while it fades out. */
const notes = ref<PineVersionNotes>();
watch(
  updatedNotes,
  (next) => {
    if (next) notes.value = next;
  },
  { immediate: true },
);
const changelog = computed(() =>
  notes.value ? updateChangelogFor(notes.value, locale.value) : "",
);

function close(): void {
  void updater.dismissUpdatedNotes();
}
</script>

<template>
  <Dialog
    :open="updatedNotes !== undefined"
    @update:open="(open: boolean) => !open && close()"
  >
    <DialogContent class="sm:max-w-xl" data-testid="pine-updated">
      <DialogHeader>
        <DialogTitle>
          {{ t("updater.updatedTitle", { version: notes?.version }) }}
        </DialogTitle>
        <DialogDescription>
          {{ t("updater.updatedDescription") }}
        </DialogDescription>
      </DialogHeader>
      <DialogScrollArea class="max-h-96">
        <div class="rounded-xl bg-muted/50 p-4">
          <MarkdownContent :source="changelog" final />
        </div>
      </DialogScrollArea>
      <DialogFooter>
        <Button data-testid="pine-updated-close" @click="close">
          {{ t("help.hintDismiss") }}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
