<script setup lang="ts">
defineProps<{
  title: string;
  total: string;
  parts: { label: string; color: string; value: string }[];
}>();
</script>

<template>
  <div
    class="bg-popover text-popover-foreground ring-foreground/10 flex max-w-72 min-w-40 flex-col gap-1.5 rounded-xl px-2.5 py-1.5 text-xs shadow-lg ring-1"
  >
    <div class="flex justify-between gap-4 font-medium">
      <span>{{ title }}</span>
      <span class="tabular-nums">{{ total }}</span>
    </div>
    <div
      v-for="part in parts"
      :key="part.label"
      class="flex items-center gap-2"
    >
      <span
        class="size-2 shrink-0 rounded-full"
        :style="{ backgroundColor: part.color }"
      />
      <span class="text-muted-foreground min-w-0 flex-1 truncate">
        {{ part.label }}
      </span>
      <span class="tabular-nums">{{ part.value }}</span>
    </div>
  </div>
</template>
