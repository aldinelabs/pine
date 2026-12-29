import { computed, onBeforeUnmount, ref, watch, type Ref } from "vue";
import { useFlipFollowScroll } from "@/composables/useFlipFollowScroll";
import { DURATION_MS } from "@/lib/motion";

/** Scroll position past which an edge counts as scrollable (fade shown). */
const FADE_EDGE_THRESHOLD = 1;
/** Within this distance of the end the panel follows again. */
const NEAR_END_PX = 24;

export interface FollowingPanelOptions {
  /** The scrolling element. It has no vertical padding. */
  panel: Readonly<Ref<HTMLElement | null>>;
  /** Its only child, whose height is the content's. */
  body: Readonly<Ref<HTMLElement | null>>;
  expanded: Readonly<Ref<boolean>>;
  /** Content is still being added at the end. */
  live: Readonly<Ref<boolean>>;
}

/**
 * A panel of limited height that glides to its newest content while `live`,
 * until the reader scrolls up in it; back at the end, it follows again. It
 * opens there at once for the reader: a glide would run through all of it. Pair
 * it with the `following-panel-fade` class and `data-scrollable`.
 */
export function useFollowingPanel({
  panel,
  body,
  expanded,
  live,
}: FollowingPanelOptions) {
  const isFollowing = ref(true);
  let hasUserIntent = false;
  /** Panel scroll range, measured after layout by the resize observer. */
  let range: number | undefined;
  /** The end the panel was last sent to, so a repeat report does nothing. */
  let lastPinTarget: number | undefined;
  /** The panel opened by itself: its next size report glides it to the end. */
  let pendingOpenPin = false;
  /**
   * The reader opened the panel: until then it unfolds and is put at the end,
   * also after what renders late. Infinity up to the first size report.
   */
  let unfoldsUntil = 0;
  /** Glides the body on the compositor; the panel scrolls once per update. */
  const glide = useFlipFollowScroll({
    scroller: () => panel.value,
    content: () => body.value,
  });
  let observer: ResizeObserver | undefined;
  const hasHiddenContentAbove = ref(false);
  const hasHiddenContentBelow = ref(false);

  /** Records which edges hide content; the fade attribute follows from it. */
  function updateScrollEdges(scrollTop: number, maxTop: number): void {
    const above = scrollTop > FADE_EDGE_THRESHOLD;
    const below = maxTop - scrollTop > FADE_EDGE_THRESHOLD;
    if (hasHiddenContentAbove.value !== above)
      hasHiddenContentAbove.value = above;
    if (hasHiddenContentBelow.value !== below)
      hasHiddenContentBelow.value = below;
  }

  /**
   * While following, the end is never faded: the newest line sits at the
   * bottom edge and must stay readable. Content that grows below the edge
   * before the panel glides to it would otherwise flicker the fade on with
   * every update.
   */
  const scrollableAttr = computed(() => {
    const below =
      hasHiddenContentBelow.value && !(live.value && isFollowing.value);
    const edges = [
      hasHiddenContentAbove.value && "start",
      below && "end",
    ].filter(Boolean);
    return edges.length > 0 ? edges.join(" ") : undefined;
  });

  /**
   * Runs after layout whenever the content grows or reflows, so the
   * measurements here force no extra layout. While following the panel glides
   * to the end: one scroll write and one compositor animation per update,
   * nothing per frame. When the reader opens it, the scroll write alone puts
   * it there before the first frame shows.
   */
  function handleBodyResize(): void {
    if (!panel.value || !body.value) return;
    // The body's layout height ignores the glide's transform, which a
    // scrollHeight read would include.
    const target = Math.max(
      0,
      body.value.offsetHeight - panel.value.clientHeight,
    );
    range = target;
    updateScrollEdges(panel.value.scrollTop, target);
    if (!expanded.value) return;
    if (unfoldsUntil === Infinity)
      unfoldsUntil = performance.now() + DURATION_MS;
    const isOpening = performance.now() < unfoldsUntil;
    const pin =
      isOpening || pendingOpenPin || (live.value && isFollowing.value);
    if (!pin || target === lastPinTarget) return;
    const shrank =
      !pendingOpenPin && lastPinTarget !== undefined && target < lastPinTarget;
    pendingOpenPin = false;
    lastPinTarget = target;
    // Content that folds shrinks a little every frame. The end keeps its
    // place with the scroll write alone, and a running glide plays on:
    // starting it over each frame would hold it at its first offset.
    if (isOpening) jumpTo(target);
    else if (shrank) panel.value.scrollTo({ top: target, behavior: "instant" });
    else glide.glideTo(target);
  }

  function jumpTo(top: number): void {
    glide.cancel();
    panel.value?.scrollTo({ top, behavior: "instant" });
  }

  /** Follow the end again, as before the reader scrolled. */
  function resume(): void {
    isFollowing.value = true;
  }

  /** The next size report (the first one after mounting) glides to the end. */
  function pinOnNextResize(): void {
    pendingOpenPin = true;
    lastPinTarget = undefined;
  }

  /** The reader opened the panel: show the end and follow it. */
  function openAtEnd(): void {
    resume();
    lastPinTarget = undefined;
    unfoldsUntil = Infinity;
    // Reopened before the fold finished: the body never left, so no size
    // report follows; the last measured range still holds.
    if (range === undefined) return;
    unfoldsUntil = performance.now() + DURATION_MS;
    lastPinTarget = range;
    jumpTo(range);
  }

  function handleScroll(event: Event): void {
    const element = event.currentTarget as HTMLElement;
    // The range comes from the last resize report; only the position is read.
    const maxTop =
      range ?? Math.max(0, element.scrollHeight - element.clientHeight);
    const scrollTop = element.scrollTop;
    updateScrollEdges(scrollTop, maxTop);
    if (maxTop - scrollTop <= NEAR_END_PX) isFollowing.value = true;
    else if (hasUserIntent) isFollowing.value = false;
    hasUserIntent = false;
  }

  /** The user takes over: a running glide stops where it shows. */
  function markUserIntent(): void {
    hasUserIntent = true;
    unfoldsUntil = 0;
    glide.interrupt();
  }

  watch(expanded, (open) => {
    if (open) return;
    unfoldsUntil = 0;
    glide.interrupt();
  });
  watch(
    body,
    (element, previous) => {
      if (previous) observer?.unobserve(previous);
      if (!element) {
        // The panel unmounted on collapse; it remeasures when it mounts again.
        glide.cancel();
        range = undefined;
        lastPinTarget = undefined;
        return;
      }
      if (typeof ResizeObserver === "undefined") return;
      observer ??= new ResizeObserver(handleBodyResize);
      observer.observe(element);
    },
    { immediate: true },
  );
  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = undefined;
  });

  return {
    scrollableAttr,
    handleScroll,
    markUserIntent,
    openAtEnd,
    pinOnNextResize,
    resume,
  };
}
