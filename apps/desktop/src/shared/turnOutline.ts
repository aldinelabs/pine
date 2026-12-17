import removeMarkdown from "remove-markdown";
import { INTELLIGENT_UI_FENCE_LANGUAGE } from "./intelligentUi";
import type { PineTextMessage } from "./sessions";

/** A tool a turn called, listed once however often it was called. */
export interface PineTurnTool {
  name: string;
  /** The call was denied, which shows an icon of its own. */
  denied?: true;
}

/** What the conversation outline says of the reply to one user message. */
export interface PineTurnOutline {
  /** In the order the turn first used them. */
  tools: PineTurnTool[];
  /** The start of the last text the assistant wrote, as one plain line. */
  reply?: string;
  /** That text is only an interactive block, which has no line to show. */
  interactive?: true;
}

type OutlinedMessage = Pick<PineTextMessage, "blocks" | "id" | "role">;

/** More than a line of the outline shows, however narrow its letters. */
const REPLY_MAX = 160;
/** Markup read to get that much plain text. */
const SOURCE_MAX = 800;

const FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)/;
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

function plainLine(markdown: string): string {
  const text = removeMarkdown(
    markdown
      .slice(0, SOURCE_MAX)
      // A link the cut went through.
      .replace(/!?\[([^\]]*)\]\([^)]*$/, "$1"),
  )
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(text).slice(0, REPLY_MAX).join("").trimEnd();
}

/** The start of a reply: its prose, or its code when it has no prose. */
function replyExcerpt(
  markdown: string,
): Pick<PineTurnOutline, "reply" | "interactive"> {
  const prose: string[] = [];
  const code: string[] = [];
  let length = 0;
  let interactive = false;
  let fence: { mark: string; interactive: boolean } | undefined;
  for (const line of markdown.split("\n")) {
    const mark = FENCE.exec(line);
    if (fence) {
      if (mark && !mark[2] && mark[1].startsWith(fence.mark)) fence = undefined;
      else if (!fence.interactive && code.length < 20) code.push(line);
      continue;
    }
    if (mark) {
      fence = {
        mark: mark[1],
        interactive: mark[2] === INTELLIGENT_UI_FENCE_LANGUAGE,
      };
      interactive ||= fence.interactive;
      continue;
    }
    if (TABLE_RULE.test(line)) continue;
    prose.push(
      line.trimStart().startsWith("|") ? line.replaceAll("|", " ") : line,
    );
    length += line.length;
    if (length >= SOURCE_MAX) break;
  }
  const reply =
    plainLine(prose.join("\n")) ||
    code.join(" ").replace(/\s+/g, " ").trim().slice(0, REPLY_MAX);
  if (reply) return { reply };
  return interactive ? { interactive: true } : {};
}

/** The last text of a turn; text blocks in a row are one text. */
function lastReply(
  messages: readonly OutlinedMessage[],
): Pick<PineTurnOutline, "reply" | "interactive"> {
  for (let at = messages.length - 1; at >= 0; at -= 1) {
    const { blocks } = messages[at];
    for (let end = blocks.length - 1; end >= 0; end -= 1) {
      let text = "";
      for (; end >= 0; end -= 1) {
        const block = blocks[end];
        if (block.type !== "text") break;
        text = text ? `${block.text}\n\n${text}` : block.text;
      }
      if (!text.trim()) continue;
      const excerpt = replyExcerpt(text);
      if (excerpt.reply || excerpt.interactive) return excerpt;
    }
  }
  return {};
}

/** Adds the tools not listed yet. */
export function mergeTurnTools(
  ...lists: readonly (readonly PineTurnTool[])[]
): PineTurnTool[] {
  const tools = new Map<string, PineTurnTool>();
  for (const tool of lists.flat()) {
    const key = `${tool.denied ? "denied" : "used"}:${tool.name}`;
    if (!tools.has(key)) tools.set(key, tool);
  }
  return [...tools.values()];
}

/** Outlines the assistant messages that follow one user message. */
export function outlineTurn(
  messages: readonly OutlinedMessage[],
): PineTurnOutline {
  return {
    tools: mergeTurnTools(
      messages.flatMap(({ blocks }) =>
        blocks.flatMap((block): PineTurnTool[] =>
          block.type === "toolCall"
            ? [
                {
                  name: block.toolCall.name,
                  ...(block.toolCall.approval?.state === "denied"
                    ? { denied: true as const }
                    : {}),
                },
              ]
            : [],
        ),
      ),
    ),
    ...lastReply(messages),
  };
}

/** Outlines every turn of a transcript, by the id of its user message. */
export function outlineTurns(
  messages: readonly OutlinedMessage[],
): Record<string, PineTurnOutline> {
  const turns: Record<string, PineTurnOutline> = {};
  let start = 0;
  while (start < messages.length) {
    let end = start + 1;
    while (end < messages.length && messages[end].role !== "user") end += 1;
    if (messages[start].role === "user")
      turns[messages[start].id] = outlineTurn(messages.slice(start + 1, end));
    start = end;
  }
  return turns;
}
