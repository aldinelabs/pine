import {
  playStartupLogo,
  startupLogoArgs,
} from "@/components/pine/pineLogoFlight";
import { STARTUP_LOGO } from "@/shared/startupAnimation";

const PART_MS = 500;
const EASE_IN_EXPO = "cubic-bezier(0.7, 0, 0.84, 0)";
/** The startup splash's own fade, in index.html. */
const FADE_MS = 320;
/** The plain page stands a moment before the logo comes. */
const PLAIN_MS = 120;
/** How long the logo's first frame is waited for. */
const FIRST_FRAME_MS = 300;
/** Twice as long after the logo's lower half as that comes after the upper. */
const WELCOME_DELAY_MS = 3 * STARTUP_LOGO.staggerMs;
/** How long all of it stays once the welcome is in. */
const WELCOME_HOLD_MS = 500;
/** The curve the logo's halves fly on, `1 - 2 ** (-10 * time)`. */
const EASE_OUT_EXPO = `linear(${Array.from({ length: 41 }, (_, step) =>
  step === 40 ? 1 : (1 - 2 ** (-step / 4)).toFixed(4),
).join(", ")})`;
const FADE_EASING = "cubic-bezier(0.4, 0, 0.2, 1)";

const wait = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Each one's own end, which a busy window reaches late and a hidden never. */
const ended = (animations: (Animation | undefined)[]) =>
  Promise.race([
    Promise.allSettled(
      animations.map(async (animation) => {
        await animation?.finished;
      }),
    ),
    wait(PART_MS * 2),
  ]);

/**
 * The end of the first-run setup: its two sides leave, each its own way, and
 * the page they leave plain ends like Pine's startup. The logo comes together
 * on it above a welcome, if it is to, and it fades away.
 * Undefined when nothing is to move.
 */
export function playOnboardingExit(
  page: HTMLElement,
  { withLogo, onFade }: { withLogo: boolean; onFade?: () => void },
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
  // Like the logo's halves, and after them: there at once, then into place.
  const arriveWelcome = () =>
    page.querySelector("[data-exit-welcome]")?.animate(
      [
        {
          opacity: 1,
          transform: `translateY(${STARTUP_LOGO.bottomDistance}px)`,
        },
        { opacity: 1, transform: "none" },
      ],
      {
        delay: WELCOME_DELAY_MS,
        duration: STARTUP_LOGO.flyMs,
        easing: EASE_OUT_EXPO,
        fill: "forwards",
      },
    );
  const play = async () => {
    await ended([leave("left", "-100%"), leave("right", "100%")]);
    if (withLogo) {
      await wait(PLAIN_MS);
      // Its first frame can be late; a hidden window draws none.
      await Promise.race([
        playStartupLogo(
          startupLogoArgs(),
          page.querySelector<SVGPathElement>("[data-exit-logo] path"),
        ),
        wait(FIRST_FRAME_MS),
      ]);
      arriveWelcome();
      await wait(WELCOME_DELAY_MS + STARTUP_LOGO.flyMs + WELCOME_HOLD_MS);
    }
    page.style.pointerEvents = "none";
    onFade?.();
    page.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: FADE_MS,
      easing: FADE_EASING,
      fill: "forwards",
    });
    await wait(FADE_MS);
  };
  return play();
}
