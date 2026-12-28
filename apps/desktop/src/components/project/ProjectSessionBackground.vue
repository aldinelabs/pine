<script setup lang="ts">
import {
  useEventListener,
  useMutationObserver,
  useTimeoutFn,
  useWindowFocus,
} from "@vueuse/core";
import { storeToRefs } from "pinia";
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import GradientASCII from "@/components/vue-bits/GradientASCII.vue";
import PixelSnow from "@/components/vue-bits/PixelSnow.vue";
import { accentGradient } from "@/lib/accentGradient";
import { holdSlowFrames } from "@/lib/slowFrames";
import { isSnowSeason } from "@/lib/snowSeason";
import { useAppearanceStore } from "@/stores/appearance";

const props = withDefaults(
  defineProps<{
    /** False while the tab is not shown: nothing is drawn then. */
    active?: boolean;
    /** In the colours of Optimize prompt, side by side, not the accent. */
    spectrum?: boolean;
  }>(),
  { active: true, spectrum: false },
);

const { colorScheme } = storeToRefs(useAppearanceStore());
const isLight = computed(() => colorScheme.value === "light");
const snows = isSnowSeason();

/** Its flakes are blocks of whole CSS pixels, so more detail shows nothing. */
const snowDpr = Number.isInteger(window.devicePixelRatio) ? 1 : undefined;
const windowFocused = useWindowFocus();
/** They stand still while the user works in another window. */
const moves = computed(() => props.active && windowFocused.value);

/**
 * On integrated graphics, common on Windows, a frame can take longer to draw
 * than the time between two, and the text typed waits behind it. So they
 * stand still while the user types, their entrance too, and go on from there.
 * On a Mac they keep moving.
 */
const TYPING_HOLD_MS = 1000;
if ((window.pine?.platform ?? "darwin") !== "darwin")
  useEventListener(
    window,
    "keydown",
    (event: KeyboardEvent) => {
      if (props.active && event.target instanceof HTMLTextAreaElement)
        holdSlowFrames(TYPING_HOLD_MS);
    },
    { capture: true, passive: true },
  );

/**
 * A tab left in the background gives its canvases up after a while: they
 * hold graphics memory, and the browser drops the oldest beyond sixteen.
 */
const KEEP_HIDDEN_MS = 30_000;
const drawn = ref(props.active);
/** They make their entrance only once. */
const entered = ref(false);
function release(): void {
  drawn.value = false;
  entered.value = true;
}
const { start: releaseLater, stop: keep } = useTimeoutFn(
  release,
  KEEP_HIDDEN_MS,
  { immediate: false },
);
watch(
  () => props.active,
  (active) => {
    if (active) {
      keep();
      drawn.value = true;
    } else releaseLater();
  },
);
/** A lost canvas stays blank, so the tab shown gets a new one. */
async function replaceLost(): Promise<void> {
  release();
  await nextTick();
  drawn.value = props.active;
}

/** Both are drawn on a canvas, which cannot read the theme's variables. */
const root = useTemplateRef<HTMLElement>("root");
const primary = ref("#ffffff");
const accent = ref("");
const spectrumColors = ref<string[]>([]);
const colors = computed(() =>
  props.spectrum
    ? spectrumColors.value.map((color) =>
        accentGradient(color, colorScheme.value),
      )
    : accentGradient(accent.value, colorScheme.value),
);
function readColors(): void {
  if (!root.value) return;
  const style = getComputedStyle(root.value);
  primary.value = style.color;
  accent.value = style.caretColor;
  if (props.spectrum)
    spectrumColors.value = [1, 2, 3, 4, 5].map((index) =>
      style.getPropertyValue(`--spectrum-${index}`).trim(),
    );
}
onMounted(readColors);
useMutationObserver(() => document.documentElement, readColors, {
  attributeFilter: ["class", "data-project-color-theme"],
});
</script>

<template>
  <!-- The caret colour only hands the accent to the script. -->
  <div
    ref="root"
    aria-hidden="true"
    data-slot="session-background"
    @webglcontextlost.capture="replaceLost"
    class="pointer-events-none absolute inset-0 overflow-hidden mask-b-from-[calc(100%-14rem)] mask-b-to-100% text-primary caret-(--composer-working-border-color)"
  >
    <!-- The mask above melts them away before they reach the composer; the
         gradient fades out at the top too. Hidden, it draws no frame. -->
    <GradientASCII
      v-if="accent && drawn"
      v-show="props.active"
      data-slot="session-gradient"
      class="absolute! inset-0 mask-t-from-[calc(100%-12rem)] mask-t-to-100%"
      :colors="colors"
      :intro="!entered"
      :paused="!moves"
      :light-mode="isLight"
      :mouse-interaction="moves"
    />
    <PixelSnow
      v-if="snows && drawn"
      data-slot="session-snow"
      class="[&>canvas]:[image-rendering:pixelated] absolute! inset-0"
      :color="primary"
      :colors="props.spectrum ? spectrumColors : undefined"
      :light-mode="isLight"
      :opacity="isLight ? 0.35 : 0.6"
      :density="0.35"
      :glow="0.4"
      :dpr="snowDpr"
      :intro="!entered"
      :paused="!moves"
      :mouse-interaction="moves"
    />
  </div>
</template>
