/**
 * The typing bubble's size, kept current while it shows, so the reply that
 * takes its place grows from exactly what was on screen rather than from
 * bare dots, whichever of the two the renderer handles first.
 */
export interface BubbleSize {
  width: number;
  height: number;
}

/** A size left longer ago than this belongs to an earlier turn. */
const HANDOFF_WINDOW_MS = 250;

let size: BubbleSize | undefined;
/** When the typing bubble went; undefined while it shows. */
let leftAt: number | undefined;

export function rememberTypingSize(next: BubbleSize): void {
  size = next;
  leftAt = undefined;
}

export function typingBubbleLeft(): void {
  leftAt = performance.now();
}

/** The typing bubble's size, while it shows or just after it went. */
export function takeTypingSize(): BubbleSize | undefined {
  if (!size) return undefined;
  if (leftAt !== undefined && performance.now() - leftAt > HANDOFF_WINDOW_MS)
    return undefined;
  const taken = size;
  size = undefined;
  return taken;
}
