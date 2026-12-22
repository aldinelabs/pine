<script setup lang="ts">
// From Vue Bits (https://vue-bits.dev). Pine's changes, to put back after
// updating the file with the CLI: it only shows a value, so the handle, the
// dragging and the keys are gone and it is a meter instead of a slider; the
// comet is gone too, which blurs a ring this small; when it appears it springs
// from the minimum as it does to any new value; a short way bounces more, by
// `overshoot`; and the colours are the text's and `accent`.
import { animate, useMotionValue, useReducedMotion } from 'motion-v';
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

const R = 80;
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
  overshoot: 0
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

const range = computed(() => Math.max(1e-9, props.max - props.min));
const start = computed(() => 90 + (360 - props.sweep) / 2);
const end = computed(() => start.value + props.sweep);
const target = computed(() => clamp(props.value ?? props.min, props.min, props.max));

const reading = useMotionValue(props.min);

function paint() {
  const r = reading.get();
  const f = clamp((r - props.min) / range.value, 0, 1);
  const ang = start.value + f * props.sweep;
  litRef.value?.setAttribute('d', f > 0.0005 ? arcPath(start.value, ang) : '');
  if (figure.value)
    figure.value.textContent =
      props.value === null ? props.unknown : clamp(r, props.min, props.max).toFixed(props.decimals);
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
}

const stopPainting = reading.on('change', paint);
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
  stopPainting();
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
