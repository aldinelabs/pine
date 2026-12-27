<script setup lang="ts">
import { onClickOutside, useRafFn } from "@vueuse/core";
import { computed, ref, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import ProviderIcon from "@/components/models/ProviderIcon.vue";
import OptionWheel from "@/components/vue-bits/OptionWheel.vue";
import {
  approvalModeColorClasses,
  useApprovalModes,
} from "@/composables/useApprovalModes";
import { useSessionWheels } from "@/composables/useSessionWheels";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { scaledPx } from "@/lib/fontScale";
import type { PineApprovalMode } from "@/shared/agent";
import { pineModelKey } from "@/stores/models";

const props = defineProps<{
  /** Off while the controls the wheels are for are out of reach. */
  active: boolean;
  approvalMode: PineApprovalMode;
  assistant?: boolean;
  /**
   * Pixels taken from the conversation's bottom by hints, which the wheels
   * reach across: they stay where they are as one comes or goes.
   */
  below: number;
  sessionId?: string;
}>();
const emit = defineEmits<{ selectApproval: [mode: PineApprovalMode] }>();

const { t } = useI18n();

const EFFORT_FONT_SIZE = 16;
/** Between the model's name and the widest effort. */
const GAP = 28;
/** The widest effort in this language, with the gap before it. */
const effortWidth = computed(() => {
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return 120;
  context.font = `500 ${scaledPx(EFFORT_FONT_SIZE)}px ${getComputedStyle(document.body).fontFamily}`;
  const widths = levels.value.map(
    (level) => context.measureText(t(`models.thinkingLevels.${level}`)).width,
  );
  return Math.ceil(Math.max(scaledPx(32), ...widths)) + scaledPx(GAP);
});
const approvalModes = useApprovalModes(() => props.assistant);
const {
  panel,
  approvalPosition,
  models,
  modelPosition,
  levels,
  effortPosition,
  reveal,
  scroll,
  scrollOpen,
  scrollContent,
  commit,
  hold,
  close,
} = useSessionWheels({
  sessionId: () => props.sessionId,
  effortWidth: () => effortWidth.value,
  isEnabled: () => props.active,
  approvalModes: () => approvalModes.value.map((option) => option.value),
  approvalMode: () => props.approvalMode,
  selectApproval: (mode) => emit("selectApproval", mode),
});

defineExpose({ scroll, scrollOpen, scrollContent });

const approvalItems = computed(() =>
  approvalModes.value.map((option) => ({ id: option.value, option })),
);
const modelItems = computed(() =>
  models.value.map((model) => ({ id: pineModelKey(model), model })),
);
const levelItems = computed(() => levels.value.map((id) => ({ id })));

const approvalPanel = useTemplateRef<HTMLElement>("approvalPanel");
const modelPanel = useTemplateRef<HTMLElement>("modelPanel");
onClickOutside(approvalPanel, () => {
  if (panel.value === "approval") close();
});
onClickOutside(modelPanel, () => {
  if (panel.value === "model") close();
});
watch(
  () => props.active,
  (active) => {
    if (!active && panel.value) close();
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
watch(panel, (open) => {
  if (open === "model") shown.value = reveal.value;
});

/**
 * Pixels from the edge to the options, and the radius they turn on. These and
 * the lengths below are for the default font size.
 */
const INSET = 40;
const RADIUS = 216;
const REM = 16;
/** Both wheels turn around one centre, beyond the edge. */
function ring(outward: number, fontSize: number, row: number) {
  const radius = scaledPx(RADIUS) + outward;
  return {
    inset: scaledPx(INSET) + outward,
    fontSize: fontSize / REM,
    spacing: row / fontSize,
    tilt: ((scaledPx(row) / radius) * 180) / Math.PI,
  };
}
/** How far the model wheel has made way. */
const outward = computed(() => shown.value * effortWidth.value);
const approvalRing = computed(() => ring(0, 20, 40));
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
function backdrop(side: "left" | "right", outward: number): string {
  const start = scaledPx(RADIUS + BACKDROP_SOLID) + outward;
  const stops = BACKDROP_STOPS.map(
    ({ share, opacity }) =>
      `color-mix(in oklab, var(--background) ${(opacity * 100).toFixed(1)}%, transparent) ${start + share * scaledPx(BACKDROP_REACH - BACKDROP_SOLID)}px`,
  );
  return `radial-gradient(circle at ${side === "left" ? `${scaledPx(INSET - RADIUS)}px` : `calc(100% + ${scaledPx(RADIUS - INSET)}px)`} 50%, ${stops.join(", ")})`;
}
const WHEEL_WIDTH = 352;
/** The wheels' own width; the backdrop beyond it lets the pointer through. */
const wheelWidth = computed(() => `${scaledPx(WHEEL_WIDTH) + outward.value}px`);
const smoothing = instant ? 1 : 90;
</script>

<template>
  <!-- Clipped, since a wheel slides in from beyond the edge: at the left that is
       the sidebar, which can be translucent. -->
  <div
    class="pointer-events-none absolute inset-0 z-10 overflow-clip"
    :style="{ bottom: `${-below}px` }"
  >
    <Transition name="session-wheel">
      <div
        v-if="panel === 'approval'"
        ref="approvalPanel"
        data-slot="approval-wheel"
        aria-hidden="true"
        class="session-wheel session-wheel--left pointer-events-none absolute inset-y-0 left-0 max-w-full overflow-hidden"
        :style="{ width: `${scaledPx(INSET + BACKDROP_REACH)}px` }"
        @pointerenter="hold(true)"
        @pointerleave="hold(false)"
      >
        <div
          class="absolute inset-0"
          :style="{ background: backdrop('left', 0) }"
        />
        <OptionWheel
          v-slot="{ item, selected }"
          v-model:position="approvalPosition"
          class="pointer-events-auto absolute! inset-y-0 left-0 max-w-full"
          :style="{ width: `${scaledPx(WHEEL_WIDTH)}px` }"
          side="left"
          text-color="var(--muted-foreground)"
          active-color="var(--foreground)"
          v-bind="approvalRing"
          :items="approvalItems"
          :blur="0.6"
          :fade="0.22"
          :min-opacity="0"
          :smoothing="smoothing"
          @settle="commit()"
        >
          <span
            class="flex items-center gap-2"
            :class="selected && approvalModeColorClasses[item.option.value]"
          >
            <component :is="item.option.icon" class="size-4 shrink-0" />
            <span class="max-w-64 truncate py-1">{{ item.option.label }}</span>
          </span>
        </OptionWheel>
      </div>
    </Transition>
    <Transition name="session-wheel">
      <div
        v-if="panel === 'model'"
        ref="modelPanel"
        data-slot="model-wheel"
        aria-hidden="true"
        class="session-wheel pointer-events-none absolute inset-y-0 right-0 max-w-full overflow-hidden"
        :style="{ width: `${scaledPx(INSET + BACKDROP_REACH) + outward}px` }"
        @pointerenter="hold(true)"
        @pointerleave="hold(false)"
      >
        <div
          class="absolute inset-0"
          :style="{ background: backdrop('right', outward) }"
        />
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
          @settle="commit()"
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
            width: `${effortWidth + scaledPx(INSET)}px`,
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
  </div>
</template>

<style scoped>
.session-wheel-enter-active,
.session-wheel-leave-active {
  transition:
    opacity 240ms var(--ease-out-expo),
    transform 240ms var(--ease-out-expo);
}

.session-wheel-enter-from,
.session-wheel-leave-to {
  opacity: 0;
  transform: translateX(2rem);
}

.session-wheel--left.session-wheel-enter-from,
.session-wheel--left.session-wheel-leave-to {
  transform: translateX(-2rem);
}

@media (prefers-reduced-motion: reduce) {
  .session-wheel-enter-active,
  .session-wheel-leave-active {
    transition: none;
  }
}
</style>
