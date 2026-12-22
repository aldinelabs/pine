<script setup lang="ts">
// Copyright (c) 2025 David Haz, MIT + Commons Clause: see
// src/components/vue-bits/LICENSE.md.
// The effort control of Vue Bits' PromptBar (https://vue-bits.dev), taken out
// of the composer it ships in. Pine's changes: theme colours, an accent for
// Off as well as Maximum, their warnings, a round handle as high as the track,
// and one change per drag.
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { PineThinkingLevel } from "@/shared/models";

const props = defineProps<{
  levels: readonly PineThinkingLevel[];
  value: PineThinkingLevel | undefined;
}>();
const emit = defineEmits<{ change: [level: PineThinkingLevel] }>();

const { t } = useI18n();

/** Distance of the first and last stop from the track's ends, in pixels. */
const EDGE = 11;

const dragging = ref(false);
/** The level under the pointer, or one picked that `value` has yet to follow. */
const picked = ref<PineThinkingLevel>();
const level = computed(() => {
  const current = picked.value ?? props.value;
  return current && props.levels.includes(current) ? current : props.levels[0];
});
const index = computed(() =>
  level.value ? props.levels.indexOf(level.value) : 0,
);
const warning = computed(() =>
  level.value === "max" || level.value === "off"
    ? t(`models.thinkingLevelWarnings.${level.value}`)
    : undefined,
);

watch(
  () => props.value,
  (value) => {
    if (!dragging.value && value === picked.value) picked.value = undefined;
  },
);
watch(
  () => props.levels.join(),
  () => {
    dragging.value = false;
    picked.value = undefined;
  },
);

function levelAt(position: number): PineThinkingLevel | undefined {
  return props.levels[Math.max(0, Math.min(props.levels.length - 1, position))];
}

function commit(next: PineThinkingLevel | undefined): void {
  if (!next || next === (picked.value ?? props.value)) return;
  picked.value = next;
  emit("change", next);
}

function followPointer(event: PointerEvent): void {
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const share =
    (event.clientX - box.left - EDGE) / Math.max(1, box.width - 2 * EDGE);
  picked.value = levelAt(Math.round(share * (props.levels.length - 1)));
}

/** The level a drag started from, to tell whether it changed anything. */
let dragStart: PineThinkingLevel | undefined;

function startDrag(event: PointerEvent): void {
  if (event.button !== 0) return;
  const track = event.currentTarget as HTMLElement;
  track.setPointerCapture?.(event.pointerId);
  track.focus({ preventScroll: true });
  dragStart = level.value;
  dragging.value = true;
  followPointer(event);
}

function moveDrag(event: PointerEvent): void {
  if (dragging.value) followPointer(event);
}

function endDrag(): void {
  if (!dragging.value) return;
  dragging.value = false;
  const next = picked.value;
  if (next && next !== dragStart) emit("change", next);
  else if (next === props.value) picked.value = undefined;
}

function cancelDrag(): void {
  if (!dragging.value) return;
  dragging.value = false;
  picked.value = dragStart === props.value ? undefined : dragStart;
}

function onKeydown(event: KeyboardEvent): void {
  let next: number;
  if (event.key === "ArrowRight" || event.key === "ArrowUp")
    next = index.value + 1;
  else if (event.key === "ArrowLeft" || event.key === "ArrowDown")
    next = index.value - 1;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = props.levels.length - 1;
  else return;
  event.preventDefault();
  // A menu around the slider would take these keys to move between its items.
  event.stopPropagation();
  if (!dragging.value) commit(levelAt(next));
}

const stopAt = (position: number) =>
  `calc(${EDGE}px + (100% - ${EDGE * 2}px) * ${position / Math.max(1, props.levels.length - 1)})`;
/** Up to the far side of the handle, which is as round as the track's ends. */
const fill = computed(() => `calc(${stopAt(index.value)} + ${EDGE}px)`);
</script>

<template>
  <div
    v-if="level"
    class="thinking-level px-3 pt-2.5 pb-3"
    :data-accent="warning ? level : undefined"
  >
    <div
      class="text-muted-foreground grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 text-xs"
      aria-hidden="true"
    >
      <span>{{ t("models.reasoningFaster") }}</span>
      <span
        data-slot="thinking-level-name"
        class="thinking-level-name text-base"
      >
        {{ t(`models.thinkingLevels.${level}`) }}
      </span>
      <span class="text-end">{{ t("models.reasoningSmarter") }}</span>
    </div>
    <div
      class="thinking-level-track"
      role="slider"
      tabindex="0"
      :aria-label="t('models.reasoning')"
      aria-valuemin="0"
      :aria-valuemax="levels.length - 1"
      :aria-valuenow="index"
      :aria-valuetext="t(`models.thinkingLevels.${level}`)"
      :aria-description="warning"
      @pointerdown="startDrag"
      @pointermove="moveDrag"
      @pointerup="endDrag"
      @pointercancel="cancelDrag"
      @keydown="onKeydown"
    >
      <span class="thinking-level-fill" :style="{ width: fill }" />
      <i
        v-for="(stop, position) in levels"
        :key="stop"
        class="thinking-level-dot"
        :style="{ left: stopAt(position) }"
      />
      <Tooltip :disabled="!warning">
        <TooltipTrigger as-child>
          <span class="thinking-level-thumb" :style="{ left: stopAt(index) }" />
        </TooltipTrigger>
        <TooltipContent
          v-if="warning"
          data-slot="reasoning-effort-tooltip"
          side="top"
          align="center"
          :side-offset="8"
          class="max-w-80 whitespace-normal"
        >
          {{ warning }}
        </TooltipContent>
      </Tooltip>
    </div>
  </div>
</template>

<style scoped>
.thinking-level {
  --thinking-level-ink: var(--foreground);
  --thinking-level-fill: color-mix(
    in oklab,
    var(--foreground) 18%,
    transparent
  );
}

.thinking-level[data-accent="max"] {
  --thinking-level-ink: var(--thinking-max);
}

.thinking-level[data-accent="off"] {
  --thinking-level-ink: var(--destructive);
}

.thinking-level[data-accent] {
  --thinking-level-fill: color-mix(
    in oklab,
    var(--thinking-level-ink) 35%,
    transparent
  );
}

.thinking-level-name {
  color: var(--thinking-level-ink);
  font-weight: 500;
  transition: color 300ms ease;
}

.thinking-level-track {
  position: relative;
  height: 22px;
  margin-top: 8px;
  border-radius: 11px;
  background: color-mix(in oklab, var(--foreground) 8%, transparent);
  cursor: pointer;
  outline: none;
  touch-action: none;
  user-select: none;
}

.thinking-level-track:focus-visible {
  box-shadow: 0 0 0 2px var(--ring);
}

.thinking-level-fill {
  position: absolute;
  inset-block: 0;
  left: 0;
  border-radius: 11px;
  background: var(--thinking-level-fill);
  transition:
    width 220ms cubic-bezier(0.23, 1, 0.32, 1),
    background-color 300ms ease;
}

.thinking-level-dot {
  position: absolute;
  top: 50%;
  width: 4px;
  height: 4px;
  margin: -2px 0 0 -2px;
  border-radius: 50%;
  background: color-mix(in oklab, var(--foreground) 30%, transparent);
}

.thinking-level-thumb {
  position: absolute;
  top: 0;
  width: 22px;
  height: 22px;
  margin-left: -11px;
  border-radius: 50%;
  background: var(--thinking-level-ink);
  box-shadow: 0 2px 6px rgb(0 0 0 / 0.25);
  transition:
    left 220ms cubic-bezier(0.23, 1, 0.32, 1),
    background-color 300ms ease;
}

@media (prefers-reduced-motion: reduce) {
  .thinking-level-fill,
  .thinking-level-thumb {
    transition: background-color 300ms ease;
  }
}
</style>
