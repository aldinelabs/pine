<script setup lang="ts">
import { computed } from "vue";

/**
 * A finished thinking paragraph on one line, cut off at the end. Line
 * breaks within it read as spaces.
 */
const props = defineProps<{ text: string }>();

const line = computed(() =>
  props.text
    .replace(/[*_`#>~]+/g, "")
    .replace(/\s+/g, " ")
    .trim(),
);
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
