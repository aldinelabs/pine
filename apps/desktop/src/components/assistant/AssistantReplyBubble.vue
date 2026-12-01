<script setup lang="ts">
import {
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  useTemplateRef,
  type ComponentPublicInstance,
} from "vue";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import AssistantTypingDots from "./AssistantTypingDots.vue";

/**
 * One of the Orchestrator's replies, as a chat bubble. A reply written while
 * the conversation is open grows out of the typing dots, as a message
 * arrives in a chat; one already written shows as it is.
 */
const props = defineProps<{
  /** Grow out of the typing dots when it appears. */
  grow?: boolean;
}>();

const box = useTemplateRef<ComponentPublicInstance>("box");
const body = useTemplateRef<HTMLElement>("body");
/** Rendered for one layout only, to measure the dots the reply grows from. */
const dots = ref(props.grow ?? false);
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

onMounted(async () => {
  if (!dots.value) return;
  const element = box.value?.$el as HTMLElement | undefined;
  // Measured before the first paint, so the dots never show here.
  const from = element?.getBoundingClientRect();
  dots.value = false;
  await nextTick();
  const inner = body.value;
  if (!element || !from || !inner) return;
  if (typeof element.animate !== "function" || prefersReducedMotion()) return;
  const to = element.getBoundingClientRect();
  // The reply keeps its final line breaks while the bubble grows around it;
  // BubbleContent clips what does not fit yet.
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
});

onBeforeUnmount(stopGrowing);
</script>

<template>
  <Bubble variant="muted" class="max-w-[85%]" data-orchestrator-bubble="">
    <BubbleContent ref="box" class="transcript-prose max-w-full">
      <AssistantTypingDots v-if="dots" />
      <div v-else ref="body">
        <slot />
      </div>
    </BubbleContent>
  </Bubble>
</template>
