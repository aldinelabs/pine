<script setup lang="ts">
import { useFollowingPanel } from "@/composables/useFollowingPanel";
import { useMountedWhileOpen } from "@/composables/useMountedWhileOpen";
import {
  nextElapsedTickDelay,
  useThinkingDuration,
} from "@/composables/useThinkingDuration";
import { ChevronRightIcon } from "@lucide/vue";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import {
  advanceThinkingSegment,
  thinkingSegmentBlock,
  type ThinkingSegmentSplit,
} from "@/lib/thinkingBlocks";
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

function sameSegments(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return (
    left.length === right.length &&
    left.every((segment, index) => segment === right[index])
  );
}

/** Streaming thinking reaches the panel at most this often. */
const THINKING_UPDATE_INTERVAL_MS = 100;

/**
 * The thinking the panel renders. While thinking streams it follows
 * `thinkingSegments` at most every `THINKING_UPDATE_INTERVAL_MS`: the first
 * change after a quiet interval shows at once, later ones wait for one
 * pending timer, so a fast stream re-renders the Markdown and moves the
 * panel at most ten times a second, however often the store flushes. Anything else
 * (thinking finished, another message) shows at once.
 */
const shownSegments = shallowRef<readonly string[]>(thinkingSegments.value);
/** The finished view renders every segment in one piece. */
const shownThinkingText = computed(() => shownSegments.value.join("\n"));
let lastThinkingUpdateAt = 0;
let thinkingUpdateTimer: ReturnType<typeof setTimeout> | undefined;

function cancelThinkingUpdate(): void {
  if (thinkingUpdateTimer === undefined) return;
  clearTimeout(thinkingUpdateTimer);
  thinkingUpdateTimer = undefined;
}

function showThinkingText(): void {
  cancelThinkingUpdate();
  lastThinkingUpdateAt = Date.now();
  if (!sameSegments(shownSegments.value, thinkingSegments.value))
    shownSegments.value = thinkingSegments.value;
}

watch(thinkingSegments, () => {
  if (!isStreaming.value) {
    showThinkingText();
    return;
  }
  if (thinkingUpdateTimer !== undefined) return;
  const wait = lastThinkingUpdateAt + THINKING_UPDATE_INTERVAL_MS - Date.now();
  if (wait <= 0) {
    showThinkingText();
    return;
  }
  thinkingUpdateTimer = setTimeout(() => {
    thinkingUpdateTimer = undefined;
    showThinkingText();
  }, wait);
});

watch(isStreaming, (streaming) => {
  if (!streaming) showThinkingText();
});

interface ThinkingBlockItem {
  key: string;
  source: string;
  final: boolean;
}

/**
 * While the panel is open on streaming thinking, each segment is split into
 * Markdown blocks and each block renders on its own: completed blocks render
 * once and are never touched again, so an update re-renders only the block
 * being written. The view stays in blocks for this message until the panel
 * unmounts, so finishing re-lays nothing out; a later mount of finished
 * thinking renders it in one piece.
 */
const useBlockView = ref(false);
const blockItems = shallowRef<readonly ThinkingBlockItem[]>([]);
/** Per-segment split state and the items built from it (not reactive). */
let segmentSplits: (ThinkingSegmentSplit | undefined)[] = [];
let segmentItems: ThinkingBlockItem[][] = [];
/** The text and tail state each segment's items were built from. */
let segmentBuilds: { text: string; tailFinal: boolean }[] = [];

function resetBlockView(): void {
  useBlockView.value = false;
  blockItems.value = [];
  segmentSplits = [];
  segmentItems = [];
  segmentBuilds = [];
}

function startBlockView(): void {
  if (useBlockView.value) return;
  useBlockView.value = true;
  rebuildBlocks();
}

/** Items for one segment, reusing the completed ones already built. */
function segmentBlockItems(
  segmentIndex: number,
  text: string,
  isLast: boolean,
): ThinkingBlockItem[] {
  const tailFinal = !isLast || !isStreaming.value;
  const built = segmentBuilds[segmentIndex];
  const cached = segmentItems[segmentIndex];
  // An earlier segment no longer changes: nothing to scan or slice.
  if (cached && built?.text === text && built.tailFinal === tailFinal)
    return cached;
  segmentBuilds[segmentIndex] = { text, tailFinal };
  const previous = segmentSplits[segmentIndex];
  const split = advanceThinkingSegment(previous, text);
  segmentSplits[segmentIndex] = split;
  const items =
    previous && split.starts === previous.starts
      ? (segmentItems[segmentIndex] ?? [])
      : [];
  segmentItems[segmentIndex] = items;
  const last = split.starts.length - 1;
  for (let index = 0; index <= last; index++) {
    const existing = items[index];
    const complete = !isLast || index < last;
    // Completed blocks keep their item, so their render is skipped.
    if (existing?.final && complete && index < items.length - 1) continue;
    const final = complete || tailFinal;
    const source = thinkingSegmentBlock(split, text, index);
    if (existing && existing.source === source && existing.final === final)
      continue;
    items[index] = {
      key: `${segmentIndex}:${index}`,
      source,
      final,
    };
  }
  items.length = last + 1;
  return items;
}

function rebuildBlocks(): void {
  if (!useBlockView.value) return;
  const segments = shownSegments.value;
  segmentSplits.length = Math.min(segmentSplits.length, segments.length);
  segmentItems.length = Math.min(segmentItems.length, segments.length);
  segmentBuilds.length = Math.min(segmentBuilds.length, segments.length);
  const next: ThinkingBlockItem[] = [];
  segments.forEach((text, segmentIndex) => {
    for (const item of segmentBlockItems(
      segmentIndex,
      text,
      segmentIndex === segments.length - 1,
    ))
      if (item.source) next.push(item);
  });
  blockItems.value = next;
}

watch([shownSegments, isStreaming], rebuildBlocks);

/** Which neighbouring renders block `index` continues the flow of. */
function flowJoinFor(
  index: number,
  count: number,
): "start" | "end" | "both" | undefined {
  if (count < 2) return undefined;
  if (index === 0) return "end";
  return index === count - 1 ? "start" : "both";
}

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
      if (previous) resetBlockView();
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
    if (mounted && streaming) startBlockView();
  },
  { immediate: true },
);
// A later mount starts over: the block view again while thinking streams, the
// single render once it is done.
watch(thinkingBody, (body, previous) => {
  if (!body && previous) resetBlockView();
});
onBeforeUnmount(() => {
  stopElapsedTimer();
  cancelThinkingUpdate();
});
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
          class="following-panel-fade no-scrollbar mt-3 max-h-64 overflow-y-auto overscroll-contain pl-6 pr-3 text-sm text-muted-foreground"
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
                :flow-join="flowJoinFor(index, blockItems.length)"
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
