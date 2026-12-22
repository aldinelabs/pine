<script setup lang="ts">
// Copyright (c) 2025 David Haz, MIT + Commons Clause: see
// src/components/vue-bits/LICENSE.md.
// From Vue Bits (https://vue-bits.dev). Pine's changes, to put back after
// updating the file with the CLI: the icon is Lucide's, the colours are the
// theme's and the slots share the width they are given. The input holds the
// code, so a screen reader reads it, and `status` never clears it: the parent
// does, with the error. The number of slots stays as it is first given.
import { CheckIcon } from '@lucide/vue';
import { useElementSize } from '@vueuse/core';
import { animate, motion, motionValue, useMotionValue, useReducedMotion, useTransform, type MotionValue } from 'motion-v';
import { computed, ref, watch } from 'vue';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const GAP = 8;
const HEIGHT = 48;
const RADIUS = 12;
const RISE = 8;

export type CodeSlotsStatus = 'idle' | 'error' | 'success';

const props = withDefaults(
  defineProps<{
    /** The digits entered so far. */
    modelValue: string;
    length?: number;
    status?: CodeSlotsStatus;
    /** Keeps the focus but takes no input, such as while the code is checked. */
    readonly?: boolean;
    id?: string;
    /** Milliseconds between two slots that change together. */
    cascade?: number;
    /** Seconds a digit takes to land. */
    settle?: number;
    bounce?: number;
  }>(),
  { length: 6, status: 'idle', readonly: false, id: undefined, cascade: 20, settle: 0.3, bounce: 0.2 }
);
const emit = defineEmits<{ 'update:modelValue': [code: string]; complete: [code: string] }>();

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const digitsOf = (raw: string) => raw.replace(/\D/g, '');
const toSlots = (raw: string) => {
  const digits = digitsOf(raw);
  return Array.from({ length: props.length }, (_, i) => digits[i] ?? '');
};
const firstEmptyOf = (list: string[]) => {
  const i = list.indexOf('');
  return i === -1 ? list.length - 1 : i;
};

const slots = ref(toSlots(props.modelValue));
/** What each slot draws; an emptied one keeps its digit while it leaves. */
const drawn = ref([...slots.value]);
const active = ref(firstEmptyOf(slots.value));
const isFocused = ref(false);
const input = ref<HTMLInputElement | null>(null);
const code = computed(() => slots.value.join(''));
const isLocked = computed(() => props.readonly || props.status === 'success');
const showsCaret = computed(() => isFocused.value && !isLocked.value && !slots.value[active.value]);

const reduce = useReducedMotion();
const row = ref<HTMLElement | null>(null);
const { width } = useElementSize(row);
const pitch = computed(() => (width.value + GAP) / props.length);

/** How far each slot is filled, and its digit sunk below the check mark. */
const fills = slots.value.map(digit => motionValue(digit ? 1 : 0));
const drops = slots.value.map(() => motionValue(props.status === 'success' ? 1 : 0));
const activeMv = useMotionValue(active.value);
const openMv = useMotionValue(props.status === 'success' ? 1 : 0);
const checkMv = useMotionValue(props.status === 'success' ? 1 : 0);

const slotStyles = fills.map((fill, i) => {
  const both = [fill, drops[i]] as MotionValue<number>[];
  return {
    fill: { transform: useTransform(fill, (t: number) => `scale(${Math.max(t, 0)})`) },
    digit: {
      transform: useTransform(
        both,
        ([t, d]: number[]) => `translateY(${(1 - t) * RISE + Math.max(d, 0) * HEIGHT * 0.5}px)`
      ),
      opacity: useTransform(both, ([t, d]: number[]) => clamp01(t) * (1 - clamp01(d / 0.6)))
    }
  };
});

/** Slots the caret rides across while they fill or empty. */
const glide = new Set<number>();
const targets: number[] = slots.value.map(digit => (digit ? 1 : 0));

function drive(i: number, to: number, delay = 0) {
  targets[i] = to;
  if (reduce.value) fills[i].jump(to);
  else void animate(fills[i], to, { type: 'spring', duration: props.settle, bounce: props.bounce, delay: delay / 1000 });
}

function moveActive(next: number, crossed: number[] = []) {
  if (!crossed.length) glide.clear();
  crossed.forEach(i => glide.add(i));
  activeMv.jump(next);
  active.value = next;
}

const caretTransform = useTransform(() => {
  const at = activeMv.get();
  let x = at;
  fills.forEach((fill, i) => {
    const height = clamp01(fill.get());
    if (!glide.has(i)) return;
    if (height === targets[i]) glide.delete(i);
    else x += i < at ? height - 1 : height;
  });
  return `translateX(${Math.min(Math.max(x, 0), props.length - 1) * pitch.value}px)`;
});
const washClip = useTransform(openMv, (o: number) => `inset(0 ${(1 - clamp01(o)) * 50}% round ${RADIUS}px)`);
const checkTransform = useTransform(
  checkMv,
  (c: number) => `translateY(${(1 - c) * 8}px) scale(${0.85 + 0.15 * Math.max(c, 0)})`
);
const checkOpacity = useTransform(checkMv, clamp01);

watch(
  () => props.status === 'success',
  done => {
    const to = done ? 1 : 0;
    if (reduce.value || !done) {
      [openMv, checkMv, ...drops].forEach(value => value.jump(to));
      return;
    }
    void animate(openMv, 1, { duration: 0.3, ease: EASE_OUT });
    drops.forEach((drop, i) => {
      void animate(drop, 1, { type: 'spring', duration: 0.3, bounce: 0, delay: 0.06 + i * 0.03 });
    });
    void animate(checkMv, 1, { type: 'spring', duration: 0.35, bounce: props.bounce, delay: 0.28 });
  }
);

/** Digits land from the left, the `typed` ones again, and leave from the right. */
function show(next: string[], to: number, typed: number[] = []) {
  const changed = next.flatMap((digit, i) => (digit === slots.value[i] && !typed.includes(i) ? [] : [i]));
  const landing = changed.filter(i => next[i]);
  const leaving = changed.filter(i => !next[i]).reverse();
  landing.forEach((i, k) => {
    if (fills[i].get() > 0) fills[i].jump(0);
    drive(i, 1, k * props.cascade);
  });
  leaving.forEach((i, k) => drive(i, 0, k * props.cascade));
  slots.value = next;
  drawn.value = next.map((digit, i) => digit || drawn.value[i]);
  moveActive(to, changed);
}

function commit(next: string[], to: number, typed?: number[]) {
  const wasFull = slots.value.every(Boolean);
  show(next, to, typed);
  emit('update:modelValue', code.value);
  if (!wasFull && next.every(Boolean)) emit('complete', code.value);
}

watch(
  () => props.modelValue,
  value => {
    if (value === code.value) return;
    const next = toSlots(value);
    show(next, firstEmptyOf(next));
  }
);

function insert(raw: string, from = active.value) {
  const digits = [...digitsOf(raw)].slice(0, props.length - from);
  if (!digits.length) return;
  const next = [...slots.value];
  digits.forEach((digit, i) => (next[from + i] = digit));
  commit(
    next,
    Math.min(from + digits.length, props.length - 1),
    digits.map((_, i) => from + i)
  );
}

function clear(i: number) {
  if (slots.value[i])
    commit(
      slots.value.map((digit, j) => (j === i ? '' : digit)),
      i
    );
  else moveActive(i);
}

function onKeydown(event: KeyboardEvent) {
  if (isLocked.value || event.metaKey || event.ctrlKey || event.altKey) return;
  const end = props.length - 1;
  switch (event.key) {
    case 'Backspace':
      clear(slots.value[active.value] ? active.value : Math.max(active.value - 1, 0));
      break;
    case 'Delete':
      clear(active.value);
      break;
    case 'ArrowLeft':
      moveActive(Math.max(active.value - 1, 0));
      break;
    case 'ArrowRight':
      moveActive(Math.min(active.value + 1, end));
      break;
    case 'Home':
      moveActive(0);
      break;
    case 'End':
      moveActive(end);
      break;
    default:
      return;
  }
  event.preventDefault();
}

function onPaste(event: ClipboardEvent) {
  event.preventDefault();
  if (isLocked.value) return;
  const text = event.clipboardData?.getData('text') ?? '';
  // A whole code goes in from the start, wherever the caret is.
  insert(text, digitsOf(text).length >= props.length ? 0 : active.value);
}

function onInput(event: Event) {
  const field = event.target as HTMLInputElement;
  const { data } = event as InputEvent;
  const { value } = field;
  if (!isLocked.value) {
    if (data) insert(data);
    else {
      // Filled in by the system, or cut by a shortcut.
      const next = toSlots(value);
      commit(next, firstEmptyOf(next));
    }
  }
  field.value = code.value;
}

function onMousedown(event: MouseEvent) {
  event.preventDefault();
  input.value?.focus();
  if (isLocked.value) return;
  const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const i = Math.floor(((event.clientX - box.left) / box.width) * props.length);
  moveActive(Math.max(0, Math.min(i, firstEmptyOf(slots.value))));
}

defineExpose({ focus: () => input.value?.focus() });
defineOptions({ inheritAttrs: false });
</script>

<template>
  <div
    ref="row"
    data-slot="code-slots"
    :data-status="status"
    class="code-slots relative flex w-full cursor-text touch-manipulation gap-2 select-none"
    @mousedown="onMousedown"
  >
    <input
      :id="id"
      ref="input"
      v-bind="$attrs"
      class="absolute inset-0 z-10 m-0 cursor-[inherit] border-0 bg-transparent p-0 text-base opacity-0 outline-none"
      type="text"
      inputmode="numeric"
      autocomplete="one-time-code"
      :value="code"
      :readonly="isLocked"
      :aria-invalid="status === 'error' || undefined"
      @keydown="onKeydown"
      @paste="onPaste"
      @input="onInput"
      @focus="isFocused = true"
      @blur="isFocused = false"
    />
    <span
      v-for="(digit, i) in slots"
      :key="i"
      class="code-slot relative h-12 min-w-0 flex-1 overflow-hidden rounded-xl"
      :data-active="isFocused && !isLocked && i === active ? '' : undefined"
      :data-filled="digit ? '' : undefined"
      aria-hidden="true"
    >
      <motion.span class="code-slot-fill absolute inset-0 rounded-[inherit]" :style="slotStyles[i].fill" />
      <motion.span
        class="absolute inset-0 grid place-items-center text-2xl leading-none font-semibold text-primary-foreground tabular-nums"
        :style="slotStyles[i].digit"
      >
        {{ drawn[i] }}
      </motion.span>
    </span>
    <motion.span
      class="pointer-events-none absolute inset-0 grid place-items-center bg-primary text-primary-foreground"
      aria-hidden="true"
      :style="{ clipPath: washClip }"
    >
      <motion.span :style="{ transform: checkTransform, opacity: checkOpacity }">
        <CheckIcon class="size-7" />
      </motion.span>
    </motion.span>
    <motion.span
      v-show="showsCaret"
      class="pointer-events-none absolute top-1/4 h-1/2 w-[1.5px]"
      aria-hidden="true"
      :style="{ left: `${(pitch - GAP) / 2 - 0.75}px`, transform: caretTransform }"
    >
      <span :key="active" class="code-slot-caret block size-full bg-foreground" />
    </motion.span>
  </div>
</template>

<style scoped>
.code-slot {
  background-color: var(--muted);
  transition:
    background-color 200ms ease,
    box-shadow 200ms ease;
}
.code-slot[data-active] {
  box-shadow: 0 0 0 2px color-mix(in oklab, var(--ring) 50%, transparent);
}
[data-status='error'] .code-slot {
  background-color: color-mix(in oklab, var(--destructive) 18%, var(--muted));
}
.code-slot-fill {
  background-color: var(--primary);
  transition: background-color 200ms ease;
}
[data-status='error'] .code-slot-fill {
  background-color: var(--destructive);
}
.code-slot-caret {
  animation: code-slots-blink 1s linear infinite;
}
@keyframes code-slots-blink {
  0%,
  49.9% {
    opacity: 1;
  }
  50%,
  100% {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .code-slot-caret {
    animation: none;
  }
}
</style>
