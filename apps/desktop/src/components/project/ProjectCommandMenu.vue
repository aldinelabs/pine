<script setup lang="ts">
import type { Component } from "vue";
import { computed, useTemplateRef } from "vue";
import { useI18n } from "vue-i18n";
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import { useShortcutHints } from "@/composables/useShortcutHints";
import ProjectCommandMenuHighlight from "./ProjectCommandMenuHighlight.vue";

export interface CommandMenuItem {
  value: string;
  label: string;
  description?: string;
  icon?: Component;
  /** Colors the icon and the label, as the approval modes are. */
  colorClass?: string;
  /** Other names it answers to, set apart at the end of the row. */
  aliases?: string;
  /** Set in the interface's code font, as command names are. */
  mono?: boolean;
  checked?: boolean;
  disabled?: boolean;
}

export interface CommandMenuGroup {
  id: string;
  heading?: string;
  items: readonly CommandMenuItem[];
}

/**
 * The list over the composer for slash commands and their options. Focus
 * stays in the composer, which hands its keys to `navigate` and `choose`.
 */
const props = defineProps<{
  listId: string;
  groups: readonly CommandMenuGroup[];
  /** The value highlighted first, in place of the first item. */
  start?: string;
  /** Tab fills in the highlighted name; its hint shows only then. */
  completes?: boolean;
  /** Shown when no item is left. */
  emptyText: string;
}>();
const emit = defineEmits<{
  select: [value: string];
  /** The highlighted option's element id, for the composer's combobox. */
  highlight: [id: string | undefined];
}>();
const { t } = useI18n();
const showShortcutHints = useShortcutHints();
const highlight = useTemplateRef("highlight");

const items = computed(() => props.groups.flatMap((group) => group.items));
/** Changes when the list does, so the highlight starts over. */
const signature = computed(() =>
  props.groups
    .flatMap((group) =>
      // A row that moves to another group is a new element.
      group.items.map((item) => `${group.id}:${item.value}:${item.disabled}`),
    )
    .join("\n"),
);

function select(event: Event, item: CommandMenuItem): void {
  // The list keeps no selection of its own.
  event.preventDefault();
  if (!item.disabled) emit("select", item.value);
}

defineExpose({
  navigate: (event: KeyboardEvent) => highlight.value?.navigate(event),
  /** The highlighted item's value. */
  highlighted: () => highlight.value?.value(),
});
</script>

<template>
  <!-- A press leaves the caret in the composer. -->
  <Command
    data-slot="command-menu"
    class="h-auto"
    :model-value="props.start ?? ''"
    loop
    @mousedown.prevent
  >
    <ProjectCommandMenuHighlight
      ref="highlight"
      :list-id="props.listId"
      :signature="signature"
      @highlight="emit('highlight', $event)"
    />
    <CommandList
      :id="props.listId"
      class="contain-scroll scroll-fade-y max-h-[min(20rem,calc(var(--reka-popover-content-available-height,100vh)-3.5rem))]"
      :aria-label="t('project.composer.commands.label')"
    >
      <CommandGroup
        v-for="group in props.groups"
        :key="group.id"
        :heading="group.heading"
        class="**:data-[slot=command-group-heading]:px-2 **:data-[slot=command-group-heading]:py-1.5 **:data-[slot=command-group-heading]:text-xs **:data-[slot=command-group-heading]:font-medium **:data-[slot=command-group-heading]:text-muted-foreground"
      >
        <CommandItem
          v-for="item in group.items"
          :key="`${item.value}:${item.disabled}`"
          :value="item.value"
          :disabled="item.disabled"
          :data-value="item.value"
          :data-checked="item.checked || undefined"
          class="data-disabled:opacity-50"
          @select="select($event, item)"
        >
          <component
            :is="item.icon"
            v-if="item.icon"
            :class="item.colorClass"
          />
          <span
            class="shrink-0 truncate"
            :class="[
              item.colorClass,
              item.mono ? 'w-[14ch] font-mono text-[0.8125rem]' : 'max-w-[60%]',
            ]"
            >{{ item.label }}</span
          >
          <span
            v-if="item.description"
            class="min-w-0 truncate text-muted-foreground"
            >{{ item.description }}</span
          >
          <!-- In a narrow list these give way before the description does. -->
          <CommandShortcut
            v-if="item.aliases"
            data-slot="command-shortcut"
            class="min-w-0 shrink-[99999] truncate font-mono tracking-normal opacity-70"
            >{{ item.aliases }}</CommandShortcut
          >
        </CommandItem>
      </CommandGroup>
      <p
        v-if="items.length === 0"
        class="py-3 text-center text-sm text-muted-foreground"
      >
        {{ props.emptyText }}
      </p>
    </CommandList>
    <p
      v-if="showShortcutHints"
      class="flex items-center gap-3 border-t px-3 pt-1.5 pb-1 text-xs text-muted-foreground"
    >
      <span class="flex items-center gap-1">
        <Kbd>↵</Kbd>{{ t("project.composer.commands.run") }}
      </span>
      <span v-if="props.completes" class="flex items-center gap-1">
        <Kbd>Tab</Kbd>{{ t("project.composer.commands.complete") }}
      </span>
      <span class="flex items-center gap-1">
        <Kbd>Esc</Kbd>{{ t("project.composer.skipProjectHint") }}
      </span>
    </p>
  </Command>
</template>
