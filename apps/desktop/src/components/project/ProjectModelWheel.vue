<script setup lang="ts">
import { onClickOutside, useRafFn } from "@vueuse/core";
import { computed, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import ProviderIcon from "@/components/models/ProviderIcon.vue";
import OptionWheel from "@/components/vue-bits/OptionWheel.vue";
import { useModelWheel } from "@/composables/useModelWheel";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { pineModelKey } from "@/stores/models";

const props = defineProps<{ active: boolean; sessionId?: string }>();

const { t } = useI18n();

const EFFORT_FONT_SIZE = 16;
/** Between the model's name and the widest effort. */
const GAP = 28;
/** The widest effort in this language, with the gap before it. */
const effortWidth = computed(() => {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return 120;
  context.font = `500 ${EFFORT_FONT_SIZE}px ${getComputedStyle(document.body).fontFamily}`;
  const widths = levels.value.map(
    (level) => context.measureText(t(`models.thinkingLevels.${level}`)).width,
  );
  return Math.ceil(Math.max(32, ...widths)) + GAP;
});
const {
  isOpen,
  models,
  modelPosition,
  levels,
  effortPosition,
  reveal,
  scroll,
  commit,
  hold,
  close,
} = useModelWheel(
  () => props.sessionId,
  () => effortWidth.value,
);

defineExpose({ scroll });

const modelItems = computed(() =>
  models.value.map((model) => ({ id: pineModelKey(model), model })),
);
const levelItems = computed(() => levels.value.map((id) => ({ id })));

const panel = useTemplateRef<HTMLElement>("panel");
onClickOutside(panel, () => {
  if (isOpen.value) close();
});
watch(
  () => props.active,
  (active) => {
    if (!active && isOpen.value) close();
  },
);

const instant = prefersReducedMotion();
/** `reveal`, close behind the finger and smooth between a mouse's notches. */
const shown = ref(0);
const { pause, resume } = useRafFn(
  ({ delta }) => {
    const rest = reveal.value - shown.value;
    if (instant || Math.abs(rest) < 0.002) {
      shown.value = reveal.value;
      pause();
    } else shown.value += rest * (1 - Math.exp(-Math.min(delta, 50) / 60));
  },
  { immediate: false },
);
watch(reveal, () => resume());
watch(isOpen, (open) => {
  if (open) shown.value = reveal.value;
});

/** Pixels from the edge to the options, and the radius they turn on. */
const INSET = 40;
const RADIUS = 216;
const REM = 16;
/** Both wheels turn around one centre, beyond the edge. */
function ring(outward: number, fontSize: number, row: number) {
  const radius = RADIUS + outward;
  return {
    inset: INSET + outward,
    fontSize: fontSize / REM,
    spacing: row / fontSize,
    tilt: ((row / radius) * 180) / Math.PI,
  };
}
/** How far the model wheel has made way. */
const outward = computed(() => shown.value * effortWidth.value);
const modelRing = computed(() => ring(outward.value, 20, 36));
const effortRing = computed(() =>
  ring(outward.value - effortWidth.value, EFFORT_FONT_SIZE, 30),
);
/** How far beyond the options' edge the backdrop stays solid, and reaches. */
const BACKDROP_SOLID = 40;
const BACKDROP_REACH = 560;
/** Eased at both ends, so that no edge shows. */
const BACKDROP_STOPS = Array.from({ length: 11 }, (_, index) => {
  const share = index / 10;
  return { share, opacity: 1 - share * share * (3 - 2 * share) };
});
/** Keeps what lies behind from showing through, in the wheels' own shape. */
const backdrop = computed(() => {
  const start = RADIUS + outward.value + BACKDROP_SOLID;
  const stops = BACKDROP_STOPS.map(
    ({ share, opacity }) =>
      `color-mix(in oklab, var(--background) ${(opacity * 100).toFixed(1)}%, transparent) ${start + share * (BACKDROP_REACH - BACKDROP_SOLID)}px`,
  );
  return `radial-gradient(circle at calc(100% + ${RADIUS - INSET}px) 50%, ${stops.join(", ")})`;
});
/** The wheels' own width; the backdrop beyond it lets the pointer through. */
const wheelWidth = computed(() => `${352 + outward.value}px`);
const smoothing = instant ? 1 : 90;
</script>

<template>
  <Transition name="model-wheel">
    <div
      v-if="isOpen"
      ref="panel"
      data-slot="model-wheel"
      aria-hidden="true"
      class="model-wheel pointer-events-none absolute inset-y-0 right-0 z-10 max-w-full overflow-hidden"
      :style="{ width: `${INSET + BACKDROP_REACH + outward}px` }"
      @wheel="scroll"
      @pointerenter="hold(true)"
      @pointerleave="hold(false)"
    >
      <div class="absolute inset-0" :style="{ background: backdrop }" />
      <OptionWheel
        v-slot="{ item }"
        v-model:position="modelPosition"
        data-slot="model-wheel-models"
        class="pointer-events-auto absolute! inset-y-0 right-0 left-auto! max-w-full"
        :style="{ width: wheelWidth }"
        side="right"
        text-color="var(--muted-foreground)"
        active-color="var(--foreground)"
        v-bind="modelRing"
        :items="modelItems"
        :blur="0.6"
        :fade="0.22 + shown * 0.16"
        :min-opacity="0"
        :smoothing="smoothing"
        @settle="commit(false)"
      >
        <span class="flex items-center gap-2">
          <span class="max-w-64 truncate py-1">{{ item.model.name }}</span>
          <ProviderIcon
            mono
            class="size-4 shrink-0"
            :provider-id="item.model.providerId"
            :provider-name="item.model.providerName"
          />
        </span>
      </OptionWheel>
      <OptionWheel
        v-if="shown > 0"
        v-slot="{ item, selected }"
        v-model:position="effortPosition"
        data-slot="model-wheel-efforts"
        class="pointer-events-auto absolute! inset-y-0 right-0 left-auto!"
        :style="{
          width: `${effortWidth + INSET}px`,
          opacity: shown,
        }"
        side="right"
        text-color="var(--muted-foreground)"
        active-color="var(--foreground)"
        v-bind="effortRing"
        :items="levelItems"
        :blur="0.6"
        :fade="0.25"
        :min-opacity="0"
        :smoothing="smoothing"
        @settle="commit(true)"
      >
        <span
          :class="{
            'text-thinking-max': selected && item.id === 'max',
            'text-destructive': selected && item.id === 'off',
          }"
        >
          {{ t(`models.thinkingLevels.${item.id}`) }}
        </span>
      </OptionWheel>
    </div>
  </Transition>
</template>

<style scoped>
.model-wheel-enter-active,
.model-wheel-leave-active {
  transition:
    opacity 240ms var(--ease-out-expo),
    transform 240ms var(--ease-out-expo);
}

.model-wheel-enter-from,
.model-wheel-leave-to {
  opacity: 0;
  transform: translateX(2rem);
}

@media (prefers-reduced-motion: reduce) {
  .model-wheel-enter-active,
  .model-wheel-leave-active {
    transition: none;
  }
}
</style>
