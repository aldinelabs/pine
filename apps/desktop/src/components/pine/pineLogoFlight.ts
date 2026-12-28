import { STARTUP_LOGO } from "../../shared/startupAnimation";
import { PINE_LOGO_PATH, PINE_LOGO_VIEW_BOX } from "./pineLogoPath";

/** The logo's two closed outlines; the star is the lower one. */
function logoHalves(): { top: string; bottom: string } {
  const [bottom = "", top = ""] = PINE_LOGO_PATH.match(/M[^M]*/g) ?? [];
  return { top, bottom };
}

export interface StartupLogoArgs {
  top: string;
  bottom: string;
  /** How far away each half appears, in the outline's units. */
  topDistance: number;
  bottomDistance: number;
  staggerMs: number;
  flyMs: number;
}

export function startupLogoArgs(): StartupLogoArgs {
  const unitsPerPixel = PINE_LOGO_VIEW_BOX.height / STARTUP_LOGO.size;
  return {
    ...logoHalves(),
    topDistance: STARTUP_LOGO.topDistance * unitsPerPixel,
    bottomDistance: STARTUP_LOGO.bottomDistance * unitsPerPixel,
    staggerMs: STARTUP_LOGO.staggerMs,
    flyMs: STARTUP_LOGO.flyMs,
  };
}

/**
 * Flies the halves in, drawing them on `path`, or on the page's only one.
 * Resolves with the time of the first frame. The logo's own window has this
 * injected, so it must not refer to anything outside it.
 */
export function playStartupLogo(
  args: StartupLogoArgs,
  path: SVGPathElement | null = document.querySelector("path"),
): Promise<number> {
  // Every command is absolute, so moving a half only shifts each y.
  const shift = (outline: string, by: number) =>
    outline.replace(
      /(-?[\d.]+),(-?[\d.]+)/g,
      (_pair, x: string, y: string) => `${x},${(Number(y) + by).toFixed(3)}`,
    );
  const remaining = (time: number) =>
    time >= 1 ? 0 : 2 ** (-10 * Math.max(0, time));
  return new Promise((resolve) => {
    let start: number | undefined;
    const draw = (now: number) => {
      if (start === undefined) {
        start = now;
        resolve(Date.now());
      }
      const time = now - start;
      const lower = time - args.staggerMs;
      // One outline, so even-odd cuts the overlap out while they move.
      path?.setAttribute(
        "d",
        shift(args.top, -args.topDistance * remaining(time / args.flyMs)) +
          (lower >= 0
            ? shift(
                args.bottom,
                args.bottomDistance * remaining(lower / args.flyMs),
              )
            : ""),
      );
      if (lower < args.flyMs) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  });
}
