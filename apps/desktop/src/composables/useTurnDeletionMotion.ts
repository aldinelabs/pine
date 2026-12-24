import { onScopeDispose } from "vue";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";

/** The fade is a prelude to the move, so it takes less than half of it. */
const FADE_MS = 200;
const FADE_EASING = "cubic-bezier(0.39, 0.575, 0.565, 1)";
/** Below this distance a move would not show. */
const MIN_MOVE_PX = 0.5;

const VIEWPORT = '[data-slot="message-scroller-viewport"]';
const CONTENT = '[data-slot="message-scroller-content"]';

/**
 * Plays a deleted turn out of the transcript: its messages fade where they
 * are, and once they are gone the rest glides into the room they left.
 */
export function useTurnDeletionMotion(container: () => HTMLElement | null) {
  const moves = new Set<Animation>();
  let observer: ResizeObserver | undefined;

  function stop(): void {
    observer?.disconnect();
    observer = undefined;
    for (const move of moves) move.cancel();
    moves.clear();
  }
  onScopeDispose(stop);

  /** The messages and the status rows under them, as they are laid out. */
  function rows(): HTMLElement[] {
    const content = container()?.querySelector<HTMLElement>(CONTENT);
    return content ? ([...content.children] as HTMLElement[]) : [];
  }

  async function fadeOut(messageIds: readonly string[]): Promise<void> {
    if (prefersReducedMotion()) return;
    const ids = new Set(messageIds);
    const fades = rows()
      .filter((row) => ids.has(row.dataset.messageId ?? ""))
      .map((row) =>
        row.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: FADE_MS,
          easing: FADE_EASING,
          fill: "forwards",
        }),
      );
    if (fades.length === 0) return;
    // A window that is not drawn does not finish its animations.
    await Promise.race([
      Promise.allSettled(fades.map(({ finished }) => finished)),
      new Promise((resolve) => setTimeout(resolve, FADE_MS * 2)),
    ]);
  }

  /**
   * Call right before the faded messages leave the transcript. The new places
   * are read from a ResizeObserver made now: it reports after the scroller's
   * own, which may still scroll in that frame, and before anything is painted.
   */
  function closeGap(): void {
    if (prefersReducedMotion() || typeof ResizeObserver === "undefined") return;
    const before = new Map(
      rows().map((row) => [row, row.getBoundingClientRect().top]),
    );
    stop();
    const root = container();
    const viewport = root?.querySelector<HTMLElement>(VIEWPORT);
    const content = root?.querySelector<HTMLElement>(CONTENT);
    if (!viewport || !content) return;
    observer = new ResizeObserver(() => {
      observer?.disconnect();
      observer = undefined;
      const view = viewport.getBoundingClientRect();
      const places = rows().map((row) => ({
        row,
        rect: row.getBoundingClientRect(),
      }));
      for (const { row, rect } of places) {
        const from = before.get(row);
        if (from === undefined) continue;
        // What was far away comes in from just outside the view.
        const distance = Math.max(
          -view.height,
          Math.min(view.height, from - rect.top),
        );
        if (Math.abs(distance) < MIN_MOVE_PX) continue;
        const top = Math.min(rect.top, rect.top + distance);
        const bottom = Math.max(rect.bottom, rect.bottom + distance);
        if (bottom < view.top || top > view.bottom) continue;
        const move = row.animate(
          [
            { transform: `translateY(${distance}px)` },
            { transform: "translateY(0)" },
          ],
          { duration: DURATION_MS, easing: EASE_OUT_EXPO },
        );
        moves.add(move);
        move.onfinish = move.oncancel = () => moves.delete(move);
      }
    });
    observer.observe(content);
  }

  return { closeGap, fadeOut };
}
