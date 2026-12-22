<script setup lang="ts">
import { nextTick, onMounted, ref, useTemplateRef, watch } from "vue";
import { storeToRefs } from "pinia";
import PixelSnow from "@/components/vue-bits/PixelSnow.vue";
import { useAppearanceStore } from "@/stores/appearance";

const props = withDefaults(
  defineProps<{
    /** False while the tab is not shown: the snow then stands still. */
    active?: boolean;
  }>(),
  { active: true },
);

const { colorScheme } = storeToRefs(useAppearanceStore());

/** The snow is drawn on a canvas, which cannot read the theme's variables. */
const root = useTemplateRef<HTMLElement>("root");
const color = ref("#ffffff");
const readColor = () => {
  if (root.value) color.value = getComputedStyle(root.value).color;
};
onMounted(readColor);
watch(colorScheme, () => void nextTick(readColor));
</script>

<template>
  <div
    ref="root"
    aria-hidden="true"
    data-slot="session-snow-background"
    class="pointer-events-none absolute inset-0 overflow-hidden mask-b-from-[calc(100%-14rem)] mask-b-to-100% text-primary"
  >
    <!-- The mask above melts the snow away before it reaches the composer. -->
    <PixelSnow
      :color="color"
      :light-mode="colorScheme === 'light'"
      :opacity="colorScheme === 'light' ? 0.35 : 0.6"
      :density="0.35"
      :glow="0.4"
      :paused="!props.active"
      :mouse-interaction="props.active"
    />
  </div>
</template>
