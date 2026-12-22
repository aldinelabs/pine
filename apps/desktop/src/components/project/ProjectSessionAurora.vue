<script setup lang="ts">
import { useMutationObserver, useWindowFocus } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { computed, onMounted, ref, useTemplateRef } from "vue";
import Aurora from "@/components/vue-bits/Aurora.vue";
import { useAppearanceStore } from "@/stores/appearance";

/**
 * The light that rises behind the composer while the agent works: Vue Bits'
 * Aurora with its Horizon preset (from the bottom, half the height), softer
 * and with broader waves, in Pine's spectrum. It unfurls when `active` turns on, and
 * fades and unmounts when it turns off.
 */
defineProps<{ active: boolean }>();

const { colorScheme } = storeToRefs(useAppearanceStore());
/** It stands still while the user works in another window. */
const windowFocused = useWindowFocus();

/** It is drawn on a canvas, which cannot read the theme's variables. */
const root = useTemplateRef<HTMLElement>("root");
const colors = ref<string[]>([]);
function readColors(): void {
  if (!root.value) return;
  const style = getComputedStyle(root.value);
  colors.value = [1, 2, 3, 4, 5].map((stop) =>
    style.getPropertyValue(`--spectrum-${stop}`).trim(),
  );
}
onMounted(readColors);
useMutationObserver(() => document.documentElement, readColors, {
  attributeFilter: ["class"],
});
const isLight = computed(() => colorScheme.value === "light");
</script>

<template>
  <div
    ref="root"
    aria-hidden="true"
    data-slot="session-aurora"
    class="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-120 max-h-full"
  >
    <Transition
      leave-active-class="transition-opacity duration-900 ease-out"
      leave-to-class="opacity-0"
    >
      <!-- Faint enough for the composer's grey text to stay readable on it.
           It has no fine detail, so half the pixels look the same. -->
      <Aurora
        v-if="active && colors.length > 0"
        :color-stops="colors"
        direction="bottom"
        :height="0.5"
        :amplitude="0.7"
        :blend="1"
        :glow="1.4"
        :scale="0.8"
        :light-mode="isLight"
        :opacity="isLight ? 0.3 : 0.22"
        :mouse-interaction="false"
        :paused="!windowFocused"
        :dpr="0.5"
      />
    </Transition>
  </div>
</template>
