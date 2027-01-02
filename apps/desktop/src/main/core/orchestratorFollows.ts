import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

/** Kept in No Project's data directory, beside the Orchestrator's sessions. */
export const ORCHESTRATOR_FOLLOWS_FILE = "orchestrator-follows.json";

const MAX_KEPT_REPORTS = 50;

const sourceSchema = z.enum(["wechat", "desktop"]);

const reportSchema = z.object({
  id: z.string(),
  threadId: z.string(),
  notice: z.object({
    sessionId: z.string(),
    projectId: z.string(),
    title: z.string().optional(),
    state: z.enum(["finished", "failed", "awaiting-approval", "stopped"]),
  }),
  content: z.string(),
  source: sourceSchema.optional(),
});

const watchSchema = z.object({
  threadId: z.string(),
  sessionId: z.string(),
  /** Where the session is now; it may move. */
  projectId: z.string(),
  /** Where the user asked for it, and so where they hear of it. */
  source: sourceSchema,
});

const fileSchema = z.object({
  version: z.literal(1),
  reports: z.array(reportSchema).default([]),
  watches: z.array(watchSchema).default([]),
});

/** A session's result on its way into the Orchestrator's conversation. */
export type OrchestratorReport = z.infer<typeof reportSchema>;

/** A session the Orchestrator did not dispatch and follows all the same. */
export type OrchestratorWatch = z.infer<typeof watchSchema>;

export type OrchestratorFollowState = Omit<
  z.infer<typeof fileSchema>,
  "version"
>;

/**
 * The sessions the Orchestrator watches, and what it has yet to hear. A
 * report stays on disk until its conversation has it, so that a report survives a turn the user stops, a conversation that
 * cannot be opened right now, and a restart of Pine. Changes run in order.
 */
export class OrchestratorFollows {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly root: () => string) {}

  read(): Promise<OrchestratorFollowState> {
    return this.enqueue(() => this.load());
  }

  /** `change` gets the current state and returns what differs from it. */
  change(
    change: (
      state: OrchestratorFollowState,
    ) => Partial<OrchestratorFollowState> | undefined,
  ): Promise<void> {
    return this.enqueue(async () => {
      const state = await this.load();
      const changed = change(state);
      if (!changed) return;
      const next = { ...state, ...changed };
      await this.save({
        ...next,
        reports: next.reports.slice(-MAX_KEPT_REPORTS),
      });
    });
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }

  private async load(): Promise<OrchestratorFollowState> {
    let content: string;
    try {
      content = await readFile(
        path.join(this.root(), ORCHESTRATOR_FOLLOWS_FILE),
        "utf8",
      );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT")
        return { reports: [], watches: [] };
      throw error;
    }
    try {
      return fileSchema.parse(JSON.parse(content));
    } catch (error) {
      console.error("Ignoring a damaged Orchestrator follows file.", error);
      return { reports: [], watches: [] };
    }
  }

  private async save(state: OrchestratorFollowState): Promise<void> {
    const file = path.join(this.root(), ORCHESTRATOR_FOLLOWS_FILE);
    if (Object.values(state).every((entries) => entries.length === 0)) {
      await rm(file, { force: true });
      return;
    }
    await mkdir(this.root(), { recursive: true });
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      await writeFile(
        temporary,
        `${JSON.stringify({ version: 1, ...state }, null, 2)}\n`,
        "utf8",
      );
      await rename(temporary, file);
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => undefined);
      throw error;
    }
  }
}
