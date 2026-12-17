<script setup lang="ts">
import type { ToolIcon } from "./toolKinds";

/** The icons of a run of tool calls, as `toolIcons` lists them. */
defineProps<{ icons: readonly ToolIcon[] }>();
</script>

<template>
  <span class="flex shrink-0 items-center gap-1" data-tool-icons>
    <component
      :is="icon.component"
      v-for="icon in icons"
      :key="icon.key"
      class="size-4"
      :class="icon.denied && 'text-warning'"
      aria-hidden="true"
    />
  </span>
</template>
