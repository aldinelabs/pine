import removeMarkdown from "remove-markdown";
import { toRaw } from "vue";
import { splitTranscriptText } from "@/components/intelligent-ui/segments";
import { readAssistantMessage } from "@/shared/assistant";
import { parseAutomationRunMessage } from "@/shared/automationRunMessage";
import { contentBlocksToText, parseRelayPrefix } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";

/**
 * Searching one conversation: what the user wrote and what Pine wrote back,
 * as it reads on screen. Each text has a key, which the transcript puts on
 * the element that shows it (`data-text-key`).
 */
export interface ConversationMatch {
  /** Stays the same while the conversation grows. */
  key: string;
  textKey: string;
  messageId: string;
  role: "user" | "assistant";
  /** How many matches the same text has before this one. */
  ordinal: number;
  before: string;
  match: string;
  after: string;
}

/** More than anyone reads through; a single letter can match endlessly. */
export const MAX_MATCHES = 1_000;

const BEFORE_CHARS = 40;
const AFTER_CHARS = 160;

export function textKeyOf(messageId: string, blockIndex?: number): string {
  return blockIndex === undefined ? messageId : `${messageId}:${blockIndex}`;
}

/** Matches the words with any white space between them, in any case. */
export function searchPattern(query: string): RegExp | undefined {
  const words = query.trim().split(/\s+/u).filter(Boolean);
  if (words.length === 0) return undefined;
  return new RegExp(
    words
      .map((word) => word.replaceAll(/[.*+?^${}()|[\]\\]/gu, "\\$&"))
      .join("\\s+"),
    "giu",
  );
}

const FENCE = /^\s*(`{3,}|~{3,})/u;
const CODE_SPAN = /(?<!`)(`+)(?!`)([\s\S]*?[^`])\1(?!`)/gu;
/** Emphasis over a line break, which `removeMarkdown` leaves as it is. */
const LONG_EMPHASIS = /(\*\*|__)(?=\S)([\s\S]*?\S)\1/gu;

const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/u;

/** Tables without their lines: the cells of a row, next to each other. */
function withoutTableLines(lines: string[]): string[] {
  const kept: string[] = [];
  let inTable = false;
  const cells = (line: string) =>
    line
      .replaceAll(/(?<!\\)\|/gu, " ")
      .replaceAll("\\|", "|")
      .trim();
  for (const line of lines) {
    const header = kept.at(-1);
    if (
      !inTable &&
      header?.includes("|") &&
      line.includes("|") &&
      TABLE_RULE.test(line)
    ) {
      inTable = true;
      kept[kept.length - 1] = cells(header);
      continue;
    }
    if (!line.trim()) inTable = false;
    kept.push(inTable ? cells(line) : line);
  }
  return kept;
}

function proseText(source: string): string {
  // What looks like Markdown inside code is not.
  const code: string[] = [];
  const held = source.replaceAll(CODE_SPAN, (_, _marks, body: string) => {
    code.push(body);
    return `\uE000${code.length - 1}\uE001`;
  });
  return removeMarkdown(held, { gfm: true, useImgAltText: false })
    .replaceAll(LONG_EMPHASIS, "$2")
    .replaceAll(/\uE000(\d+)\uE001/gu, (_, index) => code[Number(index)]);
}

/** A reply as it reads: no Markdown signs, code as it is. */
export function replyText(source: string): string {
  const parts: string[] = [];
  for (const segment of splitTranscriptText(source)) {
    if (segment.kind !== "markdown") continue;
    let prose: string[] = [];
    let fence: string | undefined;
    const flush = () => {
      if (prose.length > 0)
        parts.push(proseText(withoutTableLines(prose).join("\n")));
      prose = [];
    };
    for (const line of segment.text.split("\n")) {
      const marker = FENCE.exec(line)?.[1];
      if (fence) {
        if (marker?.startsWith(fence) && line.trim() === marker)
          fence = undefined;
        else parts.push(line);
      } else if (marker) {
        flush();
        fence = marker;
      } else prose.push(line);
    }
    flush();
  }
  return parts.join("\n");
}

interface SearchableText {
  key: string;
  text: string;
}

function userText(message: PineTranscriptMessage, inAssistant: boolean) {
  const source = contentBlocksToText(message.blocks);
  const run = parseAutomationRunMessage(source);
  if (run) return run.instructions;
  const { body } = parseRelayPrefix(source);
  return inAssistant ? readAssistantMessage(body).text : body;
}

/**
 * Finds a query's matches, newest first. The store replaces a message when it
 * changes, so an unchanged one is read once, and searched once per query.
 */
export function createConversationSearch(inAssistant = false) {
  const texts = new WeakMap<object, SearchableText[]>();
  let found = new WeakMap<object, ConversationMatch[]>();
  let lastQuery = "";

  function textsOf(message: PineTranscriptMessage): SearchableText[] {
    const raw = toRaw(message);
    let list = texts.get(raw);
    if (!list) {
      list =
        raw.role === "user"
          ? [{ key: textKeyOf(raw.id), text: userText(raw, inAssistant) }]
          : raw.blocks.flatMap((block, index) =>
              block.type === "text"
                ? [
                    {
                      key: textKeyOf(raw.id, index),
                      text: replyText(block.text),
                    },
                  ]
                : [],
            );
      texts.set(raw, list);
    }
    return list;
  }

  function matchesOf(
    message: PineTranscriptMessage,
    pattern: RegExp,
  ): ConversationMatch[] {
    const raw = toRaw(message);
    let matches = found.get(raw);
    if (!matches) {
      matches = [];
      for (const { key, text } of textsOf(message)) {
        let ordinal = 0;
        for (const match of text.matchAll(pattern)) {
          const end = match.index + match[0].length;
          matches.push({
            key: `${key}#${ordinal}`,
            textKey: key,
            messageId: raw.id,
            role: raw.role === "user" ? "user" : "assistant",
            ordinal,
            before: text.slice(
              Math.max(0, match.index - BEFORE_CHARS),
              match.index,
            ),
            match: match[0],
            after: text.slice(end, end + AFTER_CHARS),
          });
          ordinal += 1;
          if (ordinal >= MAX_MATCHES) break;
        }
      }
      matches.reverse();
      found.set(raw, matches);
    }
    return matches;
  }

  return (
    messages: readonly PineTranscriptMessage[],
    query: string,
  ): { matches: ConversationMatch[]; isCut: boolean } => {
    const pattern = searchPattern(query);
    if (query !== lastQuery) {
      found = new WeakMap();
      lastQuery = query;
    }
    const matches: ConversationMatch[] = [];
    if (!pattern) return { matches, isCut: false };
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      matches.push(...matchesOf(messages[index], pattern));
      if (matches.length > MAX_MATCHES)
        return { matches: matches.slice(0, MAX_MATCHES), isCut: true };
    }
    return { matches, isCut: false };
  };
}

const BLOCKS =
  "address, blockquote, dd, div, dt, h1, h2, h3, h4, h5, h6, li, p, pre, summary, td, th";

function letters(text: string): string {
  return text.replaceAll(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
}

/** How many letters next to both passages are the same, on both sides. */
function likeness(
  match: ConversationMatch,
  before: string,
  after: string,
): number {
  const [wantedBefore, wantedAfter] = [
    letters(match.before),
    letters(match.after),
  ];
  const [shownBefore, shownAfter] = [letters(before), letters(after)];
  let same = 0;
  while (
    same < wantedBefore.length &&
    wantedBefore.at(-1 - same) === shownBefore.at(-1 - same)
  )
    same += 1;
  let following = 0;
  while (
    following < wantedAfter.length &&
    wantedAfter[following] === shownAfter[following]
  )
    following += 1;
  return same + following;
}

/**
 * The passage of a match in the element that shows its text. What is shown
 * can hold more than the text (a code block's language, say), so the passage
 * is told by the words around it, and by its place among equals.
 */
export function locateMatch(
  root: HTMLElement,
  query: string,
  match: ConversationMatch,
): Range | undefined {
  const pattern = searchPattern(query);
  if (!pattern) return undefined;
  const nodes: { node: Text; start: number }[] = [];
  let text = "";
  let block: Element | null | undefined;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let next = walker.nextNode(); next; next = walker.nextNode()) {
    const node = next as Text;
    const own = node.parentElement?.closest(BLOCKS);
    if (block !== undefined && own !== block) text += "\n";
    block = own ?? null;
    nodes.push({ node, start: text.length });
    text += node.data;
  }

  let best: { start: number; end: number } | undefined;
  let bestLikeness = -1;
  let bestDistance = 0;
  let ordinal = 0;
  for (const found of text.matchAll(pattern)) {
    const start = found.index;
    const end = start + found[0].length;
    const alike = likeness(
      match,
      text.slice(Math.max(0, start - BEFORE_CHARS * 2), start),
      text.slice(end, end + AFTER_CHARS * 2),
    );
    const distance = Math.abs(ordinal - match.ordinal);
    if (
      alike > bestLikeness ||
      (alike === bestLikeness && distance < bestDistance)
    ) {
      best = { start, end };
      bestLikeness = alike;
      bestDistance = distance;
    }
    ordinal += 1;
  }
  if (!best) return undefined;

  const { start, end } = best;
  const first = nodes.filter((item) => item.start <= start).at(-1);
  const last = nodes.filter((item) => item.start < end).at(-1);
  if (!first || !last) return undefined;
  const range = document.createRange();
  range.setStart(first.node, start - first.start);
  range.setEnd(last.node, Math.min(end - last.start, last.node.length));
  return range;
}
