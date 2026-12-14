<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useTemplateRef,
  watch,
} from "vue";

/**
 * Thinking as it is written, on one line: line breaks read as spaces, and
 * the line glides left to keep its newest words in view.
 */
const props = defineProps<{ text: string }>();

const line = computed(() => props.text.replace(/\s+/g, " ").trim());
const box = useTemplateRef<HTMLElement>("box");
const content = useTemplateRef<HTMLElement>("content");
const offset = ref(0);

function follow(): void {
  const width = box.value?.clientWidth ?? 0;
  const contentWidth = content.value?.scrollWidth ?? 0;
  offset.value = Math.max(0, contentWidth - width);
}

watch(line, () => void nextTick(follow), { flush: "post" });
let resize: ResizeObserver | undefined;
onMounted(() => {
  follow();
  if (typeof ResizeObserver === "undefined" || !box.value) return;
  resize = new ResizeObserver(follow);
  resize.observe(box.value);
});
onBeforeUnmount(() => resize?.disconnect());
</script>

<template>
  <div
    ref="box"
    data-slot="work-thinking-ticker"
    class="transcript-prose overflow-hidden text-sm leading-[1.75] whitespace-nowrap text-muted-foreground"
    :class="offset > 0 && 'work-thinking-ticker-fade'"
    aria-hidden="true"
  >
    <span
      ref="content"
      class="inline-block transition-transform duration-500 ease-out motion-reduce:transition-none"
      :style="{ transform: `translateX(${-offset}px)` }"
      >{{ line }}</span
    >
  </div>
</template>

<style scoped>
/* Words leaving on the left fade out instead of being cut. */
.work-thinking-ticker-fade {
  mask-image: linear-gradient(to right, transparent, black 3rem);
}
</style>
