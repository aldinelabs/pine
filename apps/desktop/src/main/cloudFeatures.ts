import { readFile } from "node:fs/promises";
import { z } from "zod";
import { writePrivateFile } from "./webCredentials";

const FEATURES_PATH = "/api/features";
const CHECK_INTERVAL_MS = 5 * 60_000;
/** After a failure, which leaves everything as it is. */
const RETRY_MS = 60_000;
/** Windows come to the front, and services refuse, more often than this. */
const SOON_MS = 15_000;
const REQUEST_TIMEOUT_MS = 15_000;

const AnswerSchema = z.object({ cloud: z.boolean() });
const KeptSchema = z.object({ userId: z.string(), cloud: z.boolean() });

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface CloudFeaturesOptions {
  /** Aldine Account's address. */
  issuer: string;
  fetch: Fetch;
  /** `rejected` is a token that Aldine Account just refused. */
  accessToken(rejected?: string): Promise<string>;
  /** The signed-in person's id, or nothing while nobody is. */
  userId(): string | undefined;
  /** Keeps the last answer, for a start without a network. */
  filePath: string;
  /** Aldine Account changed its answer for the person who is signed in. */
  onChange(): void;
  checkIntervalMs?: number;
  retryMs?: number;
  soonMs?: number;
}

/**
 * Asks Aldine Account whether the signed-in person has Pine's cloud features.
 * This decides only what Pine offers: each service checks by itself.
 */
export class CloudFeatures {
  /** The last answer, and whose it is. */
  private known: z.infer<typeof KeptSchema> | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private checking: { userId: string; done: Promise<void> } | undefined;
  private checkedAt = Number.NEGATIVE_INFINITY;
  private isStopped = true;

  constructor(private readonly options: CloudFeaturesOptions) {}

  /** Off for nobody, for anyone not asked about yet, and unless said to be on. */
  get isOn(): boolean {
    return this.answer?.cloud === true;
  }

  /** The person had them at some time, so services may know this device. */
  get wasOn(): boolean {
    return this.answer !== undefined;
  }

  private get answer() {
    const userId = this.options.userId();
    return userId !== undefined && this.known?.userId === userId
      ? this.known
      : undefined;
  }

  /** Before anything looks at `isOn`. */
  async load(): Promise<void> {
    try {
      this.known = KeptSchema.parse(
        JSON.parse(await readFile(this.options.filePath, "utf8")),
      );
    } catch {
      // Never on yet; Aldine Account says.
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

  /** Someone signed in or out; `isOn` is about them from here on. */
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
    const cloud = await this.request();
    if (this.isStopped || this.options.userId() !== userId) return;
    const { answer } = this;
    if (cloud === (answer?.cloud ?? false)) return;
    this.known = { userId, cloud };
    await writePrivateFile(
      this.options.filePath,
      JSON.stringify(this.known),
    ).catch((error: unknown) =>
      console.error("The cloud features could not be kept.", error),
    );
    if (this.options.userId() === userId) this.options.onChange();
  }

  private async request(): Promise<boolean> {
    const send = (token: string) =>
      this.options.fetch(new URL(FEATURES_PATH, this.options.issuer).href, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    const token = await this.options.accessToken();
    let response = await send(token);
    if (response.status === 401)
      response = await send(await this.options.accessToken(token));
    if (!response.ok)
      throw new Error(`Aldine Account answered ${response.status}.`);
    return AnswerSchema.parse(await response.json()).cloud;
  }
}
