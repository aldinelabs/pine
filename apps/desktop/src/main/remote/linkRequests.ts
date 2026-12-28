import { randomUUID } from "node:crypto";
import { CONFIRM_TIMEOUT_MS } from "@pine/rc-protocol";
import type { DeviceLinkRequest } from "../../shared/deviceLinks";

/**
 * Whoever sits between the two devices gets one guess at the digits for each
 * question, so there are only a few in a while. Agreeing to one starts anew.
 */
const MOST_QUESTIONS = 5;
const QUESTION_PERIOD_MS = 10 * 60_000;
/** The other Pine shows its nonce at once; nobody has to do anything. */
const REVEAL_TIMEOUT_MS = 15_000;

interface Question {
  deviceId: string;
  session: string;
  timer: ReturnType<typeof setTimeout>;
  reveal(nonce: unknown): void;
  /** On screen, once the other side has shown its nonce. */
  request?: DeviceLinkRequest;
  settle(answer: LinkAnswer): void;
}

/** `gone`: nobody waits for the answer any more. */
export type LinkAnswer = "allowed" | "declined" | "gone";

/**
 * The device of the account that waits for someone to agree, one at a time.
 * Whoever answers first decides, at this computer or on a device connected
 * to it.
 */
export class LinkRequests {
  private question: Question | undefined;
  /** When the latest questions began. */
  private recent: number[] = [];

  constructor(
    private readonly options: {
      onChange: () => void;
      timeoutMs?: number;
      now?: () => number;
    },
  ) {}

  list(): DeviceLinkRequest[] {
    const request = this.question?.request;
    return request ? [{ ...request }] : [];
  }

  /**
   * Begins with a device. Resolves with what it reveals, or nothing when it
   * does not; undefined at once while another is being asked about, or after
   * too many questions. A device that asks again has given up on its first.
   */
  begin(deviceId: string, session: string): Promise<unknown> | undefined {
    if (this.question && this.question.deviceId !== deviceId) return undefined;
    const now = (this.options.now ?? Date.now)();
    this.recent = this.recent.filter((at) => now - at < QUESTION_PERIOD_MS);
    if (this.recent.length >= MOST_QUESTIONS) return undefined;
    this.end("gone");
    this.recent.push(now);
    return new Promise((resolve) => {
      this.question = {
        deviceId,
        session,
        timer: this.endAfter(REVEAL_TIMEOUT_MS, session, "gone"),
        reveal: resolve,
        settle: () => resolve(undefined),
      };
    });
  }

  /** Unsigned, but a nonce that was not committed to changes nothing. */
  reveal(session: unknown, nonce: unknown): void {
    if (this.question?.session === session) this.question?.reveal(nonce);
  }

  /** What was shown is not what the device had committed to. */
  drop(session: string): void {
    if (this.question?.session === session) this.end("gone");
  }

  /** Puts the question on screen. */
  ask(
    session: string,
    device: Omit<DeviceLinkRequest, "id">,
  ): Promise<LinkAnswer> {
    const { question } = this;
    if (question?.session !== session) return Promise.resolve("gone");
    clearTimeout(question.timer);
    question.timer = this.endAfter(
      this.options.timeoutMs ?? CONFIRM_TIMEOUT_MS,
      session,
      "declined",
    );
    question.request = { id: randomUUID(), ...device };
    const answer = new Promise<LinkAnswer>((resolve) => {
      question.settle = resolve;
    });
    this.options.onChange();
    return answer;
  }

  /** An answer to a request that is over does nothing. */
  answer(id: string, allow: boolean): void {
    if (this.question?.request?.id !== id) return;
    if (allow) this.recent = [];
    this.end(allow ? "allowed" : "declined");
  }

  /** Agrees to the device if it shows these digits. */
  allowCode(code: string): DeviceLinkRequest | undefined {
    const [request] = this.list();
    if (request?.code !== code) return undefined;
    this.answer(request.id, true);
    return request;
  }

  /** The device gave up. Unsigned, but all it can do is end its question. */
  withdraw(session: unknown): void {
    if (this.question?.session === session) this.end("gone");
  }

  cancelAll(): void {
    this.end("gone");
  }

  private endAfter(
    ms: number,
    session: string,
    answer: LinkAnswer,
  ): ReturnType<typeof setTimeout> {
    const timer = setTimeout(() => {
      if (this.question?.session === session) this.end(answer);
    }, ms);
    timer.unref?.();
    return timer;
  }

  private end(answer: LinkAnswer): void {
    const { question } = this;
    if (!question) return;
    this.question = undefined;
    clearTimeout(question.timer);
    question.settle(answer);
    if (question.request) this.options.onChange();
  }
}
