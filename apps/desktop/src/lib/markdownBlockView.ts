/**
 * Block view of one streaming Markdown segment, for the transcript's
 * assistant replies.
 *
 * markstream re-parses and re-diffs its whole `source` on every update, so a
 * reply rendered in one piece costs its full length per flush. Split into
 * Markdown blocks (by the incremental splitter the live thinking panel uses),
 * only the block being written changes: completed blocks keep their source
 * and `final` and are skipped by Vue's prop check.
 *
 * A completed block turns `final` one build after it completed, so the fade
 * of the delta that ended it is not cut short by the switch.
 *
 * Web-source citations stay in blocks too. Their definitions come at the end
 * of a reply and render hidden, so each block that cites a source carries the
 * definitions it uses, and the blocks of definitions themselves are left out:
 * when the sources arrive, only the blocks that cite them render again.
 */
import { parseMarkdownCitations } from "@/components/markdown/citation";
import {
  advanceThinkingSegment,
  thinkingSegmentBlock,
  type ThinkingSegmentSplit,
} from "./thinkingBlocks";

export interface MarkdownBlockItem {
  /** Stable while the block keeps its place in the segment. */
  key: string;
  source: string;
  final: boolean;
}

/** Builds the blocks of a segment as its text grows. */
export type MarkdownBlockView = (
  text: string,
  final: boolean,
) => readonly MarkdownBlockItem[];

export function createMarkdownBlockView(): MarkdownBlockView {
  let split: ThinkingSegmentSplit | undefined;
  /** Build in which each block was first seen complete. */
  let completedAt: number[] = [];
  /** Items of complete blocks, by block index, reused while unchanged. */
  let completeItems: (MarkdownBlockItem | undefined)[] = [];
  let builds = 0;
  let last:
    | { text: string; final: boolean; items: readonly MarkdownBlockItem[] }
    | undefined;

  return (text, final) => {
    if (last && last.text === text && last.final === final) return last.items;
    builds += 1;
    const previous = split;
    split = advanceThinkingSegment(previous, text);
    if (!previous || split.starts !== previous.starts) {
      // A rescan: block indices no longer name the same text.
      completedAt = [];
      completeItems = [];
    }
    const lastIndex = split.starts.length - 1;
    const items: MarkdownBlockItem[] = [];
    for (let index = 0; index <= lastIndex; index++) {
      const complete = index < lastIndex;
      let item: MarkdownBlockItem | undefined;
      if (complete) {
        completedAt[index] ??= builds;
        const blockFinal = final || completedAt[index] < builds;
        const cached = completeItems[index];
        item =
          cached?.final === blockFinal
            ? cached
            : {
                key: String(index),
                source: thinkingSegmentBlock(split, text, index),
                final: blockFinal,
              };
        completeItems[index] = item;
      } else {
        item = {
          key: String(index),
          source: thinkingSegmentBlock(split, text, index),
          final,
        };
      }
      if (item.source) items.push(item);
    }
    completedAt.length = Math.min(completedAt.length, lastIndex);
    completeItems.length = Math.min(completeItems.length, lastIndex);
    const shown = withCitationDefinitions(items, text, final);
    last = { text, final, items: shown };
    return shown;
  };
}

/** A line that starts a footnote definition, complete or still streaming in. */
const DEFINITION_LINE = /^ {0,3}\[\^[^\]\s]*(?:\](?::.*)?)?$/u;
/** A footnote marker (not a definition) and its id. */
const MARKER = /\[\^([^\]\s]+)\](?!:)/gu;
/** What each block, by its item, carried last: kept while it is the same. */
const carried = new WeakMap<
  MarkdownBlockItem,
  { suffix: string; item: MarkdownBlockItem }
>();

/** The finished web-source definition lines of a text, by footnote id. */
function citationDefinitions(
  text: string,
  final: boolean,
): Map<string, string> {
  const lines = text.split("\n");
  const definitions = new Map<string, string>();
  lines.forEach((line, index) => {
    if (!final && index === lines.length - 1) return;
    const [id] = parseMarkdownCitations(line).keys();
    if (id !== undefined) definitions.set(id, line.trim());
  });
  return definitions;
}

function withCitationDefinitions(
  items: readonly MarkdownBlockItem[],
  text: string,
  final: boolean,
): readonly MarkdownBlockItem[] {
  if (!text.includes("[^")) return items;
  const definitions = citationDefinitions(text, final);
  return items.flatMap((item) => {
    const lines = item.source.split("\n").filter((line) => line.trim());
    if (lines.length > 0 && lines.every((line) => DEFINITION_LINE.test(line)))
      return [];
    const used = new Set<string>();
    for (const [, id] of item.source.matchAll(MARKER))
      if (definitions.has(id)) used.add(id);
    if (used.size === 0) return [item];
    // A finished line: a streaming render keeps it.
    const suffix = `\n\n${[...used].map((id) => definitions.get(id)).join("\n")}\n`;
    const previous = carried.get(item);
    if (previous?.suffix === suffix) return [previous.item];
    const next = { ...item, source: item.source + suffix };
    carried.set(item, { suffix, item: next });
    return [next];
  });
}

const LINK_REFERENCE_DEFINITION = /^ {0,3}\[[^\]\n]+\]:/mu;

/**
 * Whether the text uses Markdown that resolves across the whole document and
 * that blocks cannot carry: link reference definitions, or a footnote whose
 * finished definition is not one web source (such a footnote shows, numbered,
 * at the end). Split into blocks, it would no longer find its definition.
 */
export function hasDocumentLevelDefinitions(text: string): boolean {
  if (!LINK_REFERENCE_DEFINITION.test(text)) return false;
  const lines = text.split("\n");
  return lines.some((line, index) => {
    if (!LINK_REFERENCE_DEFINITION.test(line)) return false;
    if (!/^ {0,3}\[\^/u.test(line)) return true;
    // A definition still being written is judged once it is finished.
    if (index === lines.length - 1) return false;
    const next = lines[index + 1];
    return (
      parseMarkdownCitations(line).size === 0 || /^(?: {4}|\t)/u.test(next)
    );
  });
}

/** Which neighbouring renders block `index` of `count` continues the flow of. */
export function markdownFlowJoin(
  index: number,
  count: number,
): "start" | "end" | "both" | undefined {
  if (count < 2) return undefined;
  if (index === 0) return "end";
  return index === count - 1 ? "start" : "both";
}
