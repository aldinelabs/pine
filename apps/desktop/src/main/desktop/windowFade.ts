import type { BrowserWindow } from "electron";
import { WINDOW_FADE_MS } from "../../shared/startupAnimation";
import { setWindowAnimates } from "../sidebarGlass";
import { tween } from "../tween";

/** Electron sets no window opacity on Linux. */
export function canFadeWindows(platform: NodeJS.Platform): boolean {
  return platform === "darwin" || platform === "win32";
}

const smooth = (time: number) => time * time * (3 - 2 * time);

/** Turns the system's own opening animation off or on again; a nicety. */
function setSystemAnimation(window: BrowserWindow, animates: boolean): void {
  try {
    setWindowAnimates(window, animates);
  } catch (error) {
    console.error("Could not change the window's own animation.", error);
  }
}

/**
 * Shows a window that is ready, fading it in where the system can. `onShown`
 * runs while it is on screen but still invisible, `onIn` once it is opaque or
 * gone. Whatever goes wrong, the window ends up visible.
 */
export function showWindow(
  window: BrowserWindow,
  { onShown, onIn }: { onShown?: () => void; onIn?: () => void } = {},
): void {
  if (
    window.isDestroyed() ||
    window.isVisible() ||
    !canFadeWindows(process.platform)
  ) {
    if (!window.isDestroyed() && !window.isVisible()) window.show();
    onIn?.();
    return;
  }
  const finish = () => {
    if (!window.isDestroyed()) {
      window.setOpacity(1);
      setSystemAnimation(window, true);
    }
    onIn?.();
  };
  try {
    window.setOpacity(0);
    // The system's own opening animation would move the window as it fades.
    setSystemAnimation(window, false);
    window.show();
    onShown?.();
  } catch (error) {
    console.error("Could not fade the window in.", error);
    if (!window.isDestroyed() && !window.isVisible()) window.show();
    finish();
    return;
  }
  tween(
    WINDOW_FADE_MS,
    (progress) => {
      if (!window.isDestroyed()) window.setOpacity(progress);
    },
    finish,
    smooth,
  );
}
