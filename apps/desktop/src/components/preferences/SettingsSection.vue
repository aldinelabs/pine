<script setup lang="ts">
import { useIntersectionObserver } from "@vueuse/core";
import { computed, ref, useTemplateRef, watch } from "vue";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * One section on the settings page. Many sections read files or the network
 * as they appear, so each is built only when it is opened or scrolled near.
 * It then stays until the dialog closes: a section can hold unsaved input or
 * a pairing in progress.
 */
const props = defineProps<{
  id: string;
  title: string;
  /** Opened from the menu, the search or elsewhere: built at once. */
  isOpened: boolean;
  /** A phone shows the title in the dialog's header instead. */
  isPhone: boolean;
}>();

const root = useTemplateRef<HTMLElement>("root");
const isBuilt = ref(false);
watch(
  () => props.isOpened,
  (opened) => {
    if (opened) isBuilt.value = true;
  },
  { immediate: true },
);

const { stop } = useIntersectionObserver(
  root,
  (entries) => {
    if (entries.some((entry) => entry.isIntersecting)) isBuilt.value = true;
  },
  {
    root: computed(() =>
      root.value?.closest<HTMLElement>("[data-slot=scroll-area-viewport]"),
    ),
    // One page ahead, so a section is whole before it is scrolled to.
    rootMargin: "100% 0px",
  },
);
watch(isBuilt, (built) => built && stop(), { immediate: true });
</script>

<template>
  <section
    ref="root"
    :data-settings-section="id"
    :aria-label="title"
    :class="['p-6 max-sm:px-4', !isPhone && 'not-last:border-b']"
  >
    <h3
      v-if="!isPhone"
      data-slot="settings-section-title"
      class="mb-5 text-base font-medium"
    >
      {{ title }}
    </h3>
    <slot v-if="isBuilt" />
    <div v-else class="flex h-144 flex-col gap-5" aria-hidden="true">
      <Skeleton v-for="row in 8" :key="row" class="h-12 w-full" />
    </div>
  </section>
</template>
