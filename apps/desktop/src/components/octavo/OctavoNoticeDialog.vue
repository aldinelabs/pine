<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { OctavoNotice } from "@/shared/aldineAccount";
import { noticeText, useOctavoNoticeStore } from "@/stores/octavoNotice";
import { OCTAVO_NOTICE_LEVELS } from "./octavoNoticeLevels";

/** What Octavo says about itself that must not be missed. */
const { locale, t } = useI18n();
const store = useOctavoNoticeStore();
/** Kept while the dialog closes. */
const shown = ref<OctavoNotice>();
watch(
  () => store.dialog,
  (current) => {
    if (current) shown.value = current;
  },
  { immediate: true },
);
const look = computed(() => OCTAVO_NOTICE_LEVELS[shown.value?.level ?? "info"]);
</script>

<template>
  <AlertDialog
    :open="store.dialog !== undefined"
    @update:open="(open) => !open && shown && store.dismiss(shown.id)"
  >
    <AlertDialogContent
      data-testid="octavo-notice-dialog"
      :data-level="shown?.level"
    >
      <AlertDialogHeader>
        <AlertDialogMedia :class="look.media">
          <component :is="look.icon" aria-hidden="true" />
        </AlertDialogMedia>
        <AlertDialogTitle>
          {{ shown?.title ? noticeText(shown.title, locale) : "Octavo" }}
        </AlertDialogTitle>
        <AlertDialogDescription class="whitespace-pre-line">
          {{ shown && noticeText(shown.text, locale) }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogAction data-testid="octavo-notice-close">
          {{ t("help.hintDismiss") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
