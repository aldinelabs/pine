import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

/** Kept in the project's data directory, beside `project.json`. */
export const SUB_SESSION_UPDATES_FILE = "sub-session-updates.json";

const MAX_KEPT_TURNS = 50;

const turnSchema = z.object({
  id: z.string(),
  parentId: z.string(),
  sessionId: z.string(),
  title: z.string().optional(),
  state: z.enum(["finished", "failed"]),
  said: z.array(z.string()),
  /** Only the latest turn of a sub-session keeps its reply. */
  reply: z.string().optional(),
});
const fileSchema = z.object({
  version: z.literal(1),
  turns: z.array(turnSchema),
});

/** A turn the user had with a sub-session, which its parent has yet to hear of. */
export type SubSessionTurn = z.infer<typeof turnSchema>;

/**
 * The turns users had with sub-sessions themselves, on disk until the parent
 * session has them in its own file. Changes to one project's run in order.
 */
export class SubSessionUpdates {
  private readonly queues = new Map<string, Promise<unknown>>();

  add(projectRoot: string, turn: Omit<SubSessionTurn, "id">): Promise<void> {
    return this.change(projectRoot, (turns) => {
      const earlier = turns.map((kept) =>
        kept.sessionId === turn.sessionId && kept.reply !== undefined
          ? { ...kept, reply: undefined }
          : kept,
      );
      const next = [...earlier, { ...turn, id: randomUUID() }];
      const own = next.filter((kept) => kept.sessionId === turn.sessionId);
      const dropped = new Set(own.slice(0, -MAX_KEPT_TURNS));
      return next.filter((kept) => !dropped.has(kept));
    });
  }

  /** The turns `parentId` has yet to hear of, oldest first. */
  list(projectRoot: string, parentId: string): Promise<SubSessionTurn[]> {
    return this.enqueue(projectRoot, async () =>
      (await this.read(projectRoot)).filter(
        (turn) => turn.parentId === parentId,
      ),
    );
  }

  /** Drops turns their parent now has. */
  remove(
    projectRoot: string,
    parentId: string,
    ids: readonly string[],
  ): Promise<void> {
    return this.change(projectRoot, (turns) =>
      turns.filter(
        (turn) => turn.parentId !== parentId || !ids.includes(turn.id),
      ),
    );
  }

  /** Drops what concerns sessions that were deleted or left the project. */
  forget(projectRoot: string, sessionIds: readonly string[]): Promise<void> {
    return this.change(projectRoot, (turns) =>
      turns.filter(
        (turn) =>
          !sessionIds.includes(turn.sessionId) &&
          !sessionIds.includes(turn.parentId),
      ),
    );
  }

  private change(
    projectRoot: string,
    update: (turns: SubSessionTurn[]) => SubSessionTurn[],
  ): Promise<void> {
    return this.enqueue(projectRoot, async () => {
      const turns = await this.read(projectRoot);
      const next = update(turns);
      // Nothing dropped or added: leave the file, or its absence, alone.
      if (next.length === turns.length && next.every((t, i) => t === turns[i]))
        return;
      await this.write(projectRoot, next);
    });
  }

  private enqueue<T>(projectRoot: string, work: () => Promise<T>): Promise<T> {
    const result = (this.queues.get(projectRoot) ?? Promise.resolve()).then(
      work,
    );
    this.queues.set(
      projectRoot,
      result.catch(() => undefined),
    );
    return result;
  }

  private async read(projectRoot: string): Promise<SubSessionTurn[]> {
    let content: string;
    try {
      content = await readFile(
        path.join(projectRoot, SUB_SESSION_UPDATES_FILE),
        "utf8",
      );
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
    try {
      return fileSchema.parse(JSON.parse(content)).turns;
    } catch (error) {
      console.error("Ignoring a damaged sub-session updates file.", error);
      return [];
    }
  }

  private async write(
    projectRoot: string,
    turns: SubSessionTurn[],
  ): Promise<void> {
    const file = path.join(projectRoot, SUB_SESSION_UPDATES_FILE);
    if (turns.length === 0) {
      await rm(file, { force: true });
      return;
    }
    await mkdir(projectRoot, { recursive: true });
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      await writeFile(
        temporary,
        `${JSON.stringify({ version: 1, turns }, null, 2)}\n`,
        "utf8",
      );
      await rename(temporary, file);
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => undefined);
      throw error;
    }
  }
}
