import { randomUUID } from "node:crypto";
import { CONFIRM_TIMEOUT_MS } from "@pine/rc-protocol";
import type { DeviceLinkRequest } from "../../shared/deviceLinks";

/** More at once are nobody's doing on purpose. */
const MOST_REQUESTS = 5;

interface Pending {
  request: DeviceLinkRequest;
  deviceId: string;
  session: string;
  timer: ReturnType<typeof setTimeout>;
  settle(answer: LinkAnswer): void;
}

/** `gone`: nobody waits for the answer any more. */
export type LinkAnswer = "allowed" | "declined" | "gone";

/**
 * Devices of the account that wait for someone to agree. Whoever answers
 * first decides, at this computer or on a device connected to it.
 */
export class LinkRequests {
  private readonly pending = new Map<string, Pending>();

  constructor(
    private readonly options: {
      onChange: () => void;
      timeoutMs?: number;
    },
  ) {}

  list(): DeviceLinkRequest[] {
    return [...this.pending.values()].map(({ request }) => ({ ...request }));
  }

  ask(
    device: { deviceId: string; session: string } & Omit<
      DeviceLinkRequest,
      "id"
    >,
  ): Promise<LinkAnswer> {
    // A device that asks again has given up on its first question.
    this.end((entry) => entry.deviceId === device.deviceId, "gone");
    if (this.pending.size >= MOST_REQUESTS) return Promise.resolve("declined");
    const { deviceId, session, name, kind, code } = device;
    const id = randomUUID();
    return new Promise((resolve) => {
      const timer = setTimeout(
        () => this.end((entry) => entry.request.id === id, "declined"),
        this.options.timeoutMs ?? CONFIRM_TIMEOUT_MS,
      );
      timer.unref?.();
      this.pending.set(id, {
        request: { id, name, kind, code },
        deviceId,
        session,
        timer,
        settle: resolve,
      });
      this.options.onChange();
    });
  }

  /** An answer to a request that is over does nothing. */
  answer(id: string, allow: boolean): void {
    this.end(
      (entry) => entry.request.id === id,
      allow ? "allowed" : "declined",
    );
  }

  /** Agrees to the one device that shows these digits. */
  allowCode(code: string): DeviceLinkRequest | undefined {
    const matching = this.list().filter((request) => request.code === code);
    if (matching.length !== 1) return undefined;
    this.answer(matching[0].id, true);
    return matching[0];
  }

  /** The device gave up. Unsigned, but all it can do is end its question. */
  withdraw(session: unknown): void {
    this.end((entry) => entry.session === session, "gone");
  }

  cancelAll(): void {
    this.end(() => true, "gone");
  }

  private end(match: (entry: Pending) => boolean, answer: LinkAnswer): void {
    let changed = false;
    for (const [id, entry] of [...this.pending])
      if (match(entry)) {
        this.pending.delete(id);
        clearTimeout(entry.timer);
        entry.settle(answer);
        changed = true;
      }
    if (changed) this.options.onChange();
  }
}
