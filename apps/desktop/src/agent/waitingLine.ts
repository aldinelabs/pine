/** Lets a limited number in at once; the others wait their turn, first come first served. */
export class WaitingLine {
  private inside = 0;
  private readonly waiting: (() => void)[] = [];

  /** `limit` is asked again each time, as it can change; undefined for none. */
  constructor(private readonly limit: () => number | undefined) {}

  get isFull(): boolean {
    return this.inside >= (this.limit() ?? Infinity);
  }

  /**
   * Resolves with the way out, to be called once and harmless after that.
   * Rejects when `signal` stops the wait.
   */
  async enter(signal?: AbortSignal): Promise<() => void> {
    signal?.throwIfAborted();
    if (this.isFull || this.waiting.length > 0)
      await new Promise<void>((resolve, reject) => {
        const admit = () => {
          signal?.removeEventListener("abort", leaveLine);
          resolve();
        };
        const leaveLine = () => {
          this.waiting.splice(this.waiting.indexOf(admit), 1);
          reject(new DOMException("The wait was stopped.", "AbortError"));
        };
        this.waiting.push(admit);
        signal?.addEventListener("abort", leaveLine, { once: true });
        this.advance();
      });
    else this.inside++;
    let left = false;
    return () => {
      if (left) return;
      left = true;
      this.inside--;
      this.advance();
    };
  }

  /** Lets in whom the limit allows; also called when the limit has grown. */
  advance(): void {
    while (this.waiting.length > 0 && !this.isFull) {
      this.inside++;
      this.waiting.shift()?.();
    }
  }
}
