import {
  PINE_LOGO_PATH,
  PINE_LOGO_VIEW_BOX,
} from "../../components/pine/pineLogoPath";
import { STARTUP_LOGO, WINDOW_FADE_MS } from "../../shared/startupAnimation";

/**
 * The page of the transparent window the logo comes together in. Its
 * functions are injected with `executeJavaScript`, so each must stay
 * self-contained: no imports and no references to anything outside it.
 */

/** Room for the logo, the halves' way to it, and the glow. */
export const STARTUP_LOGO_WINDOW_SIZE = 240;

/** The logo's two closed outlines; the star is the lower one. */
function logoHalves(): { top: string; bottom: string } {
  const [bottom = "", top = ""] = PINE_LOGO_PATH.match(/M[^M]*/g) ?? [];
  return { top, bottom };
}

export function startupLogoHtml(dark: boolean): string {
  const { x, y, width, height } = PINE_LOGO_VIEW_BOX;
  const { size } = STARTUP_LOGO;
  const inset = (STARTUP_LOGO_WINDOW_SIZE - size) / 2;
  // The splash's own colours before the app's styles load, in index.html.
  const color = dark ? "#f6f6f1" : "#1f1f1a";
  const glow = dark ? "rgba(0,0,0,.5)" : "rgba(255,255,255,.55)";
  return `<!doctype html>
<html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Pine</title>
<style>
html,body{margin:0;overflow:hidden;background:transparent}
svg{position:absolute;left:${inset}px;top:${inset}px;width:${size}px;height:${size}px;overflow:visible;color:${color};filter:drop-shadow(0 0 10px ${glow});transition:color ${WINDOW_FADE_MS}ms,filter ${WINDOW_FADE_MS}ms}
</style></head>
<body><svg viewBox="${x} ${y} ${width} ${height}" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd"/></svg></body></html>`;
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

/** Flies the halves in. Resolves with the time of the first frame. */
export function playStartupLogo(args: StartupLogoArgs): Promise<number> {
  const path = document.querySelector("path");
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

/** Places the logo by a part of a pixel the window itself cannot move. */
export function offsetStartupLogo(offset: {
  x: number;
  y: number;
  inset: number;
}): void {
  const logo = document.querySelector("svg");
  if (!logo) return;
  logo.style.left = `${offset.inset + offset.x}px`;
  logo.style.top = `${offset.inset + offset.y}px`;
}

/** Lets the glow go and takes the colour of the splash's logo. */
export function blendStartupLogo(color: string | null): void {
  const logo = document.querySelector("svg");
  if (!logo) return;
  logo.style.filter = "drop-shadow(0 0 10px transparent)";
  if (color) logo.style.color = color;
}

/** Runs in the main window: the colour its splash draws the logo in. */
export function readSplashColor(): string | null {
  const splash = document.getElementById("pine-splash");
  return splash ? getComputedStyle(splash).color : null;
}

/** Source that calls one of the functions above in a page. */
export function pageCall<Args extends unknown[]>(
  run: (...args: Args) => unknown,
  ...args: Args
): string {
  return `(${run.toString()})(${args.map((arg) => JSON.stringify(arg)).join(",")})`;
}
