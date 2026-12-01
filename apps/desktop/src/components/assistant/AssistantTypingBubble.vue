<script setup lang="ts">
import {
  onBeforeUnmount,
  onMounted,
  useTemplateRef,
  type ComponentPublicInstance,
} from "vue";
import { useI18n } from "vue-i18n";
import { useHeightGlide } from "@/composables/useHeightGlide";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import ProjectToolCallMarker from "@/components/project/ProjectToolCallMarker.vue";
import type { AssistantActivityNote } from "./activity";
import AssistantTypingDots from "./AssistantTypingDots.vue";
import { rememberTypingSize, typingBubbleLeft } from "./typingHandoff";

/**
 * The Orchestrator typing, in place of its thinking and tool calls: three
 * dots, and a short note of what it is doing, in the words the tool's marker
 * uses elsewhere. It rises from the composer along with the user's sent
 * message, on the same curve and clock.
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

/** Rises from the composer's top into place and fades in, as a sent message
 * does through the conversation's bottom fade. */
function rise(element: HTMLElement, composer: Element): void {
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
  rise(element, composer);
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
