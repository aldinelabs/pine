import { PINE_LOGO_VIEW_BOX } from "../../components/pine/pineLogoPath";
import { STARTUP_LOGO, WINDOW_FADE_MS } from "../../shared/startupAnimation";

/**
 * The page of the transparent window the logo comes together in. Its
 * functions are injected with `executeJavaScript`, so each must stay
 * self-contained: no imports and no references to anything outside it.
 */

/** Room for the logo, the halves' way to it, and the glow. */
export const STARTUP_LOGO_WINDOW_SIZE = 240;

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
