<script setup lang="ts">
import { useFollowingPanel } from "@/composables/useFollowingPanel";
import { useMountedWhileOpen } from "@/composables/useMountedWhileOpen";
import {
  nextElapsedTickDelay,
  useThinkingDuration,
} from "@/composables/useThinkingDuration";
import {
  thinkingFlowJoin,
  useThinkingBlockView,
} from "@/composables/useThinkingBlockView";
import { ChevronRightIcon } from "@lucide/vue";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  useId,
  useTemplateRef,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import MarkdownContent from "@/components/markdown/MarkdownContent.vue";
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import { useOptionalMessageScrollerContext } from "@/components/ui/message-scroller/useMessageScroller";
import type { PineTranscriptMessage } from "@/stores/session";

const props = withDefaults(
  defineProps<{
    message: PineTranscriptMessage;
    /** Only output after this run should collapse it; earlier text must not. */
    hasResponseAfterThinking?: boolean;
  }>(),
  { hasResponseAfterThinking: undefined },
);
const { t } = useI18n();
const contentId = useId();
const thinkingContent = useTemplateRef<HTMLElement>("thinkingContent");
const thinkingBody = useTemplateRef<HTMLElement>("thinkingBody");
const scroller = useOptionalMessageScrollerContext();
const isExpanded = ref(false);
/** Matches the 500ms grid-rows collapse transition below. */
const isContentMounted = useMountedWhileOpen(isExpanded, 500);
const now = ref(Date.now());
let elapsedTimer: number | undefined;
const isStreaming = computed(
  () => props.message.thinkingStatus === "streaming",
);

/** One string per thinking content block; nothing is joined per flush. */
const thinkingSegments = computed<readonly string[]>(() => {
  const segments: string[] = [];
  for (const block of props.message.blocks)
    if (block.type === "thinking") segments.push(block.thinking);
  return segments;
});

const blockView = useThinkingBlockView(thinkingSegments, isStreaming);
const { useBlockView, blockItems, shownText: shownThinkingText } = blockView;

const hasResponseAfterThinking = computed(
  () =>
    props.hasResponseAfterThinking ??
    props.message.blocks.some((block) => block.type !== "thinking"),
);

const { formatDuration } = useThinkingDuration();

const elapsedDurationMs = computed(() =>
  Math.max(0, now.value - (props.message.thinkingStartedAt ?? now.value)),
);
const summaryLabel = computed(() => {
  const duration = formatDuration(
    isStreaming.value
      ? elapsedDurationMs.value
      : props.message.thinkingDurationMs,
  );
  if (isStreaming.value) {
    return t("project.transcript.thinkingActive", { duration });
  }
  return duration
    ? t("project.transcript.thinkingComplete", { duration })
    : t("project.transcript.thinkingCompleteWithoutDuration");
});

function stopElapsedTimer(): void {
  if (elapsedTimer === undefined) return;
  window.clearTimeout(elapsedTimer);
  elapsedTimer = undefined;
}

function scheduleElapsedTick(): void {
  elapsedTimer = window.setTimeout(() => {
    now.value = Date.now();
    scheduleElapsedTick();
  }, nextElapsedTickDelay(elapsedDurationMs.value));
}

function syncElapsedTimer(streaming: boolean): void {
  stopElapsedTimer();
  now.value = Date.now();
  if (!streaming) return;
  scheduleElapsedTick();
}

/** While thinking streams, the open panel glides to its newest line. */
const follow = useFollowingPanel({
  panel: thinkingContent,
  body: thinkingBody,
  expanded: isExpanded,
  live: isStreaming,
});
const scrollableAttr = follow.scrollableAttr;

function toggleExpanded(): void {
  isExpanded.value = !isExpanded.value;
  if (isExpanded.value) follow.openAtEnd();
}

watch(
  isStreaming,
  (streaming) => {
    syncElapsedTimer(streaming);
  },
  { immediate: true },
);
watch(
  [
    () => props.message.id,
    () => thinkingSegments.value.some(Boolean),
    hasResponseAfterThinking,
  ],
  ([messageId, hasThinking, hasResponse], previous) => {
    const messageChanged = messageId !== previous?.[0];
    const thinkingStarted = hasThinking && !previous?.[1];
    if (messageChanged) {
      isExpanded.value = false;
      follow.resume();
      if (previous) blockView.reset();
    }
    // The conversation follows the fold like any other resize; no room is
    // held below it.
    if (hasResponse) {
      isExpanded.value = false;
      return;
    }
    if (isStreaming.value && (messageChanged || thinkingStarted)) {
      isExpanded.value = true;
      follow.resume();
      follow.pinOnNextResize();
      void nextTick(() => {
        scroller?.followStreamingContent();
      });
    }
  },
  { immediate: true },
);
// Before the panel renders, so it mounts straight into the block view. Runs
// after the message watch above, which resets the view for a new message.
watch(
  [isContentMounted, isStreaming, () => props.message.id],
  ([mounted, streaming]) => {
    if (mounted && streaming) blockView.start();
  },
  { immediate: true },
);
// A later mount starts over: the block view again while thinking streams, the
// single render once it is done.
watch(thinkingBody, (body, previous) => {
  if (!body && previous) blockView.reset();
});
onBeforeUnmount(stopElapsedTimer);
</script>

<template>
  <div class="group/thinking">
    <Marker
      as="button"
      type="button"
      class="w-fit cursor-pointer rounded-sm select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      :aria-controls="contentId"
      :aria-expanded="isExpanded"
      @click="toggleExpanded"
    >
      <MarkerContent class="tabular-nums">{{ summaryLabel }}</MarkerContent>

      <MarkerIcon>
        <ChevronRightIcon
          class="transition-transform duration-500 ease-out-expo motion-reduce:transition-none"
          :class="isExpanded && 'rotate-90'"
        />
      </MarkerIcon>
    </Marker>

    <div
      :id="contentId"
      class="grid transition-[grid-template-rows,opacity] duration-500 ease-out-expo motion-reduce:transition-none"
      :class="
        isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      "
      :aria-hidden="!isExpanded"
    >
      <div class="min-h-0 overflow-hidden">
        <div
          v-if="isContentMounted"
          ref="thinkingContent"
          data-thinking-content
          :data-scrollable="scrollableAttr"
          class="following-panel-fade no-scrollbar mt-3 max-h-64 overflow-y-auto contain-scroll-state pl-6 pr-3 text-sm text-muted-foreground"
          @scroll.passive="follow.handleScroll"
          @wheel.passive="follow.markUserIntent"
          @touchstart.passive="follow.markUserIntent"
          @pointerdown.passive="follow.markUserIntent"
        >
          <!-- Thinking renders through the same markdown pipeline as the
               message body (reasoning carries lists/code/math too); the
               compact variant keeps the muted small-type panel. While it
               streams, each Markdown block renders on its own so an update
               re-renders only the block being written; only that block is
               not `final`, so deltas fade there alone. `flow-join` lets the
               blocks' margins collapse as in one render, so the spacing
               matches the finished view. -->
          <div ref="thinkingBody">
            <template v-if="useBlockView">
              <MarkdownContent
                v-for="(item, index) in blockItems"
                :key="item.key"
                :source="item.source"
                :final="item.final"
                :flow-join="thinkingFlowJoin(index, blockItems.length)"
                compact
              />
            </template>
            <MarkdownContent
              v-else
              :source="shownThinkingText"
              :final="message.thinkingStatus !== 'streaming'"
              compact
            />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
