/**
 * Pine's cold start: the logo's halves fly together on a transparent window,
 * the main window fades in behind them, and its splash, whose logo is in the
 * same place, takes over (see main/desktop/startupAnimation.ts).
 */
export const STARTUP_LOGO = {
  /** As large as the splash's logo in index.html, in CSS pixels. */
  size: 112,
  /** How far above its place the top half appears. */
  topDistance: 20,
  /** How far below its place the bottom half appears. */
  bottomDistance: 20,
  /** How much later the bottom half appears. */
  staggerMs: 100,
  flyMs: 800,
  /** How long the joined logo stands alone. */
  holdMs: 250,
} as const;

/**
 * easeOutExpo spends its last stretch on movement nobody sees, so the halves
 * count as joined at this share of the flight.
 */
const JOINED_AT = 0.72;

/** From the first frame to the earliest the main window fades in. */
export const STARTUP_WINDOW_IN_MS =
  (STARTUP_LOGO.staggerMs + STARTUP_LOGO.flyMs) * JOINED_AT +
  STARTUP_LOGO.holdMs;

export const WINDOW_FADE_MS = 260;

/** How long the splash stays at least once the main window is in. */
export const STARTUP_SPLASH_MS = 500;

/**
 * Where Pine can fade windows, and so play the animation: Electron sets no
 * window opacity on Linux.
 */
export function canFadeWindows(platform: string): boolean {
  return platform === "darwin" || platform === "win32";
}

/** Marks the window the animation leads to, for its preload script. */
export const STARTUP_WINDOW_ARGUMENT = "--pine-startup-window";

/** Resolves once the window is in; see `PineWindowApi.startupWindowIn`. */
export const STARTUP_WINDOW_IN_CHANNEL = "window:startup-window-in" as const;
