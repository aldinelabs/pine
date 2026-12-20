<script setup lang="ts">
/**
 * An inline link inside a setting's description that takes the user to the
 * place the sentence names, such as "Manage providers and models".
 */
defineEmits<{ click: [] }>();
</script>

<template>
  <button
    type="button"
    data-slot="settings-link"
    class="inline cursor-pointer rounded-sm text-foreground underline decoration-muted-foreground/50 underline-offset-4 transition-colors hover:text-primary hover:decoration-current focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
    @click="$emit('click')"
  >
    <slot />
  </button>
</template>
