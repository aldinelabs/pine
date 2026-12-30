<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { cn } from "@/lib/utils";

/** One line of the diff: what was there before, or what is there now. */
defineProps<{
  type: "removed" | "added";
  text: string;
  tag?: string;
  notes?: string[];
}>();
const { t } = useI18n();
</script>

<template>
  <li
    :class="
      cn(
        'flex items-baseline gap-3 px-3 py-2',
        type === 'added' ? 'bg-emerald-500/10' : 'bg-red-500/10',
      )
    "
    :data-type="type"
  >
    <span
      :class="
        cn(
          'w-2.5 shrink-0 text-center',
          type === 'added'
            ? 'text-emerald-700 dark:text-emerald-300'
            : 'text-red-700 dark:text-red-300',
        )
      "
      aria-hidden="true"
      >{{ type === "added" ? "+" : "−" }}</span
    >
    <div class="min-w-0 flex-1">
      <p
        :class="
          cn(
            'wrap-anywhere',
            type === 'added'
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-red-700 dark:text-red-300',
          )
        "
      >
        <span class="sr-only">{{ t(`octavoLineup.${type}`) }}</span>
        {{ text }}
      </p>
      <p
        v-for="note in notes"
        :key="note"
        class="text-pretty"
        data-testid="octavo-lineup-note"
      >
        {{ note }}
      </p>
    </div>
    <span v-if="tag" class="shrink-0 text-xs text-muted-foreground">
      {{ tag }}
    </span>
  </li>
</template>
