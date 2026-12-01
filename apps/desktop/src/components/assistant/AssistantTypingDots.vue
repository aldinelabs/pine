<script setup lang="ts">
/** Three dots pulsing in turn, as a chat shows someone typing. */
</script>

<template>
  <span aria-hidden="true" class="flex h-[1lh] shrink-0 items-center gap-1">
    <span
      v-for="dot in 3"
      :key="dot"
      class="assistant-typing-dot size-1.5 rounded-full bg-muted-foreground"
      :style="{ animationDelay: `${(dot - 1) * 160}ms` }"
    />
  </span>
</template>

<style scoped>
.assistant-typing-dot {
  animation: assistant-typing 1.2s ease-in-out infinite;
  opacity: 0.35;
}

@keyframes assistant-typing {
  0%,
  60%,
  100% {
    opacity: 0.35;
    transform: translateY(0);
  }
  30% {
    opacity: 1;
    transform: translateY(-2px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .assistant-typing-dot {
    animation: none;
    opacity: 0.6;
  }
}
</style>
