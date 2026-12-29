import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import type { ProjectDataPaths } from "../projects/projectRepository";
import { SIDE_CHATS_DIRECTORY } from "../sideChats";
import { LIVE_CONTEXT_DIRECTORY, headerIdOf } from "./sessionPackage";

interface FoundFile {
  name: string;
  size: number;
  mtimeMs: number;
}

/** What a project has on disk at one moment, by the session it belongs to. */
export class SessionFiles {
  constructor(
    private readonly sessions: ReadonlyMap<string, FoundFile>,
    private readonly rest: ReadonlyMap<string, FoundFile[]>,
  ) {}

  get ids(): string[] {
    return [...this.sessions.keys()];
  }

  has(sessionId: string): boolean {
    return this.sessions.has(sessionId);
  }

  changedAt(sessionIds: readonly string[]): number {
    return Math.max(
      0,
      ...sessionIds.map((id) => this.sessions.get(id)?.mtimeMs ?? 0),
    );
  }

  /** Changes with every write to a conversation, its side chats included. */
  signature(sessionIds: readonly string[]): string {
    return JSON.stringify(
      [...sessionIds]
        .sort()
        .flatMap((id) => [
          ...(this.sessions.has(id) ? [this.sessions.get(id)!] : []),
          ...(this.rest.get(id) ?? []),
        ])
        .map(({ name, size, mtimeMs }) => [name, size, mtimeMs]),
    );
  }
}

async function filesIn(directory: string, prefix = ""): Promise<FoundFile[]> {
  const names = await readdir(directory).catch(() => [] as string[]);
  const files = await Promise.all(
    names.sort().map(async (name) => {
      const stats = await stat(path.join(directory, name)).catch(
        () => undefined,
      );
      return stats?.isFile()
        ? { name: `${prefix}${name}`, size: stats.size, mtimeMs: stats.mtimeMs }
        : undefined;
    }),
  );
  return files.filter((file) => file !== undefined);
}

/**
 * Looks at every conversation of a project without reading it. A file keeps
 * its session, so only new ones are opened.
 */
export class SessionIndex {
  private readonly ids = new Map<string, string>();

  async look(dataPaths: ProjectDataPaths): Promise<SessionFiles> {
    const { sessionsRoot, projectRoot } = dataPaths;
    const sessions = new Map<string, FoundFile>();
    for (const directory of (
      await readdir(sessionsRoot).catch(() => [] as string[])
    ).sort())
      for (const file of await filesIn(
        path.join(sessionsRoot, directory),
        `${directory}/`,
      )) {
        if (!file.name.endsWith(".jsonl")) continue;
        const absolute = path.join(sessionsRoot, file.name);
        const id = this.ids.get(absolute) ?? (await headerIdOf(absolute));
        if (!id) continue;
        this.ids.set(absolute, id);
        if (!sessions.has(id)) sessions.set(id, file);
      }
    const rest = new Map<string, FoundFile[]>();
    const sideChats = path.join(projectRoot, SIDE_CHATS_DIRECTORY);
    for (const id of await readdir(sideChats).catch(() => [] as string[]))
      if (sessions.has(id))
        rest.set(id, await filesIn(path.join(sideChats, id), `${id}/`));
    for (const file of await filesIn(
      path.join(projectRoot, LIVE_CONTEXT_DIRECTORY),
    )) {
      const id = file.name.split(".")[0];
      if (sessions.has(id)) rest.set(id, [...(rest.get(id) ?? []), file]);
    }
    return new SessionFiles(sessions, rest);
  }
}
