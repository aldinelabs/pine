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
import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import AssistantTypingDots from "./AssistantTypingDots.vue";
import { takeTypingSize, type BubbleSize } from "./typingHandoff";

/**
 * One of the Orchestrator's replies, as a chat bubble. A reply written while
 * the conversation is open grows out of the typing bubble it replaces, as a
 * message arrives in a chat; one already written shows as it is.
 *
 * The bubble takes its final size in the layout at once and grows by
 * clipping, so the reply never re-wraps while it grows. The markdown renders
 * over a few frames, and its first layout can be far from its last: the clip
 * holds what is on screen while the size still changes, and glides once it
 * has held for a frame.
 */
const props = defineProps<{
  /** Grow out of the typing bubble when it appears. */
  grow?: boolean;
  /** Joined to the reply bubble above: a 6px corner meets it. */
  joinTop?: boolean;
  /** Joined to the reply bubble below. */
  joinBottom?: boolean;
}>();

/** The bubble's corner, and the small one where it joins another. */
const CORNER = "1.5rem";
const JOINED_CORNER = "0.375rem";

const box = useTemplateRef<ComponentPublicInstance>("box");
const body = useTemplateRef<HTMLElement>("body");
/** Rendered for one layout only, to measure dots when no typing bubble went. */
const dots = ref(props.grow ?? false);
/** The size on screen when no glide runs. */
let held: BubbleSize | undefined;
let glide:
  { animation: Animation; from: BubbleSize; to: BubbleSize } | undefined;
let observer: ResizeObserver | undefined;
let frame: number | undefined;
let revealed = false;

function element(): HTMLElement | undefined {
  return box.value?.$el as HTMLElement | undefined;
}

function layoutSize(bubble: HTMLElement): BubbleSize {
  return { width: bubble.offsetWidth, height: bubble.offsetHeight };
}

/** The size on screen now, partway through a glide. */
function onScreen(): BubbleSize | undefined {
  if (!glide) return held;
  const progress = glide.animation.effect?.getComputedTiming().progress;
  if (progress === null || progress === undefined) return glide.to;
  return {
    width: glide.from.width + (glide.to.width - glide.from.width) * progress,
    height:
      glide.from.height + (glide.to.height - glide.from.height) * progress,
  };
}

/** Shows `size` of a bubble laid out at `full`, from its top start corner. */
function clipTo(size: BubbleSize, full: BubbleSize): string {
  const top = props.joinTop ? JOINED_CORNER : CORNER;
  const bottom = props.joinBottom ? JOINED_CORNER : CORNER;
  const round = top === bottom ? top : `${top} ${top} ${bottom} ${bottom}`;
  return `inset(0 ${full.width - size.width}px ${full.height - size.height}px 0 round ${round})`;
}

function covers(size: BubbleSize, full: BubbleSize): boolean {
  return size.width >= full.width && size.height >= full.height;
}

/** Keeps what is on screen still while the layout changes under it. */
function hold(): void {
  const bubble = element();
  const current = onScreen();
  if (!bubble || !current) return;
  const full = layoutSize(bubble);
  // It never shows more than the layout has.
  held = {
    width: Math.min(current.width, full.width),
    height: Math.min(current.height, full.height),
  };
  glide?.animation.cancel();
  glide = undefined;
  bubble.style.clipPath = covers(held, full) ? "" : clipTo(held, full);
  if (frame !== undefined) window.cancelAnimationFrame(frame);
  frame = window.requestAnimationFrame(glideToLayout);
}

/** Glides from the held size to the layout, once it held for a frame. */
function glideToLayout(): void {
  frame = undefined;
  const bubble = element();
  if (!bubble || !held) return;
  const full = layoutSize(bubble);
  const from = held;
  held = full;
  if (covers(from, full)) {
    bubble.style.clipPath = "";
    return;
  }
  const animation = bubble.animate(
    [{ clipPath: clipTo(from, full) }, { clipPath: clipTo(full, full) }],
    { duration: DURATION_MS, easing: EASE_OUT_EXPO },
  );
  glide = { animation, from, to: full };
  animation.addEventListener(
    "finish",
    () => {
      if (glide?.animation !== animation) return;
      glide = undefined;
      bubble.style.clipPath = "";
    },
    { once: true },
  );
  // Cancelling rejects `finished`; a glide cut short needs no handling.
  animation.finished?.catch(() => {});
  if (!revealed && body.value) {
    revealed = true;
    body.value.style.opacity = "";
    body.value
      .animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: DURATION_MS,
        easing: EASE_OUT_EXPO,
      })
      .finished?.catch(() => {});
  }
}

onMounted(async () => {
  if (!dots.value) return;
  const bubble = element();
  // Measured before the first paint, so the dots never show here.
  const start = takeTypingSize() ?? (bubble ? layoutSize(bubble) : undefined);
  dots.value = false;
  if (
    !bubble ||
    !start ||
    typeof bubble.animate !== "function" ||
    typeof ResizeObserver === "undefined" ||
    prefersReducedMotion()
  )
    return;
  held = start;
  // Nothing of the reply shows until the first glide.
  bubble.style.clipPath = "inset(0 100% 100% 0)";
  await nextTick();
  if (body.value) body.value.style.opacity = "0";
  // ResizeObserver runs before paint, with the reply laid out.
  observer = new ResizeObserver(hold);
  observer.observe(bubble);
});

onBeforeUnmount(() => {
  observer?.disconnect();
  if (frame !== undefined) window.cancelAnimationFrame(frame);
  glide?.animation.cancel();
});
</script>

<template>
  <Bubble
    variant="muted"
    class="max-w-[85%]"
    :class="{ 'assistant-reply-new': grow }"
    data-orchestrator-bubble=""
  >
    <!-- Its corners ease between round and joined as replies arrive. -->
    <BubbleContent
      ref="box"
      class="transcript-prose max-w-full transition-[border-radius] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
      :class="[joinTop && 'rounded-t-md', joinBottom && 'rounded-b-md']"
    >
      <AssistantTypingDots v-if="dots" />
      <div v-else ref="body">
        <slot />
      </div>
    </BubbleContent>
  </Bubble>
</template>

<style scoped>
/* A reply arrives whole rather than streamed, so the markdown's offscreen
   estimate (600px tall until rendered) would be its first layout: the bubble
   would glide toward it and the conversation would scroll for it, then snap
   back. A new reply lays out at its real size from the start. */
.assistant-reply-new :deep(.markdown-content .markdown-renderer) {
  content-visibility: visible;
  contain-intrinsic-size: none;
}
</style>
