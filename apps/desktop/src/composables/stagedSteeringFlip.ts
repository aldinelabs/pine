import { nextTick } from "vue";
import {
  prefersReducedMotion,
  scrollAnimationStart,
} from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";

const LIST = '[data-slot="staged-steering-messages"]';
const ROW = '[data-slot="staged-steering-message"]';
/** Slower than the rise, so the fade stays visible along the way. */
const FADE_EASING = "cubic-bezier(0.39, 0.575, 0.565, 1)";
/** How long a held glide waits for the queue to answer. */
const HOLD_MS = 120;
/** Below this distance a glide would not show. */
const MIN_GLIDE_PX = 0.5;

interface Painted {
  list: DOMRect | undefined;
  rows: Map<HTMLElement, DOMRect>;
}

export interface GlideOptions {
  /** Rows that are new rise from here and fade in; without it they show. */
  origin?: () => DOMRect | null;
  /**
   * The messages are about to change as well: stay put until they do, rather
   * than set off one way and turn around. Glides by itself if nothing comes.
   */
  hold?: boolean;
  /**
   * The change also scrolls the transcript to a new turn. The glide then runs
   * on that scroll's clock, so the two cancel out for messages that stay put
   * below the transcript.
   */
  withScroll?: boolean;
}

export interface StagedSteeringFlip {
  /**
   * Call right before the layout around the staged messages changes. Those
   * that stay glide from where they are on screen to their new place (FLIP),
   * also when they are still gliding.
   */
  glide(options?: GlideOptions): void;
  cancel(): void;
}

/**
 * Glides the staged messages on the compositor. The new places are read from
 * a ResizeObserver made for each change: it reports after the transcript's
 * own observer, which may still scroll or resize its spacer in that frame,
 * and before anything is painted.
 */
export function createStagedSteeringFlip(
  container: () => HTMLElement | null,
): StagedSteeringFlip {
  const glides = new Map<HTMLElement, Animation>();
  const fades = new Set<Animation>();
  let pending: { painted: Painted; options: GlideOptions } | undefined;
  let observer: ResizeObserver | undefined;
  let releaseClip: (() => void) | undefined;

  const listElement = () =>
    container()?.querySelector<HTMLElement>(LIST) ?? undefined;
  const rowElements = (list: HTMLElement) => [
    ...list.querySelectorAll<HTMLElement>(ROW),
  ];

  function measure(): Painted {
    const list = listElement();
    return {
      list: list?.getBoundingClientRect(),
      rows: new Map(
        list
          ? rowElements(list).map((row) => [row, row.getBoundingClientRect()])
          : [],
      ),
    };
  }

  function stopGlides(): void {
    const running = [...glides.values()];
    glides.clear();
    for (const animation of running) animation.cancel();
    releaseClip?.();
  }

  /**
   * What follows the list in the transcript. Reaching further would add to
   * what can be scrolled. Not read from where the content ends on screen: the
   * tail can stick to the viewport while the content still scrolls there.
   */
  function roomBelow(list: HTMLElement, box: DOMRect): number {
    const tail = list.parentElement;
    const content = tail?.closest<HTMLElement>(
      '[data-slot="message-scroller-content"]',
    );
    if (!tail || !content) return 0;
    const padding =
      Number.parseFloat(getComputedStyle(content).paddingBottom) || 0;
    return Math.max(
      0,
      tail.getBoundingClientRect().bottom - box.bottom + padding,
    );
  }

  /**
   * The list clips its rows, so a list that shrinks would cut off the ones
   * that start outside its new box. Widen the box over the way they take
   * with padding that an equal negative margin takes back out of layout.
   */
  function widenClip(
    list: HTMLElement,
    box: DOMRect,
    { top, bottom }: { top: number; bottom: number },
  ): void {
    const style = getComputedStyle(list);
    const above = Math.max(0, box.top - top);
    const below = Math.min(
      Math.max(0, bottom - box.bottom),
      roomBelow(list, box),
    );
    const changes: Record<string, string> = {
      "max-height": `${(Number.parseFloat(style.maxHeight) || box.height) + above + below}px`,
      "margin-top": `${(Number.parseFloat(style.marginTop) || 0) - above}px`,
      "margin-bottom": `${(Number.parseFloat(style.marginBottom) || 0) - below}px`,
      "padding-top": `${above}px`,
      "padding-bottom": `${below}px`,
    };
    // A row on its way in counts as overflow; only a list that really
    // scrolls fades its edges.
    if (list.scrollHeight <= list.clientHeight + 1)
      changes["--scroll-fade-mask"] = "none";
    for (const [name, value] of Object.entries(changes))
      list.style.setProperty(name, value);
    releaseClip = () => {
      releaseClip = undefined;
      for (const name of Object.keys(changes)) list.style.removeProperty(name);
    };
  }

  function play(): void {
    observer?.disconnect();
    observer = undefined;
    if (!pending) return;
    const { painted, options } = pending;
    pending = undefined;
    stopGlides();
    const list = listElement();
    if (!list) return;
    const rows = rowElements(list);
    const added = rows.filter((row) => !painted.rows.has(row));
    const origin = options.origin?.() ?? null;
    // A message staged below a full list would arrive out of sight.
    if (origin && added.length > 0 && painted.rows.size > 0)
      list.scrollTop = list.scrollHeight;

    const box = list.getBoundingClientRect();
    const overflows = list.scrollHeight > list.clientHeight + 1;
    let lowest = painted.list?.bottom ?? box.bottom;
    const moves: { row: HTMLElement; y: number }[] = [];
    for (const row of rows) {
      const rect = row.getBoundingClientRect();
      const from = painted.rows.get(row);
      if (from) {
        moves.push({ row, y: from.top - rect.top });
      } else if (origin) {
        const y = origin.top - rect.top;
        moves.push({ row, y });
        lowest = Math.max(lowest, rect.bottom + y);
        const fade = row.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: DURATION_MS,
          easing: FADE_EASING,
        });
        fades.add(fade);
        fade.addEventListener("finish", () => fades.delete(fade));
      }
    }
    const moving = moves.filter(({ y }) => Math.abs(y) >= MIN_GLIDE_PX);
    if (moving.length === 0) return;
    widenClip(list, box, {
      top: overflows
        ? box.top
        : Math.min(painted.list?.top ?? box.top, box.top),
      bottom: lowest,
    });
    const viewport = list.closest<HTMLElement>(
      '[data-slot="message-scroller-viewport"]',
    );
    const scrollStart =
      options.withScroll && viewport
        ? scrollAnimationStart(viewport)
        : undefined;
    for (const { row, y } of moving) {
      const animation = row.animate(
        [{ transform: `translateY(${y}px)` }, { transform: "none" }],
        {
          duration: DURATION_MS,
          easing: EASE_OUT_EXPO,
          delay: options.hold ? HOLD_MS : 0,
          fill: "backwards",
        },
      );
      if (scrollStart !== undefined) animation.startTime = scrollStart;
      glides.set(row, animation);
      animation.addEventListener("finish", () => {
        if (glides.get(row) !== animation) return;
        glides.delete(row);
        if (glides.size === 0) releaseClip?.();
      });
    }
  }

  function glide(options: GlideOptions = {}): void {
    if (
      prefersReducedMotion() ||
      typeof HTMLElement.prototype.animate !== "function"
    )
      return;
    if (pending) {
      // Nothing was painted since: the first reading is what is on screen.
      pending.options = {
        origin: options.origin ?? pending.options.origin,
        hold: options.hold && pending.options.hold,
        withScroll: options.withScroll || pending.options.withScroll,
      };
      return;
    }
    const current = { painted: measure(), options };
    pending = current;
    void nextTick(() => {
      if (pending !== current) return;
      const list = listElement();
      if (!list) {
        pending = undefined;
        stopGlides();
        return;
      }
      observer = new ResizeObserver(play);
      observer.observe(list);
    });
  }

  function cancel(): void {
    pending = undefined;
    observer?.disconnect();
    observer = undefined;
    stopGlides();
    for (const fade of fades) fade.cancel();
    fades.clear();
  }

  return { glide, cancel };
}
