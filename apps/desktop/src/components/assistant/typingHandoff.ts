/**
 * The typing bubble's size as it goes, so the reply that takes its place
 * grows from exactly what was on screen rather than from bare dots.
 */
export interface BubbleSize {
  width: number;
  height: number;
}

/** A size older than this belongs to an earlier turn. */
const HANDOFF_WINDOW_MS = 250;

let last: { size: BubbleSize; at: number } | undefined;

export function rememberTypingSize(size: BubbleSize): void {
  last = { size, at: performance.now() };
}

/** The size the typing bubble just left with, taken once. */
export function takeTypingSize(): BubbleSize | undefined {
  const handoff = last;
  last = undefined;
  if (!handoff || performance.now() - handoff.at > HANDOFF_WINDOW_MS)
    return undefined;
  return handoff.size;
}
