import type { PineAgentEvent } from "../../shared/agent";
import {
  contentBlocksToText,
  parseMessageBlocks,
  parseRelayPrefix,
} from "../../shared/sessions";

/** Whose turn of a session it is, and what the user said in it. */
export interface TurnAuthorship {
  /**
   * `session`: another session gave it work, even if the user added to it.
   * Undefined when Pine has not seen a message of the session since it
   * started; the transcript then tells.
   */
  by?: "session" | "user";
  /** The user's own messages, in order. */
  said: string[];
  /** False when the session reports an end but nothing ran since the last. */
  ran: boolean;
}

interface Run {
  relayed: boolean;
  said: string[];
}

/**
 * Follows who writes to each live session. A turn no one wrote a message
 * for (a background task that ended, a retry) carries on the one before it,
 * so it has the same author.
 */
export class TurnAuthors {
  private readonly runs = new Map<string, Run>();
  private readonly last = new Map<string, "session" | "user">();

  observe(event: PineAgentEvent): void {
    if (event.type === "run-state") {
      if (event.state === "running") this.run(event.sessionId);
      return;
    }
    if (event.type !== "message-start") return;
    const { message } = event;
    if (
      typeof message !== "object" ||
      message === null ||
      Array.isArray(message) ||
      message.role !== "user"
    )
      return;
    const run = this.run(event.sessionId);
    const blocks = parseMessageBlocks(message);
    const text = contentBlocksToText(blocks).trim();
    if (parseRelayPrefix(text).source) run.relayed = true;
    else if (text) run.said.push(text);
    else if (blocks.length > 0) run.said.push("[attachments]");
  }

  /** The turn going on now. */
  current(sessionId: string): TurnAuthorship {
    const run = this.runs.get(sessionId);
    const by = run?.relayed
      ? "session"
      : run?.said.length
        ? "user"
        : this.last.get(sessionId);
    return {
      ...(by ? { by } : {}),
      said: [...(run?.said ?? [])],
      ran: run !== undefined,
    };
  }

  /** The turn that just ended. */
  end(sessionId: string): TurnAuthorship {
    const turn = this.current(sessionId);
    this.runs.delete(sessionId);
    if (turn.by) this.last.set(sessionId, turn.by);
    return turn;
  }

  private run(sessionId: string): Run {
    let run = this.runs.get(sessionId);
    if (!run) {
      run = { relayed: false, said: [] };
      this.runs.set(sessionId, run);
    }
    return run;
  }
}
