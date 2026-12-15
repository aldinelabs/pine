import { onScopeDispose, watch, type Ref } from "vue";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";

const GLIDE = { duration: DURATION_MS, easing: EASE_OUT_EXPO };
/** Short enough that in a quick run of changes only the last two parts show
 * at a time, rather than a pile of them. */
const FADE = { duration: DURATION_MS / 2, easing: EASE_OUT_EXPO };

interface Place {
  left: number;
  top: number;
  width: number;
}

/**
 * Motion for a line whose parts are replaced at any pace (FLIP). Where each
 * part shows is recorded in a resize observer: after layout and before
 * paint, so nothing forces a layout and no frame shows a part out of place.
 *
 * A part marked `data-swap` crossfades in its `<Transition :css="false">`:
 * the new one takes its place at once, while the old one stays pinned where
 * it showed, at the width it had, and fades from the opacity it had reached.
 * `tail`, which follows the parts, glides from wherever it shows to its new
 * place. A change may come at any moment of the one before.
 *
 * `line` is the offset parent of them all. Nothing is observed until `active`
 * is first true, so a line that never changed costs nothing.
 */
export function useLineSwap({
  line,
  tail,
  active,
}: {
  line: Readonly<Ref<HTMLElement | null>>;
  tail: Readonly<Ref<HTMLElement | null>>;
  active: Readonly<Ref<boolean>>;
}) {
  const places = new Map<string, Place>();
  let tailPlace: Place | undefined;
  let glide: Animation | undefined;
  let observer: ResizeObserver | undefined;

  function placeOf(element: HTMLElement): Place {
    return {
      left: element.offsetLeft,
      top: element.offsetTop,
      width: element.offsetWidth,
    };
  }

  function moveTail(element: HTMLElement, container: HTMLElement): void {
    const previous = tailPlace;
    const next = placeOf(element);
    tailPlace = next;
    // Onto another line there is no path to glide along.
    if (!previous || previous.top !== next.top) {
      glide?.cancel();
      return;
    }
    if (previous.left === next.left) return;
    // How far a running glide still is from the place it was heading for.
    const remaining =
      glide?.playState === "running"
        ? element.getBoundingClientRect().left -
          container.getBoundingClientRect().left -
          next.left
        : 0;
    glide?.cancel();
    if (prefersReducedMotion() || typeof element.animate !== "function") return;
    const from = previous.left + remaining - next.left;
    glide = element.animate(
      [{ transform: `translateX(${from}px)` }, { transform: "none" }],
      GLIDE,
    );
  }

  function handleResize(): void {
    const container = line.value;
    if (!container) return;
    places.clear();
    for (const part of container.querySelectorAll<HTMLElement>("[data-swap]"))
      places.set(part.dataset.swap!, placeOf(part));
    if (tail.value) moveTail(tail.value, container);
  }

  function onEnter(element: Element, done: () => void): void {
    if (prefersReducedMotion() || typeof element.animate !== "function") {
      done();
      return;
    }
    element
      .animate([{ opacity: 0 }, { opacity: 1 }], FADE)
      .finished.then(done, done);
  }

  function onLeave(element: Element, done: () => void): void {
    const node = element as HTMLElement;
    const place = places.get(node.dataset.swap ?? "");
    if (
      !place ||
      prefersReducedMotion() ||
      typeof node.animate !== "function"
    ) {
      done();
      return;
    }
    // No longer a part of the line, only its image.
    delete node.dataset.swap;
    node.ariaHidden = "true";
    Object.assign(node.style, {
      position: "absolute",
      left: `${place.left}px`,
      top: `${place.top}px`,
      width: `${place.width}px`,
      pointerEvents: "none",
    });
    // Without a first keyframe it starts from what shows, mid-fade or not.
    node
      .animate([{ opacity: 0 }], { ...FADE, fill: "forwards" })
      .finished.then(done, done);
  }

  watch(
    [line, active],
    ([container, isActive]) => {
      if (!container || (!isActive && !observer)) return;
      if (typeof ResizeObserver === "undefined") return;
      observer?.disconnect();
      observer = new ResizeObserver(handleResize);
      observer.observe(container);
    },
    { immediate: true, flush: "post" },
  );
  onScopeDispose(() => {
    observer?.disconnect();
    glide?.cancel();
  });

  return { onEnter, onLeave };
}
