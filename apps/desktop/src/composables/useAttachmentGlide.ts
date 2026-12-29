import { nextTick, onMounted, watch } from "vue";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";

const FADE_MS = 300;

/**
 * Motion for the composer's row of attachments (FLIP). The row jumps to its
 * end when one is added, while the cards glide from where they were on screen
 * to where they are now, the new ones along with them. Measured on screen, so
 * another change on the way goes on from there.
 */
export function useAttachmentGlide(options: {
  row: () => HTMLElement | undefined;
  keys: () => string[];
  isOn: () => boolean;
}): void {
  let glides: Animation[] = [];
  const cards = () => [...(options.row()?.children ?? [])] as HTMLElement[];
  const leftOf = (card: HTMLElement) => card.getBoundingClientRect().left;
  const showEnd = () => {
    const row = options.row();
    if (row) row.scrollLeft = row.scrollWidth;
  };

  /** The row snaps to its cards, also to moving ones, which undoes the move. */
  const snap = (isOn: boolean) => {
    const row = options.row();
    if (row) row.style.scrollSnapType = isOn ? "" : "none";
  };

  onMounted(() => {
    if (options.isOn()) showEnd();
  });

  // Runs before the row changes, so what it measures is what was seen.
  watch(options.keys, async (keys, before) => {
    if (!options.isOn()) return;
    const from = new Map(cards().map((card) => [card, leftOf(card)]));
    await nextTick();
    for (const glide of glides) glide.cancel();
    glides = [];
    snap(true);
    if (keys.some((key) => !before.includes(key))) showEnd();
    if (prefersReducedMotion()) return;

    const moves = cards().map((card) => {
      const left = from.get(card);
      const isNew = left === undefined;
      return { card, isNew, by: isNew ? 0 : left - leftOf(card) };
    });
    // New cards come in as far as the ones beside them move.
    const along = moves.filter(({ isNew }) => !isNew).at(-1)?.by ?? 0;
    for (const { card, isNew, by } of moves) {
      if (isNew)
        card.animate?.([{ opacity: 0 }, { opacity: 1 }], {
          duration: FADE_MS,
          easing: "ease-out",
        });
      const distance = isNew ? along : by;
      if (Math.abs(distance) < 0.5) continue;
      const glide = card.animate?.(
        [{ transform: `translateX(${distance}px)` }, { transform: "none" }],
        { duration: DURATION_MS, easing: EASE_OUT_EXPO },
      );
      if (glide) glides.push(glide);
    }
    if (glides.length === 0) return;
    snap(false);
    const running = glides;
    // A glide that was cut short leaves this to the one after it.
    void Promise.all(running.map(({ finished }) => finished)).then(
      () => {
        if (glides === running) snap(true);
      },
      () => undefined,
    );
  });
}
