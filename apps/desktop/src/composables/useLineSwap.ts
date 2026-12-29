import { onScopeDispose, watch, type Ref } from "vue";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";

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
 * A change may come at any moment of the one before. Parts may nest: one that
 * goes takes those in it along.
 *
 * `line` is the offset parent of them all. Nothing is observed until `active`
 * is first true, so a line that never changed costs nothing.
 */
export function useLineSwap({
  line,
  active,
}: {
  line: Readonly<Ref<HTMLElement | null>>;
  active: Readonly<Ref<boolean>>;
}) {
  const places = new Map<string, Place>();
  let observer: ResizeObserver | undefined;

  function handleResize(): void {
    const container = line.value;
    if (!container) return;
    places.clear();
    const origin = container.getBoundingClientRect();
    for (const part of container.querySelectorAll<HTMLElement>("[data-swap]")) {
      const { left, top, width } = part.getBoundingClientRect();
      places.set(part.dataset.swap!, {
        left: left - origin.left,
        top: top - origin.top,
        width,
      });
    }
  }

  /**
   * Watches the parts in `root` and what stands before each: a timer that
   * gets narrower moves the text after it, while a line that is cut off at
   * its end keeps its width. Watching also records the places once.
   */
  function observeParts(root: HTMLElement): void {
    if (!observer) return;
    const parts = [...root.querySelectorAll<HTMLElement>("[data-swap]")];
    if (root.dataset.swap) parts.push(root);
    for (const part of parts) {
      observer.observe(part);
      const before = part.previousElementSibling;
      if (before) observer.observe(before);
    }
  }

  /** The images of parts that are fading out, by their name. */
  const leaving = new Map<string, HTMLElement>();

  function onEnter(element: Element, done: () => void): void {
    observeParts(element as HTMLElement);
    fadeIn(element, done);
  }

  function fadeIn(element: Element, done: () => void): void {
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
    const name = node.dataset.swap!;
    leaving.set(name, node);
    // No longer a part of the line, only its image.
    delete node.dataset.swap;
    for (const part of node.querySelectorAll<HTMLElement>("[data-swap]"))
      delete part.dataset.swap;
    // Images still fading inside it are placed from it from now on.
    for (const image of leaving.values())
      if (image !== node && node.contains(image)) {
        image.style.left = `${Number.parseFloat(image.style.left) - place.left}px`;
        image.style.top = `${Number.parseFloat(image.style.top) - place.top}px`;
      }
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
      .finished.then(done, done)
      .finally(() => {
        if (leaving.get(name) === node) leaving.delete(name);
      });
  }

  /**
   * `onEnter` for a part that looks the same each time, like the chevron: it
   * only crossfades when it has moved.
   */
  function onEnterIfMoved(element: Element, done: () => void): void {
    const node = element as HTMLElement;
    observeParts(node);
    const old = leaving.get(node.dataset.swap ?? "");
    if (
      !old ||
      Math.abs(node.offsetLeft - Number.parseFloat(old.style.left)) > 1 ||
      Math.abs(node.offsetTop - Number.parseFloat(old.style.top)) > 1
    ) {
      fadeIn(element, done);
      return;
    }
    for (const fade of old.getAnimations()) fade.finish();
    done();
  }

  watch(
    [line, active],
    ([container, isActive]) => {
      if (!container || (!isActive && !observer)) return;
      if (typeof ResizeObserver === "undefined") return;
      observer?.disconnect();
      observer = new ResizeObserver(handleResize);
      observer.observe(container);
      observeParts(container);
    },
    { immediate: true, flush: "post" },
  );
  onScopeDispose(() => observer?.disconnect());

  return { onEnter, onEnterIfMoved, onLeave };
}
