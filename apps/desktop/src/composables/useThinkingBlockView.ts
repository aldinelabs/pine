import {
  computed,
  onScopeDispose,
  ref,
  shallowRef,
  watch,
  type Ref,
} from "vue";
import {
  advanceThinkingSegment,
  thinkingSegmentBlock,
  type ThinkingSegmentSplit,
} from "@/lib/thinkingBlocks";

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

interface ThinkingBlockItem {
  key: string;
  source: string;
  final: boolean;
}

/** Which neighbouring renders block `index` continues the flow of. */
export function thinkingFlowJoin(
  index: number,
  count: number,
): "start" | "end" | "both" | undefined {
  if (count < 2) return undefined;
  if (index === 0) return "end";
  return index === count - 1 ? "start" : "both";
}

/**
 * What a live thinking panel renders: the text at a limited pace, split into
 * Markdown blocks once `start` is called. Each entry of `segments` is one
 * thinking content block.
 */
export function useThinkingBlockView(
  segments: Readonly<Ref<readonly string[]>>,
  isStreaming: Readonly<Ref<boolean>>,
) {
  /**
   * The thinking the panel renders. While thinking streams it follows
   * `segments` at most every `THINKING_UPDATE_INTERVAL_MS`: the first
   * change after a quiet interval shows at once, later ones wait for one
   * pending timer, so a fast stream re-renders the Markdown and moves the
   * panel at most ten times a second, however often the store flushes. Anything else
   * (thinking finished, another message) shows at once.
   */
  const shownSegments = shallowRef<readonly string[]>(segments.value);
  /** The finished view renders every segment in one piece. */
  const shownText = computed(() => shownSegments.value.join("\n"));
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
    if (!sameSegments(shownSegments.value, segments.value))
      shownSegments.value = segments.value;
  }

  watch(segments, () => {
    if (!isStreaming.value) {
      showThinkingText();
      return;
    }
    if (thinkingUpdateTimer !== undefined) return;
    const wait =
      lastThinkingUpdateAt + THINKING_UPDATE_INTERVAL_MS - Date.now();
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

  function reset(): void {
    useBlockView.value = false;
    blockItems.value = [];
    segmentSplits = [];
    segmentItems = [];
    segmentBuilds = [];
  }

  function start(): void {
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
    const shown = shownSegments.value;
    segmentSplits.length = Math.min(segmentSplits.length, shown.length);
    segmentItems.length = Math.min(segmentItems.length, shown.length);
    segmentBuilds.length = Math.min(segmentBuilds.length, shown.length);
    const next: ThinkingBlockItem[] = [];
    shown.forEach((text, segmentIndex) => {
      for (const item of segmentBlockItems(
        segmentIndex,
        text,
        segmentIndex === shown.length - 1,
      ))
        if (item.source) next.push(item);
    });
    blockItems.value = next;
  }

  watch([shownSegments, isStreaming], rebuildBlocks);

  onScopeDispose(cancelThinkingUpdate);

  return { useBlockView, blockItems, shownText, start, reset };
}
