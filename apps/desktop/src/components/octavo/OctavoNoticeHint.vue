<script setup lang="ts">
import { computed, ref, watch, type HTMLAttributes } from "vue";
import { useI18n } from "vue-i18n";
import HintBar from "@/components/help/HintBar.vue";
import { Button } from "@/components/ui/button";
import type { OctavoNotice } from "@/shared/aldineAccount";
import { noticeText, useOctavoNoticeStore } from "@/stores/octavoNotice";
import { OCTAVO_NOTICE_LEVELS } from "./octavoNoticeLevels";

/**
 * What Octavo says about itself, such as maintenance, beside a conversation
 * on one of its models. Closing it lasts until Octavo says something else.
 */
const props = defineProps<{
  /** The conversation uses Octavo's models. */
  active: boolean;
  class?: HTMLAttributes["class"];
}>();

const { locale, t } = useI18n();
const store = useOctavoNoticeStore();
const notice = computed(() => (props.active ? store.banner : undefined));
/** Kept while the hint folds away. */
const shown = ref<OctavoNotice>();
watch(
  notice,
  (current) => {
    if (current) shown.value = current;
  },
  { immediate: true },
);
const look = computed(() => OCTAVO_NOTICE_LEVELS[shown.value?.level ?? "info"]);
</script>

<template>
  <HintBar
    data-slot="octavo-notice-hint"
    :data-level="shown?.level"
    :tone="look.tone"
    :class="props.class"
    :shown="notice !== undefined"
    appear
  >
    <template #icon><component :is="look.icon" /></template>
    <span v-if="shown?.title" class="me-1.5 font-medium">{{
      noticeText(shown.title, locale)
    }}</span>
    <span v-if="shown" class="whitespace-pre-line">{{
      noticeText(shown.text, locale)
    }}</span>
    <template #actions>
      <Button
        data-testid="octavo-notice-dismiss"
        type="button"
        variant="ghost"
        size="xs"
        @click="shown && store.dismiss(shown.id)"
      >
        {{ t("help.hintDismiss") }}
      </Button>
    </template>
  </HintBar>
</template>
