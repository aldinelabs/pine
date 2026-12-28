import type { MarkdownIt } from "markstream-vue";

interface DelimiterRun {
  can_open: boolean;
  can_close: boolean;
  length: number;
}

interface InlineState {
  src: string;
  pos: number;
  scanDelims: (start: number, canSplitWord: boolean) => DelimiterRun;
}

const CJK_BEFORE =
  /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Hangul}\p{scx=Bopomofo}\u3000-\u303f\uff00-\uffef]$/u;
const CJK_AFTER = new RegExp(`^${CJK_BEFORE.source.slice(0, -1)}`, "u");
const SPACE = /^\s*$/u;

/**
 * CommonMark takes a `**` between punctuation and a letter for the start or
 * the end of bold text by the space that English puts there. Chinese, Japanese
 * and Korean put none, so in `**注意：**内容` the asterisks stay as they are.
 * Next to such a character a run of asterisks or tildes may both open and
 * close, as in https://github.com/tats-u/markdown-cjk-friendly. Everything
 * else, underscores included, goes by the original rule.
 */
export function allowCjkEmphasis(md: MarkdownIt): void {
  const seen = new WeakSet<InlineState>();
  // The parser does not export its state, so each one is adapted when a rule
  // first gets it, ahead of the rules that read runs.
  md.inline.ruler.before(
    "strikethrough",
    "pine_cjk_emphasis",
    (state: InlineState) => {
      if (seen.has(state)) return false;
      seen.add(state);
      const scanDelims = state.scanDelims.bind(state);
      state.scanDelims = (start, canSplitWord) => {
        const run = scanDelims(start, canSplitWord);
        if (!canSplitWord) return run;
        const end = start + run.length;
        // Two units, as a rarer character is a surrogate pair.
        const before = state.src.slice(Math.max(0, start - 2), start);
        const after = state.src.slice(end, end + 2);
        if (SPACE.test(before.slice(-1)) || SPACE.test(after.slice(0, 1)))
          return run;
        if (!CJK_BEFORE.test(before) && !CJK_AFTER.test(after)) return run;
        return { ...run, can_open: true, can_close: true };
      };
      return false;
    },
  );
}
