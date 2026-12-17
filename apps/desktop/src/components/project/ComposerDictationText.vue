<script setup lang="ts">
import { useEventListener, useResizeObserver } from "@vueuse/core";
import { computed, onMounted, ref, watch } from "vue";
import type { TextSelection } from "@/lib/dictationText";

/**
 * The message while dictated words may still change: those are grey, as in
 * Live Context's transcript. A text box cannot colour part of its text, so
 * its own is transparent and this draws the same text over it, wrapped and
 * scrolled alike. The parent gives both the same padding.
 */
const props = defineProps<{
  text: string;
  draft: TextSelection;
  textarea: () => HTMLTextAreaElement | undefined;
}>();

const root = ref<HTMLElement | null>(null);
/** The text box's width without a scrollbar, so lines wrap the same. */
const width = ref<number>();
const before = computed(() => props.text.slice(0, props.draft.start));
const unsettled = computed(() =>
  props.text.slice(props.draft.start, props.draft.end),
);
/** A last empty line takes room only with something in it. */
const after = computed(() => `${props.text.slice(props.draft.end)}​`);

function follow(): void {
  const textarea = props.textarea();
  if (!textarea || !root.value) return;
  width.value = textarea.clientWidth || undefined;
  root.value.scrollTop = textarea.scrollTop;
}
onMounted(follow);
watch(() => [props.text, props.draft, width.value], follow, { flush: "post" });
useEventListener(props.textarea, "scroll", follow, { passive: true });
useResizeObserver(props.textarea, follow);
</script>

<template>
  <div
    ref="root"
    data-slot="dictation-text"
    class="pointer-events-none absolute inset-y-0 left-0 w-full overflow-hidden scroll-fade-y text-sm leading-5 break-words whitespace-pre-wrap"
    :style="width ? { width: `${width}px` } : undefined"
    aria-hidden="true"
  >
    <span>{{ before }}</span
    ><span data-slot="dictation-draft" class="text-muted-foreground">{{
      unsettled
    }}</span
    ><span>{{ after }}</span>
  </div>
</template>
