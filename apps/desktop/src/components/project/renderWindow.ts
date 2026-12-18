/**
 * Where the transcript's render window may start when it is trimmed: the
 * latest message, from `latest` back to just after `current`, that begins at
 * least `reach` px above the top of the viewport, or undefined when none does.
 *
 * Trimming by count alone can leave less content than fills the view: in the
 * standard transcript a long turn's tool calls fold into one work block. The
 * scroll position then drops to the top, which reveals the trimmed messages
 * again and moves the view, on every message that follows.
 */
export function renderWindowCut({
  current,
  latest,
  topOf,
  reach,
}: {
  /** The index the window starts at now. */
  current: number;
  /** The index a trim by count would start at. */
  latest: number;
  /** How far the message at an index starts below the viewport's top, in
   * px; undefined when it has no row. */
  topOf: (index: number) => number | undefined;
  reach: number;
}): number | undefined {
  for (let index = latest; index > current; index--) {
    const top = topOf(index);
    if (top !== undefined && top <= -reach) return index;
  }
  return undefined;
}
