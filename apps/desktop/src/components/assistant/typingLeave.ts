import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_IN_EXPO } from "@/lib/motion";

/**
 * The typing bubble's arrival played backward, for a turn that ends without
 * a message: one that rose from the composer sinks back into it as it
 * fades; one joined under a reply fades where it is. The room it took
 * closes over the same time, gap included, so nothing below or around it
 * jumps when it is gone.
 *
 * `item` is the typing bubble's row; `data-joined` says how it came in.
 */
export function leaveTypingBubble(item: Element, done: () => void): void {
  const row = item as HTMLElement;
  const bubble = row.querySelector<HTMLElement>('[data-slot="bubble"]');
  if (!bubble || typeof row.animate !== "function" || prefersReducedMotion()) {
    done();
    return;
  }
  const timing = { duration: DURATION_MS, easing: EASE_IN_EXPO };
  const joined = row.dataset.joined !== undefined;
  const composer = row
    .closest(".session-layout")
    ?.querySelector('[data-slot="session-composer"]');
  const sink =
    !joined && composer
      ? Math.max(
          0,
          composer.getBoundingClientRect().top -
            bubble.getBoundingClientRect().top,
        )
      : 0;
  bubble
    .animate(
      [
        { transform: "none", opacity: 1 },
        {
          transform: sink > 1 ? `translateY(${sink}px)` : "none",
          opacity: 0,
        },
      ],
      { ...timing, fill: "forwards" },
    )
    .finished?.catch(() => {});

  // Closes its height and the list's gap in front of it.
  const style = getComputedStyle(row);
  const gap = parseFloat(
    row.parentElement ? getComputedStyle(row.parentElement).rowGap : "0",
  );
  const collapse = row.animate(
    [
      { height: `${row.offsetHeight}px`, marginTop: style.marginTop },
      { height: "0px", marginTop: `${-(Number.isFinite(gap) ? gap : 0)}px` },
    ],
    { ...timing, fill: "forwards" },
  );
  collapse.addEventListener("finish", () => done(), { once: true });
  collapse.addEventListener("cancel", () => done(), { once: true });
}
