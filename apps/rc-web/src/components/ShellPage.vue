<script setup lang="ts">
import PineLogo from "@/components/PineLogo.vue";
import { Empty, EmptyMedia } from "@/components/ui/empty";
</script>

<template>
  <main
    class="fixed inset-0 z-10 flex overflow-y-auto bg-background px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
  >
    <Empty class="m-auto w-full max-w-sm border-0 p-0 md:p-0">
      <EmptyMedia class="mb-0">
        <PineLogo class="size-10" />
      </EmptyMedia>
      <slot />
    </Empty>
  </main>
</template>
