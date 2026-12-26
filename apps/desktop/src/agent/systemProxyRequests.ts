import { randomUUID } from "node:crypto";
import type { AgentWorkerMessage } from "./protocol";

/** Asks the main process, which knows the system's settings, for the proxies. */
export class SystemProxyRequests {
  private readonly pending = new Map<string, (proxies: string) => void>();

  constructor(private readonly post: (message: AgentWorkerMessage) => void) {}

  readonly request = (url: string): Promise<string> => {
    const requestId = randomUUID();
    return new Promise((resolve) => {
      this.pending.set(requestId, resolve);
      this.post({ type: "system-proxy:request", requestId, url });
    });
  };

  resolve(requestId: string, proxies: string): void {
    this.pending.get(requestId)?.(proxies);
    this.pending.delete(requestId);
  }
}
