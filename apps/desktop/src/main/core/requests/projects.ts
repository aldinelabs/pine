import { randomUUID } from "node:crypto";
import path from "node:path";
import { z } from "zod";
import {
  CLEAR_PROJECT_STORAGE_CHANNEL,
  CLOSE_PROJECT_CHANNEL,
  CREATE_PROJECT_CHANNEL,
  DELETE_PROJECT_CHANNEL,
  LIST_PROJECTS_CHANNEL,
  OPEN_PROJECT_CHANNEL,
  PROJECT_STORAGE_CHANNEL,
  UPDATE_PROJECT_CHANNEL,
  SET_SESSION_PINNED_CHANNEL,
  UPDATE_PROJECT_SESSION_GROUPS_CHANNEL,
  changesProjectRuntime,
  isTemporaryWorkspace,
  type DeleteProjectResult,
  type ListProjectsResult,
  type AgentProjectFolder,
  type PineProject,
  type ProjectFolderInput,
  type ProjectHostOperation,
  type ProjectHostResult,
  type ProjectMutationInput,
  type ProjectResult,
  type ProjectStorageResult,
  type ProjectStorageUsage,
} from "../../../shared/projects";
import type { FolderGrant } from "../../../shared/folderAccess";
import { isVirtualClient } from "../../../shared/webControl";
import {
  clearProjectStorage,
  measureProjectStorage,
} from "../../projects/projectStorage";
import { validateFolderRelationships } from "../../projects/projectRepository";
import type { AgentHostProject } from "../../../agent/protocol";
import type { PineCore } from "../pineCore";
import {
  ClearProjectStorageRequestSchema,
  ProjectColorThemeSettingSchema,
  ProjectIconSchema,
  ProjectIdRequestSchema,
  ProjectMutationSchema,
  UpdateProjectRequestSchema,
  SetSessionPinnedRequestSchema,
  UpdateProjectSessionGroupsRequestSchema,
} from "../requestSchemas";

/**
 * Saves a project's settings and restarts its runtime with them, which ends
 * its live sessions; `clientIds` are told so their views resume from history.
 */
async function applyProjectUpdate(
  core: PineCore,
  id: string,
  input: ProjectMutationInput,
  clientIds: readonly number[],
): Promise<PineProject> {
  const { repository, runtimes } = core;
  const project = await repository.update(id, input);
  const sessionIds = [...new Set(runtimes.liveSessionIdsOf(id))];
  await runtimes.refresh(project, repository.dataPaths(id));
  for (const clientId of new Set(clientIds))
    for (const sessionId of sessionIds)
      core.sendSessionEvent(clientId, {
        type: "session-reset",
        sessionId,
        projectId: id,
      });
  return project;
}

const AgentProjectFolderSchema = z.object({
  path: z.string().trim().min(1).max(4_096),
  access: z.enum(["read-only", "read-write"]),
});

const ProjectHostOperationSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("create"),
    name: z.string().trim().min(1).max(100),
    folders: z.array(AgentProjectFolderSchema).min(1).max(50),
    projectIcon: ProjectIconSchema.optional(),
    projectColorTheme: ProjectColorThemeSettingSchema.optional(),
  }),
  z.object({
    op: z.literal("update"),
    projectId: z.uuid(),
    name: z.string().trim().min(1).max(100).optional(),
    addFolders: z.array(AgentProjectFolderSchema).max(50).optional(),
    removeFolderPaths: z.array(z.string().trim().min(1)).max(50).optional(),
    defaultFolderPath: z.string().trim().min(1).optional(),
    projectIcon: ProjectIconSchema.optional(),
    projectColorTheme: ProjectColorThemeSettingSchema.optional(),
  }),
  z.object({ op: z.literal("delete"), projectId: z.uuid() }),
]);

/** A user project as the agent's project tools see it. */
export function agentHostProject(
  project: PineProject,
  currentId?: string,
): AgentHostProject {
  return {
    id: project.id,
    name: project.name,
    ...(project.id === currentId ? { current: true } : {}),
    defaultFolderPath:
      project.folders.find((folder) => folder.id === project.defaultFolderId)
        ?.path ?? "",
    folders: project.folders.map(({ access, name, path: folderPath }) => ({
      access,
      name,
      path: folderPath,
    })),
    icon: project.projectIcon ?? "inbox",
    accentColor: project.projectColorTheme ?? "default",
  };
}

/** Paths compare as the folder they name, ignoring a trailing separator. */
function samePath(left: string, right: string): boolean {
  return path.resolve(left) === path.resolve(right);
}

function agentFolder(folder: AgentProjectFolder): ProjectFolderInput {
  if (!path.isAbsolute(folder.path))
    throw new Error(`${folder.path} is not an absolute path.`);
  const resolved = path.resolve(folder.path);
  return {
    id: randomUUID(),
    access: folder.access,
    name: path.basename(resolved) || resolved,
    path: resolved,
  };
}

/** The first read-write folder, which a project needs as its default. */
function defaultFolderOf(
  folders: readonly ProjectFolderInput[],
  requestedPath?: string,
): string {
  const folder = requestedPath
    ? folders.find((candidate) => samePath(candidate.path, requestedPath))
    : folders.find((candidate) => candidate.access === "read-write");
  if (!folder)
    throw new Error(
      requestedPath
        ? `${requestedPath} is not one of the project's folders.`
        : "A project needs at least one read-write folder.",
    );
  if (folder.access !== "read-write")
    throw new Error("The default folder must have read-write access.");
  return folder.id;
}

/** Saving restarts the project's sessions, as Edit Project does. */
function refuseWhileOthersWork(
  core: PineCore,
  project: PineProject,
  sessionId: string,
): void {
  if (core.projectHasRunningWork(project.id, sessionId))
    throw new Error(
      `Another session of ${project.name} is still working; try again once it finishes.`,
    );
}

/**
 * Answers the project tools of `requester`, a live session in the window
 * `ownerId`. The agent asked the user before each operation; main still
 * refuses what would end other running work or the asking session itself.
 */
export async function answerProjectOperation(
  core: PineCore,
  requester: { sessionId: string; ownerId: number },
  operation: ProjectHostOperation,
): Promise<ProjectHostResult> {
  const parsed = ProjectHostOperationSchema.parse(operation);
  const { repository, runtimes } = core;
  if (parsed.op === "create") {
    const folders = parsed.folders.map(agentFolder);
    const project = await repository.create(
      ProjectMutationSchema.parse({
        name: parsed.name,
        folders,
        defaultFolderId: defaultFolderOf(folders),
        ...(parsed.projectIcon ? { projectIcon: parsed.projectIcon } : {}),
        ...(parsed.projectColorTheme
          ? { projectColorTheme: parsed.projectColorTheme }
          : {}),
      }),
    );
    core.notifyLibraryChanged("projects");
    return { op: "create", projectId: project.id, projectName: project.name };
  }

  if (isTemporaryWorkspace(parsed.projectId))
    throw new Error("No Project cannot be changed or deleted.");
  const project = await repository.get(parsed.projectId);
  const ownProject =
    runtimes.projectOfLiveSession(requester.sessionId)?.id === project.id;

  if (parsed.op === "delete") {
    refuseWhileOthersWork(core, project, requester.sessionId);
    if (ownProject)
      throw new Error("A session cannot delete the project it runs in.");
    await runtimes.closeEverywhere(project.id);
    await repository.delete(project.id);
    core.notifyLibraryChanged("projects");
    return { op: "delete", projectName: project.name };
  }

  const removed = parsed.removeFolderPaths ?? [];
  for (const removedPath of removed)
    if (!project.folders.some((folder) => samePath(folder.path, removedPath)))
      throw new Error(`${removedPath} is not one of the project's folders.`);
  const kept: ProjectFolderInput[] = project.folders
    .filter(
      (folder) =>
        !removed.some((removedPath) => samePath(folder.path, removedPath)),
    )
    .map(({ access, id, name, path: folderPath }) => ({
      access,
      id,
      name,
      path: folderPath,
    }));
  const added = (parsed.addFolders ?? [])
    .filter(
      (folder) =>
        !kept.some((existing) => samePath(existing.path, folder.path)),
    )
    .map(agentFolder);
  const folders = [...kept, ...added];
  const keepsDefault = kept.some(
    (folder) => folder.id === project.defaultFolderId,
  );
  const currentDefaultPath = project.folders.find(
    (folder) => folder.id === project.defaultFolderId,
  )?.path;
  const appearanceOnly =
    (!parsed.name || parsed.name === project.name) &&
    removed.length === 0 &&
    added.length === 0 &&
    (!parsed.defaultFolderPath ||
      (currentDefaultPath !== undefined &&
        samePath(parsed.defaultFolderPath, currentDefaultPath)));
  const appearance = {
    ...(parsed.projectIcon ? { projectIcon: parsed.projectIcon } : {}),
    ...(parsed.projectColorTheme
      ? { projectColorTheme: parsed.projectColorTheme }
      : {}),
  };
  const changesAppearance = Boolean(
    appearance.projectIcon || appearance.projectColorTheme,
  );
  if (appearanceOnly) {
    if (!changesAppearance) throw new Error("Nothing to change.");
    // Runtimes never read the icon or colour, so this restarts nothing and
    // applies at once, also for the asking session's own project.
    const saved = await repository.updateAppearance(project.id, appearance);
    core.notifyLibraryChanged("projects");
    return {
      op: "update",
      projectId: saved.id,
      projectName: saved.name,
      applied: "now",
    };
  }
  refuseWhileOthersWork(core, project, requester.sessionId);
  const defaultFolderId =
    parsed.defaultFolderPath || !keepsDefault
      ? defaultFolderOf(folders, parsed.defaultFolderPath)
      : project.defaultFolderId;
  const inputWith = (current: PineProject, withRequested: boolean) =>
    ProjectMutationSchema.parse({
      name: parsed.name ?? project.name,
      // Folders the user added since, while the change waited, stay.
      folders: [
        ...folders,
        ...folderInputs(current).filter(
          ({ id }) => !project.folders.some((folder) => folder.id === id),
        ),
      ],
      defaultFolderId,
      projectColorTheme:
        (withRequested ? parsed.projectColorTheme : undefined) ??
        current.projectColorTheme,
      projectIcon:
        (withRequested ? parsed.projectIcon : undefined) ?? current.projectIcon,
    });
  // Validated now so a bad request fails before it is scheduled.
  const input = inputWith(project, true);
  if (ownProject) {
    // The icon and colour restart nothing, so they apply at once; only the
    // name and folders wait. The deferred part takes the icon and colour
    // from the project as it is when it applies, so a later appearance
    // change in the same reply is kept.
    if (changesAppearance) {
      await repository.updateAppearance(project.id, appearance);
      core.notifyLibraryChanged("projects");
    }
    core.scheduleAfterReply(requester.sessionId, async () => {
      await applyProjectUpdate(
        core,
        project.id,
        inputWith(await repository.get(project.id), false),
        runtimes.clientsOfProject(project.id),
      );
      core.notifyLibraryChanged("projects");
    });
    return {
      op: "update",
      projectId: project.id,
      projectName: input.name,
      applied: "after-reply",
    };
  }
  await applyProjectUpdate(
    core,
    project.id,
    input,
    runtimes.clientsOfProject(project.id),
  );
  core.notifyLibraryChanged("projects");
  return {
    op: "update",
    projectId: project.id,
    projectName: input.name,
    applied: "now",
  };
}

function folderInputs(project: PineProject): ProjectFolderInput[] {
  return project.folders.map(({ access, id, name, path: folderPath }) => ({
    access,
    id,
    name,
    path: folderPath,
  }));
}

/**
 * Adds folders the user opened for a conversation to its project, once the
 * reply that asked for them ends. What cannot work is refused right away.
 */
export async function addFoldersToOwnProject(
  core: PineCore,
  sessionId: string,
  folders: readonly FolderGrant[],
): Promise<void> {
  const { repository, runtimes } = core;
  const own = runtimes.projectOfLiveSession(sessionId);
  if (!own || isTemporaryWorkspace(own.id))
    throw new Error("This conversation belongs to no project.");
  const project = await repository.get(own.id);
  refuseWhileOthersWork(core, project, sessionId);
  const withAdded = (current: PineProject): ProjectMutationInput => {
    // A folder the project already has only gets the wider access.
    const existing = folderInputs(current).map((folder) =>
      folders.some(
        (added) =>
          added.access === "read-write" && samePath(added.path, folder.path),
      )
        ? { ...folder, access: "read-write" as const }
        : folder,
    );
    return ProjectMutationSchema.parse({
      name: current.name,
      folders: [
        ...existing,
        ...folders
          .filter(
            (added) =>
              !existing.some((folder) => samePath(folder.path, added.path)),
          )
          .map(agentFolder),
      ],
      defaultFolderId: current.defaultFolderId,
      projectColorTheme: current.projectColorTheme,
      projectIcon: current.projectIcon,
    });
  };
  validateFolderRelationships(withAdded(project).folders);
  core.scheduleAfterReply(sessionId, async () => {
    await applyProjectUpdate(
      core,
      project.id,
      withAdded(await repository.get(project.id)),
      runtimes.clientsOfProject(project.id),
    );
    core.notifyLibraryChanged("projects");
  });
}

export function registerProjectRequests(core: PineCore): void {
  const { repository, runtimes } = core;

  core.handle(LIST_PROJECTS_CHANNEL, async (): Promise<ListProjectsResult> => ({
    projects: await repository.list(),
  }));

  core.handle(
    CREATE_PROJECT_CHANNEL,
    async (context, request: unknown): Promise<ProjectResult> => {
      const input = ProjectMutationSchema.parse(request);
      const project = await repository.create(input);
      core.notifyLibraryChanged("projects", context.clientId);
      return { project };
    },
  );

  core.handle(
    CLOSE_PROJECT_CHANNEL,
    async (context, request: unknown): Promise<void> => {
      const { id } = ProjectIdRequestSchema.parse(request);
      // Presented-file grants belong to the window rather than one project, so
      // they stay until the window itself goes away.
      await runtimes.close(context.clientId, id);
    },
  );

  core.handle(
    OPEN_PROJECT_CHANNEL,
    async (context, request: unknown): Promise<ProjectResult> => {
      const { id } = ProjectIdRequestSchema.parse(request);
      const project = await repository.open(id);
      // Every interface joins the one runtime of a project, so the same
      // project can be used in several windows at once, and opening it again
      // never restarts the sessions it runs.
      await runtimes.share(context.clientId, project, repository.dataPaths(id));
      // Windows that are gone without having released it. An interface that
      // is not a window is never one of them.
      for (const clientId of runtimes.clientsOfProject(id))
        if (!isVirtualClient(clientId) && !core.host.hasClient(clientId))
          await runtimes.dispose(clientId);
      return { project };
    },
  );

  core.handle(
    UPDATE_PROJECT_CHANNEL,
    async (context, request: unknown): Promise<ProjectResult> => {
      const parsed = UpdateProjectRequestSchema.parse(request);
      const { id } = parsed;
      const input = {
        defaultFolderId: parsed.defaultFolderId,
        folders: parsed.folders,
        name: parsed.name,
        projectColorTheme: parsed.projectColorTheme,
        projectIcon: parsed.projectIcon,
      };
      const current = await repository.get(id);
      // Only the name and folders restart the runtime; an icon or accent
      // colour change keeps the project's open sessions running.
      const project =
        current && !changesProjectRuntime(current, input)
          ? await repository.updateAppearance(id, {
              projectIcon: input.projectIcon,
              projectColorTheme: input.projectColorTheme,
            })
          : await applyProjectUpdate(core, id, input, [context.clientId]);
      core.notifyLibraryChanged("projects", context.clientId);
      return { project };
    },
  );

  core.handle(
    UPDATE_PROJECT_SESSION_GROUPS_CHANNEL,
    async (context, request: unknown): Promise<ProjectResult> => {
      const { id, sessionGroups } =
        UpdateProjectSessionGroupsRequestSchema.parse(request);
      const project = await repository.updateSessionGroups(id, sessionGroups);
      core.notifyLibraryChanged("projects", context.clientId);
      return { project };
    },
  );

  core.handle(
    SET_SESSION_PINNED_CHANNEL,
    async (context, request: unknown): Promise<ProjectResult> => {
      const { id, sessionId, pinned } =
        SetSessionPinnedRequestSchema.parse(request);
      const project = await repository.updatePinnedSessions(id, (pins) => {
        if (!pinned) delete pins[sessionId];
        // Pinning again keeps its place.
        else pins[sessionId] ??= new Date().toISOString();
        return pins;
      });
      core.notifyLibraryChanged("projects", context.clientId);
      return { project };
    },
  );

  core.handle(
    DELETE_PROJECT_CHANNEL,
    async (context, request: unknown): Promise<DeleteProjectResult> => {
      const { id } = ProjectIdRequestSchema.parse(request);
      await runtimes.closeEverywhere(id);
      const deleted = await repository.delete(id);
      core.notifyLibraryChanged("projects", context.clientId);
      return { deleted };
    },
  );

  core.handle(
    PROJECT_STORAGE_CHANNEL,
    async (): Promise<ProjectStorageResult> => {
      const projects = await repository.list();
      return {
        usage: await Promise.all(
          projects.map((project) =>
            measureProjectStorage(project.id, repository.dataPaths(project.id)),
          ),
        ),
      };
    },
  );

  core.handle(
    CLEAR_PROJECT_STORAGE_CHANNEL,
    async (_context, request: unknown): Promise<ProjectStorageUsage> => {
      const { id, kind } = ClearProjectStorageRequestSchema.parse(request);
      await repository.get(id);
      if (kind === "temporary" && core.projectHasRunningWork(id)) {
        throw new Error(
          "A session of this project is still running; try again once it finishes.",
        );
      }
      const dataPaths = repository.dataPaths(id);
      await clearProjectStorage(dataPaths, kind);
      return measureProjectStorage(id, dataPaths);
    },
  );
}
