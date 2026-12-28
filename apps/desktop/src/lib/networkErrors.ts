import { hasVisibleBlocks } from "@/lib/sessionStatus";
import type { PineRunRetry } from "@/shared/agent";
import type { PineContentBlock, PineSessionError } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";

/** How Node, undici and the providers' clients word a broken connection. */
const NETWORK_ERROR =
  /\b(?:connection error|connect timeout|request timed out|network error|fetch failed|socket hang up|other side closed|premature close|UND_ERR_[A-Z_]+|ECONN(?:RESET|REFUSED|ABORTED)|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|EPIPE|ENETUNREACH|ENETDOWN|EHOSTUNREACH)\b/i;

/** How providers and gateways word that they are busy or stumbled, much as Pi reads it before it tries again. */
const BUSY_ERROR =
  /overloaded|server.?busy|high demand|at capacity|rate.?limit|too many requests|temporarily unavailable|provider returned (?:an )?error|(?:server|internal).?error|(?<![a-z0-9])(?:429|50[0234]|52[045]|529)(?![a-z0-9])/i;

/** Pi's words once it gives up, around the last error. */
const RETRIES_EXHAUSTED = /^Retry failed after (\d+) attempts: /;

/** The connection to the provider broke, as opposed to an answer it gave. */
export function isNetworkError(message: string): boolean {
  return NETWORK_ERROR.test(message);
}

/** Pine tries again by itself, so while it does this is no error yet. */
export function isPassingError(message: string): boolean {
  return isNetworkError(message) || BUSY_ERROR.test(message);
}

/** What went wrong, and how often Pine tried again when the error says so. */
export function networkErrorDetail(message: string): {
  detail: string;
  retries?: number;
} {
  const exhausted = RETRIES_EXHAUSTED.exec(message);
  return exhausted
    ? {
        detail: message.slice(exhausted[0].length),
        retries: Number(exhausted[1]),
      }
    : { detail: message };
}

/** Blocks that arrive on their own, not as the reply to a request. */
const REPORTS: ReadonlySet<PineContentBlock["type"]> = new Set([
  "backgroundTask",
  "sessionNotice",
]);

/** What the layout needs of a message. */
interface MessageFacts {
  error?: PineSessionError;
  /** Shows something other than a compaction, so it ends the wait. */
  counts: boolean;
  /** Is a reply, whole or failed, rather than a message or a report. */
  isReply: boolean;
}

function readFacts({ role, blocks }: PineTranscriptMessage): MessageFacts {
  const last = blocks.at(-1);
  return {
    ...(last?.type === "error" && isPassingError(last.error.message)
      ? { error: last.error }
      : {}),
    counts:
      hasVisibleBlocks(blocks) &&
      !blocks.every(({ type }) => type === "compaction"),
    isReply:
      role === "assistant" && !!blocks[0] && !REPORTS.has(blocks[0].type),
  };
}

/**
 * Turns the broken connections and busy providers of a transcript into what
 * the user needs to know: while the run goes on, that Pine tries again; once another attempt
 * shows something, nothing; and an error only where the run ended on it. The
 * messages that stay the same keep their identity, and so do the results. The
 * store replaces a message object whenever it changes, so each is read once:
 * history costs nothing per update.
 */
export function createRetryLayout() {
  const known = new WeakMap<PineTranscriptMessage, MessageFacts>();
  function factsOf(message: PineTranscriptMessage): MessageFacts {
    let facts = known.get(message);
    if (!facts) {
      facts = readFacts(message);
      known.set(message, facts);
    }
    return facts;
  }
  const withoutError = new WeakMap<
    PineTranscriptMessage,
    PineTranscriptMessage
  >();
  let retrying:
    | {
        source: PineTranscriptMessage;
        key: string;
        shown: PineTranscriptMessage;
      }
    | undefined;

  function recovered(message: PineTranscriptMessage): PineTranscriptMessage {
    let shown = withoutError.get(message);
    if (!shown) {
      shown = { ...message, blocks: message.blocks.slice(0, -1) };
      withoutError.set(message, shown);
    }
    return shown;
  }

  function tryingAgain(
    message: PineTranscriptMessage,
    error: PineSessionError,
    retry: PineRunRetry | null,
  ): PineTranscriptMessage {
    const key = retry ? `${retry.attempt}/${retry.maxAttempts}` : "";
    if (retrying?.source !== message || retrying.key !== key) {
      const block: PineContentBlock = {
        type: "error",
        error: { ...error, retrying: retry ?? {} },
      };
      retrying = {
        source: message,
        key,
        shown: { ...message, blocks: [...message.blocks.slice(0, -1), block] },
      };
    }
    return retrying.shown;
  }

  return (
    messages: readonly PineTranscriptMessage[],
    isRunning: boolean,
    retry: PineRunRetry | null,
  ): readonly PineTranscriptMessage[] => {
    if (!messages.some((message) => factsOf(message).error)) return messages;
    const shown: PineTranscriptMessage[] = [];
    // From the end, so that what follows an error is known.
    let next: MessageFacts | undefined;
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];
      const facts = factsOf(message);
      const { error } = facts;
      if (!error) shown.push(message);
      else if (next?.isReply) {
        const rest = recovered(message);
        if (hasVisibleBlocks(rest.blocks)) shown.push(rest);
      } else if (!next && isRunning)
        shown.push(tryingAgain(message, error, retry));
      else shown.push(message);
      if (facts.counts) next = facts;
    }
    return shown.reverse();
  };
}
