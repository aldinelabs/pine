import {
  playStartupLogo,
  startupLogoArgs,
} from "@/components/pine/pineLogoFlight";
import { STARTUP_LOGO } from "@/shared/startupAnimation";

const PART_MS = 500;
const EASE_IN_EXPO = "cubic-bezier(0.7, 0, 0.84, 0)";
/** The startup splash's own fade, in index.html. */
const FADE_MS = 320;
const FADE_EASING = "cubic-bezier(0.4, 0, 0.2, 1)";

// Not the animations' own end, which a hidden window may never reach.
const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * The end of the first-run setup: its two sides leave, each its own way, and
 * the page they leave plain ends like Pine's startup. The logo comes together
 * on it, if it is to, and it fades away. Undefined when nothing is to move.
 */
export function playOnboardingExit(
  page: HTMLElement,
  { withLogo }: { withLogo: boolean },
): Promise<void> | undefined {
  if (
    typeof page.animate !== "function" ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  )
    return undefined;
  const leave = (side: string, to: string) =>
    page
      .querySelector(`[data-exit="${side}"]`)
      ?.animate([{ transform: "none" }, { transform: `translateX(${to})` }], {
        duration: PART_MS,
        easing: EASE_IN_EXPO,
        fill: "forwards",
      });
  const play = async () => {
    leave("left", "-100%");
    leave("right", "100%");
    await wait(PART_MS);
    if (withLogo) {
      void playStartupLogo(
        startupLogoArgs(),
        page.querySelector<SVGPathElement>("[data-exit-logo] path"),
      );
      await wait(
        STARTUP_LOGO.staggerMs + STARTUP_LOGO.flyMs + STARTUP_LOGO.holdMs,
      );
    }
    page.style.pointerEvents = "none";
    page.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FADE_MS,
      easing: FADE_EASING,
      fill: "forwards",
    });
    await wait(FADE_MS);
  };
  return play();
}
