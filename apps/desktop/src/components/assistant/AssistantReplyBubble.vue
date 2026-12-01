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
 *
 * The bubble takes its final size in the layout at once and grows by
 * clipping, so the reply never re-wraps while it grows. The markdown renders
 * over a few frames, so the bubble follows its size as it settles rather than
 * measuring it once.
 */
const props = defineProps<{
  /** Grow out of the typing dots when it appears. */
  grow?: boolean;
}>();

/** How far below its place a reply starts as it appears. */
const RISE_PX = 24;

interface Size {
  width: number;
  height: number;
}

const box = useTemplateRef<ComponentPublicInstance>("box");
const body = useTemplateRef<HTMLElement>("body");
/** Rendered for one layout only, to measure the dots the reply grows from. */
const dots = ref(props.grow ?? false);
/** The size the bubble shows once its glide ends. */
let shown: Size | undefined;
let glide: { animation: Animation; from: Size; to: Size } | undefined;
let observer: ResizeObserver | undefined;
let revealed = false;

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}

function element(): HTMLElement | undefined {
  return box.value?.$el as HTMLElement | undefined;
}

/** The size on screen now, partway through a glide. */
function onScreen(): Size | undefined {
  if (!glide) return shown;
  const progress = glide.animation.effect?.getComputedTiming().progress;
  if (progress === null || progress === undefined) return glide.to;
  return {
    width: glide.from.width + (glide.to.width - glide.from.width) * progress,
    height:
      glide.from.height + (glide.to.height - glide.from.height) * progress,
  };
}

/** Shows `size` of a bubble laid out at `full`, from its top start corner. */
function clipTo(size: Size, full: Size): string {
  return `inset(0 ${full.width - size.width}px ${full.height - size.height}px 0 round 1.5rem)`;
}

function glideToLayout(): void {
  const bubble = element();
  if (!bubble) return;
  const full = { width: bubble.offsetWidth, height: bubble.offsetHeight };
  const current = onScreen();
  shown = full;
  if (!current) return;
  // It only grows: a side that shrank snaps to its new length.
  const from = {
    width: Math.min(current.width, full.width),
    height: Math.min(current.height, full.height),
  };
  if (from.width === full.width && from.height === full.height) return;
  glide?.animation.cancel();
  // Inline until the animation applies, so no frame shows the whole bubble.
  bubble.style.clipPath = clipTo(from, full);
  const animation = bubble.animate(
    [{ clipPath: clipTo(from, full) }, { clipPath: clipTo(full, full) }],
    { duration: DURATION_MS, easing: EASE_OUT_EXPO },
  );
  glide = { animation, from, to: full };
  const settle = () => {
    if (glide?.animation !== animation) return;
    glide = undefined;
    bubble.style.clipPath = "";
  };
  animation.addEventListener("finish", settle, { once: true });
  // Cancelling rejects `finished`; a glide cut short needs no handling.
  animation.finished?.catch(() => {});
  if (!revealed && body.value) {
    revealed = true;
    const options = { duration: DURATION_MS, easing: EASE_OUT_EXPO };
    body.value
      .animate([{ opacity: 0 }, { opacity: 1 }], options)
      .finished?.catch(() => {});
    // It rises into place as it grows, as a sent message does.
    bubble
      .animate(
        [{ transform: `translateY(${RISE_PX}px)` }, { transform: "none" }],
        options,
      )
      .finished?.catch(() => {});
  }
}

onMounted(async () => {
  if (!dots.value) return;
  const bubble = element();
  // Measured before the first paint, so the dots never show here.
  if (bubble)
    shown = { width: bubble.offsetWidth, height: bubble.offsetHeight };
  dots.value = false;
  if (
    !bubble ||
    typeof bubble.animate !== "function" ||
    typeof ResizeObserver === "undefined" ||
    prefersReducedMotion()
  )
    return;
  // Clipped to the dots until the first glide takes over.
  bubble.style.clipPath = "inset(0 100% 100% 0)";
  await nextTick();
  // ResizeObserver runs before paint, with the reply laid out.
  observer = new ResizeObserver(glideToLayout);
  observer.observe(bubble);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  glide?.animation.cancel();
});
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
