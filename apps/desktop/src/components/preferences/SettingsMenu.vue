<script setup lang="ts" generic="T extends string">
import { onMounted, useId, useTemplateRef, watch, type Component } from "vue";
import {
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar";
// SidebarMenuButton itself needs a SidebarProvider, for tooltips not used here.
import SidebarMenuButtonChild from "@/components/ui/sidebar/SidebarMenuButtonChild.vue";
import { prefersReducedMotion } from "@/lib/animateScroll";

export interface SettingsMenuItem<Value extends string = string> {
  value: Value;
  label: string;
  icon?: Component;
  /** Its groups, always listed below it. */
  children?: { value: string; label: string }[];
}

const props = defineProps<{
  items: SettingsMenuItem<T>[];
  /** The chosen item; none while a phone shows only the list. */
  active?: T;
  /** The chosen group of that item. */
  activeChild?: string;
  /** Taller rows, for fingers. */
  isTouch?: boolean;
}>();
const emit = defineEmits<{ select: [value: T, child?: string] }>();

const uid = useId();
const root = useTemplateRef<HTMLElement>("root");

/** Room kept around what is chosen, past the fade at the list's ends. */
const MARGIN = 40;
function keepInView(glide: boolean): void {
  const chosen = [
    ...(root.value?.querySelectorAll<HTMLElement>("[aria-current]") ?? []),
  ].at(-1);
  const viewport = root.value?.closest<HTMLElement>(
    "[data-slot=scroll-area-viewport]",
  );
  if (!chosen || !viewport) return;
  const row = chosen.getBoundingClientRect();
  const view = viewport.getBoundingClientRect();
  const by =
    Math.min(0, row.top - view.top - MARGIN) ||
    Math.max(0, row.bottom - view.bottom + MARGIN);
  if (by)
    viewport.scrollBy?.({
      top: by,
      behavior: glide && !prefersReducedMotion() ? "smooth" : "instant",
    });
}

defineExpose({ keepInView });
onMounted(() => keepInView(false));
watch(
  () => [props.active, props.activeChild, props.items],
  () => keepInView(true),
  { flush: "post" },
);

const isChosen = (item: SettingsMenuItem<T>, child: string) =>
  item.value === props.active && child === props.activeChild;
/** Only the innermost chosen row is filled. */
const isFilled = (item: SettingsMenuItem<T>) =>
  item.value === props.active &&
  !item.children?.some(({ value }) => value === props.activeChild);
</script>

<template>
  <div ref="root">
    <SidebarMenu>
      <SidebarMenuItem v-for="item in items" :key="item.value">
        <SidebarMenuButtonChild
          :id="`${uid}-${item.value}`"
          type="button"
          data-testid="settings-menu-item"
          :class="{ 'h-11': isTouch, 'font-medium': item.value === active }"
          :is-active="isFilled(item)"
          :aria-current="item.value === active ? 'true' : undefined"
          @click="emit('select', item.value)"
        >
          <component :is="item.icon" v-if="item.icon" aria-hidden="true" />
          <span>{{ item.label }}</span>
        </SidebarMenuButtonChild>
        <SidebarMenuSub
          v-if="item.children?.length"
          class="mr-0 pr-0"
          :aria-labelledby="`${uid}-${item.value}`"
        >
          <SidebarMenuSubItem v-for="entry in item.children" :key="entry.value">
            <SidebarMenuSubButton
              as="button"
              type="button"
              data-testid="settings-menu-entry"
              class="w-full text-start"
              :is-active="isChosen(item, entry.value)"
              :aria-current="
                isChosen(item, entry.value) ? 'location' : undefined
              "
              :title="entry.label"
              @click="emit('select', item.value, entry.value)"
            >
              <span>{{ entry.label }}</span>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        </SidebarMenuSub>
      </SidebarMenuItem>
    </SidebarMenu>
  </div>
</template>
