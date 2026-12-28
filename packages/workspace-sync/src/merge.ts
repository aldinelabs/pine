import { diffArrays } from "diff";

/** Larger files are kept as two versions instead of being merged. */
export const MOST_MERGE_BYTES = 2 * 1024 * 1024;
const MOST_DIFF_MS = 1_000;

interface Hunk {
  /** The replaced lines of the base: from `start` up to `end`. */
  start: number;
  end: number;
  lines: string[];
}

/** The text, or undefined when the content is not plain text. */
export function decodeText(content: Uint8Array): string | undefined {
  if (content.byteLength > MOST_MERGE_BYTES || content.includes(0))
    return undefined;
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
      content,
    );
  } catch {
    return undefined;
  }
}

/** Lines with their own endings, so joining them gives back the text. */
function toLines(text: string): string[] {
  return text.match(/[^\n]*\n|[^\n]+$/g) ?? [];
}

function hunksBetween(base: string[], changed: string[]): Hunk[] | undefined {
  const parts = diffArrays(base, changed, { timeout: MOST_DIFF_MS });
  if (!parts) return undefined;
  const hunks: Hunk[] = [];
  let position = 0;
  let open: Hunk | undefined;
  for (const part of parts) {
    if (!part.added && !part.removed) {
      position += part.value.length;
      open = undefined;
      continue;
    }
    if (!open) {
      open = { start: position, end: position, lines: [] };
      hunks.push(open);
    }
    if (part.removed) {
      position += part.value.length;
      open.end = position;
    } else open.lines.push(...part.value);
  }
  return hunks;
}

function isSameHunk(a: Hunk, b: Hunk): boolean {
  return (
    a.start === b.start &&
    a.end === b.end &&
    a.lines.length === b.lines.length &&
    a.lines.every((line, index) => line === b.lines[index])
  );
}

/**
 * Both sets of changes in one text, or undefined when they touch the same or
 * neighbouring lines and a person has to look.
 */
export function mergeText(
  base: string,
  mine: string,
  theirs: string,
): string | undefined {
  const baseLines = toLines(base);
  const left = hunksBetween(baseLines, toLines(mine));
  const right = hunksBetween(baseLines, toLines(theirs));
  if (!left || !right) return undefined;

  const result: string[] = [];
  let position = 0;
  const apply = (hunk: Hunk) => {
    for (; position < hunk.start; position++) result.push(baseLines[position]!);
    for (const line of hunk.lines) result.push(line);
    position = hunk.end;
  };
  let l = 0;
  let r = 0;
  while (l < left.length || r < right.length) {
    const a = left[l];
    const b = right[r];
    if (a && b && isSameHunk(a, b)) {
      apply(a);
      l++;
      r++;
    } else if (a && b && a.start <= b.end && b.start <= a.end) {
      return undefined;
    } else if (a && (!b || a.start < b.start)) {
      apply(a);
      l++;
    } else {
      apply(b!);
      r++;
    }
  }
  for (; position < baseLines.length; position++)
    result.push(baseLines[position]!);
  // Lines without an ending can only be the last ones.
  for (let index = 0; index < result.length - 1; index++)
    if (!result[index]!.endsWith("\n")) return undefined;
  return result.join("");
}
