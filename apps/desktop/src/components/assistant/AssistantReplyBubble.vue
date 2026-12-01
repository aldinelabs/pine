<script setup lang="ts">
import {
  nextTick,
  onBeforeUnmount,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from "vue";
import { useI18n } from "vue-i18n";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";

/**
 * One of the Orchestrator's replies, as a chat bubble. Like a person typing,
 * a reply still being written shows three dots instead of its text; once it
 * is written the bubble grows from the dots to the whole reply.
 */
const props = defineProps<{
  /** The reply is still being written. */
  typing: boolean;
}>();

const { t } = useI18n();
const box = useTemplateRef<ComponentPublicInstance>("box");
const body = useTemplateRef<HTMLElement>("body");
let growing: Animation[] = [];

function stopGrowing(): void {
  for (const animation of growing) animation.cancel();
  growing = [];
  if (body.value) body.value.style.width = "";
}

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}

watch(
  () => props.typing,
  async (typing, wasTyping) => {
    stopGrowing();
    const element = box.value?.$el as HTMLElement | undefined;
    if (typing || !wasTyping || !element) return;
    // Measured before the DOM swaps the dots for the reply.
    const from = element.getBoundingClientRect();
    await nextTick();
    const inner = body.value;
    if (!inner || typeof element.animate !== "function") return;
    if (prefersReducedMotion()) return;
    const to = element.getBoundingClientRect();
    // The reply keeps its final line breaks while the bubble grows around
    // it; BubbleContent clips what does not fit yet.
    inner.style.width = `${inner.getBoundingClientRect().width}px`;
    const options = { duration: DURATION_MS, easing: EASE_OUT_EXPO };
    const grow = element.animate(
      [
        { width: `${from.width}px`, height: `${from.height}px` },
        { width: `${to.width}px`, height: `${to.height}px` },
      ],
      options,
    );
    const reveal = inner.animate([{ opacity: 0 }, { opacity: 1 }], options);
    growing = [grow, reveal];
    // Cancelling rejects `finished`; a cancelled grow needs no handling.
    for (const animation of growing) animation.finished?.catch(() => {});
    grow.addEventListener("finish", stopGrowing, { once: true });
  },
  { flush: "pre" },
);

onBeforeUnmount(stopGrowing);
</script>

<template>
  <Bubble variant="muted" class="max-w-[85%]" data-orchestrator-bubble="">
    <BubbleContent ref="box" class="transcript-prose max-w-full">
      <span
        v-if="typing"
        role="status"
        :aria-label="t('assistant.typing')"
        data-testid="assistant-typing"
        class="flex h-[1lh] items-center gap-1"
      >
        <span
          v-for="dot in 3"
          :key="dot"
          aria-hidden="true"
          class="assistant-typing-dot size-1.5 rounded-full bg-muted-foreground"
          :style="{ animationDelay: `${(dot - 1) * 160}ms` }"
        />
      </span>
      <div v-else ref="body">
        <slot />
      </div>
    </BubbleContent>
  </Bubble>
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
