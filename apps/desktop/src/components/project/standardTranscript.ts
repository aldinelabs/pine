import type { PineSessionError, PineToolCall } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";

/**
 * The standard transcript folds an assistant turn's work (thinking, tool
 * calls and the text written between them) into work blocks, and shows only
 * the final answer, progress reports and terminal markers as they are.
 *
 * A work block reads as two lines while the turn runs: the latest step, and
 * the latest text the model wrote between steps. When a message calls several
 * tools, the calls before the latest one show too, until the model's next
 * message. A tool call joins its steps
 * once its arguments are complete, a thinking run once it has ended (until
 * then the open block streams it from the activity), and text once the model
 * has moved on to more work. Text after
 * the last step streams in the block's second line as the answer does; if
 * more work follows it stays there, and if it is the final answer it takes
 * the same place below the block once written. A failed request that Pine
 * sends again is the latest step too, until its reply comes. A progress report stays in
 * the transcript and the work after it starts a new block. A turn that ends
 * in its work, with no answer after it, keeps the latest text shown: a
 * steering message ends one that way. So does the notice of a background
 * process or sub-session, which stays in the transcript between the work
 * before it and a new block for the work after it.
 */

type LayoutMessage = Pick<
  PineTranscriptMessage,
  "id" | "role" | "status" | "blocks" | "thinkingBlocks" | "thinkingDurationMs"
>;

export type ToolEntry = { kind: "tool"; key: string; toolCall: PineToolCall };

export type WorkEntry =
  | ToolEntry
  | {
      kind: "thinking";
      key: string;
      thinking: string;
      /** How long the model thought, when recorded. */
      durationMs?: number;
    }
  | {
      kind: "text";
      key: string;
      text: string;
      /** The message it is in, which keeps its interactive blocks' state. */
      messageId?: string;
    };

/** What the work block's first line names while the turn runs. */
export type WorkActivity =
  | ToolEntry
  | {
      kind: "thinking";
      key: string;
      /** Still being written. */
      active: boolean;
      /** The text so far, while it is being written. */
      text?: string;
      startedAt?: number;
      durationMs?: number;
    }
  /** Text is being written that may be the final answer. */
  | { kind: "writing"; key: string }
  /** The arguments of a tool call are being written. */
  | { kind: "preparing"; key: string }
  /** The last request failed and Pine is sending it again. */
  | { kind: "retrying"; key: string; error: PineSessionError }
  /** A step has started but cannot be named yet. */
  | { kind: "working"; key: string };

export interface WorkSegment {
  key: string;
  /** Finished steps, in the order they happened. */
  entries: readonly WorkEntry[];
  /** The turn is still working in this block. */
  live: boolean;
  /** The latest step, while live. */
  activity?: WorkActivity;
  /** The other tool calls of the message the latest step is in, when it makes
   * several, while live. They follow from the entries and the activity. */
  parallel?: readonly ToolEntry[];
  /** The latest text written between steps, while live or when the block was
   * cut off: a steering message or a notice came in. */
  note?: Extract<WorkEntry, { kind: "text" }>;
  /** Text after the last step still being written, while live: it may be
   * the final answer or text before more work. */
  draft?: Extract<WorkEntry, { kind: "text" }>;
  /** A progress report ended it, and shows right below it. */
  closedByReport?: true;
}

export type StandardItem =
  | { kind: "work"; key: string; segment: WorkSegment }
  /** A block of the message rendered as the verbose transcript does. */
  | { kind: "block"; key: string; index: number };

const NO_ITEMS: readonly StandardItem[] = [];

function sameItems<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((item, index) => item === b[index]);
}

/** A step, or a progress report: text before either is not the answer. */
function isWorkBlock(block: LayoutMessage["blocks"][number]): boolean {
  return (
    block.type === "toolCall" ||
    (block.type === "text" && block.report === true) ||
    (block.type === "thinking" && block.thinking.trim() !== "")
  );
}

function firstThinkingIndex(message: LayoutMessage): number {
  return message.blocks.findIndex(
    (block) => block.type === "thinking" && block.thinking.trim() !== "",
  );
}

function lastWorkIndex(message: LayoutMessage): number {
  return message.blocks.reduce(
    (last, block, index) => (isWorkBlock(block) ? index : last),
    -1,
  );
}

/**
 * Whether the model had answered when a notice came: a message that calls no
 * tool ends its run, and the notice of a background process or sub-session
 * then woke the model again. The work it goes on with is not part of that
 * answer's, which stays shown.
 */
function answersBeforeNotice(
  message: LayoutMessage,
  next: LayoutMessage | undefined,
): boolean {
  const notice = next?.blocks[0]?.type;
  return (
    (notice === "backgroundTask" || notice === "sessionNotice") &&
    !message.blocks.some(
      (block) =>
        block.type === "toolCall" || (block.type === "text" && block.report),
    )
  );
}

interface DraftSegment {
  key: string;
  entries: WorkEntry[];
  activity?: WorkActivity;
  /** The message the latest step is in, and its tool calls in this block. */
  messageId?: string;
  calls: ToolEntry[];
  note?: Extract<WorkEntry, { kind: "text" }>;
  draft?: Extract<WorkEntry, { kind: "text" }>;
  closedByReport?: true;
  /** The notice of a background process or sub-session ended it. */
  closedByNotice?: true;
}

/** See `WorkSegment.parallel`. */
function parallelCalls({ activity, calls }: DraftSegment): ToolEntry[] {
  // The activity is the last of them.
  if (activity?.kind === "tool") return calls.slice(0, -1);
  // The next one is on its way.
  if (activity?.kind === "preparing") return calls;
  return calls.length > 1 ? calls : [];
}

/**
 * Lays out one assistant turn: the items each of its messages shows. A work
 * block is shown by the message its first step is in, and gathers the steps
 * of the messages after it until something that is shown as is.
 */
export function layoutStandardTurn(
  turn: readonly LayoutMessage[],
  live: boolean,
): Map<string, StandardItem[]> {
  // Work blocks are placed as drafts and filled in once the turn is read.
  type Placed =
    Extract<StandardItem, { kind: "block" }> | { kind: "draft"; key: string };
  const items = new Map<string, Placed[]>();
  const drafts = new Map<string, DraftSegment>();
  for (const message of turn) items.set(message.id, []);

  // The last step of the turn: text after it is the final answer.
  const lastWork = turn.map(lastWorkIndex);
  const lastWorkMessage = lastWork.reduce(
    (last, index, messageIndex) => (index === -1 ? last : messageIndex),
    -1,
  );

  let open: DraftSegment | undefined;
  /** The block's latest step is now in `message`. */
  function inMessage(draft: DraftSegment, message: LayoutMessage) {
    if (draft.messageId !== message.id) {
      draft.messageId = message.id;
      draft.calls = [];
    }
    return draft;
  }
  function segment(message: LayoutMessage, index: number): DraftSegment {
    if (open) return inMessage(open, message);
    const key = `${message.id}:${index}`;
    open = { key, entries: [], messageId: message.id, calls: [] };
    drafts.set(key, open);
    items.get(message.id)!.push({ kind: "draft", key });
    return open;
  }
  function shown(message: LayoutMessage, index: number): void {
    open = undefined;
    items.get(message.id)!.push({
      kind: "block",
      key: `${message.blocks[index].type}:${index}`,
      index,
    });
  }

  turn.forEach((message, messageIndex) => {
    const streaming = message.status === "streaming";
    message.blocks.forEach((block, index) => {
      const key = `${message.id}:${index}`;
      const tail = streaming && index === message.blocks.length - 1;
      switch (block.type) {
        case "thinking": {
          if (!block.thinking.trim()) return;
          const draft = segment(message, index);
          const timing = message.thinkingBlocks?.[index];
          draft.activity = {
            kind: "thinking",
            key,
            active: tail,
            ...(tail ? { text: block.thinking } : {}),
            ...(timing ? { startedAt: timing.startedAt } : {}),
            ...(timing?.durationMs !== undefined
              ? { durationMs: timing.durationMs }
              : {}),
          };
          // History records one time per message: it goes on the
          // message's first thinking run, so a block's total adds up.
          const durationMs =
            timing?.durationMs ??
            (message.thinkingBlocks === undefined &&
            index === firstThinkingIndex(message)
              ? message.thinkingDurationMs
              : undefined);
          if (!tail)
            draft.entries.push({
              kind: "thinking",
              key,
              thinking: block.thinking,
              ...(durationMs !== undefined ? { durationMs } : {}),
            });
          return;
        }
        case "toolCall": {
          const draft = segment(message, index);
          // Arguments still arriving: the call joins once they are complete.
          if (tail && block.toolCall.status === "pending") {
            draft.activity = { kind: "preparing", key };
            return;
          }
          const entry = {
            kind: "tool" as const,
            key,
            toolCall: block.toolCall,
          };
          draft.entries.push(entry);
          draft.calls.push(entry);
          draft.activity = entry;
          return;
        }
        case "text": {
          if (!block.text.trim()) return;
          if (block.report) {
            if (open) open.closedByReport = true;
            return shown(message, index);
          }
          const afterLastWork =
            index > lastWork[messageIndex] &&
            (messageIndex >= lastWorkMessage ||
              answersBeforeNotice(message, turn[messageIndex + 1]));
          if (!afterLastWork) {
            const draft = segment(message, index);
            const entry = {
              kind: "text" as const,
              key,
              text: block.text,
              messageId: message.id,
            };
            draft.entries.push(entry);
            draft.note = entry;
            return;
          }
          // It may be the final answer or text before more work: it streams
          // in the block, which stays open until the message ends and says
          // which. Its key is the one it keeps as a note.
          if (live && streaming && open) {
            inMessage(open, message).activity = { kind: "writing", key };
            open.draft = open.draft
              ? { ...open.draft, text: `${open.draft.text}\n\n${block.text}` }
              : { kind: "text", key, text: block.text, messageId: message.id };
            return;
          }
          return shown(message, index);
        }
        case "backgroundTask":
        case "sessionNotice":
          if (open) open.closedByNotice = true;
          return shown(message, index);
        case "error":
          // Pine is trying again: the block goes on, and says so meanwhile.
          if (live && open && block.error.retrying) {
            inMessage(open, message).activity = {
              kind: "retrying",
              key,
              error: block.error,
            };
            return;
          }
          return shown(message, index);
        default:
          return shown(message, index);
      }
    });
  });

  // Nothing shown as is closed this block: not an answer, a report, nor the
  // marker of a stop or an error.
  const lastKey = open?.key;
  const liveKey = live ? lastKey : undefined;
  const laidOut = new Map<string, StandardItem[]>();
  for (const [id, list] of items) {
    const kept = list.flatMap((item): StandardItem[] => {
      if (item.kind !== "draft") return [item];
      const draft = drafts.get(item.key)!;
      const isLive = draft.key === liveKey;
      if (!isLive && draft.entries.length === 0) return [];
      const parallel = isLive ? parallelCalls(draft) : [];
      const segment: WorkSegment = isLive
        ? {
            key: draft.key,
            entries: draft.entries,
            live: true,
            activity: draft.activity ?? { kind: "working", key: draft.key },
            ...(parallel.length > 0 ? { parallel } : {}),
            ...(draft.note ? { note: draft.note } : {}),
            ...(draft.draft ? { draft: draft.draft } : {}),
          }
        : {
            key: draft.key,
            entries: draft.entries,
            live: false,
            ...((draft.key === lastKey || draft.closedByNotice) && draft.note
              ? { note: draft.note }
              : {}),
            ...(draft.closedByReport ? { closedByReport: true as const } : {}),
          };
      return [{ kind: "work", key: item.key, segment }];
    });
    laidOut.set(id, kept);
  }
  return laidOut;
}

function sameEntry(a: WorkEntry, b: WorkEntry): boolean {
  if (a.kind !== b.kind || a.key !== b.key) return false;
  if (a.kind === "tool") return a.toolCall === (b as typeof a).toolCall;
  if (a.kind === "thinking")
    return (
      a.thinking === (b as typeof a).thinking &&
      a.durationMs === (b as typeof a).durationMs
    );
  return a.text === (b as typeof a).text;
}

function sameActivity(a?: WorkActivity, b?: WorkActivity): boolean {
  if (!a || !b) return a === b;
  if (a.kind !== b.kind || a.key !== b.key) return false;
  if (a.kind === "tool") return a.toolCall === (b as typeof a).toolCall;
  if (a.kind === "retrying") return a.error === (b as typeof a).error;
  if (a.kind === "thinking") {
    const other = b as typeof a;
    return (
      a.active === other.active &&
      a.text === other.text &&
      a.startedAt === other.startedAt &&
      a.durationMs === other.durationMs
    );
  }
  return true;
}

function sameText(a?: WorkEntry, b?: WorkEntry): boolean {
  return a === b || (!!a && !!b && sameEntry(a, b));
}

function sameSegment(a: WorkSegment, b: WorkSegment): boolean {
  return (
    a.key === b.key &&
    a.live === b.live &&
    a.closedByReport === b.closedByReport &&
    a.entries.length === b.entries.length &&
    a.entries.every((entry, index) => sameEntry(entry, b.entries[index])) &&
    sameActivity(a.activity, b.activity) &&
    sameText(a.note, b.note) &&
    sameText(a.draft, b.draft)
  );
}

/** The previous items while they show the same, so a row keeps its memo. */
function reuse(
  previous: readonly StandardItem[] | undefined,
  next: StandardItem[],
): readonly StandardItem[] {
  if (next.length === 0) return NO_ITEMS;
  if (!previous || previous.length !== next.length) return next;
  const same = next.every((item, index) => {
    const before = previous[index];
    if (item.kind !== before.kind || item.key !== before.key) return false;
    if (item.kind === "block")
      return item.index === (before as typeof item).index;
    return sameSegment(item.segment, (before as typeof item).segment);
  });
  return same ? previous : next;
}

/** What the standard transcript shows for one assistant message. */
export interface StandardRow {
  items: readonly StandardItem[];
  /** An earlier message of its turn comes before it. */
  followsAssistant: boolean;
}

/**
 * The standard layout of a transcript: what each assistant message shows,
 * by message object. Turns whose messages are unchanged are not laid out
 * again, and a message's row stays the same object while it shows the same,
 * so a running turn re-renders only the rows it changes. The store replaces
 * a message object whenever it changes, so each object's id and role are
 * read once: history costs nothing per update.
 */
export function createStandardTranscriptLayout(): (
  messages: readonly LayoutMessage[],
  isRunning: boolean,
) => ReadonlyMap<object, StandardRow> {
  const identities = new WeakMap<object, { id: string; role: string }>();
  function identity(message: LayoutMessage): { id: string; role: string } {
    let known = identities.get(message);
    if (!known) {
      known = { id: message.id, role: message.role };
      identities.set(message, known);
    }
    return known;
  }
  let turns = new Map<
    string,
    { messages: readonly LayoutMessage[]; live: boolean }
  >();
  let shown = new Map<string, readonly StandardItem[]>();
  let rows = new Map<object, StandardRow>();
  return (messages, isRunning) => {
    const nextTurns = new Map<
      string,
      { messages: readonly LayoutMessage[]; live: boolean }
    >();
    const nextShown = new Map<string, readonly StandardItem[]>();
    const nextRows = new Map<object, StandardRow>();
    let start = 0;
    while (start < messages.length) {
      if (identity(messages[start]).role !== "assistant") {
        start += 1;
        continue;
      }
      let end = start;
      while (
        end < messages.length &&
        identity(messages[end]).role === "assistant"
      )
        end += 1;
      const turn = messages.slice(start, end);
      const live = isRunning && end === messages.length;
      const key = identity(turn[0]).id;
      const cached = turns.get(key);
      if (cached && cached.live === live && sameItems(cached.messages, turn)) {
        for (const message of turn) {
          const { id } = identity(message);
          nextShown.set(id, shown.get(id) ?? NO_ITEMS);
        }
      } else {
        for (const [id, list] of layoutStandardTurn(turn, live))
          nextShown.set(id, reuse(shown.get(id), list));
      }
      turn.forEach((message, index) => {
        const items = nextShown.get(identity(message).id) ?? NO_ITEMS;
        const followsAssistant = index > 0;
        const previous = rows.get(message);
        nextRows.set(
          message,
          previous &&
            previous.items === items &&
            previous.followsAssistant === followsAssistant
            ? previous
            : { items, followsAssistant },
        );
      });
      nextTurns.set(key, { messages: turn, live });
      start = end;
    }
    turns = nextTurns;
    shown = nextShown;
    rows = nextRows;
    return nextRows;
  };
}

/**
 * The review and approval state of the tool calls a message's work blocks
 * show, for its `v-memo`: a block shows calls of later messages too.
 */
export function standardItemsSignature(
  items: readonly StandardItem[] | undefined,
  reviewing: ReadonlySet<string>,
  awaitingApproval: ReadonlySet<string>,
): string {
  if (!items) return "";
  let signature = "";
  for (const item of items) {
    if (item.kind !== "work") continue;
    for (const entry of item.segment.entries) {
      if (entry.kind !== "tool") continue;
      const id = entry.toolCall.id;
      if (reviewing.has(id)) signature += `r:${id}\n`;
      if (awaitingApproval.has(id)) signature += `a:${id}\n`;
    }
  }
  return signature;
}
