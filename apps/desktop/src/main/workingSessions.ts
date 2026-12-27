import type { PineRuntimeEvent } from "../agent/protocol";

/**
 * Follows whether any agent is at work. A session that only waits for the
 * user, with an approval or a question, is not: that can last for days. Nor
 * is a background task alone, such as a development server left running.
 */
export class WorkingSessions {
  private readonly running = new Set<string>();
  /** What waits for the user, by request, and the session it belongs to. */
  private readonly waiting = new Map<string, string>();
  private working = false;

  constructor(private readonly changed: (working: boolean) => void) {}

  observe(event: PineRuntimeEvent): void {
    switch (event.type) {
      case "run-state":
        if (event.state === "running" || event.state === "aborting")
          this.running.add(event.sessionId);
        else this.remove(event.sessionId);
        break;
      case "approval-request":
      case "questionnaire-request":
        this.waiting.set(event.requestId, event.sessionId);
        break;
      case "approval-decided":
      case "questionnaire-decided":
        this.waiting.delete(event.requestId);
        break;
      default:
        return;
    }
    this.update();
  }

  /** A closed session may never say that its run ended. */
  forget(sessionId: string): void {
    this.remove(sessionId);
    this.update();
  }

  /** The agent process is gone, and every run with it. */
  clear(): void {
    this.running.clear();
    this.waiting.clear();
    this.update();
  }

  private remove(sessionId: string): void {
    this.running.delete(sessionId);
    for (const [requestId, owner] of this.waiting)
      if (owner === sessionId) this.waiting.delete(requestId);
  }

  private update(): void {
    const waiting = new Set(this.waiting.values());
    const working = [...this.running].some((id) => !waiting.has(id));
    if (working === this.working) return;
    this.working = working;
    this.changed(working);
  }
}
