import type { DictationSegment } from "@/shared/dictation";

/** Written without spaces between words, so joins need none either. */
const UNSPACED =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}　-〿＀-￯]/u;
const OPENING = /[([{"'“‘«¿¡/@#-]/u;
const CLOSING = /[)\]}"'”’»,.;:!?%…/-]/u;

/** Whether text joined here needs a space, as if it had been typed. */
function needsSpace(before: string, after: string): boolean {
  const last = Array.from(before.slice(-2)).at(-1);
  const first = Array.from(after.slice(0, 2))[0];
  if (!last || !first || /\s/u.test(last) || /\s/u.test(first)) return false;
  if (UNSPACED.test(last) || UNSPACED.test(first)) return false;
  return !OPENING.test(last) && !CLOSING.test(first);
}

export interface TextSelection {
  start: number;
  end: number;
}

/** The message after a change, and where the caret goes in it. */
export interface DictationEdit {
  text: string;
  /** Moves a selection of the old message to the new one. */
  moveSelection(selection: TextSelection): TextSelection;
}

/**
 * Puts dictated speech into a message the user can keep editing. The
 * stretch being spoken is rewritten in place until it is final; the next
 * one goes where the caret is by then. Edits elsewhere shift that place,
 * and an edit inside the stretch wins: only what is said after it is added.
 */
export class DictationText {
  private start = 0;
  private end = 0;
  private segmentId: string | undefined;
  /** The current segment as last heard, before any spacing. */
  private heard = "";
  /** What the user edited of it; its later versions only add to this. */
  private kept = "";

  constructor(private text: string) {}

  /** Where the stretch that may still change is; null when there is none. */
  get draft(): TextSelection | null {
    return this.segmentId !== undefined && this.end > this.start
      ? { start: this.start, end: this.end }
      : null;
  }

  /** The user (or anything but dictation) changed the message. */
  edited(text: string): void {
    const old = this.text;
    if (text === old) return;
    this.text = text;
    const shortest = Math.min(old.length, text.length);
    let prefix = 0;
    while (prefix < shortest && old[prefix] === text[prefix]) prefix += 1;
    let suffix = 0;
    while (
      suffix < shortest - prefix &&
      old[old.length - 1 - suffix] === text[text.length - 1 - suffix]
    )
      suffix += 1;
    const changedEnd = old.length - suffix;
    if (changedEnd <= this.start) {
      const shift = text.length - old.length;
      this.start += shift;
      this.end += shift;
      return;
    }
    if (prefix >= this.end) return;
    this.kept = this.heard;
    this.start = this.end = text.length - suffix;
  }

  /**
   * Writes a segment in; `selection` is the text box's, which a new segment
   * replaces. Null when nothing changes.
   */
  apply(
    heard: DictationSegment,
    selection: TextSelection,
  ): DictationEdit | null {
    // macOS puts a space before some Chinese punctuation.
    const segment = {
      ...heard,
      text: heard.text.replace(/\s+(?=[，。！？、；：])/gu, ""),
    };
    const isNew = segment.id !== this.segmentId;
    if (isNew) {
      if (!segment.text) return null;
      this.segmentId = segment.id;
      this.kept = "";
      this.start = Math.min(selection.start, this.text.length);
      this.end = Math.min(
        Math.max(selection.end, this.start),
        this.text.length,
      );
    }
    const { start, end, text: old } = this;
    // Heard differently after the user corrected it: theirs stays.
    const addition = segment.text.startsWith(this.kept)
      ? segment.text.slice(this.kept.length)
      : old.slice(start, end);
    this.heard = segment.text;
    const before = old.slice(0, start);
    let after = old.slice(end);
    const joined =
      (needsSpace(before, addition) ? " " : "") +
      (this.kept ? addition : addition.trimStart());
    // Kept apart from what follows once, when the segment is placed.
    if (isNew && needsSpace(joined, after)) after = ` ${after}`;
    const text = before + joined + after;
    this.end = start + joined.length;
    const newEnd = this.end;
    if (segment.final) {
      this.start = this.end;
      this.segmentId = undefined;
      this.heard = "";
      this.kept = "";
    }
    if (text === old) return null;
    this.text = text;
    const move = (position: number): number =>
      position < start
        ? position
        : position > end
          ? text.length - (old.length - position)
          : newEnd;
    return {
      text,
      moveSelection: (from) => ({
        start: move(from.start),
        end: move(from.end),
      }),
    };
  }
}
