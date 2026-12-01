<script setup lang="ts">
import {
  onBeforeUnmount,
  onMounted,
  useTemplateRef,
  type ComponentPublicInstance,
} from "vue";
import { useI18n } from "vue-i18n";
import { useHeightGlide } from "@/composables/useHeightGlide";
import { isScrollAnimating, prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import ProjectToolCallMarker from "@/components/project/ProjectToolCallMarker.vue";
import type { AssistantActivityNote } from "./activity";
import AssistantTypingDots from "./AssistantTypingDots.vue";
import { rememberTypingSize, typingBubbleLeft } from "./typingHandoff";

/**
 * The Orchestrator typing, in place of its thinking and tool calls: three
 * dots, and a short note of what it is doing, in the words the tool's marker
 * uses elsewhere. Once the user's sent message has scrolled into place, it
 * rises from the composer as that message did, on the same curve and clock.
 */
const props = defineProps<{
  note?: AssistantActivityNote;
  reviewing?: boolean;
  awaitingApproval?: boolean;
  /** Joined under the reply bubble above it: it fades in where it is. */
  joinTop?: boolean;
}>();

const { t } = useI18n();
// A note coming, going or changing glides the bubble's width.
useHeightGlide(useTemplateRef("box"), useTemplateRef("line"), "width");

const bubble = useTemplateRef<ComponentPublicInstance>("bubble");
/** Never waits longer than this for the sent message's scroll. */
const SCROLL_WAIT_LIMIT_MS = 2000;
let frame: number | undefined;

/** Rises from the composer's top into place and fades in, as a sent message
 * does through the conversation's bottom fade. */
function rise(element: HTMLElement, composer: Element): void {
  element.style.visibility = "";
  if (props.joinTop) {
    element
      .animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: DURATION_MS,
        easing: EASE_OUT_EXPO,
      })
      .finished?.catch(() => {});
    return;
  }
  const distance =
    composer.getBoundingClientRect().top - element.getBoundingClientRect().top;
  if (distance <= 1) return;
  element
    .animate(
      [
        { transform: `translateY(${distance}px)`, opacity: 0 },
        { transform: "none", opacity: 1 },
      ],
      { duration: DURATION_MS, easing: EASE_OUT_EXPO },
    )
    .finished?.catch(() => {});
}

onMounted(() => {
  const element = bubble.value?.$el as HTMLElement | undefined;
  if (!element || typeof element.animate !== "function") return;
  if (prefersReducedMotion()) return;
  const composer = element
    .closest(".session-layout")
    ?.querySelector('[data-slot="session-composer"]');
  if (!composer) return;
  const viewport = element.closest<HTMLElement>(
    '[data-slot="message-scroller-viewport"]',
  );
  // The sent message scrolls up first; the bubble waits out of sight until
  // that scroll ends, then makes its own trip, so the two never move at once.
  // The scroll may start a frame after the bubble mounts, so it looks then.
  element.style.visibility = "hidden";
  const since = performance.now();
  const waitForScroll = () => {
    frame = undefined;
    if (
      viewport &&
      isScrollAnimating(viewport) &&
      performance.now() - since < SCROLL_WAIT_LIMIT_MS
    ) {
      frame = window.requestAnimationFrame(waitForScroll);
      return;
    }
    rise(element, composer);
  };
  frame = window.requestAnimationFrame(waitForScroll);
});

// The reply taking its place grows from its size on screen.
let sizeWatch: ResizeObserver | undefined;
function content(): HTMLElement | null | undefined {
  return (
    bubble.value?.$el as HTMLElement | undefined
  )?.querySelector<HTMLElement>('[data-testid="assistant-typing"]');
}
function rememberSize(): void {
  const element = content();
  if (element)
    rememberTypingSize({
      width: element.offsetWidth,
      height: element.offsetHeight,
    });
}
onMounted(() => {
  rememberSize();
  const element = content();
  if (!element || typeof ResizeObserver === "undefined") return;
  sizeWatch = new ResizeObserver(rememberSize);
  sizeWatch.observe(element);
});

onBeforeUnmount(() => {
  if (frame !== undefined) window.cancelAnimationFrame(frame);
  sizeWatch?.disconnect();
  rememberSize();
  typingBubbleLeft();
});
</script>

<template>
  <Bubble ref="bubble" variant="muted" class="max-w-[85%]">
    <!-- Its corners ease between round and joined, as a reply's do. -->
    <BubbleContent
      class="transition-[border-radius] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
      :class="joinTop && 'rounded-t-md'"
      role="status"
      :aria-label="t('assistant.typing')"
      data-testid="assistant-typing"
    >
      <!-- The line keeps its natural width, so the glide reads it while
           the box is narrower; a note too long for the bubble is clipped. -->
      <div ref="box" class="max-w-full overflow-hidden">
        <div ref="line" class="flex w-max items-center gap-2">
          <AssistantTypingDots />
          <span
            v-if="note"
            data-slot="assistant-typing-note"
            class="text-xs whitespace-nowrap text-muted-foreground"
          >
            <template v-if="note.kind === 'thinking'">{{
              t("assistant.thinking")
            }}</template>
            <ProjectToolCallMarker
              v-else
              label-only
              :tool-call="note.toolCall"
              :reviewing="reviewing"
              :awaiting-approval="awaitingApproval"
            />
          </span>
        </div>
      </div>
    </BubbleContent>
  </Bubble>
</template>
