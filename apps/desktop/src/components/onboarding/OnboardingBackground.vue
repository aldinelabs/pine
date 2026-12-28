<script setup lang="ts">
import { useMutationObserver, useWindowFocus } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { computed, nextTick, onMounted, ref } from "vue";
import GhostFibers from "@/components/vue-bits/GhostFibers.vue";
import { accentGradient } from "@/lib/accentGradient";
import { useAppearanceStore } from "@/stores/appearance";

/** False while the window is not shown: nothing moves then. */
const props = defineProps<{ active: boolean }>();

const { colorScheme } = storeToRefs(useAppearanceStore());
const windowFocused = useWindowFocus();
/** They stand still while the user works in another window. */
const moves = computed(() => props.active && windowFocused.value);

/**
 * Optimize prompt's colours, as strong as a new session's background has them:
 * fibers this fine turn grey in paler ones, on the dark page too.
 */
const colors = ref<string[]>([]);
function readColors(): void {
  const style = getComputedStyle(document.documentElement);
  colors.value = [1, 2, 3, 4, 5].map((index) => {
    const color = style.getPropertyValue(`--spectrum-${index}`).trim();
    return accentGradient(color, "light")[0];
  });
}
onMounted(readColors);
useMutationObserver(() => document.documentElement, readColors, {
  attributeFilter: ["class"],
});

/** A lost canvas stays blank, so it gets a new one. */
const isDrawn = ref(true);
const wasLost = ref(false);
async function replaceLost(): Promise<void> {
  isDrawn.value = false;
  wasLost.value = true;
  await nextTick();
  isDrawn.value = true;
}
</script>

<template>
  <div
    aria-hidden="true"
    data-slot="onboarding-background"
    class="pointer-events-none absolute inset-0 mask-[linear-gradient(to_bottom,transparent,rgb(0_0_0/0.12)_10%,rgb(0_0_0/0.45)_24%,rgb(0_0_0/0.82)_38%,#000_52%)]"
    @webglcontextlost.capture="replaceLost"
  >
    <!-- Its Classic preset, which is its defaults, in several colours. The panel
         cuts the ribbons off; only the top fades, below the steps. -->
    <GhostFibers
      v-if="isDrawn && colors.length"
      :colors="colors"
      :vignette="0"
      :scale="0.8"
      :light-mode="colorScheme === 'light'"
      :intro="!wasLost"
      :paused="!moves"
      :mouse-interaction="moves"
    />
  </div>
</template>
