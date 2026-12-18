import type { AssistantMessage } from "@earendil-works/pi-ai";

/** Below these the edges of the measurement outweigh what is measured. */
const MIN_TOKENS = 20;
const MIN_DURATION_MS = 500;
/**
 * Readable output runs to about three or four UTF-8 bytes per token in any
 * language; far fewer mean the tokens counted are not the text received.
 */
const MIN_BYTES_PER_TOKEN = 2;
/** Tokens a response may spend on structure, such as around tool calls. */
const STRUCTURE_TOKENS = 100;

/**
 * Estimates how fast one response was generated, in output tokens per second.
 *
 * The clock runs from the first streamed content to the last, so connecting,
 * retries, queueing and reading the prompt do not count. It is monotonic:
 * changing the system time has no effect.
 */
export class ResponseSpeedMeter {
  private firstAt: number | undefined;
  private lastAt = 0;
  private lastWasThinking = false;
  private sawThinking = false;
  /** Time spent on text and tool calls, without any thinking before them. */
  private answerMs = 0;

  /** Notes a streamed content event by its type, such as `text_delta`. */
  record(eventType: string, now = performance.now()): void {
    // A block's end carries no tokens, and some providers only send it once
    // the connection closes.
    if (eventType.endsWith("_end")) return;
    const thinking = eventType.startsWith("thinking_");
    if (this.firstAt === undefined) this.firstAt = now;
    else if (!thinking && !this.lastWasThinking)
      this.answerMs += now - this.lastAt;
    this.lastAt = now;
    this.lastWasThinking = thinking;
    this.sawThinking ||= thinking;
  }

  /** The speed of the finished response, or null when it cannot be told. */
  finish(message: AssistantMessage): number | null {
    if (this.firstAt === undefined) return null;
    // A response cut short has no final token count.
    if (!["stop", "length", "toolUse"].includes(message.stopReason))
      return null;
    const { output, reasoning = 0, imageOutput = 0 } = message.usage;
    if (imageOutput > 0) return null;

    const size = contentBytes(message);
    // Reasoning that is hidden or only summarized starts before anything
    // arrives, so its time is unknown: measure the answer alone.
    const answerOnly =
      reasoning > 0 && reasoning * MIN_BYTES_PER_TOKEN > size.thinking;
    const tokens = answerOnly ? output - reasoning : output;
    const durationMs = answerOnly ? this.answerMs : this.lastAt - this.firstAt;
    if (tokens < MIN_TOKENS || durationMs < MIN_DURATION_MS) return null;

    // Many more tokens than the text can hold: hidden reasoning that the
    // provider counted without saying so.
    if (
      (answerOnly || !this.sawThinking) &&
      (tokens - STRUCTURE_TOKENS) * MIN_BYTES_PER_TOKEN > size.answer
    )
      return null;

    return (tokens / durationMs) * 1000;
  }
}

function contentBytes(message: AssistantMessage): {
  thinking: number;
  answer: number;
} {
  let thinking = 0;
  let answer = 0;
  for (const block of message.content) {
    if (block.type === "thinking")
      thinking += Buffer.byteLength(block.thinking);
    else if (block.type === "text") answer += Buffer.byteLength(block.text);
    else
      answer += Buffer.byteLength(block.name + JSON.stringify(block.arguments));
  }
  return { thinking, answer };
}
