<script setup lang="ts">
// From Vue Bits (https://vue-bits.dev). Pine's changes, to put back after
// updating the file with the CLI: it only shows a value, so the handle, the
// dragging and the keys are gone and it is a meter instead of a slider; it
// runs up from the minimum when it appears; a short run of fixed
// length replaces motion-v's spring, whose last stretch drags; and the colours are the text's and `accent`.
import { usePreferredReducedMotion } from '@vueuse/core';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

const R = 80;
const K = 12;
const V_FULL = 2;
const TAU_V = 0.03;

interface CometDialProps {
  /** Unknown when null: the ring stays empty around `unknown`. */
  value: number | null;
  min?: number;
  max?: number;
  decimals?: number;
  unit?: string;
  unknown?: string;
  label: string;
  accent?: string;
  size?: number;
  sweep?: number;
  thickness?: number;
  /** Milliseconds to reach a new value. */
  duration?: number;
  cometReach?: number;
  cometWidth?: number;
}

const props = withDefaults(defineProps<CometDialProps>(), {
  min: 0,
  max: 100,
  decimals: 0,
  unit: '%',
  unknown: '–',
  accent: 'currentColor',
  size: 250,
  sweep: 320,
  thickness: 5,
  duration: 280,
  cometReach: 180,
  cometWidth: 12
});

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pointAt = (deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [100 + Math.cos(a) * R, 100 + Math.sin(a) * R];
};
const arcPath = (a0: number, a1: number) => {
  const [x0, y0] = pointAt(a0);
  const [x1, y1] = pointAt(a1);
  return `M ${x0.toFixed(3)} ${y0.toFixed(3)} A ${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(3)} ${y1.toFixed(3)}`;
};

const motion = usePreferredReducedMotion();
const litRef = ref<SVGPathElement | null>(null);
const figure = ref<HTMLSpanElement | null>(null);
const comet: (SVGPathElement | null)[] = [];

const range = computed(() => Math.max(1e-9, props.max - props.min));
const start = computed(() => 90 + (360 - props.sweep) / 2);
const end = computed(() => start.value + props.sweep);
const target = computed(() => clamp(props.value ?? props.min, props.min, props.max));

/** The reading on its way, and the smoothed speed the comet shows. */
let reading = props.min;
let from = props.min;
let startedAt = 0;
let shownVelocity = 0;
let raf = 0;
let last = 0;

function paint() {
  const f = clamp((reading - props.min) / range.value, 0, 1);
  const s = clamp(Math.abs(shownVelocity) / V_FULL, 0, 1);
  const dir = Math.sign(shownVelocity) || 1;
  const ang = start.value + f * props.sweep;
  litRef.value?.setAttribute('d', f > 0.0005 ? arcPath(start.value, ang) : '');
  const seg = (props.cometReach * s) / K;
  for (let j = 0; j < K; j++) {
    const el = comet[j];
    if (!el) continue;
    const a0 = clamp(dir > 0 ? ang - (j + 1) * seg : ang + j * seg, start.value, end.value);
    const a1 = clamp(dir > 0 ? ang - j * seg : ang + (j + 1) * seg, start.value, end.value);
    if (seg < 0.01 || a1 - a0 < 0.01) {
      el.style.opacity = '0';
      continue;
    }
    const w = 1 - j / K;
    el.setAttribute('d', arcPath(a0, a1));
    el.setAttribute('stroke-width', (props.thickness + props.cometWidth * w * s).toFixed(2));
    el.style.opacity = (w * s).toFixed(3);
  }
  if (figure.value)
    figure.value.textContent =
      props.value === null ? props.unknown : clamp(reading, props.min, props.max).toFixed(props.decimals);
}

function tick(now: number) {
  const dt = Math.max(0, now - last) / 1000;
  last = now;
  const left = 1 - clamp((now - startedAt) / props.duration, 0, 1);
  const before = reading;
  reading = target.value + (from - target.value) * left * left;
  const velocity = dt > 0 ? (reading - before) / dt / range.value : 0;
  shownVelocity += (velocity - shownVelocity) * (1 - Math.exp(-dt / TAU_V));
  if (left > 0 || Math.abs(shownVelocity) > 0.02) raf = requestAnimationFrame(tick);
  else settle();
  paint();
}

function settle() {
  cancelAnimationFrame(raf);
  raf = 0;
  reading = target.value;
  shownVelocity = 0;
}

function run() {
  if (motion.value === 'reduce') {
    settle();
    paint();
    return;
  }
  from = reading;
  startedAt = performance.now();
  if (raf) return;
  last = startedAt;
  raf = requestAnimationFrame(tick);
}

onMounted(() => {
  paint();
  run();
});
watch(target, run);
watch(
  () => [props.value === null, props.min, props.max, props.sweep, props.thickness, props.decimals, props.unknown],
  paint,
  { flush: 'post' }
);
onUnmounted(() => cancelAnimationFrame(raf));

const rootStyle = computed(
  () =>
    ({
      '--cd-accent': props.accent,
      '--cd-size': `${props.size}px`,
      '--cd-figure': `${Math.round(props.size * 0.18)}px`
    })
);
</script>

<template>
  <div
    data-slot="comet-dial"
    class="relative [width:var(--cd-size)] [height:var(--cd-size)]"
    :style="rootStyle"
    role="meter"
    :aria-label="label"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuenow="value === null ? undefined : target"
    :aria-valuetext="value === null ? unknown : `${target.toFixed(decimals)}${unit}`"
  >
    <svg class="block size-full" viewBox="0 0 200 200" aria-hidden="true">
      <path
        class="fill-none stroke-current opacity-15 [stroke-linecap:round]"
        :d="arcPath(start, end)"
        :stroke-width="thickness"
      />
      <path
        ref="litRef"
        class="fill-none [stroke-linecap:round] [stroke:var(--cd-accent)]"
        :stroke-width="thickness"
      />
      <g class="[&_path]:fill-none [&_path]:[stroke-linecap:round] [&_path]:[stroke:var(--cd-accent)]">
        <path v-for="j in K" :key="j" :ref="el => (comet[j - 1] = el as SVGPathElement)" style="opacity: 0" />
      </g>
    </svg>
    <div class="pointer-events-none absolute inset-0 grid place-items-center" aria-hidden="true">
      <span
        class="inline-flex items-baseline gap-[0.06em] font-semibold tabular-nums leading-none [font-size:var(--cd-figure)]"
      >
        <span ref="figure" />
        <span v-if="unit && value !== null" class="text-[0.6em] opacity-60">{{ unit }}</span>
      </span>
    </div>
  </div>
</template>
