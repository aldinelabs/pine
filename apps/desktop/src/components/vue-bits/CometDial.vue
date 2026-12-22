<script setup lang="ts">
// From Vue Bits (https://vue-bits.dev). Pine's changes, to put back after
// updating the file with the CLI: it only shows a value, so the handle, the
// dragging and the keys are gone and it is a meter instead of a slider; when
// it appears it springs from the minimum as it does to any new value; a short
// way bounces more, by `overshoot`; and the colours are the text's and `accent`.
import { animate, useMotionValue, useReducedMotion } from 'motion-v';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

const R = 80;
const K = 12;
const V_FULL = 4;
const TAU_V = 0.05;
const MAX_BOUNCE = 0.55;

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
  speed?: number;
  bounce?: number;
  /** Degrees to go past the value, as far as MAX_BOUNCE allows on a short way. */
  overshoot?: number;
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
  speed: 25,
  bounce: 0.2,
  overshoot: 0,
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

const reduce = useReducedMotion();
const litRef = ref<SVGPathElement | null>(null);
const figure = ref<HTMLSpanElement | null>(null);
const comet: (SVGPathElement | null)[] = [];

const range = computed(() => Math.max(1e-9, props.max - props.min));
const start = computed(() => 90 + (360 - props.sweep) / 2);
const end = computed(() => start.value + props.sweep);
const target = computed(() => clamp(props.value ?? props.min, props.min, props.max));

const reading = useMotionValue(props.min);
const loop = { raf: 0, last: 0, v: 0, previous: null as number | null };

function paint() {
  const r = reading.get();
  const f = clamp((r - props.min) / range.value, 0, 1);
  const s = clamp(Math.abs(loop.v) / V_FULL, 0, 1);
  const dir = Math.sign(loop.v) || 1;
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
      props.value === null ? props.unknown : clamp(r, props.min, props.max).toFixed(props.decimals);
}

function tick(now: number) {
  const dt = clamp((now - loop.last) / 1000, 0, 0.05);
  loop.last = now;
  const r = reading.get();
  const v = loop.previous === null || dt === 0 || reduce.value ? 0 : (r - loop.previous) / dt / range.value;
  loop.previous = r;
  loop.v += (v - loop.v) * (1 - Math.exp(-dt / TAU_V));
  const isMoving = reading.isAnimating() || Math.abs(loop.v) > 0.002;
  if (!isMoving) loop.v = 0;
  paint();
  loop.raf = isMoving ? requestAnimationFrame(tick) : 0;
}

/** The bounce that goes `overshoot` degrees past the target from here. */
function bounceFor(from: number) {
  const way = (Math.abs(target.value - from) / range.value) * props.sweep;
  if (!props.overshoot || way < 0.1) return props.bounce;
  const log = Math.log(Math.min(0.99, props.overshoot / way));
  const damping = -log / Math.hypot(Math.PI, log);
  return Math.max(props.bounce, Math.min(MAX_BOUNCE, 1 - damping));
}

function launch() {
  const velocity = reading.getVelocity();
  reading.stop();
  if (reduce.value) reading.jump(target.value);
  else {
    const stiffness = 200 + (clamp(props.speed, 0, 100) / 100) * 700;
    const damping = 2 * Math.sqrt(stiffness) * (1 - clamp(bounceFor(reading.get()), 0, 0.9));
    void animate(reading, target.value, { type: 'spring', stiffness, damping, mass: 1, velocity });
  }
  if (loop.raf) return;
  loop.last = performance.now();
  loop.previous = null;
  loop.raf = requestAnimationFrame(tick);
}

onMounted(() => {
  paint();
  launch();
});
watch(target, launch);
watch(
  () => [props.value === null, props.min, props.max, props.sweep, props.thickness, props.decimals, props.unknown],
  paint,
  { flush: 'post' }
);
onUnmounted(() => {
  cancelAnimationFrame(loop.raf);
  reading.stop();
});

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
