// The Orchestrator's conversation is never cleared. Between turns, once the
// user has been away a while or the context has grown, its older part leaves
// the model's view: no summary is written, the last turns stay word for word,
// and `recall` still reaches everything, which stays in the session file.
// A quote of something no longer in view brings its source along.

import {
  estimateTokens,
  type SettingsManager,
  getLatestCompactionEntry,
  sessionEntryToContextMessages,
  type InlineExtension,
  type SessionEntry,
} from "@earendil-works/pi-coding-agent";
import { RECALL_TOOL_NAME } from "../../shared/agent";
import { PINE_OVERVIEW_TOOL_NAME } from "../../shared/assistant";
import { parseQuoteMessage } from "../../shared/quotes";
import { WECHAT_QUOTE_LABELS } from "../../shared/wechatRemote";
import { registerRecallTool } from "../runtime/pi-vcc.js";

/** About how much of the latest conversation stays in view after a reset. */
export const ASSISTANT_KEEP_TOKENS = 8_000;
/** Away this long, the next turn starts with the older part out of view. */
export const ASSISTANT_IDLE_RESET_MS = 6 * 60 * 60 * 1000;
/** Past this share of the context window, the next turn starts the same way. */
export const ASSISTANT_RESET_CONTEXT_SHARE = 0.4;

/**
 * Pi compacts only when its own cut, which keeps `keepRecentTokens`, finds
 * something before it. The Orchestrator's handler picks its own cut, so Pi's
 * is kept small enough to let any reset through.
 */
export function keepAssistantCompactionOpen(
  settingsManager: SettingsManager,
): void {
  const read = settingsManager.getCompactionSettings.bind(settingsManager);
  settingsManager.getCompactionSettings = (
    ...args: Parameters<SettingsManager["getCompactionSettings"]>
  ) => ({ ...read(...args), keepRecentTokens: 1 });
}

/** Marks the hidden message that carries quoted passages' sources. */
export const ASSISTANT_QUOTE_SOURCES_MESSAGE = "pine-assistant-quote-sources";

const EXCERPT_CHARS = 1_200;
/** How much of a quote's start is looked for in earlier messages. */
const NEEDLE_CHARS = 60;
/** Shorter quotes match too much to point at one message. */
const MIN_NEEDLE_CHARS = 6;

function entryMessages(entry: SessionEntry) {
  return entry.type === "message" || entry.type === "custom_message"
    ? sessionEntryToContextMessages(entry)
    : [];
}

function entryTokens(entry: SessionEntry): number {
  return entryMessages(entry).reduce(
    (sum, message) => sum + estimateTokens(message),
    0,
  );
}

function isContext(entry: SessionEntry): boolean {
  return entry.type === "message" || entry.type === "custom_message";
}

/** What starts a run: a user message, a notice, or Pi's prompt update. */
function opensRun(entry: SessionEntry): boolean {
  return (
    entry.type === "custom_message" ||
    (entry.type === "message" &&
      (entry.message.role === "user" || entry.message.role === "system"))
  );
}

/**
 * Whether a turn starts at this entry: the first of the messages that start
 * a run (the prompt or notice and what Pine adds to it), or a steer between
 * tool calls. A cut there never parts a tool call from its result.
 */
function startsTurn(entries: readonly SessionEntry[], index: number): boolean {
  if (!opensRun(entries[index])) return false;
  for (let before = index - 1; before >= 0; before -= 1) {
    if (!isContext(entries[before])) continue;
    return !opensRun(entries[before]);
  }
  return true;
}

/** Index of the first entry still in the model's view. */
export function visibleStart(entries: readonly SessionEntry[]): number {
  const compaction = getLatestCompactionEntry([...entries]);
  if (!compaction) return 0;
  const index = entries.findIndex(
    (entry) => entry.id === compaction.firstKeptEntryId,
  );
  return index < 0 ? 0 : index;
}

/**
 * Where the view should start after a reset: the earliest turn start whose
 * turns since fit in `keepTokens`, or the latest turn start when the last
 * turn alone is larger. Undefined when nothing before it is still in view.
 */
export function assistantCutIndex(
  entries: readonly SessionEntry[],
  keepTokens = ASSISTANT_KEEP_TOKENS,
): number | undefined {
  const start = visibleStart(entries);
  let kept = 0;
  let cut: number | undefined;
  for (let index = entries.length - 1; index >= start; index -= 1) {
    const entry = entries[index];
    kept += entryTokens(entry);
    if (index !== start && !startsTurn(entries, index)) continue;
    if (cut !== undefined && kept > keepTokens) return cut;
    cut = index;
  }
  // Everything in view fits.
  return undefined;
}

/** Estimated tokens of the conversation in view. */
export function visibleTokens(entries: readonly SessionEntry[]): number {
  let total = 0;
  for (let index = visibleStart(entries); index < entries.length; index += 1)
    total += entryTokens(entries[index]);
  return total;
}

function lastActivityMs(entries: readonly SessionEntry[]): number | undefined {
  for (let index = entries.length - 1; index >= 0; index -= 1) {
    const entry = entries[index];
    if (entry.type !== "message" && entry.type !== "custom_message") continue;
    const at = Date.parse(entry.timestamp);
    if (Number.isFinite(at)) return at;
  }
  return undefined;
}

/** Whether the next turn should start with the older part out of view. */
export function assistantResetDue(
  entries: readonly SessionEntry[],
  options: { now: number; contextWindow?: number },
): boolean {
  if (assistantCutIndex(entries) === undefined) return false;
  const last = lastActivityMs(entries);
  if (last !== undefined && options.now - last >= ASSISTANT_IDLE_RESET_MS)
    return true;
  return (
    options.contextWindow !== undefined &&
    options.contextWindow > 0 &&
    visibleTokens(entries) >=
      options.contextWindow * ASSISTANT_RESET_CONTEXT_SHARE
  );
}

function day(timestamp: string): string {
  const at = new Date(timestamp);
  return Number.isNaN(at.getTime())
    ? timestamp
    : at.toISOString().slice(0, 16).replace("T", " ");
}

/**
 * What stands in for the part that left the view. It summarizes nothing:
 * it says the history is still there and how to reach it.
 */
export function assistantResetNote(
  entries: readonly SessionEntry[],
  cut: number,
): string {
  const dropped = entries
    .slice(visibleStart(entries), cut)
    .filter(
      (entry) => entry.type === "message" || entry.type === "custom_message",
    );
  const span =
    dropped.length > 0
      ? ` (${dropped.length} messages, ${day(dropped[0].timestamp)} to ${day(dropped[dropped.length - 1].timestamp)} UTC)`
      : "";
  return [
    `The earlier part of this conversation${span} is out of view; nothing was summarized and nothing is lost.`,
    `- To look something up (what the user asked, what was decided, what a session reported), call ${RECALL_TOOL_NAME} with a few plain keywords; the words of a quote make a good query. Do this before saying you do not remember or asking the user again.`,
    `- For where sessions and automations stand now, call ${PINE_OVERVIEW_TOOL_NAME}.`,
  ].join("\n");
}

function normalize(text: string): string {
  return text.replace(/[\s*_`#>~|-]+/g, "").toLowerCase();
}

function messageText(entry: SessionEntry): string {
  return entryMessages(entry)
    .flatMap((message) => {
      if (!("content" in message)) return [];
      const { content } = message;
      if (typeof content === "string") return [content];
      if (!Array.isArray(content)) return [];
      return content.flatMap((block: { type: string; text?: string }) =>
        block.type === "text" && block.text ? [block.text] : [],
      );
    })
    .join("\n");
}

function speaker(entry: SessionEntry): string {
  if (entry.type === "custom_message") return "Pine";
  if (entry.type === "message" && entry.message.role === "assistant")
    return "You";
  return "User";
}

function excerpt(entry: SessionEntry): string {
  const text = messageText(entry).trim();
  const clipped =
    text.length > EXCERPT_CHARS ? `${text.slice(0, EXCERPT_CHARS)}…` : text;
  return `[${day(entry.timestamp)} UTC] ${speaker(entry)}: ${clipped}`;
}

/** The passages a prompt quotes: desktop quote cards and a WeChat quote. */
export function quotedPassages(prompt: string): string[] {
  const passages = parseQuoteMessage(prompt).quotes.map((quote) => quote.text);
  for (const label of Object.values(WECHAT_QUOTE_LABELS)) {
    const at = prompt.lastIndexOf(label);
    if (at < 0) continue;
    const quote = prompt.slice(at + label.length).trim();
    if (quote) passages.push(quote);
  }
  return passages;
}

/**
 * For each quoted passage no longer in view, the earlier message it came
 * from and the message before it, so the model reads its context without a
 * lookup. Passages still in view, or found nowhere, add nothing.
 */
export function quoteSources(
  entries: readonly SessionEntry[],
  prompt: string,
): string[] {
  const start = visibleStart(entries);
  const sources: string[] = [];
  const seen = new Set<string>();
  for (const passage of quotedPassages(prompt)) {
    const needle = normalize(passage).slice(0, NEEDLE_CHARS);
    if (needle.length < MIN_NEEDLE_CHARS) continue;
    const matches = (entry: SessionEntry) =>
      normalize(messageText(entry)).includes(needle);
    if (entries.slice(start).some(matches)) continue;
    for (let index = start - 1; index >= 0; index -= 1) {
      const entry = entries[index];
      if (entry.type !== "message" && entry.type !== "custom_message") continue;
      if (!matches(entry)) continue;
      if (seen.has(entry.id)) break;
      seen.add(entry.id);
      let before = index - 1;
      while (
        before >= 0 &&
        !(
          (entries[before].type === "message" ||
            entries[before].type === "custom_message") &&
          messageText(entries[before]).trim()
        )
      )
        before -= 1;
      sources.push(
        [before >= 0 ? excerpt(entries[before]) : "", excerpt(entry)]
          .filter(Boolean)
          .join("\n"),
      );
      break;
    }
  }
  return sources;
}

export function quoteSourcesNote(sources: readonly string[]): string {
  return [
    "<pine_quote_sources>",
    "The user quoted something from earlier in this conversation that is out of your view. Where it came from:",
    ...sources.map((source) => `---\n${source}`),
    "---",
    `Call ${RECALL_TOOL_NAME} for more around it.`,
    "</pine_quote_sources>",
  ].join("\n");
}

/**
 * The Orchestrator's compaction and recall. Every compaction, the one Pine
 * starts between turns and Pi's own near the context limit alike, cuts at a
 * turn start and leaves a pointer to `recall` instead of a summary.
 */
export function createAssistantContextExtension(): InlineExtension {
  return {
    name: "pine-assistant-context",
    factory: (pi) => {
      registerRecallTool(pi);
      pi.on("session_before_compact", (event) => {
        const entries = event.branchEntries;
        const cut = assistantCutIndex(entries);
        const firstKeptEntryId =
          cut === undefined
            ? event.preparation.firstKeptEntryId
            : entries[cut].id;
        const index =
          cut ?? entries.findIndex((entry) => entry.id === firstKeptEntryId);
        return {
          compaction: {
            summary: assistantResetNote(
              entries,
              index < 0 ? entries.length : index,
            ),
            firstKeptEntryId,
            tokensBefore: event.preparation.tokensBefore,
            details: { pine: "assistant-reset" },
          },
        };
      });
      pi.on("before_agent_start", (event, ctx) => {
        if (event.messageType !== "user") return undefined;
        const sources = quoteSources(
          ctx.sessionManager.getBranch(),
          event.prompt,
        );
        if (sources.length === 0) return undefined;
        return {
          message: {
            customType: ASSISTANT_QUOTE_SOURCES_MESSAGE,
            content: quoteSourcesNote(sources),
            display: false,
          },
        };
      });
    },
  };
}
