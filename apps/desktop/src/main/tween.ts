import { easeOutExpo } from "../lib/animateScroll";

const FRAME_MS = 16;

/**
 * Calls `onFrame` with the eased progress until `duration` has passed, for
 * what CSS cannot animate, such as a window's opacity. Returns a function
 * that stops it early, without `onDone`.
 */
export function tween(
  duration: number,
  onFrame: (progress: number) => void,
  onDone?: () => void,
  easing: (time: number) => number = easeOutExpo,
): () => void {
  const startedAt = Date.now();
  let timer: ReturnType<typeof setInterval> | null = null;
  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };
  const step = () => {
    const time = duration > 0 ? (Date.now() - startedAt) / duration : 1;
    onFrame(easing(Math.min(1, time)));
    if (time < 1) return;
    stop();
    onDone?.();
  };
  timer = setInterval(step, FRAME_MS);
  return stop;
}
