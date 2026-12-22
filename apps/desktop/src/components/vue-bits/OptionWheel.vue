<script setup lang="ts" generic="T extends { id: string }">
// Copyright (c) 2025 David Haz, MIT + Commons Clause: see
// src/components/vue-bits/LICENSE.md.
// From Vue Bits (https://vue-bits.dev). Pine's changes, to put back after
// updating the file with the CLI: the position belongs to the parent
// (`v-model:position`), which also handles the scrolling and the keys, the
// options are objects drawn by a slot, and there is no sound. The options have
// no `will-change`: tilted layers of their own make Chromium draw the whole
// window itself on macOS, where repainting a part of the translucent sidebar
// then tints it on top of what was there.
import { ref, computed, watch, onMounted, onUnmounted, type CSSProperties, type ComponentPublicInstance } from 'vue';

export type Side = 'left' | 'right';

interface OptionWheelProps {
  items: readonly T[];
  /** The option in the middle; between two options while scrolling. */
  position: number;
  textColor?: string;
  activeColor?: string;
  side?: Side;
  fontSize?: number;
  spacing?: number;
  curve?: number;
  tilt?: number;
  blur?: number;
  fade?: number;
  minOpacity?: number;
  smoothing?: number;
  inset?: number;
  loop?: boolean;
  draggable?: boolean;
}

const props = withDefaults(defineProps<OptionWheelProps>(), {
  textColor: '#a6a6a6',
  activeColor: '#ffffff',
  side: 'left',
  fontSize: 3,
  spacing: 1.4,
  curve: 1,
  tilt: 6,
  blur: 2,
  fade: 0.25,
  minOpacity: 0.05,
  smoothing: 200,
  inset: 80,
  loop: false,
  draggable: true
});

const emit = defineEmits<{
  'update:position': [position: number];
  /** A drag or a click has come to rest on an option. */
  settle: [];
}>();

const rootRef = ref<HTMLDivElement | null>(null);
const itemRefs = ref<(HTMLDivElement | null)[]>([]);
const selectedIndex = ref(Math.round(props.position));
const isDragging = ref(false);

const setItemRef = (el: Element | ComponentPublicInstance | null, index: number) => {
  itemRefs.value[index] = el as HTMLDivElement | null;
};

const remPx =
  typeof window !== 'undefined' ? parseFloat(getComputedStyle(document.documentElement).fontSize) || 16 : 16;
const rowH = computed(() => Math.max(props.fontSize * props.spacing * remPx, 1));

// Mutable, non-reactive state — mirrors the React version's plain useRef
// values that don't need to trigger re-renders.
let pos = props.position;
let target = props.position;
let raf: number | null = null;
let last = 0;
let drag: { y: number; start: number; id: number } | null = null;
let dragMoved = false;
// Single rAF loop that eases the wheel position toward its target with
// frame-rate independent exponential smoothing, then lays every option out
// along the curve based on its distance from the current position.
const runFrame = (now: number) => {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  const tau = Math.max(props.smoothing, 1) / 1000;
  const k = 1 - Math.exp(-dt / tau);

  const cur = pos;
  let next = cur + (target - cur) * k;
  const settled = Math.abs(target - next) < 0.001;
  if (settled) next = target;
  pos = next;

  const els = itemRefs.value;
  const n = props.items.length;
  const mirror = props.side === 'right' ? -1 : 1;
  // Options sit on a circle whose radius keeps the arc length between two
  // neighbors equal to one row height, so tilt controls how tightly it curls.
  const tiltRad = (props.tilt * Math.PI) / 180;
  const R = tiltRad > 0.0005 ? rowH.value / tiltRad : 0;
  for (let i = 0; i < n; i++) {
    const el = els[i];
    if (!el) continue;
    let d = i - next;
    if (props.loop && n > 1) {
      d = ((d % n) + n) % n;
      if (d > n / 2) d -= n;
    }
    const dist = Math.abs(d);
    let x = 0;
    let y = d * rowH.value;
    let rot = 0;
    if (R > 0) {
      const ang = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, d * tiltRad));
      y = R * Math.sin(ang);
      x = -mirror * R * (1 - Math.cos(ang)) * props.curve;
      rot = (mirror * ang * 180) / Math.PI;
    }
    el.style.transform = `translate(${x.toFixed(2)}px, calc(${y.toFixed(2)}px - 50%)) rotate(${rot.toFixed(3)}deg)`;
    el.style.opacity = String(Math.max(props.minOpacity, 1 - dist * props.fade));
    el.style.filter = props.blur > 0 ? `blur(${(dist * props.blur).toFixed(2)}px)` : 'none';
    el.style.setProperty('--ow-p', Math.max(0, 1 - Math.min(dist, 1)).toFixed(4));
  }

  raf = settled ? null : requestAnimationFrame(runFrame);
};

const startLoop = () => {
  if (raf != null) return;
  last = performance.now();
  raf = requestAnimationFrame(runFrame);
};

const applyTarget = (value: number, snap: boolean) => {
  let v = value;
  const n = props.items.length;
  if (!props.loop) v = Math.min(Math.max(v, 0), Math.max(n - 1, 0));
  if (snap) v = Math.round(v);
  target = v;
  if (v !== props.position) emit('update:position', v);
  const idx = ((Math.round(v) % n) + n) % n;
  if (idx !== selectedIndex.value) {
    selectedIndex.value = idx;
  }
  startLoop();
};

const handlePointerDown = (e: PointerEvent) => {
  if (!props.draggable) return;
  drag = { y: e.clientY, start: target, id: e.pointerId };
  dragMoved = false;
  isDragging.value = true;
};

const handlePointerMove = (e: PointerEvent) => {
  if (!drag) return;
  const dy = e.clientY - drag.y;
  if (!dragMoved && Math.abs(dy) > 4) {
    dragMoved = true;
    // Capture only once a real drag starts, so plain clicks still reach
    // the items and navigate to them.
    rootRef.value?.setPointerCapture(drag.id);
  }
  if (dragMoved) applyTarget(drag.start - dy / rowH.value, false);
};

const handlePointerEnd = () => {
  if (!drag) return;
  drag = null;
  isDragging.value = false;
  if (dragMoved) {
    applyTarget(target, true);
    emit('settle');
  }
};

const handleItemClick = (index: number) => {
  if (dragMoved) return;
  const n = props.items.length;
  const cur = target;
  let d = index - (((cur % n) + n) % n);
  if (props.loop && n > 1) {
    if (d > n / 2) d -= n;
    else if (d < -n / 2) d += n;
  }
  applyTarget(cur + d, true);
  emit('settle');
};

const itemClass = (index: number): string =>
  `absolute top-1/2 cursor-pointer whitespace-nowrap leading-none [font-size:var(--ow-font-size)] [color:color-mix(in_srgb,var(--ow-active-color)_calc(var(--ow-p,0)*100%),var(--ow-text-color))] ${
    props.side === 'right' ? 'right-[var(--ow-inset)] origin-right' : 'left-[var(--ow-inset)] origin-left'
  } ${selectedIndex.value === index ? 'font-medium' : 'font-extralight'}`;

const rootStyle = computed<CSSProperties>(
  () =>
    (({
      '--ow-text-color': props.textColor,
      '--ow-active-color': props.activeColor,
      '--ow-font-size': `${props.fontSize}rem`,
      '--ow-inset': `${props.inset}px`,
    }))
);

// Re-lay the wheel out whenever anything affecting its geometry changes.
watch(
  () => [
    props.items,
    props.fontSize,
    props.spacing,
    props.curve,
    props.tilt,
    props.blur,
    props.fade,
    props.minOpacity,
    props.side,
    props.loop,
    props.smoothing
  ],
  () => applyTarget(target, false)
);
watch(
  () => props.position,
  position => {
    if (position !== target) applyTarget(position, false);
  }
);

onMounted(() => {
  applyTarget(target, false);
});

onUnmounted(() => {
  if (raf != null) cancelAnimationFrame(raf);
});
</script>

<template>
  <div
    ref="rootRef"
    role="listbox"
    class="relative outline-none w-full h-full overflow-hidden touch-none select-none"
    :class="isDragging ? 'cursor-grabbing' : 'cursor-grab'"
    :style="rootStyle"
    @pointerdown="handlePointerDown"
    @pointermove="handlePointerMove"
    @pointerup="handlePointerEnd"
    @pointercancel="handlePointerEnd"
  >
    <div
      v-for="(item, index) in items"
      :key="item.id"
      :ref="el => setItemRef(el, index)"
      role="option"
      :aria-selected="selectedIndex === index"
      :class="itemClass(index)"
      @click="handleItemClick(index)"
    >
      <slot :item="item" :selected="selectedIndex === index" />
    </div>
  </div>
</template>
