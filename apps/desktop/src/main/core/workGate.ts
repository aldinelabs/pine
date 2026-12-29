import { CLOUD_MESSAGE_PROBLEMS } from "../../shared/pineCloud";

/** Work cannot start any more, because Pine is about to stop. */
export class PineStoppingError extends Error {
  constructor() {
    super(CLOUD_MESSAGE_PROBLEMS.asleep);
  }
}

/** Held this long without being stopped, Pine takes up its work again. */
const MOST_HELD_MS = 2 * 60_000;

/**
 * What a new turn waits for on the account's machine in the cloud: the files
 * of its workspace, and the end of a stop that did not come about.
 */
export class WorkGate {
  private held: { until: Promise<void>; release: () => void } | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private isStopped = false;
  private count = 0;

  constructor(
    private readonly filesReady: (projectId: string) => Promise<void>,
    private readonly mostHeldMs = MOST_HELD_MS,
  ) {}

  /** Turns that wait for files. The machine must not sleep until they start. */
  get waiting(): number {
    return this.held ? 0 : this.count;
  }

  async pass(projectId: string): Promise<void> {
    this.count += 1;
    try {
      await this.filesReady(projectId);
      while (this.held) await this.held.until;
      if (this.isStopped) throw new PineStoppingError();
    } finally {
      this.count -= 1;
    }
  }

  /** Lets nothing new start until Pine stops, or `mostHeldMs` went by. */
  hold(): void {
    if (this.isStopped) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.release(), this.mostHeldMs);
    this.timer.unref?.();
    if (this.held) return;
    let release = () => undefined as void;
    const until = new Promise<void>((resolve) => (release = resolve));
    this.held = { until, release };
  }

  release(): void {
    clearTimeout(this.timer);
    const { held } = this;
    this.held = undefined;
    held?.release();
  }

  /** Whoever still waits is told that Pine stops. */
  stop(): void {
    this.isStopped = true;
    this.release();
  }
}
