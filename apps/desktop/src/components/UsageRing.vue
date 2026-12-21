<script setup lang="ts">
import { computed } from "vue";

/**
 * How much of something is used, as a ring in the text colour that fills
 * clockwise from the top. The text beside it says the figure.
 */
const props = defineProps<{ percent: number }>();

const RADIUS = 8;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const fraction = computed(() => Math.min(1, Math.max(0, props.percent / 100)));
</script>

<template>
  <svg
    data-slot="usage-ring"
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
  >
    <circle
      class="stroke-current opacity-25"
      cx="10"
      cy="10"
      :r="RADIUS"
      stroke-width="2"
    />
    <circle
      v-if="fraction > 0"
      class="stroke-current transition-[stroke-dashoffset] duration-500"
      cx="10"
      cy="10"
      :r="RADIUS"
      stroke-width="2"
      stroke-linecap="round"
      :stroke-dasharray="CIRCUMFERENCE"
      :stroke-dashoffset="CIRCUMFERENCE * (1 - fraction)"
      transform="rotate(-90 10 10)"
    />
  </svg>
</template>
