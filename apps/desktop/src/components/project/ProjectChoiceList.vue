<script setup lang="ts">
import type { HTMLAttributes } from "vue";
import { CheckIcon } from "@lucide/vue";
import { useI18n } from "vue-i18n";
import { cn } from "@/lib/utils";
import type { PineChoice } from "@/shared/choices";

/**
 * What the user chose in an interface block, as chips above the bubble of
 * the message that sent it, like the quotes of a message.
 */
const props = defineProps<{
  choices: readonly PineChoice[];
  class?: HTMLAttributes["class"];
}>();

const { t } = useI18n();
</script>

<template>
  <div
    data-slot="choice-list"
    role="list"
    :aria-label="t('project.choices.listLabel')"
    :class="cn('flex flex-wrap justify-end gap-1.5', props.class)"
  >
    <div
      v-for="(choice, index) in choices"
      :key="index"
      data-slot="choice"
      role="listitem"
      class="flex min-h-7 min-w-0 max-w-full items-start gap-2 rounded-2xl bg-muted/60 px-2.5 py-1.5 text-xs"
      :title="choice.label ? `${choice.label}: ${choice.text}` : choice.text"
    >
      <CheckIcon
        class="mt-px size-3.5 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
      <!-- A longer answer the user typed keeps its first lines. -->
      <span class="line-clamp-3 min-w-0 wrap-anywhere whitespace-pre-wrap"
        ><span v-if="choice.label" class="text-muted-foreground"
          >{{ choice.label }}{{ " " }}</span
        >{{ choice.text }}</span
      >
    </div>
  </div>
</template>
