import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";

/**
 * Fades a piece of the new-session welcome out where it stands, once the
 * first message is sent. It leaves the layout at once, so the message takes
 * its place without waiting for it.
 */
export function leaveWelcome(welcome: Element, done: () => void): void {
  const element = welcome as HTMLElement;
  if (typeof element.animate !== "function" || prefersReducedMotion()) {
    done();
    return;
  }
  const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = element;
  Object.assign(element.style, {
    position: "absolute",
    left: `${offsetLeft}px`,
    top: `${offsetTop}px`,
    width: `${offsetWidth}px`,
    height: `${offsetHeight}px`,
    margin: "0",
    pointerEvents: "none",
  });
  const fade = element.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: DURATION_MS,
    easing: EASE_OUT_EXPO,
    fill: "forwards",
  });
  fade.addEventListener("finish", () => done(), { once: true });
  fade.addEventListener("cancel", () => done(), { once: true });
}
