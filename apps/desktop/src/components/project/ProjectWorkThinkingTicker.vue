<script setup lang="ts">
import { computed } from "vue";

/**
 * Thinking as it is written, on one line: the start of the paragraph being
 * written, cut off at the end, holding still until the next paragraph
 * begins. Line breaks within a paragraph read as spaces.
 */
const props = defineProps<{ text: string }>();

const line = computed(() => {
  const paragraphs = props.text
    .split(/\n\s*\n/)
    .map((paragraph) =>
      paragraph
        .replace(/[*_`#>~]+/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter(Boolean);
  return paragraphs.at(-1) ?? "";
});
</script>

<template>
  <div
    data-slot="work-thinking-ticker"
    class="transcript-prose truncate text-sm leading-[1.75] text-muted-foreground"
    aria-hidden="true"
  >
    {{ line }}
  </div>
</template>
