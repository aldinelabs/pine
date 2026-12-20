import { nextTick, onBeforeUnmount } from "vue";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import { ReorderGeometry } from "@/lib/projectOrder";

/** How far the pointer travels before a press becomes a drag. */
const DRAG_THRESHOLD_PX = 4;
/** The band at the list's edges that scrolls it, and its fastest speed. */
const SCROLL_EDGE_PX = 40;
const SCROLL_PX_PER_MS = 0.9;
const GLIDE = `${DURATION_MS}ms ${EASE_OUT_EXPO}`;
const FOLDED = "inset(0px 0px 100%)";
/** The folding sessions fade ahead of the title moving off over them. */
const FADE_OUT_MS = 150;
const UNFOLDED = "inset(0px)";

interface Drag {
  id: string;
  item: HTMLElement;
  button: HTMLElement;
  pointerId: number;
  viewport: HTMLElement;
  viewportTop: number;
  viewportBottom: number;
  scroll: number;
  maxScroll: number;
  pointerY: number;
  /** The title's top minus the pointer's place in the scrolled content. */
  grab: number;
  geometry: ReorderGeometry;
  slot: number;
  offsets: Map<string, number>;
  resize: ResizeObserver | undefined;
  frame: number;
  lastFrameAt: number;
  restore: () => void;
}

const prefersReducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
const offsetOf = (px: number) => (px ? `translate3d(0, ${px}px, 0)` : "");

/**
 * Dragging a project's title to reorder the sidebar's projects.
 *
 * A drag moves everything with transforms, which the compositor animates: the
 * dragged project folds to its title by clipping its sessions while the ones
 * below close up, and the rest step aside. The layout is read once when the
 * drag starts (and again only when the list itself changes size) and changes
 * once, when the project is dropped. Styles are set on the elements rather
 * than through state, because rendering the list again costs far more than a
 * frame.
 *
 * Items are the `[data-project-item]` children of one list, each holding its
 * title's button and, last, its collapsible content.
 */
export function useProjectReorder(options: {
  /**
   * Holds the order the list shows now, so updates arriving during the drag
   * do not shuffle it. Returns how to undo that.
   */
  hold: () => () => void;
  reorder: (projectIds: string[]) => void;
}) {
  let drag: Drag | undefined;
  let stopPress: (() => void) | undefined;
  let settleTimer: ReturnType<typeof setTimeout> | undefined;

  const itemsOf = (list: Element) =>
    [...list.children].filter(
      (child): child is HTMLElement =>
        child instanceof HTMLElement && child.dataset.projectItem !== undefined,
    );
  const idOf = (item: HTMLElement) => item.dataset.projectItem!;
  const contentOf = (item: HTMLElement) =>
    item.querySelector<HTMLElement>(
      ":scope > [data-slot=collapsible-content]",
    ) ?? undefined;

  function setTransition(element: HTMLElement, value: string): void {
    element.style.transition = prefersReducedMotion() ? "none" : value;
  }

  function measure(item: HTMLElement, id: string): ReorderGeometry {
    const list = item.parentElement!;
    return new ReorderGeometry(
      itemsOf(list).map((element) => ({
        id: idOf(element),
        top: element.offsetTop,
        height: element.offsetHeight,
      })),
      id,
      item.offsetHeight - (contentOf(item)?.offsetHeight ?? 0),
      Number.parseFloat(getComputedStyle(list).rowGap) || 0,
    );
  }

  function press(event: PointerEvent): void {
    // Touch scrolls the list, and Control-click opens the menu on macOS.
    if (event.button !== 0 || event.ctrlKey || event.pointerType === "touch")
      return;
    const button = event.currentTarget as HTMLElement;
    const item = button.closest<HTMLElement>("[data-project-item]");
    if (!item) return;
    stopPress?.();

    const { pointerId, clientY: startY } = event;
    const listeners = new AbortController();
    const { signal } = listeners;
    stopPress = () => {
      listeners.abort();
      stopPress = undefined;
    };
    const onPointer = (
      type: "pointermove" | "pointerup" | "pointercancel",
      listener: (event: PointerEvent) => void,
    ) =>
      window.addEventListener(
        type,
        (next) => {
          if (next.pointerId === pointerId) listener(next);
        },
        { signal },
      );
    let dragged = false;
    onPointer("pointermove", (next) => {
      if (drag) {
        drag.pointerY = next.clientY;
        schedule();
      } else if (
        !dragged &&
        Math.abs(next.clientY - startY) >= DRAG_THRESHOLD_PX
      ) {
        dragged = true;
        begin(item, button, next, startY);
      }
    });
    onPointer("pointerup", () => {
      stopPress?.();
      if (dragged) swallowClick();
      finish(true);
    });
    onPointer("pointercancel", () => {
      stopPress?.();
      finish(false);
    });
    // The browser's own drag, such as of selected text, would end this one.
    window.addEventListener("dragstart", (next) => next.preventDefault(), {
      signal,
      capture: true,
    });
    window.addEventListener("blur", () => finish(false), { signal });
    window.addEventListener(
      "keydown",
      (next) => {
        if (!drag || next.key !== "Escape") return;
        next.preventDefault();
        next.stopPropagation();
        finish(false);
      },
      { signal, capture: true },
    );
  }

  /** The click that ends a drag would collapse the project. */
  function swallowClick(): void {
    const swallow = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(
      () => window.removeEventListener("click", swallow, { capture: true }),
      0,
    );
  }

  function begin(
    item: HTMLElement,
    button: HTMLElement,
    event: PointerEvent,
    startY: number,
  ): void {
    const viewport = item.closest<HTMLElement>(
      "[data-slot=scroll-area-viewport]",
    );
    if (!viewport || itemsOf(item.parentElement!).length < 2) return;
    clearTimeout(settleTimer);
    const id = idOf(item);
    const geometry = measure(item, id);
    const bounds = viewport.getBoundingClientRect();
    const scroll = viewport.scrollTop;
    // A project grabbed again while it settles is not where the layout has it.
    const transform = getComputedStyle(item).transform;
    const settling =
      transform && transform !== "none" ? new DOMMatrix(transform).m42 : 0;
    drag = {
      id,
      item,
      button,
      pointerId: event.pointerId,
      viewport,
      viewportTop: bounds.top,
      viewportBottom: bounds.bottom,
      scroll,
      maxScroll: viewport.scrollHeight - viewport.clientHeight,
      pointerY: event.clientY,
      grab: geometry.dragged.top + settling - startY - scroll,
      geometry,
      slot: -1,
      offsets: new Map(),
      resize: undefined,
      frame: 0,
      lastFrameAt: 0,
      restore: options.hold(),
    };
    // Captured, the pointer neither highlights nor opens what it passes over.
    button.setPointerCapture?.(event.pointerId);
    item.dataset.dragging = "held";
    item.style.zIndex = "10";
    item.style.willChange = "transform";
    item.style.transition = "none";
    const content = contentOf(item);
    if (content) {
      content.style.clipPath ||= UNFOLDED;
      setTransition(
        content,
        `clip-path ${GLIDE}, opacity ${FADE_OUT_MS}ms ease-out`,
      );
      // Read back, so that the fold starts from the unclipped state.
      void getComputedStyle(content).clipPath;
      content.style.clipPath = FOLDED;
      content.style.opacity = "0";
    }
    viewport.addEventListener("scroll", followScroll, { passive: true });
    if (typeof ResizeObserver === "function") {
      // Sessions and projects can come and go meanwhile. Observers run right
      // after layout, so measuring here forces none.
      let first = true;
      drag.resize = new ResizeObserver(() => {
        if (!first) remeasure();
        first = false;
      });
      drag.resize.observe(item.parentElement!);
    }
    place();
  }

  function remeasure(): void {
    if (!drag) return;
    if (!drag.item.isConnected) {
      finish(false);
      return;
    }
    drag.geometry = measure(drag.item, drag.id);
    drag.maxScroll = drag.viewport.scrollHeight - drag.viewport.clientHeight;
    drag.slot = -1;
    schedule();
  }

  function followScroll(): void {
    if (!drag) return;
    const { scrollTop } = drag.viewport;
    // Not the list's own edge scrolling, which the browser only rounds.
    if (Math.abs(scrollTop - drag.scroll) > 1) {
      drag.scroll = scrollTop;
      schedule();
    }
  }

  function schedule(): void {
    if (drag && !drag.frame) drag.frame = requestAnimationFrame(onFrame);
  }

  function onFrame(now: number): void {
    if (!drag) return;
    drag.frame = 0;
    const elapsed = drag.lastFrameAt ? Math.min(now - drag.lastFrameAt, 32) : 0;
    drag.lastFrameAt = now;
    const above = drag.viewportTop + SCROLL_EDGE_PX - drag.pointerY;
    const below = drag.pointerY - (drag.viewportBottom - SCROLL_EDGE_PX);
    const push = above > 0 ? -above : Math.max(below, 0);
    const target = Math.min(
      Math.max(
        drag.scroll +
          Math.max(-1, Math.min(1, push / SCROLL_EDGE_PX)) *
            SCROLL_PX_PER_MS *
            elapsed,
        0,
      ),
      drag.maxScroll,
    );
    if (target !== drag.scroll) {
      drag.scroll = target;
      drag.viewport.scrollTop = target;
    }
    place();
    // The first frame of a push has no time to go by yet.
    if (push && (!elapsed || (target > 0 && target < drag.maxScroll)))
      schedule();
    else drag.lastFrameAt = 0;
  }

  /** Puts the dragged title under the pointer and the others around it. */
  function place(): void {
    if (!drag) return;
    const { geometry, item } = drag;
    const top = geometry.clamp(drag.grab + drag.pointerY + drag.scroll);
    item.style.transform = offsetOf(top - geometry.dragged.top);
    const slot = geometry.slotAt(top);
    if (slot === drag.slot) return;
    drag.slot = slot;
    const offsets = geometry.offsets(slot);
    for (const other of itemsOf(item.parentElement!)) {
      const offset = offsets.get(idOf(other));
      if (offset === undefined || offset === drag.offsets.get(idOf(other)))
        continue;
      setTransition(other, `transform ${GLIDE}`);
      other.style.transform = offsetOf(offset);
    }
    drag.offsets = offsets;
  }

  function finish(drop: boolean): void {
    if (!drag) return;
    const ended = drag;
    if (drop) place();
    drag = undefined;
    cancelAnimationFrame(ended.frame);
    ended.resize?.disconnect();
    ended.viewport.removeEventListener("scroll", followScroll);
    if (ended.button.hasPointerCapture?.(ended.pointerId))
      ended.button.releasePointerCapture(ended.pointerId);
    ended.item.dataset.dragging = "settling";
    const content = contentOf(ended.item);
    if (content) {
      // Moving the project in the document ends its transitions, so a fold
      // still under way is kept where it is.
      const { clipPath, opacity } = getComputedStyle(content);
      content.style.clipPath = clipPath;
      content.style.opacity = opacity;
    }
    const list = ended.item.parentElement;
    if (!list) {
      ended.restore();
      return;
    }
    void glide(list, () => {
      if (drop && ended.slot >= 0)
        options.reorder(ended.geometry.order(ended.slot));
      else ended.restore();
    });
  }

  /**
   * Changes the order and lets every project glide from where it is seen to
   * its new place. The one layout this reads is the one the change needs.
   */
  async function glide(
    list: Element,
    change: () => void,
    keepFocusInView = false,
  ): Promise<void> {
    clearTimeout(settleTimer);
    const before = new Map(
      itemsOf(list).map((item) => [item, item.getBoundingClientRect().top]),
    );
    const focused = document.activeElement;
    change();
    await nextTick();
    // Moving a focused element in the document drops its focus.
    if (
      focused instanceof HTMLElement &&
      list.contains(focused) &&
      document.activeElement !== focused
    )
      focused.focus({ preventScroll: !keepFocusInView });

    const items = itemsOf(list);
    for (const item of items) {
      item.style.transition = "none";
      item.style.transform = "";
      item.style.willChange = "";
      const content = contentOf(item);
      if (content) content.style.transition = "none";
    }
    // Moving an element in the document also starts its CSS animations over,
    // which would expand every moved project from nothing.
    for (const item of items)
      for (const animation of item.getAnimations?.({ subtree: true }) ?? [])
        if (
          "animationName" in animation &&
          (animation.effect as KeyframeEffect).target?.matches(
            "[data-slot=collapsible-content]",
          )
        )
          animation.finish();

    const moves = items.map((item) => {
      const from = before.get(item);
      return from === undefined ? 0 : from - item.getBoundingClientRect().top;
    });
    items.forEach((item, index) => {
      item.style.transform = offsetOf(moves[index]);
    });
    // Commits the starting offsets: a style pass, with no layout to do.
    if (items[0]) void getComputedStyle(items[0]).transform;
    items.forEach((item, index) => {
      const content = contentOf(item);
      if (content?.style.clipPath) {
        void getComputedStyle(content).clipPath;
        setTransition(content, `clip-path ${GLIDE}, opacity ${GLIDE}`);
        content.style.clipPath = UNFOLDED;
        content.style.opacity = "1";
      }
      if (!moves[index]) return;
      setTransition(item, `transform ${GLIDE}`);
      item.style.transform = "";
    });
    settleTimer = setTimeout(() => {
      for (const item of itemsOf(list)) clear(item);
    }, DURATION_MS);
  }

  function clear(item: HTMLElement): void {
    delete item.dataset.dragging;
    item.style.transition = "";
    item.style.transform = "";
    item.style.zIndex = "";
    item.style.willChange = "";
    const content = contentOf(item);
    if (!content) return;
    content.style.transition = "";
    content.style.clipPath = "";
    content.style.opacity = "";
  }

  /** Moves the focused project one place with the keyboard. */
  function step(event: KeyboardEvent, by: -1 | 1): void {
    const item = (event.currentTarget as HTMLElement).closest<HTMLElement>(
      "[data-project-item]",
    );
    if (!item || drag) return;
    const list = item.parentElement!;
    const ids = itemsOf(list).map(idOf);
    const from = ids.indexOf(idOf(item));
    if (!(from + by in ids)) return;
    ids.splice(from, 1);
    ids.splice(from + by, 0, idOf(item));
    void glide(list, () => options.reorder(ids), true);
  }

  /** Runs a change of order made elsewhere, such as from a menu. */
  function animate(change: () => void): void {
    const list = document.querySelector("[data-project-item]")?.parentElement;
    if (list && !drag) void glide(list, change);
    else change();
  }

  onBeforeUnmount(() => {
    stopPress?.();
    clearTimeout(settleTimer);
    if (!drag) return;
    cancelAnimationFrame(drag.frame);
    drag.resize?.disconnect();
    drag.viewport.removeEventListener("scroll", followScroll);
    drag.restore();
    drag = undefined;
  });

  return { press, step, animate };
}
