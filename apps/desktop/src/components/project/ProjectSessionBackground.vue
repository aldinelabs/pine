<script setup lang="ts">
import { useMutationObserver, useWindowFocus } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { computed, onMounted, ref, useTemplateRef } from "vue";
import GradientASCII from "@/components/vue-bits/GradientASCII.vue";
import PixelSnow from "@/components/vue-bits/PixelSnow.vue";
import { accentGradient } from "@/lib/accentGradient";
import { isSnowSeason } from "@/lib/snowSeason";
import { useAppearanceStore } from "@/stores/appearance";

const props = withDefaults(
  defineProps<{
    /** False while the tab is not shown: nothing is drawn then. */
    active?: boolean;
  }>(),
  { active: true },
);

const { colorScheme } = storeToRefs(useAppearanceStore());
const isLight = computed(() => colorScheme.value === "light");
const snows = isSnowSeason();

/** Both move slowly enough for this, and drawing them costs power. */
const MAX_FPS = 30;
const windowFocused = useWindowFocus();
/** They stand still while the user works in another window. */
const moves = computed(() => props.active && windowFocused.value);

/** Both are drawn on a canvas, which cannot read the theme's variables. */
const root = useTemplateRef<HTMLElement>("root");
const primary = ref("#ffffff");
const accent = ref("");
const colors = computed(() => accentGradient(accent.value, colorScheme.value));
function readColors(): void {
  if (!root.value) return;
  const style = getComputedStyle(root.value);
  primary.value = style.color;
  accent.value = style.caretColor;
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
    class="pointer-events-none absolute inset-0 overflow-hidden mask-b-from-[calc(100%-14rem)] mask-b-to-100% text-primary caret-(--composer-working-border-color)"
  >
    <!-- The mask above melts them away before they reach the composer; the
         gradient fades out at the top too. Hidden, it draws no frame. -->
    <GradientASCII
      v-if="accent"
      v-show="props.active"
      data-slot="session-gradient"
      class="absolute! inset-0 mask-t-from-[calc(100%-12rem)] mask-t-to-100%"
      :colors="colors"
      :paused="!moves"
      :light-mode="isLight"
      :max-fps="MAX_FPS"
      :mouse-interaction="moves"
    />
    <PixelSnow
      v-if="snows"
      data-slot="session-snow"
      class="absolute! inset-0"
      :color="primary"
      :light-mode="isLight"
      :opacity="isLight ? 0.35 : 0.6"
      :density="0.35"
      :glow="0.4"
      :paused="!moves"
      :max-fps="MAX_FPS"
      :mouse-interaction="moves"
    />
  </div>
</template>
