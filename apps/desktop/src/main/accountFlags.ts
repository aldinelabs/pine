import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import {
  accountFlagValues,
  type AccountFlagValues,
} from "../shared/accountFlags";
import { writePrivateFile } from "./webCredentials";

const FLAGS_PATH = "/api/features";
const CHECK_INTERVAL_MS = 5 * 60_000;
/** After a failure, which leaves everything as it is. */
const RETRY_MS = 60_000;
/** Windows come to the front, and services refuse, more often than this. */
const SOON_MS = 15_000;
const REQUEST_TIMEOUT_MS = 15_000;

const FlagsSchema = z.record(z.string(), z.unknown());
const AnswerSchema = z.object({ flags: FlagsSchema });
const KeptSchema = z.object({
  userId: z.string(),
  /** As answered, also what only a newer Pine knows. */
  flags: FlagsSchema,
  hadCloud: z.boolean(),
});
const ALL_OFF = accountFlagValues();

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface AccountFlagsOptions {
  /** Aldine Account's address. */
  issuer: string;
  fetch: Fetch;
  /** `rejected` is a token that Aldine Account just refused. */
  accessToken(rejected?: string): Promise<string>;
  /** The signed-in person's id, or nothing while nobody is. */
  userId(): string | undefined;
  /** Keeps the last answer, for a start without a network. */
  filePath: string;
  /** A value changed for the person who is signed in. */
  onChange(): void;
  checkIntervalMs?: number;
  retryMs?: number;
  soonMs?: number;
}

/**
 * Asks Aldine Account for the flags of the signed-in person. They decide only
 * what Pine offers: each service checks by itself.
 */
export class AccountFlags {
  /** The last answer, and whose it is. */
  private known: z.infer<typeof KeptSchema> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private checking: { userId: string; done: Promise<void> } | undefined;
  private checkedAt = Number.NEGATIVE_INFINITY;
  private isStopped = true;

  constructor(private readonly options: AccountFlagsOptions) {}

  /** All off for nobody, and for anyone who was not asked about yet. */
  get values(): AccountFlagValues {
    return this.answer ? accountFlagValues(this.answer.flags) : ALL_OFF;
  }

  /** Whether Aldine Account ever answered for the signed-in person. */
  get isKnown(): boolean {
    return this.answer !== undefined;
  }

  /** The cloud features were on at some time, so services may know this device. */
  get hadCloud(): boolean {
    return this.answer?.hadCloud === true;
  }

  private get answer() {
    const userId = this.options.userId();
    return userId !== undefined && this.known?.userId === userId
      ? this.known
      : undefined;
  }

  /** Before anything looks at `values`. */
  async load(): Promise<void> {
    try {
      this.known = KeptSchema.parse(
        JSON.parse(await readFile(this.options.filePath, "utf8")),
      );
    } catch {
      // Nothing is known yet; Aldine Account says.
    }
  }

  start(): void {
    this.isStopped = false;
    void this.check();
  }

  stop(): void {
    this.isStopped = true;
    clearTimeout(this.timer);
  }

  /** Someone signed in or out; `values` are theirs from here on. */
  accountChanged(): void {
    void this.check();
  }

  /** A window came to the front, or a service refused. */
  checkSoon(): void {
    if (Date.now() - this.checkedAt >= (this.options.soonMs ?? SOON_MS))
      void this.check();
  }

  /** Has a service's refusal looked into at once. */
  watching(fetch: Fetch): Fetch {
    return async (url, init) => {
      const response = await fetch(url, init);
      if (response.status === 403) this.checkSoon();
      return response;
    };
  }

  /** Settles once the answer is in effect; a failure changes nothing. */
  check(): Promise<void> {
    const userId = this.options.userId();
    if (this.isStopped || userId === undefined) {
      clearTimeout(this.timer);
      return Promise.resolve();
    }
    if (this.checking?.userId === userId) return this.checking.done;
    clearTimeout(this.timer);
    this.checkedAt = Date.now();
    const checking = { userId, done: Promise.resolve() };
    this.checking = checking;
    checking.done = this.ask(userId)
      .then(
        () => this.options.checkIntervalMs ?? CHECK_INTERVAL_MS,
        () => this.options.retryMs ?? RETRY_MS,
      )
      .then((delay) => {
        if (this.checking !== checking) return;
        this.checking = undefined;
        if (this.isStopped) return;
        this.timer = setTimeout(() => void this.check(), delay);
        this.timer.unref?.();
      });
    return checking.done;
  }

  private async ask(userId: string): Promise<void> {
    const flags = await this.request();
    if (this.isStopped || this.options.userId() !== userId) return;
    const { answer, hadCloud, values: before } = this;
    if (isDeepStrictEqual(flags, answer?.flags)) return;
    this.known = { userId, flags, hadCloud };
    if (this.values.cloud) this.known.hadCloud = true;
    const hasChanged = !isDeepStrictEqual(this.values, before);
    await writePrivateFile(
      this.options.filePath,
      JSON.stringify(this.known),
    ).catch((error: unknown) =>
      console.error("The account flags could not be kept.", error),
    );
    if (hasChanged && this.options.userId() === userId) this.options.onChange();
  }

  private async request(): Promise<Record<string, unknown>> {
    const send = (token: string) =>
      this.options.fetch(new URL(FLAGS_PATH, this.options.issuer).href, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    const token = await this.options.accessToken();
    let response = await send(token);
    if (response.status === 401)
      response = await send(await this.options.accessToken(token));
    if (!response.ok)
      throw new Error(`Aldine Account answered ${response.status}.`);
    return AnswerSchema.parse(await response.json()).flags;
  }
}
