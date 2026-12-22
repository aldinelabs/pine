<script setup lang="ts">
// Copyright (c) 2025 David Haz, MIT + Commons Clause: see
// src/components/vue-bits/LICENSE.md.
// From Vue Bits' VoicePill (https://vue-bits.dev), as the inside of the
// composer's action button: the button keeps its place and the pill opens
// leftwards out of it. Pine's changes: it shows the dictation it is given
// instead of opening the microphone, samples by time instead of by frame,
// takes the button's colours and turns red while it records.
import { ArrowLeftIcon, MicIcon } from "@lucide/vue";
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Spinner } from "@/components/ui/spinner";

const props = defineProps<{
  open: boolean;
  /** Open but not hearing yet, or closed and writing the last words. */
  waiting: boolean;
  /** The voice's loudness, 0–1. */
  level: number;
  /** How far a held press has slid left, in px; null when it has not. */
  slide: number | null;
  cancelDistance: number;
}>();
const { t } = useI18n();

const ATTACK_MS = 40;
const RELEASE_MS = 240;
/** Each bar covers this long; the drawing is in CSS px. */
const BAR_MS = 66;
const BAR_WIDTH = 2;
const BAR_STEP = 3;
const BAR_FLOOR = 0.1;

const canvas = ref<HTMLCanvasElement | null>(null);
const seconds = ref(0);
let frame = 0;
let startedAt = 0;
let last = 0;
let envelope = 0;
let peak = 0;
let bars: number[] = [];
let drawn = 0;

function draw(now: number): void {
  const element = canvas.value;
  const context = element?.getContext("2d");
  if (!element || !context) return;
  const ratio = window.devicePixelRatio || 1;
  const width = Math.max(1, Math.round(element.clientWidth * ratio));
  const height = Math.max(1, Math.round(element.clientHeight * ratio));
  if (element.width !== width || element.height !== height) {
    element.width = width;
    element.height = height;
  }
  const barWidth = BAR_WIDTH * ratio;
  const step = BAR_STEP * ratio;
  const shift = (((now - startedAt) % BAR_MS) / BAR_MS) * step;
  context.clearRect(0, 0, width, height);
  context.fillStyle = getComputedStyle(element).color;
  for (let index = 0; index < bars.length; index += 1) {
    const value = bars[bars.length - 1 - index];
    const x = width - (index + 1) * step - shift;
    if (x + barWidth < 0) break;
    const barHeight = Math.max(
      barWidth,
      (BAR_FLOOR + (1 - BAR_FLOOR) * value) * height,
    );
    // The oldest bars fade out at the pill's far end.
    const edge = Math.min(1, Math.max(0, (x + barWidth / 2) / (width * 0.55)));
    context.globalAlpha = (0.35 + 0.65 * value) * edge * edge * (3 - 2 * edge);
    context.beginPath();
    context.roundRect(
      x,
      (height - barHeight) / 2,
      barWidth,
      barHeight,
      barWidth / 2,
    );
    context.fill();
  }
}

function tick(now: number): void {
  const elapsed = Math.min(50, Math.max(0, now - last));
  last = now;
  const target = props.level;
  const tau = target > envelope ? ATTACK_MS : RELEASE_MS;
  envelope += (target - envelope) * (1 - Math.exp(-elapsed / tau));
  peak = Math.max(peak, envelope);
  const due = Math.floor((now - startedAt) / BAR_MS);
  if (due > drawn) {
    drawn = due;
    bars.push(peak);
    peak = 0;
    if (bars.length > 80) bars.shift();
  }
  seconds.value = Math.max(0, Math.floor((now - startedAt) / 1000));
  draw(now);
  frame = requestAnimationFrame(tick);
}

function begin(): void {
  if (frame) return;
  startedAt = last = performance.now();
  envelope = peak = drawn = 0;
  bars = [];
  seconds.value = 0;
  frame = requestAnimationFrame(tick);
}

/** The last picture stays while the pill closes over it. */
function finish(): void {
  cancelAnimationFrame(frame);
  frame = 0;
}

const isListening = () => props.open && !props.waiting;
onMounted(() => isListening() && begin());
watch(isListening, (listening) => (listening ? begin() : finish()));
watch(
  () => props.open,
  (open) => {
    if (open && props.waiting) {
      seconds.value = 0;
      canvas.value?.getContext("2d")?.reset();
    }
  },
  { flush: "post" },
);
onBeforeUnmount(finish);

const clock = (total: number) =>
  `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
</script>

<template>
  <span
    data-slot="composer-voice-pill"
    class="composer-voice-pill"
    :data-open="open || undefined"
    :data-recording="(open && !waiting) || undefined"
    :data-sliding="slide !== null || undefined"
    :style="{
      '--voice-pill-slide': `${-Math.min(slide ?? 0, cancelDistance)}px`,
      '--voice-pill-cancel': Math.min(1, (slide ?? 0) / cancelDistance),
    }"
    aria-hidden="true"
  >
    <!-- The bar slides out of the button inside a fixed window, and its
         contents slide back against it, so they stay in place while its edge
         uncovers them. Only transforms move, which play on when the window
         is busy, as it often is when dictation starts or ends. -->
    <span class="composer-voice-pill-window">
      <span class="composer-voice-pill-surface">
        <span class="composer-voice-pill-content">
          <canvas ref="canvas" class="composer-voice-pill-wave" />
          <span class="composer-voice-pill-clock">{{ clock(seconds) }}</span>
          <span class="composer-voice-pill-cancel">
            <ArrowLeftIcon class="size-3" />
            {{ t("common.cancel") }}
          </span>
        </span>
      </span>
    </span>
    <span class="composer-voice-pill-icon">
      <Spinner v-if="waiting" />
      <template v-else>
        <span class="composer-voice-pill-rest">
          <slot><MicIcon /></slot>
        </span>
        <span class="composer-voice-pill-stop" />
      </template>
    </span>
  </span>
</template>

<style scoped>
/* Drawn over the action button. What is beside the button leaves room for
   the open pill: `--voice-pill-extra` comes from the composer. */
.composer-voice-pill {
  --voice-pill-clock: 2.25rem;
  --voice-pill-button: var(--session-composer-action-size);

  /* Over the button's border too. */
  position: absolute;
  inset: -1px;
  display: grid;
  place-items: center;
  font-size: 0.8125rem;
  font-weight: 500;
  line-height: 1;
  transition: color 200ms ease;
}

.composer-voice-pill[data-recording] {
  color: white;
}

.composer-voice-pill-window {
  position: absolute;
  inset: 0 0 0 calc(-1 * var(--voice-pill-extra));
  overflow: hidden;
  border-radius: 9999px;
  /* Closed, it lies over what is beside the button. */
  pointer-events: none;
}

.composer-voice-pill-surface,
.composer-voice-pill-content {
  position: absolute;
  inset: 0;
  transition:
    transform 500ms var(--ease-out-expo),
    background-color 200ms ease;
  will-change: transform;
}

.composer-voice-pill-surface {
  overflow: hidden;
  border-radius: 9999px;
  background: var(--primary);
  pointer-events: auto;
  transform: translateX(var(--voice-pill-extra));
}

.composer-voice-pill-content {
  display: flex;
  align-items: center;
  transform: translateX(calc(-1 * var(--voice-pill-extra)));
}

.composer-voice-pill[data-open] .composer-voice-pill-surface,
.composer-voice-pill[data-open] .composer-voice-pill-content {
  transform: none;
}

/* Dark themes have a lighter red, too light under white. */
.composer-voice-pill[data-recording] .composer-voice-pill-surface {
  background: var(--destructive);
}

:global(
  .dark .composer-voice-pill[data-recording] .composer-voice-pill-surface
) {
  background: color-mix(in oklab, var(--destructive) 80%, black);
}

/* Dictating while the agent works puts the pill in Stop's place already
   open; it still opens out of the button. */
@starting-style {
  .composer-voice-pill[data-open] .composer-voice-pill-surface {
    transform: translateX(var(--voice-pill-extra));
  }

  .composer-voice-pill[data-open] .composer-voice-pill-content {
    transform: translateX(calc(-1 * var(--voice-pill-extra)));
  }

  .composer-voice-pill[data-open] .composer-voice-pill-wave,
  .composer-voice-pill[data-open] .composer-voice-pill-clock {
    opacity: 0;
  }
}

button:hover
  > .composer-voice-pill:not([data-open])
  .composer-voice-pill-surface {
  background: color-mix(in oklab, var(--primary) 80%, transparent);
}

.composer-voice-pill-wave,
.composer-voice-pill-clock {
  position: absolute;
  right: var(--voice-pill-button);
  opacity: 0;
  filter: blur(2px);
  pointer-events: none;
  transform: translateX(var(--voice-pill-slide));
  transition:
    opacity 200ms ease,
    filter 200ms ease,
    transform 500ms var(--ease-out-expo);
}

.composer-voice-pill-wave {
  top: 18%;
  right: calc(var(--voice-pill-button) + var(--voice-pill-clock));
  width: calc(var(--voice-pill-extra) - var(--voice-pill-clock) - 0.5rem);
  height: 64%;
}

.composer-voice-pill-clock {
  width: var(--voice-pill-clock);
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.composer-voice-pill[data-open] .composer-voice-pill-wave,
.composer-voice-pill[data-open] .composer-voice-pill-clock {
  opacity: calc(1 - 2 * var(--voice-pill-cancel));
  filter: none;
}

.composer-voice-pill-cancel {
  position: absolute;
  inset-block: 0;
  right: var(--voice-pill-button);
  display: flex;
  width: var(--voice-pill-extra);
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  opacity: calc(2 * var(--voice-pill-cancel) - 1);
  pointer-events: none;
}

.composer-voice-pill-icon {
  position: relative;
  display: grid;
  place-items: center;
}

/* A held press moves them itself. */
.composer-voice-pill[data-sliding]
  :is(.composer-voice-pill-wave, .composer-voice-pill-clock) {
  transition-property: opacity, filter;
}

.composer-voice-pill-icon > * {
  grid-area: 1 / 1;
}

.composer-voice-pill-rest,
.composer-voice-pill-stop {
  transition:
    opacity 200ms ease,
    filter 200ms ease,
    transform 500ms var(--ease-out-expo);
}

.composer-voice-pill-stop {
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 22%;
  background: currentColor;
}

.composer-voice-pill:not([data-open]) .composer-voice-pill-stop {
  opacity: 0;
  filter: blur(2px);
  transform: scale(0.6);
}

.composer-voice-pill[data-open] .composer-voice-pill-rest {
  opacity: 0;
  filter: blur(2px);
  transform: scale(0.7);
}

@media (prefers-reduced-motion: reduce) {
  .composer-voice-pill * {
    transition-property: opacity;
  }
}
</style>
