import type { PineTranscriptMessage } from "@/stores/session";
import {
  mergeTurnTools,
  outlineTurn,
  type PineTurnOutline,
} from "@/shared/turnOutline";

/** The outline of one turn as it stands now. */
export interface TurnOutline extends PineTurnOutline {
  /** The turn is still running. */
  live: boolean;
}

export interface TurnOutlineSource {
  /** The user messages the outline lists, in order. */
  turns: readonly PineTranscriptMessage[];
  /** The loaded end of the transcript. */
  messages: readonly PineTranscriptMessage[];
  /** What the saved session said of every turn when it was opened. */
  saved: Readonly<Record<string, PineTurnOutline>>;
  isRunning: boolean;
}

/**
 * Outlines the turns of a conversation. A loaded turn is read from its
 * messages, so it is up to date; an earlier one from the saved session. When
 * a page starts in the middle of a turn, that turn is read from both.
 * Loaded messages are replaced whenever they change, so an unchanged turn
 * keeps its outline object and only the running one is read again.
 */
export function createTurnOutlines(): (
  source: TurnOutlineSource,
) => ReadonlyMap<string, TurnOutline> {
  let read = new Map<
    string,
    {
      replies: readonly PineTranscriptMessage[];
      saved?: PineTurnOutline;
      outline: TurnOutline;
    }
  >();
  return ({ turns, messages, saved, isRunning }) => {
    const loaded = new Map<string, PineTranscriptMessage[]>();
    // Replies before the first loaded user message belong to the turn before
    // it, whose user message is not loaded.
    const orphans: PineTranscriptMessage[] = [];
    let replies = orphans;
    let firstLoaded: string | undefined;
    for (const message of messages) {
      if (message.role === "user") {
        firstLoaded ??= message.id;
        replies = [];
        loaded.set(message.id, replies);
      } else replies.push(message);
    }
    const firstIndex = firstLoaded
      ? turns.findIndex(({ id }) => id === firstLoaded)
      : turns.length;

    const next: typeof read = new Map();
    const outlines = new Map<string, TurnOutline>();
    turns.forEach(({ id }, index) => {
      const own = loaded.get(id);
      const turnReplies =
        own ?? (index === firstIndex - 1 ? orphans : NO_REPLIES);
      const turnSaved = own ? undefined : saved[id];
      const live = isRunning && index === turns.length - 1;
      const previous = read.get(id);
      const outline =
        previous &&
        previous.outline.live === live &&
        previous.saved === turnSaved &&
        previous.replies.length === turnReplies.length &&
        previous.replies.every((reply, at) => reply === turnReplies[at])
          ? previous.outline
          : { ...joinOutlines(turnSaved, outlineTurn(turnReplies)), live };
      next.set(id, { replies: turnReplies, saved: turnSaved, outline });
      outlines.set(id, outline);
    });
    read = next;
    return outlines;
  };
}

const NO_REPLIES: readonly PineTranscriptMessage[] = [];

function joinOutlines(
  saved: PineTurnOutline | undefined,
  loaded: PineTurnOutline,
): PineTurnOutline {
  if (!saved) return loaded;
  const { reply, interactive } =
    loaded.reply || loaded.interactive ? loaded : saved;
  return {
    tools: mergeTurnTools(saved.tools, loaded.tools),
    ...(reply ? { reply } : {}),
    ...(interactive ? { interactive } : {}),
  };
}
