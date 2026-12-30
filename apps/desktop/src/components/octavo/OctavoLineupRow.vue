<script setup lang="ts">
import { ArrowDownIcon, ArrowUpIcon } from "@lucide/vue";
import { cn } from "@/lib/utils";

/** One side of a substitution: what comes on, or what goes off. */
defineProps<{ name: string; side: "in" | "out"; label?: string }>();
</script>

<template>
  <div
    class="flex min-h-10 items-center gap-3 rounded-xl px-2 py-1.5"
    :data-side="side"
    data-testid="octavo-lineup-row"
  >
    <span
      :class="
        cn(
          'flex size-6 shrink-0 items-center justify-center rounded-full',
          side === 'in'
            ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950'
            : 'bg-destructive/10 text-destructive dark:bg-destructive/20',
        )
      "
      aria-hidden="true"
    >
      <ArrowUpIcon v-if="side === 'in'" class="size-3.5" :stroke-width="3" />
      <ArrowDownIcon v-else class="size-3.5" :stroke-width="3" />
    </span>
    <span
      :class="
        cn(
          'min-w-0 flex-1 wrap-anywhere',
          side === 'in' ? 'font-medium' : 'text-muted-foreground',
        )
      "
    >
      {{ name }}
    </span>
    <span
      v-if="label"
      :class="
        cn(
          'shrink-0 text-xs',
          side === 'in'
            ? 'font-medium text-emerald-700 dark:text-emerald-400'
            : 'text-muted-foreground',
        )
      "
    >
      {{ label }}
    </span>
  </div>
</template>
