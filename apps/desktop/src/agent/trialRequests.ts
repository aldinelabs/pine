import { randomUUID } from "node:crypto";
import type { AgentWorkerMessage } from "./protocol";

/**
 * Asks the main process, which has the device's key, to begin the account's
 * trial. It never fails: a message goes out whatever comes of it.
 */
export class TrialRequests {
  private readonly pending = new Map<string, () => void>();

  constructor(
    private readonly post: (message: AgentWorkerMessage) => void,
    /** How long a message waits at most. */
    private readonly waitMs = 5_000,
  ) {}

  readonly request = (): Promise<void> => {
    const requestId = randomUUID();
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.resolve(requestId), this.waitMs);
      this.pending.set(requestId, () => {
        clearTimeout(timer);
        resolve();
      });
      this.post({ type: "trial:request", requestId });
    });
  };

  resolve(requestId: string): void {
    this.pending.get(requestId)?.();
    this.pending.delete(requestId);
  }
}
