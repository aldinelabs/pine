<script setup lang="ts" generic="T extends string">
// From Vue Bits' BranchedMenu (https://vue-bits.dev). Pine's changes: the
// chosen entry comes from outside, branches do not fold, an entry without
// a branch is marked like the others, icons are components only, and focus
// is visible.
import {
  computed,
  onBeforeUnmount,
  onMounted,
  useId,
  useTemplateRef,
  watch,
  type Component,
} from "vue";

export interface BranchedMenuEntry<Value extends string = string> {
  value: Value;
  label: string;
  icon?: Component;
}

/** A heading over its entries, or an entry of its own. */
export type BranchedMenuItem<Value extends string = string> =
  | { id: string; label: string; children: BranchedMenuEntry<Value>[] }
  | BranchedMenuEntry<Value>;

const props = withDefaults(
  defineProps<{
    items: BranchedMenuItem<T>[];
    /** The chosen entry; none while a phone shows only the list. */
    active?: T;
    rowHeight?: number;
  }>(),
  { active: undefined, rowHeight: 34 },
);
const emit = defineEmits<{ select: [value: T] }>();

/** Space above and below a branch's rows. */
const PAD = 4;
const MARK = 16;
const INDENT = 26;
const TRUNK = 5;
const RADIUS = 8;
const END = INDENT - 6;

const uid = useId();
const root = useTemplateRef<HTMLElement>("root");
const marker = useTemplateRef<HTMLElement>("marker");

const keyOf = (item: BranchedMenuItem<T>) =>
  "children" in item ? item.id : item.value;
const activeItem = computed(() =>
  props.items.find((item) =>
    "children" in item
      ? item.children.some(({ value }) => value === props.active)
      : item.value === props.active,
  ),
);

/** Puts the marker beside the heading of the chosen entry. */
function placeMarker(glide: boolean): void {
  const mark = marker.value;
  if (!mark) return;
  const key = activeItem.value && keyOf(activeItem.value);
  const head = [
    ...(root.value?.querySelectorAll<HTMLElement>("[data-head]") ?? []),
  ].find((element) => element.dataset.head === key);
  if (!glide) mark.style.transition = "none";
  if (head)
    mark.style.top = `${head.offsetTop + (head.offsetHeight - MARK) / 2}px`;
  mark.toggleAttribute("data-on", head !== undefined);
  if (!glide) {
    void mark.offsetHeight;
    mark.style.transition = "";
  }
}

let resizeObserver: ResizeObserver | undefined;
onMounted(() => {
  placeMarker(false);
  // Wrapped or resized rows move the headings.
  resizeObserver = new ResizeObserver(() => placeMarker(false));
  if (root.value) resizeObserver.observe(root.value);
});
onBeforeUnmount(() => resizeObserver?.disconnect());
watch(
  () => [activeItem.value && keyOf(activeItem.value), props.items],
  () => placeMarker(true),
  { flush: "post" },
);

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
    :style="{ '--branched-menu-row': `${rowHeight}px` }"
  >
    <span ref="marker" class="branched-menu-marker" aria-hidden="true" />
    <template v-for="item in items" :key="keyOf(item)">
      <div
        v-if="'children' in item"
        class="branched-menu-section"
        role="group"
        :aria-labelledby="`${uid}-${item.id}`"
      >
        <div
          :id="`${uid}-${item.id}`"
          class="branched-menu-head"
          :data-head="item.id"
        >
          <span class="truncate">{{ item.label }}</span>
        </div>
        <div
          class="branched-menu-branch"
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
                strokeDashoffset: entry.value === active ? 0 : reachLength(row),
              }"
            />
          </svg>
          <button
            v-for="entry in item.children"
            :key="entry.value"
            type="button"
            data-slot="branched-menu-entry"
            class="branched-menu-entry"
            :aria-current="entry.value === active ? 'true' : undefined"
            :title="entry.label"
            @click="emit('select', entry.value)"
          >
            <component
              :is="entry.icon"
              v-if="entry.icon"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            <span class="truncate">{{ entry.label }}</span>
          </button>
        </div>
      </div>
      <button
        v-else
        type="button"
        data-slot="branched-menu-entry"
        class="branched-menu-head"
        :data-head="item.value"
        :aria-current="item.value === active ? 'true' : undefined"
        @click="emit('select', item.value)"
      >
        <span class="truncate">{{ item.label }}</span>
      </button>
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

.branched-menu-section {
  display: flex;
  flex-direction: column;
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
  min-height: var(--branched-menu-row);
  font-weight: 500;
}

.branched-menu-entry {
  width: 100%;
  height: var(--branched-menu-row);
  gap: 6px;
  padding-inline: 26px 4px;
}

div.branched-menu-head,
button.branched-menu-head:hover,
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
