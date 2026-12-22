/**
 * Animation frames at about 30 a second, for backgrounds that move slowly:
 * drawing them at the display's rate only costs power. Everything that asks
 * is called in the same frame, so that several backgrounds cost the
 * compositor one update.
 */
const FRAME_MS = 1000 / 30;
/** Lets displays of 60, 100 and 120 Hz land near the rate. */
const SLACK_MS = 4;
/** How long before a frame is due to start asking the display for one. */
const LEAD_MS = 12;

let waiting = new Map<number, FrameRequestCallback>();
let nextId = 1;
let last = -Infinity;
let scheduled = false;

function tick(now: number): void {
  if (now - last < FRAME_MS - SLACK_MS) {
    requestAnimationFrame(tick);
    return;
  }
  last = now;
  scheduled = false;
  const callbacks = waiting;
  waiting = new Map();
  for (const callback of callbacks.values()) callback(now);
}

function wait(): void {
  requestAnimationFrame(tick);
}

/** Like `requestAnimationFrame`; ids are never 0. */
export function requestSlowFrame(callback: FrameRequestCallback): number {
  const id = nextId;
  nextId += 1;
  waiting.set(id, callback);
  if (!scheduled) {
    scheduled = true;
    const rest = last + FRAME_MS - LEAD_MS - performance.now();
    if (rest > 0) setTimeout(wait, rest);
    else wait();
  }
  return id;
}

export function cancelSlowFrame(id: number): void {
  waiting.delete(id);
}
