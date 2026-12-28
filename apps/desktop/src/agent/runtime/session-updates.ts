/**
 * What the user did in a session's sub-sessions on their own reaches the
 * session as hidden, append-only messages: one at the start of its next run,
 * or before the next step of a run going on. Main keeps the updates until
 * the message is in the session file, so none is lost when Pine quits.
 */
import {
  PINE_SESSION_UPDATES_TYPE,
  type SessionUpdatesBatch,
} from "../../shared/sessions";

export interface SessionUpdatesMessage {
  customType: typeof PINE_SESSION_UPDATES_TYPE;
  content: string;
  display: false;
  details: { ids: string[] };
}

interface StoredEntry {
  type: string;
  customType?: string;
  content?: unknown;
  details?: unknown;
}

/** The ids of the updates a stored or live message carries, if it is one. */
export function sessionUpdateIds(message: unknown): string[] | undefined {
  if (typeof message !== "object" || message === null) return undefined;
  const { customType, details } = message as Partial<StoredEntry>;
  if (customType !== PINE_SESSION_UPDATES_TYPE) return undefined;
  const ids = (details as { ids?: unknown } | undefined)?.ids;
  return Array.isArray(ids)
    ? ids.filter((id): id is string => typeof id === "string")
    : [];
}

/**
 * Updates told on a branch the conversation has left, such as after the
 * user edited the message they came with: they are told again.
 */
export function updatesLeftBehind(
  entries: readonly StoredEntry[],
  branch: readonly StoredEntry[],
): SessionUpdatesBatch[] {
  const told = new Set(
    branch.flatMap((entry) => sessionUpdateIds(entry) ?? []),
  );
  return entries.flatMap((entry) => {
    const ids = sessionUpdateIds(entry);
    if (!ids?.length || typeof entry.content !== "string") return [];
    if (ids.every((id) => told.has(id))) return [];
    for (const id of ids) told.add(id);
    return [{ ids, content: entry.content }];
  });
}

export function sessionUpdatesMessage(
  batches: readonly SessionUpdatesBatch[],
): SessionUpdatesMessage | undefined {
  if (batches.length === 0) return undefined;
  return {
    customType: PINE_SESSION_UPDATES_TYPE,
    content: batches.map((batch) => batch.content).join("\n\n"),
    display: false,
    details: { ids: batches.flatMap((batch) => batch.ids) },
  };
}

export interface SessionUpdatesPorts {
  /** Main's updates but for the ids given; null when there are none. */
  pull(except: string[]): Promise<SessionUpdatesBatch | null>;
  /** Tells main these are in the session file. */
  stored(ids: string[]): Promise<void>;
  leftBehind(): SessionUpdatesBatch[];
  isRunning(): boolean;
  /** Adds the message before the run's next step, without starting a turn. */
  append(message: SessionUpdatesMessage): Promise<void>;
}

/** Hands a session its updates, each once although two paths deliver them. */
export class SessionUpdatesInbox {
  /** Given to the session; main may still hold them. */
  private readonly given = new Set<string>();
  /** Given to a run that was starting, and not in the file yet. */
  private starting: string[] = [];
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly ports: SessionUpdatesPorts) {}

  /** The message a starting run takes along. */
  forRunStart(): Promise<SessionUpdatesMessage | undefined> {
    return this.enqueue(async () => {
      // A run that failed to start never took what it was given.
      for (const id of this.starting) this.given.delete(id);
      this.starting = [];
      const batch = await this.ports
        .pull([...this.given])
        .catch(() => undefined);
      if (batch) {
        this.starting = [...batch.ids];
        for (const id of batch.ids) this.given.add(id);
      }
      return sessionUpdatesMessage([
        ...this.ports.leftBehind(),
        ...(batch ? [batch] : []),
      ]);
    });
  }

  /** Main has something new; an idle session gets it when it next runs. */
  deliverWhileRunning(): Promise<boolean> {
    return this.enqueue(async () => {
      if (!this.ports.isRunning()) return false;
      const batch = await this.ports.pull([...this.given]);
      const message = batch && sessionUpdatesMessage([batch]);
      if (!message || !this.ports.isRunning()) return false;
      for (const id of batch.ids) this.given.add(id);
      await this.ports.append(message);
      return true;
    });
  }

  /** A message was added to the session file. */
  observe(message: unknown): void {
    const ids = sessionUpdateIds(message);
    if (!ids?.length) return;
    this.starting = this.starting.filter((id) => !ids.includes(id));
    void this.ports.stored(ids).then(
      () => {
        for (const id of ids) this.given.delete(id);
      },
      // Main still holds them; `given` keeps them from being told twice.
      () => undefined,
    );
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}
