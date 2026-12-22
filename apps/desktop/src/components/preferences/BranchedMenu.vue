<script setup lang="ts" generic="T extends string">
// Copyright (c) 2025 David Haz, MIT + Commons Clause: see
// src/components/vue-bits/LICENSE.md.
// From Vue Bits' BranchedMenu (https://vue-bits.dev). Pine's changes: the
// chosen item and entry come from outside, branches do not fold, a heading
// is an item to choose, icons are components beside the headings, focus is
// visible, and the menu scrolls to keep what is chosen in view.
import {
  onBeforeUnmount,
  onMounted,
  useId,
  useTemplateRef,
  watch,
  type Component,
} from "vue";
import { prefersReducedMotion } from "@/lib/animateScroll";

export interface BranchedMenuItem<Value extends string = string> {
  value: Value;
  label: string;
  icon?: Component;
  /** What branches off it. */
  children?: { value: string; label: string }[];
}

const props = withDefaults(
  defineProps<{
    items: BranchedMenuItem<T>[];
    /** The chosen item; none while a phone shows only the list. */
    active?: T;
    /** The chosen entry of its branch. */
    activeChild?: string;
    headHeight?: number;
    rowHeight?: number;
  }>(),
  { active: undefined, activeChild: undefined, headHeight: 34, rowHeight: 28 },
);
const emit = defineEmits<{ select: [value: T, child?: string] }>();

/** Space above and below a branch's rows. */
const PAD = 4;
const MARK = 16;
/** Under the middle of the heading's icon; entries line up with its label. */
const TRUNK = 8;
const INDENT = 24;
const RADIUS = 8;
const END = INDENT - 4;

const uid = useId();
const root = useTemplateRef<HTMLElement>("root");
const marker = useTemplateRef<HTMLElement>("marker");

/** Puts the marker beside the chosen item. */
function placeMarker(glide: boolean): void {
  const mark = marker.value;
  if (!mark) return;
  const head = root.value?.querySelector<HTMLElement>(
    ".branched-menu-head[aria-current]",
  );
  if (!glide) mark.style.transition = "none";
  if (head)
    mark.style.top = `${head.offsetTop + (head.offsetHeight - MARK) / 2}px`;
  mark.toggleAttribute("data-on", Boolean(head));
  if (!glide) {
    void mark.offsetHeight;
    mark.style.transition = "";
  }
}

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

let resizeObserver: ResizeObserver | undefined;
onMounted(() => {
  placeMarker(false);
  keepInView(false);
  // Resized rows move the headings.
  resizeObserver = new ResizeObserver(() => placeMarker(false));
  if (root.value) resizeObserver.observe(root.value);
});
onBeforeUnmount(() => resizeObserver?.disconnect());
watch(
  () => [props.active, props.activeChild, props.items],
  () => {
    placeMarker(true);
    keepInView(true);
  },
  { flush: "post" },
);

const isChosen = (item: BranchedMenuItem<T>, child: string) =>
  item.value === props.active && child === props.activeChild;
const rowY = (row: number) => PAD + row * props.rowHeight + props.rowHeight / 2;
const turn = (row: number) =>
  `A ${RADIUS} ${RADIUS} 0 0 0 ${TRUNK + RADIUS} ${rowY(row)} H ${END}`;
const trunkPath = (rows: number) => `M ${TRUNK} 0 V ${rowY(rows - 1) - RADIUS}`;
const branchPath = (row: number) =>
  `M ${TRUNK} ${rowY(row) - RADIUS} ${turn(row)}`;
const reachPath = (row: number) =>
  `M ${TRUNK} 0 V ${rowY(row) - RADIUS} ${turn(row)}`;
const reachLength = (row: number) =>
  rowY(row) - RADIUS + (Math.PI * RADIUS) / 2 + (END - TRUNK - RADIUS);
const branchHeight = (rows: number) => PAD * 2 + rows * props.rowHeight;
</script>

<template>
  <div
    ref="root"
    class="branched-menu"
    :style="{
      '--branched-menu-head': `${headHeight}px`,
      '--branched-menu-row': `${rowHeight}px`,
    }"
  >
    <span ref="marker" class="branched-menu-marker" aria-hidden="true" />
    <template v-for="item in items" :key="item.value">
      <button
        :id="`${uid}-${item.value}`"
        type="button"
        data-slot="branched-menu-item"
        class="branched-menu-head"
        :aria-current="item.value === active ? 'true' : undefined"
        @click="emit('select', item.value)"
      >
        <component
          :is="item.icon"
          v-if="item.icon"
          class="size-4 shrink-0"
          aria-hidden="true"
        />
        <span class="truncate">{{ item.label }}</span>
      </button>
      <div
        v-if="item.children?.length"
        class="branched-menu-branch"
        role="group"
        :aria-labelledby="`${uid}-${item.value}`"
        :style="{ height: `${branchHeight(item.children.length)}px` }"
      >
        <svg
          class="branched-menu-lines"
          :width="INDENT"
          :height="branchHeight(item.children.length)"
          aria-hidden="true"
        >
          <path :d="trunkPath(item.children.length)" />
          <path
            v-for="(entry, row) in item.children"
            :key="entry.value"
            :d="branchPath(row)"
          />
          <path
            v-for="(entry, row) in item.children"
            :key="`reach-${entry.value}`"
            class="branched-menu-reach"
            :d="reachPath(row)"
            :style="{
              strokeDasharray: reachLength(row),
              strokeDashoffset: isChosen(item, entry.value)
                ? 0
                : reachLength(row),
            }"
          />
        </svg>
        <button
          v-for="entry in item.children"
          :key="entry.value"
          type="button"
          data-slot="branched-menu-entry"
          class="branched-menu-entry"
          :aria-current="isChosen(item, entry.value) ? 'location' : undefined"
          :title="entry.label"
          @click="emit('select', item.value, entry.value)"
        >
          <span class="truncate">{{ entry.label }}</span>
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.branched-menu {
  --branched-menu-line: color-mix(in oklab, var(--foreground) 16%, transparent);

  position: relative;
  display: flex;
  flex-direction: column;
  padding-left: 10px;
  color: var(--foreground);
  font-size: 0.875rem;
  line-height: 1.2;
}

.branched-menu::before {
  position: absolute;
  inset-block: 8px 0;
  left: 0;
  width: 2px;
  border-radius: 1px;
  background: linear-gradient(
    to bottom,
    var(--branched-menu-line) 55%,
    transparent
  );
  content: "";
}

.branched-menu-marker {
  position: absolute;
  left: 0;
  z-index: 1;
  width: 2px;
  height: 16px;
  border-radius: 1px;
  background: var(--foreground);
  opacity: 0;
  transition:
    top 220ms cubic-bezier(0.23, 1, 0.32, 1),
    opacity 150ms ease;
}

.branched-menu-marker[data-on] {
  opacity: 1;
}

.branched-menu-head,
.branched-menu-entry {
  display: flex;
  min-width: 0;
  align-items: center;
  border-radius: 8px;
  color: var(--muted-foreground);
  text-align: start;
  outline: none;
  transition: color 200ms ease;
}

.branched-menu-head {
  min-height: var(--branched-menu-head);
  gap: 8px;
  font-weight: 500;
}

.branched-menu-entry {
  width: 100%;
  height: var(--branched-menu-row);
  padding-inline: 24px 4px;
}

.branched-menu-head:hover,
.branched-menu-entry:hover,
.branched-menu-head[aria-current],
.branched-menu-entry[aria-current] {
  color: var(--foreground);
}

.branched-menu-head:focus-visible,
.branched-menu-entry:focus-visible {
  box-shadow: inset 0 0 0 2px var(--ring);
}

.branched-menu-branch {
  position: relative;
  /* The headings set the menu's width; a longer entry is cut off. */
  contain: inline-size;
  padding-block: 4px;
}

.branched-menu-lines {
  position: absolute;
  inset: 0 auto auto 0;
  overflow: visible;
  pointer-events: none;
}

.branched-menu-lines path {
  fill: none;
  stroke: var(--branched-menu-line);
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.5;
}

.branched-menu-lines .branched-menu-reach {
  stroke: var(--foreground);
  transition: stroke-dashoffset 400ms cubic-bezier(0.23, 1, 0.32, 1);
}

@media (prefers-reduced-motion: reduce) {
  .branched-menu-marker,
  .branched-menu-lines .branched-menu-reach {
    transition: none;
  }
}
</style>
