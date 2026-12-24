<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from "vue";
import { Trash2Icon } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const props = defineProps<{
  disabled?: boolean;
}>();
const emit = defineEmits<{ confirm: [] }>();
/**
 * Set while the question has no room beside the other actions: they give way,
 * and the button reaches this many pixels over the message.
 */
const overlap = defineModel<number | null>("overlap", { default: null });

const { t } = useI18n();
/** The second click of a double click is not an answer. */
const ANSWER_AFTER_MS = 300;
const EDGE_GAP_PX = 4;

const asked = ref(false);
const asks = computed(() => asked.value && !props.disabled);
let askedAt = 0;
const label = useTemplateRef<HTMLElement>("label");

async function press(event: MouseEvent): Promise<void> {
  if (asks.value) {
    if (event.timeStamp - askedAt < ANSWER_AFTER_MS) return;
    withdraw();
    emit("confirm");
    return;
  }
  askedAt = event.timeStamp;
  asked.value = true;
  await nextTick();
  overlap.value = overlapNeeded();
}

/** What the opened label takes past the transcript's left edge, if it does. */
function overlapNeeded(): number | null {
  const text = label.value;
  const actions = text?.closest<HTMLElement>(
    '[data-slot="user-message-actions"]',
  );
  const viewport = text?.closest<HTMLElement>(
    '[data-slot="message-scroller-viewport"]',
  );
  const button = text?.closest("button");
  if (!text || !actions || !viewport || !button) return null;
  const opening = text.scrollWidth - text.clientWidth;
  const edge = viewport.getBoundingClientRect().left;
  const { left, right } = actions.getBoundingClientRect();
  if (left - opening >= edge + EDGE_GAP_PX) return null;
  const width = button.getBoundingClientRect().width + opening;
  return Math.max(0, edge + EDGE_GAP_PX - (right - width));
}

/** Back to the plain icon, without deleting. */
function withdraw(): void {
  asked.value = false;
  overlap.value = null;
}

defineExpose({ withdraw });
</script>

<template>
  <!-- As wide as an icon button until it asks. It then grows to the left,
       where nothing follows it, so the actions beside it stay in place. -->
  <Button
    type="button"
    variant="ghost"
    size="icon-sm"
    data-slot="user-message-delete"
    :data-asks="asks ? '' : undefined"
    class="w-auto min-w-7 gap-0 px-[calc((--spacing(7)_-_--spacing(4))_/_2_-_1px)]"
    :class="asks && 'text-destructive hover:text-destructive'"
    :disabled="disabled"
    :aria-label="
      asks
        ? t('project.transcript.confirmDeleteMessage')
        : t('project.transcript.deleteMessage')
    "
    @click="press"
    @blur="withdraw"
    @keydown.esc.stop.prevent="withdraw"
  >
    <Trash2Icon />
    <span
      aria-hidden="true"
      :class="
        cn(
          'grid transition-[grid-template-columns,opacity] duration-300 ease-out-expo motion-reduce:transition-none',
          // Taking the other actions' place, it must not slip from under the
          // pointer while it opens.
          overlap !== null && 'transition-none',
          asks ? 'grid-cols-[1fr] opacity-100' : 'grid-cols-[0fr] opacity-0',
        )
      "
    >
      <span ref="label" class="min-w-0 overflow-hidden">
        <!-- Its own width even while closed, so that it can be measured. -->
        <span class="block w-max ps-1.5 pe-1">
          {{ t("project.transcript.confirmDeleteMessage") }}
        </span>
      </span>
    </span>
  </Button>
</template>
