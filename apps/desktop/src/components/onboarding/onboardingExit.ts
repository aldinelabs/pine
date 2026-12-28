import {
  playStartupLogo,
  startupLogoArgs,
} from "@/components/pine/pineLogoFlight";

const PART_MS = 500;
const EASE_IN_EXPO = "cubic-bezier(0.7, 0, 0.84, 0)";
/** The startup splash's own fade, in index.html. */
const FADE_MS = 320;
/** The plain page stands a moment before the logo comes. */
const PLAIN_MS = 120;
/** The welcome comes as the logo's halves close, and stays to be read. */
const WELCOME_DELAY_MS = 450;
const WELCOME_MS = 500;
const WELCOME_HOLD_MS = 700;
const EASE_OUT_EXPO = "cubic-bezier(0.16, 1, 0.3, 1)";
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
 * on it with a welcome, if it is to, and it fades away. Undefined when nothing is to move.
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
    await ended([leave("left", "-100%"), leave("right", "100%")]);
    if (withLogo) {
      await wait(PLAIN_MS);
      void playStartupLogo(
        startupLogoArgs(),
        page.querySelector<SVGPathElement>("[data-exit-logo] path"),
      );
      page.querySelector("[data-exit-welcome]")?.animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "none" },
        ],
        {
          delay: WELCOME_DELAY_MS,
          duration: WELCOME_MS,
          easing: EASE_OUT_EXPO,
          fill: "both",
        },
      );
      await wait(WELCOME_DELAY_MS + WELCOME_MS + WELCOME_HOLD_MS);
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
