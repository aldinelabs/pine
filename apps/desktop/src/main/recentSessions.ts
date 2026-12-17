import {
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type PineProject,
} from "../shared/projects";
import type {
  ProjectSessionSearchResult,
  SessionSearchResult,
} from "../shared/sessions";
import type { ProjectDataPaths } from "./projects/projectRepository";
import { ProjectSessionService } from "./sessions";

export const PROJECT_RECENT_SESSIONS_LIMIT = 100;
export const ALL_PROJECTS_SEARCH_LIMIT = 50;

interface RecentSessionSources {
  dataPaths(projectId: string): ProjectDataPaths;
  /** An index a window already holds open for the project, if any. */
  openSessionService(projectId: string): ProjectSessionService | undefined;
}

/** Runs `task` on the project's open session index, or a temporary one. */
async function withSessionService<T>(
  projectId: string,
  sources: RecentSessionSources,
  task: (service: ProjectSessionService) => Promise<T>,
): Promise<T> {
  const open = sources.openSessionService(projectId);
  let service = open;
  if (!service) {
    const dataPaths = sources.dataPaths(projectId);
    service = await ProjectSessionService.create({
      cacheRoot: dataPaths.cacheRoot,
      cwd: dataPaths.projectRoot,
      sessionsRoot: dataPaths.sessionsRoot,
    });
  }
  try {
    return await task(service);
  } finally {
    if (!open) await service.dispose();
  }
}

/** A session's attachment, even when its project is not open in the window. */
export function attachmentTitleOfProjectSession(
  projectId: string,
  sessionId: string,
  sources: RecentSessionSources,
): Promise<{ title: string; updatedAt: string }> {
  return withSessionService(projectId, sources, (service) =>
    service.attachmentTitle(sessionId),
  );
}

async function searchSessionsOf(
  project: PineProject,
  query: string,
  sources: RecentSessionSources,
): Promise<ProjectSessionSearchResult[]> {
  return withSessionService(project.id, sources, async (service) => {
    const sessions = await service.search(query);
    return sessions.map((session) => ({ ...session, projectId: project.id }));
  });
}

/** Every session of one project, newest first. */
export function listProjectSessions(
  project: PineProject,
  sources: RecentSessionSources,
): Promise<ProjectSessionSearchResult[]> {
  return searchSessionsOf(project, "", sources);
}

/** The Assistant's stored conversations in No Project, newest first. */
export function listOrchestratorSessions(
  sources: RecentSessionSources,
): Promise<SessionSearchResult[]> {
  return withSessionService(
    TEMPORARY_WORKSPACE_PROJECT_ID,
    sources,
    (service) => service.orchestratorSessions(),
  );
}

/** Matches per project, newest first without starving quieter projects. */
async function searchEveryProject(
  projects: readonly PineProject[],
  query: string,
  sources: RecentSessionSources,
  perProjectLimit: number,
  /** Sessions listed past the limit too. */
  keep: (project: PineProject, sessionId: string) => boolean = () => false,
): Promise<ProjectSessionSearchResult[]> {
  const lists = await Promise.all(
    // One unreadable project must not hide the others.
    projects.map((project) =>
      searchSessionsOf(project, query, sources)
        .then((sessions) =>
          sessions.filter(
            (session, index) =>
              index < perProjectLimit || keep(project, session.id),
          ),
        )
        .catch(() => []),
    ),
  );
  return lists
    .flat()
    .sort(
      (left, right) =>
        new Date(right.updatedAt).getTime() -
        new Date(left.updatedAt).getTime(),
    );
}

/** Pinned, or a sub-session listed under a pinned session. */
function isPinned(project: PineProject, sessionId: string): boolean {
  const pins = project.pinnedSessions;
  const parent = project.sessionParents?.[sessionId];
  return Boolean(pins?.[sessionId] || (parent && pins?.[parent]));
}

/**
 * Recent history per project, newest first without starving quieter projects.
 * Pinned sessions are always listed, however old.
 */
export function listAllRecentSessions(
  projects: readonly PineProject[],
  sources: RecentSessionSources,
  limit = PROJECT_RECENT_SESSIONS_LIMIT,
): Promise<ProjectSessionSearchResult[]> {
  return searchEveryProject(projects, "", sources, limit, isPinned);
}

/** Sessions of every project matching `query`, newest first. */
export async function searchAllSessions(
  projects: readonly PineProject[],
  query: string,
  sources: RecentSessionSources,
  limit = ALL_PROJECTS_SEARCH_LIMIT,
): Promise<ProjectSessionSearchResult[]> {
  const sessions = await searchEveryProject(projects, query, sources, limit);
  return sessions.slice(0, limit);
}
