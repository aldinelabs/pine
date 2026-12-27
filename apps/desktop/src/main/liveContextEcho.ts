import type { LiveContextSegment } from "../shared/liveContext";

/** Clocks and transcribers differ by about this much on the same words. */
const SLACK_MS = 1_500;
const MIN_WORDS = 4;
const SAME_SHARE = 0.7;

/** Words, and each character of scripts without spaces between them. */
function wordsOf(text: string): string[] {
  return (
    text
      .toLowerCase()
      .match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]|[\p{L}\p{N}']+/gu) ?? []
  );
}

/** How many words of `a` come in the same order in `b`. */
function sharedWords(a: readonly string[], b: readonly string[]): number {
  let row = new Array<number>(b.length + 1).fill(0);
  for (const word of a) {
    const next = [0];
    for (let index = 0; index < b.length; index += 1)
      next.push(
        word === b[index]
          ? row[index] + 1
          : Math.max(row[index + 1], next[index]),
      );
    row = next;
  }
  return row[b.length];
}

/**
 * Whether the microphone only heard the loudspeaker: most of the segment
 * sounds like the system audio of the same moment (`echoes`, on the
 * capture's timeline), or says the same words.
 */
export function isEchoOf(
  mic: LiveContextSegment,
  system: readonly LiveContextSegment[],
  echoes: readonly { start: number; end: number }[],
  startedAt: number,
): boolean {
  const length = mic.end - mic.start;
  const covered = echoes.reduce(
    (sum, { start, end }) =>
      sum +
      Math.max(
        0,
        Math.min(mic.end, startedAt + end) -
          Math.max(mic.start, startedAt + start),
      ),
    0,
  );
  if (length > 0 && covered >= length * SAME_SHARE) return true;
  const words = wordsOf(mic.text);
  if (words.length < MIN_WORDS) return false;
  const same = system.filter(
    ({ start, end }) =>
      start < mic.end + SLACK_MS && end > mic.start - SLACK_MS,
  );
  return (
    same.length > 0 &&
    sharedWords(
      words,
      same.flatMap(({ text }) => wordsOf(text)),
    ) >=
      words.length * SAME_SHARE
  );
}
