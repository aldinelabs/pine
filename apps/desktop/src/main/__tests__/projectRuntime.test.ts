import { WECHAT_CLIENT_ID } from "../../shared/wechatRemote";
import { createAgentHost as createMockAgentHost } from "./agentHostFixture";
// @vitest-environment node
import {
  mkdir,
  mkdtemp,
  realpath,
  rm,
  symlink,
  stat,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PineInteractionRequestEvent } from "../../shared/agent";
import type { PineProject } from "../../shared/projects";
import { serializeAttachmentMessage } from "../../shared/attachments";
import type {
  PineContextUsage,
  PineSessionSummary,
} from "../../shared/sessions";
import { ProjectSessionService } from "../sessions";
import { ProjectRuntimeRegistry } from "../projectRuntime";
import { readPineAgentSettings } from "../../agent/pineSettings";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "../../shared/projects";
import { projectSessionDirectory } from "../../shared/sessionPaths";

const temporaryDirectories: string[] = [];
const sessionSummary: PineSessionSummary = {
  id: "0198e338-fb55-7e18-a23e-a7028500f123",
  createdAt: "2026-08-24T12:00:00.000Z",
  updatedAt: "2026-08-24T12:00:00.000Z",
  messageCount: 0,
};

const createAgentHost = () => createMockAgentHost(sessionSummary);

function deferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
} {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((promiseResolve) => {
    resolve = promiseResolve;
  });
  return { promise, resolve };
}

async function createRuntimeFixture(): Promise<{
  dataRoot: string;
  project: PineProject;
}> {
  const folderPath = await mkdtemp(
    path.join(os.tmpdir(), "pine-runtime-folder-"),
  );
  const dataRoot = await mkdtemp(path.join(os.tmpdir(), "pine-runtime-data-"));
  temporaryDirectories.push(folderPath, dataRoot);
  const now = new Date().toISOString();
  return {
    dataRoot,
    project: {
      createdAt: now,
      defaultFolderId: "cde9a86c-7632-43ac-96d6-c41ddeddce0e",
      folders: [
        {
          access: "read-write",
          id: "cde9a86c-7632-43ac-96d6-c41ddeddce0e",
          isAvailable: true,
          name: "source",
          path: folderPath,
        },
      ],
      id: "7f48c81c-f1dc-4be6-a8ee-55729ef647ba",
      name: "runtime-test",
      schemaVersion: 1,
      updatedAt: now,
    },
  };
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("ProjectRuntimeRegistry", () => {
  it("only shows a session that continues on another device", async () => {
    const host = createAgentHost();
    const openSession = vi.fn();
    host.openSession = openSession;
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    const sessionsRoot = path.join(dataRoot, "sessions");
    const cwd = project.folders[0].path;
    const directory = projectSessionDirectory(sessionsRoot, cwd);
    await mkdir(directory, { recursive: true });
    await writeFile(
      path.join(directory, "session.jsonl"),
      JSON.stringify({
        type: "session",
        version: 3,
        id: sessionSummary.id,
        timestamp: sessionSummary.createdAt,
        cwd,
      }),
    );
    let isElsewhere = true;
    registry.moves = {
      isElsewhere: () => isElsewhere,
      assertHere: () => {
        if (isElsewhere) throw new Error("elsewhere");
      },
      assertDeletable: () => undefined,
      deleted: () => Promise.resolve(),
    };
    try {
      await registry.open(1, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot,
      });
      const { session } = await registry.resume(
        1,
        project.id,
        sessionSummary.id,
      );
      expect(session.id).toBe(sessionSummary.id);
      await expect(
        registry.prompt(1, {
          message: "Go on",
          target: {
            kind: "session",
            projectId: project.id,
            sessionId: sessionSummary.id,
          },
        }),
      ).rejects.toThrow("elsewhere");
      expect(openSession).not.toHaveBeenCalled();

      // Closing it for a move lets it be opened again once it is back.
      isElsewhere = false;
      openSession.mockResolvedValue({ session: sessionSummary });
      await registry.resume(1, project.id, sessionSummary.id);
      const disposeSession = vi.fn().mockResolvedValue({ disposed: true });
      host.disposeSession = disposeSession;
      await registry.releaseSession(sessionSummary.id);
      expect(disposeSession).toHaveBeenCalledWith(sessionSummary.id);
      expect(registry.clientsOfSession(sessionSummary.id)).toEqual([]);
    } finally {
      await registry.dispose(1);
    }
  });

  it("shares one live session with a browser and keeps it alive when its desktop window closes", async () => {
    const host = createAgentHost();
    const disposeSession = vi.fn().mockResolvedValue({ disposed: true });
    const abort = vi.fn().mockResolvedValue({ aborted: true });
    const openSession = vi.fn().mockResolvedValue({ session: sessionSummary });
    host.disposeSession = disposeSession;
    host.abort = abort;
    host.openSession = openSession;
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    const paths = {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    };
    try {
      await registry.open(1, project, paths);
      await registry.prompt(1, {
        message: "Start",
        target: { kind: "new", projectId: project.id },
      });
      await registry.share(-1, project, paths);
      await registry.resume(-1, project.id, sessionSummary.id);
      expect(openSession).not.toHaveBeenCalled();
      expect(registry.clientsOfSession(sessionSummary.id)).toEqual([1, -1]);
      registry.trackApproval("approval", 1, sessionSummary.id);
      await registry.dispose(1);
      expect(disposeSession).not.toHaveBeenCalled();
      expect(
        registry.respondApproval(-1, {
          requestId: "approval",
          action: "approve",
        }),
      ).toEqual({ accepted: true });
      expect(() =>
        registry.respondApproval(-1, {
          requestId: "approval",
          action: "approve",
        }),
      ).toThrow("no longer pending");
      await registry.abort(-1, sessionSummary.id);
      expect(abort).toHaveBeenCalledWith(sessionSummary.id);
      await registry.dispose(-1);
      expect(disposeSession).toHaveBeenCalledExactlyOnceWith(sessionSummary.id);
    } finally {
      await registry.dispose(1);
      await registry.dispose(-1);
    }
  });

  it("applies a draft's mutators to the new session before its first message", async () => {
    const host = createAgentHost();
    const order: string[] = [];
    const mutateSession = vi.fn((_id: string, mutators: unknown) => {
      order.push("mutate");
      return Promise.resolve({ applied: mutators });
    });
    host.mutateSession = mutateSession as unknown as typeof host.mutateSession;
    const prompt = vi.fn(() => {
      order.push("prompt");
      return Promise.resolve({ accepted: true, session: sessionSummary });
    });
    host.prompt = prompt;
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    const paths = {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    };
    const mutators = [
      { kind: "activate-authoring" as const, target: "skill" as const },
    ];
    try {
      await registry.open(1, project, paths);
      await registry.prompt(1, {
        message: "Make a skill",
        target: { kind: "new", projectId: project.id },
        mutators,
      });
      expect(mutateSession).toHaveBeenCalledExactlyOnceWith(
        sessionSummary.id,
        mutators,
      );
      expect(order).toEqual(["mutate", "prompt"]);
      await expect(
        registry.prompt(1, {
          message: "Steer",
          target: {
            kind: "session",
            projectId: project.id,
            sessionId: sessionSummary.id,
          },
          streamingBehavior: "steer",
          mutators,
        }),
      ).rejects.toThrow("before a new message");
    } finally {
      await registry.dispose(1);
    }
  });

  it("selects a background session's model before its first message", async () => {
    const host = createAgentHost();
    const order: string[] = [];
    const selectModel = vi.fn(() => {
      order.push("select");
      return Promise.resolve({ disposed: true });
    });
    host.selectModel = selectModel;
    host.prompt = vi.fn(() => {
      order.push("prompt");
      return Promise.resolve({ accepted: true, session: sessionSummary });
    });
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    const paths = {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    };
    try {
      await registry.open(1, project, paths);
      await registry.prompt(
        1,
        {
          message: "Count the files",
          target: { kind: "new", projectId: project.id },
        },
        {
          focus: false,
          model: {
            providerId: "anthropic",
            modelId: "small",
            thinkingLevel: "low",
          },
        },
      );
      expect(selectModel).toHaveBeenCalledExactlyOnceWith(
        "/pine/agent",
        "anthropic",
        "small",
        "low",
        sessionSummary.id,
      );
      expect(order).toEqual(["select", "prompt"]);
    } finally {
      await registry.dispose(1);
    }
  });

  it("reconfigures a shared project once and retains both clients", async () => {
    const host = createAgentHost();
    const disposeSession = vi.fn().mockResolvedValue({ disposed: true });
    const abort = vi.fn().mockResolvedValue({ aborted: true });
    const openSession = vi.fn().mockResolvedValue({ session: sessionSummary });
    host.disposeSession = disposeSession;
    host.abort = abort;
    host.openSession = openSession;
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    const paths = {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    };
    try {
      await registry.open(1, project, paths);
      await registry.share(-1, project, paths);
      await registry.prompt(1, {
        message: "Start",
        target: { kind: "new", projectId: project.id },
      });
      await registry.refresh({ ...project, name: "Updated" }, paths);
      expect(disposeSession).toHaveBeenCalledExactlyOnceWith(sessionSummary.id);
      expect(registry.clientsOfProject(project.id)).toEqual([1, -1]);
      await registry.closeEverywhere(project.id);
      expect(registry.clientsOfProject(project.id)).toEqual([]);
    } finally {
      await registry.dispose(1);
      await registry.dispose(-1);
    }
  });

  it("moves a temporary workspace session into a project after confirmation", async () => {
    const agentHost = createAgentHost();
    const createSession = vi
      .fn()
      .mockResolvedValue({ session: sessionSummary });
    const disposeSession = vi.fn().mockResolvedValue({ disposed: true });
    agentHost.createSession = createSession;
    agentHost.disposeSession = disposeSession;
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const temporary = await createRuntimeFixture();
    const destination = await createRuntimeFixture();
    const workspace = {
      ...temporary.project,
      id: TEMPORARY_WORKSPACE_PROJECT_ID,
    };
    const pathsFor = (dataRoot: string) => ({
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    });
    const sessionFile = path.join(temporary.dataRoot, "session.jsonl");
    await writeFile(sessionFile, "{}\n");
    vi.spyOn(
      ProjectSessionService.prototype,
      "describeSession",
    ).mockResolvedValue({ sessionFile, summary: sessionSummary });

    try {
      await registry.open(1, workspace, pathsFor(temporary.dataRoot));
      await registry.prompt(1, {
        message: "Draft",
        target: { kind: "new", projectId: workspace.id },
      });
      expect(createSession).toHaveBeenCalledWith(
        expect.objectContaining({ temporaryWorkspace: true }),
      );

      registry.scheduleTeleport(sessionSummary.id, destination.project.id);
      expect(registry.takeScheduledTeleport(sessionSummary.id)).toBe(
        destination.project.id,
      );
      await expect(
        registry.teleportSession(
          sessionSummary.id,
          destination.project,
          pathsFor(destination.dataRoot),
        ),
      ).resolves.toEqual({ fromProjectId: workspace.id, webContentsId: 1 });

      expect(disposeSession).toHaveBeenCalledWith(sessionSummary.id);
      expect(registry.isOpen(1, destination.project.id)).toBe(true);
      expect(registry.ownerOfSession(sessionSummary.id)).toBeUndefined();
      await expect(
        stat(
          path.join(
            projectSessionDirectory(
              path.join(destination.dataRoot, "sessions"),
              destination.project.folders[0].path,
            ),
            "session.jsonl",
          ),
        ),
      ).resolves.toBeDefined();
      await expect(stat(sessionFile)).rejects.toMatchObject({
        code: "ENOENT",
      });
    } finally {
      await registry.dispose(1);
    }
  });

  it("lets project sessions move but not into their own project", async () => {
    const registry = new ProjectRuntimeRegistry(
      createAgentHost(),
      "/pine/agent",
    );
    const { dataRoot, project } = await createRuntimeFixture();
    try {
      await registry.open(1, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      await registry.prompt(1, {
        message: "Start",
        target: { kind: "new", projectId: project.id },
      });
      expect(() =>
        registry.scheduleTeleport(sessionSummary.id, project.id),
      ).toThrow("The session is already in that project.");
      const destination = crypto.randomUUID();
      registry.scheduleTeleport(sessionSummary.id, destination);
      expect(registry.takeScheduledTeleport(sessionSummary.id)).toBe(
        destination,
      );
    } finally {
      await registry.dispose(1);
    }
  });

  it("holds several projects in one window and closes them separately", async () => {
    const agentHost = createAgentHost();
    const secondSession = { ...sessionSummary, id: crypto.randomUUID() };
    const createSession = vi
      .fn()
      .mockResolvedValueOnce({ session: sessionSummary })
      .mockResolvedValueOnce({ session: secondSession });
    const disposeSession = vi.fn().mockResolvedValue({ disposed: true });
    agentHost.createSession = createSession;
    agentHost.disposeSession = disposeSession;
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const first = await createRuntimeFixture();
    const second = await createRuntimeFixture();
    const secondProject = {
      ...second.project,
      id: "2c1a9f0e-5f7e-4d43-9a39-5a0f8a1c1d22",
    };
    const pathsFor = (dataRoot: string) => ({
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    });

    try {
      await registry.open(1, first.project, pathsFor(first.dataRoot));
      await registry.open(1, secondProject, pathsFor(second.dataRoot));
      expect(registry.isOpen(1, first.project.id)).toBe(true);
      expect(registry.isOpen(1, secondProject.id)).toBe(true);

      await registry.prompt(1, {
        message: "First",
        target: { kind: "new", projectId: first.project.id },
      });
      await registry.prompt(1, {
        message: "Second",
        target: { kind: "new", projectId: secondProject.id },
      });
      expect(createSession).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ cwd: second.project.folders[0].path }),
      );

      await registry.close(1, first.project.id);
      expect(registry.isOpen(1, first.project.id)).toBe(false);
      expect(disposeSession).toHaveBeenCalledWith(sessionSummary.id);
      expect(disposeSession).not.toHaveBeenCalledWith(secondSession.id);
      // Live-session controls still resolve the remaining project.
      await expect(registry.abort(1, secondSession.id)).resolves.toMatchObject({
        sessionId: secondSession.id,
      });
      await expect(
        registry.listDirectory(
          1,
          first.project.id,
          first.project.folders[0].id,
          "",
        ),
      ).rejects.toThrow("not open in this window");
    } finally {
      await registry.dispose(1);
    }
  });

  it("keeps background task controls within their owning window", async () => {
    const host = createAgentHost();
    const listTasks = vi.fn().mockResolvedValue({ tasks: [] });
    const stopTask = vi.fn().mockResolvedValue({ task: {} });
    const readOutput = vi.fn().mockResolvedValue({ content: "output" });
    host.listBackgroundTasks = listTasks;
    host.stopBackgroundTask = stopTask;
    host.readBackgroundTaskOutput = readOutput;
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    const paths = {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    };
    await registry.open(1, project, paths);
    await registry.open(2, project, paths);
    try {
      expect(await registry.listBackgroundTasks(1, sessionSummary.id)).toEqual({
        tasks: [],
      });
      expect(listTasks).not.toHaveBeenCalled();
      await registry.prompt(1, {
        message: "Start",
        target: { kind: "new", projectId: project.id },
      });
      const request = { sessionId: sessionSummary.id, taskId: "b1234abcd" };
      await registry.listBackgroundTasks(1, request.sessionId);
      await registry.stopBackgroundTask(1, request);
      await registry.readBackgroundTaskOutput(1, request);
      expect(stopTask).toHaveBeenCalledWith(request.sessionId, request.taskId);
      expect(readOutput).toHaveBeenCalledWith(
        request.sessionId,
        request.taskId,
        128 * 1024,
      );
      for (const method of [
        "stopBackgroundTask",
        "readBackgroundTaskOutput",
      ] as const) {
        await expect(registry[method](2, request)).rejects.toThrow(
          "Session does not belong to this window",
        );
      }
      expect(await registry.listBackgroundTasks(2, request.sessionId)).toEqual({
        tasks: [],
      });
    } finally {
      await registry.dispose(1);
      await registry.dispose(2);
    }
  });

  it("routes questionnaire answers only from the owning window", () => {
    const agentHost = createAgentHost();
    const respondQuestionnaire = vi.fn();
    agentHost.respondQuestionnaire = respondQuestionnaire;
    const registry = new ProjectRuntimeRegistry(agentHost, "/tmp/pine-agent");
    const requestId = "019cfe51-7166-79b9-a5b9-c652fcca9eab";
    const submission = {
      cancelled: false,
      answers: [
        {
          questionIndex: 0,
          selectedOptionIndexes: [1],
        },
      ],
    };
    registry.trackQuestionnaire(requestId, 7);

    expect(() =>
      registry.respondQuestionnaire(8, { requestId, submission }),
    ).toThrow("Questionnaire does not belong to this window.");
    expect(registry.respondQuestionnaire(7, { requestId, submission })).toEqual(
      { accepted: true },
    );
    expect(respondQuestionnaire).toHaveBeenCalledWith(requestId, submission);
  });

  it("returns the latest usage when resuming the active session", async () => {
    const registry = new ProjectRuntimeRegistry(
      createAgentHost(),
      "/pine/agent",
    );
    const { dataRoot, project } = await createRuntimeFixture();
    const contextUsage: PineContextUsage = {
      tokens: 86_400,
      contextWindow: 200_000,
      percent: 43.2,
      cost: 0.1234,
      cacheHitRate: null,
      responseSpeed: null,
    };

    try {
      await registry.open(1, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      const prompted = await registry.prompt(1, {
        message: "Start",
        target: { kind: "new", projectId: project.id },
      });
      registry.updateContextUsage(prompted.session.id, contextUsage);

      await expect(
        registry.resume(1, project.id, prompted.session.id),
      ).resolves.toEqual({
        session: prompted.session,
        contextUsage,
      });
    } finally {
      await registry.dispose(1);
    }
  });

  it("resolves a presented path into a project or presented tab target", async () => {
    const registry = new ProjectRuntimeRegistry(
      createAgentHost(),
      "/pine/agent",
    );
    const { dataRoot, project } = await createRuntimeFixture();
    const folderPath = project.folders[0].path;
    const externalPath = path.join(dataRoot, "report.pdf");

    try {
      await registry.open(1, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      const prompted = await registry.prompt(1, {
        message: "Start",
        target: { kind: "new", projectId: project.id },
      });
      const sessionId = prompted.session.id;

      await mkdir(path.join(folderPath, "docs"));
      await Promise.all([
        writeFile(path.join(folderPath, "docs", "notes.md"), "# Notes"),
        writeFile(externalPath, "pdf"),
      ]);

      // A project file stays inside the validated project-entry channel.
      await expect(
        registry.resolvePresentTarget(
          sessionId,
          path.join(folderPath, "docs", "notes.md"),
        ),
      ).resolves.toEqual({
        folderId: project.defaultFolderId,
        projectId: project.id,
        relativePath: "docs/notes.md",
        source: "project",
      });

      // Anything else is reported as presented, with the canonical path main
      // will have to grant before the renderer can read it.
      await expect(
        registry.resolvePresentTarget(sessionId, externalPath),
      ).resolves.toEqual({
        path: await realpath(externalPath),
        source: "presented",
      });

      const historicalPath = vi
        .spyOn(ProjectSessionService.prototype, "presentedFilePath")
        .mockResolvedValue(await realpath(externalPath));
      const historicalSessionId = "0198e338-fb55-7e18-a23e-a7028500f999";
      await expect(
        registry.reopenPresentedToolFile(
          1,
          project.id,
          historicalSessionId,
          "old-present-call",
        ),
      ).resolves.toEqual({
        path: await realpath(externalPath),
        source: "presented",
      });
      expect(historicalPath).toHaveBeenCalledWith(
        historicalSessionId,
        "old-present-call",
        undefined,
      );
      // A submitted artifact names its file, which is checked against the call.
      await registry.reopenPresentedToolFile(
        1,
        project.id,
        historicalSessionId,
        "submit-call",
        await realpath(externalPath),
      );
      expect(historicalPath).toHaveBeenLastCalledWith(
        historicalSessionId,
        "submit-call",
        await realpath(externalPath),
      );
      historicalPath.mockResolvedValue(path.join(dataRoot, "missing.txt"));
      await expect(
        registry.reopenPresentedToolFile(
          1,
          project.id,
          sessionId,
          "missing-present-call",
        ),
      ).resolves.toBeNull();
      // A symlink inside the folder must not launder an outside file.
      const linkPath = path.join(folderPath, "escape.md");
      await symlink(externalPath, linkPath);
      await expect(
        registry.resolvePresentTarget(sessionId, linkPath),
      ).resolves.toEqual({
        path: await realpath(externalPath),
        source: "presented",
      });
      historicalPath.mockResolvedValue(linkPath);
      await expect(
        registry.reopenPresentedToolFile(
          1,
          project.id,
          sessionId,
          "changed-link-call",
        ),
      ).resolves.toBeNull();
      historicalPath.mockRestore();

      // Deleted files and unknown sessions never become a tab.
      await expect(
        registry.resolvePresentTarget(
          sessionId,
          path.join(folderPath, "gone.md"),
        ),
      ).resolves.toBeNull();
      await expect(
        registry.resolvePresentTarget(
          "0198e338-fb55-7e18-a23e-a7028500f999",
          externalPath,
        ),
      ).resolves.toBeNull();
    } finally {
      await registry.dispose(1);
    }
  });

  it("serves files from an open project's temporary folder only", async () => {
    const registry = new ProjectRuntimeRegistry(
      createAgentHost(),
      "/pine/agent",
    );
    const { dataRoot, project } = await createRuntimeFixture();
    const temporaryRoot = path.join(dataRoot, "tmp");
    const scratchPath = path.join(temporaryRoot, "run", "draft.png");
    const outsidePath = path.join(dataRoot, "secret.txt");
    const linkPath = path.join(temporaryRoot, "run", "escape.png");
    await mkdir(path.dirname(scratchPath), { recursive: true });
    await Promise.all([
      writeFile(scratchPath, "png"),
      writeFile(outsidePath, "secret"),
    ]);
    await symlink(outsidePath, linkPath);

    // Closed projects grant nothing.
    await expect(registry.isInsideTemporaryFolder(scratchPath)).resolves.toBe(
      false,
    );
    try {
      await registry.open(1, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
        temporaryRoot,
      });
      const canonicalScratch = await realpath(scratchPath);

      await expect(registry.isInsideTemporaryFolder(scratchPath)).resolves.toBe(
        true,
      );
      await expect(
        registry.isInsideTemporaryFolder(canonicalScratch),
      ).resolves.toBe(true);
      // A missing file passes so the protocol can answer "not found".
      await expect(
        registry.isInsideTemporaryFolder(path.join(temporaryRoot, "gone.png")),
      ).resolves.toBe(true);
      await expect(registry.isInsideTemporaryFolder(outsidePath)).resolves.toBe(
        false,
      );
      await expect(
        registry.isInsideTemporaryFolder(
          path.join(temporaryRoot, "..", "secret.txt"),
        ),
      ).resolves.toBe(false);
      // A symlink placed there cannot reach a file outside it.
      await expect(registry.isInsideTemporaryFolder(linkPath)).resolves.toBe(
        false,
      );

      // A tool marker naming a scratch file reopens it as a presented file.
      const sessionId = "0198e338-fb55-7e18-a23e-a7028500f999";
      await expect(
        registry.reopenPresentedToolFile(
          1,
          project.id,
          sessionId,
          "read-call",
          scratchPath,
        ),
      ).resolves.toEqual({ path: canonicalScratch, source: "presented" });
      const historicalPath = vi
        .spyOn(ProjectSessionService.prototype, "presentedFilePath")
        .mockResolvedValue(null);
      await expect(
        registry.reopenPresentedToolFile(
          1,
          project.id,
          sessionId,
          "read-call",
          linkPath,
        ),
      ).resolves.toBeNull();
      await expect(
        registry.reopenPresentedToolFile(
          1,
          project.id,
          sessionId,
          "read-call",
          outsidePath,
        ),
      ).resolves.toBeNull();
      historicalPath.mockRestore();
    } finally {
      await registry.dispose(1);
    }
  });

  it("reuses an explicitly targeted active session", async () => {
    const agentHost = createAgentHost();
    const createSession = vi.spyOn(agentHost, "createSession");
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();

    try {
      await registry.open(1, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      await registry.prompt(1, {
        message: "Start",
        target: { kind: "new", projectId: project.id },
      });
      await registry.prompt(1, {
        message: "Continue",
        target: {
          kind: "session",
          projectId: project.id,
          sessionId: sessionSummary.id,
        },
      });
      expect(createSession).toHaveBeenCalledOnce();
      expect(createSession).toHaveBeenCalledWith(
        expect.objectContaining({
          cwd: project.folders[0].path,
          folders: [
            {
              access: "read-write",
              path: project.folders[0].path,
            },
          ],
        }),
      );
    } finally {
      await registry.dispose(1);
    }
  });

  it("keeps draft defaults separate from an active conversation model", async () => {
    const agentHost = createAgentHost();
    const selectModel = vi.spyOn(agentHost, "selectModel");
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();

    try {
      await registry.open(1, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      await registry.prompt(1, {
        message: "Conversation A",
        target: { kind: "new", projectId: project.id },
      });

      await registry.selectModel(1, {
        providerId: "provider",
        modelId: "model-b",
        thinkingLevel: "high",
      });
      await registry.selectModel(1, {
        providerId: "provider",
        modelId: "model-c",
        sessionId: sessionSummary.id,
        thinkingLevel: "medium",
      });

      expect(selectModel).toHaveBeenNthCalledWith(
        1,
        "/pine/agent",
        "provider",
        "model-b",
        "high",
        undefined,
      );
      expect(selectModel).toHaveBeenNthCalledWith(
        2,
        "/pine/agent",
        "provider",
        "model-c",
        "medium",
        sessionSummary.id,
      );
    } finally {
      await registry.dispose(1);
    }
  });

  it("remembers the thinking level picked for a model", async () => {
    const agentHost = createAgentHost();
    const agentDir = await mkdtemp(path.join(os.tmpdir(), "pine-agent-"));
    const registry = new ProjectRuntimeRegistry(agentHost, agentDir);
    const { dataRoot, project } = await createRuntimeFixture();

    try {
      await registry.open(1, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      await registry.selectModel(1, {
        providerId: "provider",
        modelId: "model-b",
        thinkingLevel: "high",
      });

      expect(
        (await readPineAgentSettings(agentDir)).modelThinkingLevels,
      ).toEqual({ provider: { "model-b": "high" } });
    } finally {
      await registry.dispose(1);
      await rm(agentDir, { recursive: true, force: true });
    }
  });

  it("renames an active session through the agent worker", async () => {
    const agentHost = createAgentHost();
    const renameSession = vi.spyOn(agentHost, "renameSession");
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();

    try {
      await registry.open(7, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      await registry.prompt(7, {
        message: "Start",
        target: { kind: "new", projectId: project.id },
      });

      await expect(
        registry.renameSession(
          7,
          project.id,
          sessionSummary.id,
          "Renamed session",
        ),
      ).resolves.toEqual(
        expect.objectContaining({
          id: sessionSummary.id,
          name: "Renamed session",
        }),
      );
      expect(renameSession).toHaveBeenCalledWith(
        sessionSummary.id,
        "Renamed session",
        "user",
      );
    } finally {
      await registry.dispose(7);
    }
  });

  it("lists files through a folder ID from the active project", async () => {
    const registry = new ProjectRuntimeRegistry(
      createAgentHost(),
      "/pine/agent",
    );
    const { dataRoot, project } = await createRuntimeFixture();
    await writeFile(path.join(project.folders[0].path, "README.md"), "Pine");

    try {
      await registry.open(2, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      await expect(
        registry.listDirectory(2, project.id, project.folders[0].id, ""),
      ).resolves.toEqual([
        { kind: "file", name: "README.md", relativePath: "README.md" },
      ]);
      await expect(
        registry.listDirectory(2, project.id, crypto.randomUUID(), ""),
      ).rejects.toThrow("Folder not found in the active project.");
    } finally {
      await registry.dispose(2);
    }
  });

  it("creates the active session before forwarding the first prompt", async () => {
    const agentHost = createAgentHost();
    const createSession = vi.spyOn(agentHost, "createSession");
    const prompt = vi.spyOn(agentHost, "prompt");
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();

    try {
      await registry.open(3, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });

      await expect(
        registry.prompt(3, {
          message: "Imagine what is possible",
          target: { kind: "new", projectId: project.id },
        }),
      ).resolves.toEqual({
        accepted: true,
        session: { ...sessionSummary, messageCount: 2 },
      });
      expect(createSession).toHaveBeenCalledOnce();
      expect(prompt).toHaveBeenCalledWith(
        sessionSummary.id,
        "Imagine what is possible",
        undefined,
        undefined,
        "auto-approve",
      );
    } finally {
      await registry.dispose(3);
    }
  });

  it("marks WeChat sessions so they never get interactive answers", async () => {
    const agentHost = createAgentHost();
    const prompt = vi.spyOn(agentHost, "prompt");
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const wechatSessions = new Set<string>();
    registry.isWeChatSession = (sessionId) => wechatSessions.has(sessionId);
    const { dataRoot, project } = await createRuntimeFixture();

    try {
      await registry.open(3, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      // A desktop session is not marked.
      await registry.prompt(3, {
        message: "From the window",
        target: { kind: "new", projectId: project.id },
      });
      expect(prompt).toHaveBeenLastCalledWith(
        sessionSummary.id,
        "From the window",
        undefined,
        undefined,
        "auto-approve",
      );

      // Once WeChat knows the session, every message to it is marked, even
      // one sent from the desktop window.
      wechatSessions.add(sessionSummary.id);
      await registry.prompt(3, {
        message: "Still from the window",
        target: {
          kind: "session",
          projectId: project.id,
          sessionId: sessionSummary.id,
        },
      });
      expect(prompt).toHaveBeenLastCalledWith(
        sessionSummary.id,
        "Still from the window",
        undefined,
        undefined,
        "auto-approve",
        undefined,
        undefined,
        "wechat",
      );
    } finally {
      await registry.dispose(3);
    }
  });

  it("marks a message WeChat sends before its session is recorded", async () => {
    const agentHost = createAgentHost();
    const prompt = vi.spyOn(agentHost, "prompt");
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();

    try {
      await registry.open(WECHAT_CLIENT_ID, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      await registry.prompt(
        WECHAT_CLIENT_ID,
        {
          message: "From WeChat",
          target: { kind: "new", projectId: project.id },
        },
        { focus: false },
      );
      expect(prompt).toHaveBeenLastCalledWith(
        sessionSummary.id,
        "From WeChat",
        undefined,
        undefined,
        "auto-approve",
        undefined,
        undefined,
        "wechat",
      );
    } finally {
      await registry.dispose(WECHAT_CLIENT_ID);
    }
  });

  it("forwards direct attachment paths as read-only agent grants", async () => {
    const agentHost = createAgentHost();
    const prompt = vi.spyOn(agentHost, "prompt");
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    const message = serializeAttachmentMessage(
      [
        {
          extension: "",
          kind: "directory",
          modifiedAt: "2026-09-02T12:00:00.000Z",
          name: "references",
          path: "/Users/example/references",
          size: 96,
        },
      ],
      "Review these references.",
    );

    try {
      await registry.open(8, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      await registry.prompt(8, {
        message,
        target: { kind: "new", projectId: project.id },
      });

      expect(prompt).toHaveBeenCalledWith(
        sessionSummary.id,
        message,
        undefined,
        ["/Users/example/references"],
        "auto-approve",
      );
    } finally {
      await registry.dispose(8);
    }
  });

  it("creates a fresh session when a prompt does not target a session", async () => {
    const nextSession = {
      ...sessionSummary,
      id: "0198e338-fb55-7e18-a23e-a7028500f124",
    };
    const agentHost = createAgentHost();
    const createSession = vi
      .spyOn(agentHost, "createSession")
      .mockResolvedValueOnce({ session: sessionSummary })
      .mockResolvedValueOnce({ session: nextSession });
    const disposeSession = vi.spyOn(agentHost, "disposeSession");
    const prompt = vi.spyOn(agentHost, "prompt").mockResolvedValue({
      accepted: true,
      session: { ...nextSession, messageCount: 2 },
    });
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();

    try {
      await registry.open(5, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      await registry.prompt(5, {
        message: "First conversation",
        target: { kind: "new", projectId: project.id },
      });

      await registry.prompt(5, {
        message: "Start over",
        target: { kind: "new", projectId: project.id },
      });

      expect(disposeSession).not.toHaveBeenCalled();
      expect(registry.ownerOfSession(sessionSummary.id)).toBe(5);
      expect(registry.ownerOfSession(nextSession.id)).toBe(5);
      await registry.resume(5, project.id, sessionSummary.id);
      expect(disposeSession).not.toHaveBeenCalled();
      expect(createSession).toHaveBeenCalledTimes(2);
      expect(prompt).toHaveBeenCalledWith(
        nextSession.id,
        "Start over",
        undefined,
        undefined,
        "auto-approve",
      );
    } finally {
      await registry.dispose(5);
    }
  });

  it("continues the session explicitly targeted by a prompt", async () => {
    const agentHost = createAgentHost();
    const createSession = vi.spyOn(agentHost, "createSession");
    const prompt = vi.spyOn(agentHost, "prompt");
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();

    try {
      await registry.open(6, project, {
        attachmentsRoot: path.join(dataRoot, "attachments"),
        cacheRoot: path.join(dataRoot, "cache"),
        projectRoot: dataRoot,
        sessionsRoot: path.join(dataRoot, "sessions"),
      });
      await registry.prompt(6, {
        message: "Start here",
        target: { kind: "new", projectId: project.id },
      });

      await registry.prompt(6, {
        message: "Continue here",
        target: {
          kind: "session",
          projectId: project.id,
          sessionId: sessionSummary.id,
        },
        approvalMode: "let-me-review",
      });

      expect(createSession).toHaveBeenCalledOnce();
      expect(prompt).toHaveBeenCalledWith(
        sessionSummary.id,
        "Continue here",
        undefined,
        undefined,
        "let-me-review",
      );
    } finally {
      await registry.dispose(6);
    }
  });

  it("disposes a session that finishes creating after its project closes", async () => {
    const creationDeferred = deferred<{
      session: PineSessionSummary;
    }>();
    const agentHost = createAgentHost();
    const createSession = vi
      .spyOn(agentHost, "createSession")
      .mockReturnValue(creationDeferred.promise);
    const disposeSession = vi.spyOn(agentHost, "disposeSession");
    const registry = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();

    await registry.open(4, project, {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    });
    const creation = registry.prompt(4, {
      message: "Start",
      target: { kind: "new", projectId: project.id },
    });
    await Promise.resolve();
    const disposal = registry.dispose(4);
    creationDeferred.resolve({ session: sessionSummary });

    await expect(creation).rejects.toThrow(
      "The project closed while creating a session.",
    );
    await disposal;
    expect(createSession).toHaveBeenCalledOnce();
    expect(disposeSession).toHaveBeenCalledWith(sessionSummary.id);
  });
  it("creates concurrent sessions independently and targets controls without changing siblings", async () => {
    const host = createAgentHost();
    const setApprovalMode = vi.spyOn(host, "setApprovalMode");
    const compact = vi.spyOn(host, "compact");
    const abort = vi.spyOn(host, "abort");
    const disposeSession = vi.spyOn(host, "disposeSession");
    const first = deferred<{ session: PineSessionSummary }>();
    const second = deferred<{ session: PineSessionSummary }>();
    const other = {
      ...sessionSummary,
      id: "0198e338-fb55-7e18-a23e-a7028500f124",
    };
    const createSession = vi
      .spyOn(host, "createSession")
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    vi.spyOn(host, "prompt").mockImplementation((sessionId) =>
      Promise.resolve({
        accepted: true,
        session: { ...sessionSummary, id: sessionId },
      }),
    );
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    await registry.open(1, project, {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    });
    try {
      const creatingA = registry.prompt(1, {
        message: "A",
        target: { kind: "new", projectId: project.id },
        approvalMode: "let-me-review",
      });
      const creatingB = registry.prompt(1, {
        message: "B",
        target: { kind: "new", projectId: project.id },
        approvalMode: "YOLO",
      });
      second.resolve({ session: other });
      await creatingB;
      first.resolve({ session: sessionSummary });
      await creatingA;
      expect(createSession).toHaveBeenCalledTimes(2);
      expect(disposeSession).not.toHaveBeenCalled();
      expect(registry.ownerOfSession(sessionSummary.id)).toBe(1);
      expect(registry.ownerOfSession(other.id)).toBe(1);
      await registry.resume(1, project.id, other.id);
      await registry.abort(1, sessionSummary.id);
      await registry.compact(1, sessionSummary.id, "the prices");
      await registry.setApprovalMode(1, "autonomous", sessionSummary.id);
      expect(abort).toHaveBeenCalledWith(sessionSummary.id);
      expect(compact).toHaveBeenCalledWith(sessionSummary.id, "the prices");
      expect(setApprovalMode).toHaveBeenCalledWith(
        sessionSummary.id,
        "autonomous",
      );
      await expect(registry.abort(1, "unknown")).rejects.toThrow(
        "does not belong",
      );
      expect(disposeSession).not.toHaveBeenCalled();
    } finally {
      await registry.dispose(1);
    }
    expect(disposeSession).toHaveBeenCalledTimes(2);
  });

  it("opens a closed session to retry its failed run", async () => {
    const host = createAgentHost();
    const openSession = vi
      .spyOn(host, "openSession")
      .mockResolvedValue({ session: sessionSummary });
    const retry = vi
      .spyOn(host, "retry")
      .mockResolvedValue({ accepted: true, session: sessionSummary });
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    await registry.open(1, project, {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    });
    vi.spyOn(
      ProjectSessionService.prototype,
      "describeSession",
    ).mockResolvedValue({
      sessionFile: "/tmp/session.jsonl",
      summary: sessionSummary,
    });
    try {
      await registry.retry(1, {
        projectId: project.id,
        sessionId: sessionSummary.id,
        approvalMode: "let-me-review",
        locale: "zh-CN",
      });
      expect(openSession).toHaveBeenCalledOnce();
      expect(retry).toHaveBeenCalledWith(
        sessionSummary.id,
        "let-me-review",
        "zh-CN",
        undefined,
      );
      expect(registry.approvalModeOfLiveSession(sessionSummary.id)).toBe(
        "let-me-review",
      );
      expect(registry.hasLiveSessionIn("let-me-review")).toBe(true);
      expect(registry.hasLiveSessionIn("YOLO")).toBe(false);
    } finally {
      await registry.dispose(1);
    }
  });

  it("opens a closed session to delete one of its turns", async () => {
    const host = createAgentHost();
    const openSession = vi
      .spyOn(host, "openSession")
      .mockResolvedValue({ session: sessionSummary });
    const changed = { ...sessionSummary, messageCount: 0 };
    const deleteTurn = vi
      .spyOn(host, "deleteTurn")
      .mockResolvedValue({ session: changed });
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    await registry.open(1, project, {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    });
    vi.spyOn(
      ProjectSessionService.prototype,
      "describeSession",
    ).mockResolvedValue({
      sessionFile: "/tmp/session.jsonl",
      summary: sessionSummary,
    });
    const target = { messageId: "u1", userMessagesAfter: 0 };
    try {
      await expect(
        registry.deleteTurn(1, {
          projectId: project.id,
          sessionId: sessionSummary.id,
          target,
        }),
      ).resolves.toEqual(changed);
      expect(openSession).toHaveBeenCalledOnce();
      expect(deleteTurn).toHaveBeenCalledWith(sessionSummary.id, target);
      expect(registry.summaryOfLiveSession(sessionSummary.id)).toEqual(changed);
    } finally {
      await registry.dispose(1);
    }
  });

  it("coalesces concurrent opens and releases a late open when the project closes", async () => {
    const host = createAgentHost();
    const disposeSession = vi.spyOn(host, "disposeSession");
    const opening = deferred<{ session: PineSessionSummary }>();
    const openSession = vi
      .spyOn(host, "openSession")
      .mockReturnValue(opening.promise);
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    await registry.open(2, project, {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    });
    const describe = vi
      .spyOn(ProjectSessionService.prototype, "describeSession")
      .mockResolvedValue({
        sessionFile: "/tmp/session.jsonl",
        summary: sessionSummary,
      });
    const first = registry.resume(2, project.id, sessionSummary.id);
    const second = registry.resume(2, project.id, sessionSummary.id);
    const outcomes = Promise.allSettled([first, second]);
    await vi.waitFor(() => expect(openSession).toHaveBeenCalledOnce());
    const closing = registry.dispose(2);
    opening.resolve({ session: sessionSummary });
    const results = await outcomes;
    await closing;
    expect(describe).toHaveBeenCalledOnce();
    expect(results.every((result) => result.status === "rejected")).toBe(true);
    expect(disposeSession).toHaveBeenCalledExactlyOnceWith(sessionSummary.id);
    expect(registry.ownerOfSession(sessionSummary.id)).toBeUndefined();
  });

  it("expires only the terminated session's pending interactions", () => {
    const host = createAgentHost();
    const respondApproval = vi.spyOn(host, "respondApproval");
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    registry.trackApproval("a", 1, "session-a");
    registry.trackApproval("b", 1, "session-b");
    registry.trackQuestionnaire("q-a", 1, "session-a");
    registry.clearSessionInteractions("session-a");
    expect(() =>
      registry.respondApproval(1, { requestId: "a", action: "approve" }),
    ).toThrow("no longer pending");
    expect(() =>
      registry.respondQuestionnaire(1, {
        requestId: "q-a",
        submission: { answers: [], cancelled: true },
      }),
    ).toThrow("no longer pending");
    expect(
      registry.respondApproval(1, { requestId: "b", action: "approve" }),
    ).toEqual({ accepted: true });
    expect(respondApproval).toHaveBeenCalledExactlyOnceWith("b", {
      kind: "allow",
    });
  });
});

describe("ProjectRuntimeRegistry with interfaces that are not windows", () => {
  const wechat = -2;
  const pathsFor = (dataRoot: string) => ({
    attachmentsRoot: path.join(dataRoot, "attachments"),
    cacheRoot: path.join(dataRoot, "cache"),
    projectRoot: dataRoot,
    sessionsRoot: path.join(dataRoot, "sessions"),
  });

  it("names the clients that share one temporary-workspace runtime", async () => {
    const registry = new ProjectRuntimeRegistry(
      createAgentHost(),
      "/pine/agent",
    );
    const { dataRoot, project } = await createRuntimeFixture();
    const workspace = { ...project, id: TEMPORARY_WORKSPACE_PROJECT_ID };
    const paths = pathsFor(dataRoot);
    try {
      await registry.open(1, workspace, paths);
      await registry.open(2, workspace, paths);
      await registry.share(wechat, workspace, paths);

      expect(registry.clientsSharingRuntime(wechat, workspace.id)).toEqual([1]);
      expect(registry.clientsSharingRuntime(1, workspace.id)).toEqual([wechat]);
      expect(registry.clientsSharingRuntime(2, workspace.id)).toEqual([]);
      expect(registry.clientsSharingRuntime(5, workspace.id)).toEqual([]);
    } finally {
      await registry.dispose(1);
      await registry.dispose(2);
      await registry.dispose(wechat);
    }
  });

  it("joins the runtime a virtual client holds when several exist", async () => {
    const registry = new ProjectRuntimeRegistry(
      createAgentHost(),
      "/pine/agent",
    );
    const { dataRoot, project } = await createRuntimeFixture();
    const workspace = { ...project, id: TEMPORARY_WORKSPACE_PROJECT_ID };
    const paths = pathsFor(dataRoot);
    try {
      await registry.open(1, workspace, paths);
      await registry.open(wechat, workspace, paths);
      await registry.share(3, workspace, paths);

      expect(registry.clientsSharingRuntime(3, workspace.id)).toEqual([wechat]);
    } finally {
      await registry.dispose(1);
      await registry.dispose(3);
      await registry.dispose(wechat);
    }
  });

  it("prefers a window as the owner of a project", async () => {
    const registry = new ProjectRuntimeRegistry(
      createAgentHost(),
      "/pine/agent",
    );
    const { dataRoot, project } = await createRuntimeFixture();
    const paths = pathsFor(dataRoot);
    try {
      await registry.open(wechat, project, paths);
      expect(registry.ownerOfProject(project.id)).toBe(wechat);
      await registry.share(4, project, paths);
      expect(registry.ownerOfProject(project.id)).toBe(4);
      expect(registry.ownerOfProject("missing")).toBeUndefined();
    } finally {
      await registry.dispose(4);
      await registry.dispose(wechat);
    }
  });

  it("moves a session into the runtime a virtual client holds", async () => {
    const registry = new ProjectRuntimeRegistry(
      createAgentHost(),
      "/pine/agent",
    );
    const source = await createRuntimeFixture();
    const destination = await createRuntimeFixture();
    const target = { ...destination.project, id: crypto.randomUUID() };
    const sessionFile = path.join(source.dataRoot, "session.jsonl");
    await writeFile(sessionFile, "{}\n");
    vi.spyOn(
      ProjectSessionService.prototype,
      "describeSession",
    ).mockResolvedValue({ sessionFile, summary: sessionSummary });
    try {
      await registry.open(1, source.project, pathsFor(source.dataRoot));
      await registry.prompt(1, {
        message: "Start",
        target: { kind: "new", projectId: source.project.id },
      });
      await registry.open(wechat, target, pathsFor(destination.dataRoot));

      await registry.teleportSession(
        sessionSummary.id,
        target,
        pathsFor(destination.dataRoot),
      );

      expect(registry.clientsSharingRuntime(1, target.id)).toEqual([wechat]);
    } finally {
      vi.restoreAllMocks();
      await registry.dispose(1);
      await registry.dispose(wechat);
    }
  });

  it("reads a live session's context usage and its artifacts", async () => {
    const registry = new ProjectRuntimeRegistry(
      createAgentHost(),
      "/pine/agent",
    );
    const { dataRoot, project } = await createRuntimeFixture();
    const presented = [
      { toolCallId: "call", path: "/tmp/report.pdf", submitted: true },
    ];
    const listArtifacts = vi
      .spyOn(ProjectSessionService.prototype, "listArtifacts")
      .mockResolvedValue(presented);
    const contextUsage: PineContextUsage = {
      tokens: 1_000,
      contextWindow: 200_000,
      percent: 0.5,
      cost: 0,
      cacheHitRate: null,
      responseSpeed: null,
    };
    try {
      await registry.open(wechat, project, pathsFor(dataRoot));
      await registry.prompt(wechat, {
        message: "Start",
        target: { kind: "new", projectId: project.id },
      });
      expect(registry.contextUsageOf(sessionSummary.id)).toBeUndefined();
      registry.updateContextUsage(sessionSummary.id, contextUsage);
      expect(registry.contextUsageOf(sessionSummary.id)).toEqual(contextUsage);
      expect(registry.contextUsageOf("missing")).toBeUndefined();

      await expect(
        registry.listArtifacts(wechat, project.id, sessionSummary.id),
      ).resolves.toEqual(presented);
      expect(listArtifacts).toHaveBeenCalledWith(sessionSummary.id);
      await expect(
        registry.listArtifacts(9, project.id, sessionSummary.id),
      ).rejects.toThrow("not open");
    } finally {
      vi.restoreAllMocks();
      await registry.dispose(wechat);
    }
  });
});

describe("ProjectRuntimeRegistry with two windows on one project", () => {
  const otherSummary = {
    ...sessionSummary,
    id: "0198e338-fb55-7e18-a23e-a7028500f999",
  };

  async function twoWindows() {
    const host = createAgentHost();
    const disposeSession = vi.fn().mockResolvedValue({ disposed: true });
    const respondApproval = vi.fn();
    host.disposeSession = disposeSession;
    host.respondApproval = respondApproval;
    host.openSession = vi.fn().mockResolvedValue({ session: otherSummary });
    vi.spyOn(
      ProjectSessionService.prototype,
      "describeSession",
    ).mockResolvedValue({
      sessionFile: "/other.jsonl",
      summary: otherSummary,
    });
    const registry = new ProjectRuntimeRegistry(host, "/pine/agent");
    const { dataRoot, project } = await createRuntimeFixture();
    const paths = {
      attachmentsRoot: path.join(dataRoot, "attachments"),
      cacheRoot: path.join(dataRoot, "cache"),
      projectRoot: dataRoot,
      sessionsRoot: path.join(dataRoot, "sessions"),
    };
    await registry.share(1, project, paths);
    await registry.prompt(1, {
      message: "Start",
      target: { kind: "new", projectId: project.id },
    });
    await registry.share(2, project, paths);
    return { registry, project, disposeSession, respondApproval };
  }

  afterEach(() => vi.restoreAllMocks());

  it("opens another session in the window that asks, which then controls it", async () => {
    const { registry, project } = await twoWindows();

    await expect(
      registry.resume(2, project.id, otherSummary.id),
    ).resolves.toMatchObject({ session: { id: otherSummary.id } });

    expect(registry.controllerOfSession(otherSummary.id)).toBe(2);
    expect(registry.controllerOfSession(sessionSummary.id)).toBe(1);
    await registry.dispose(1);
    await registry.dispose(2);
  });

  it("opens a session live in the other window and lets either answer it", async () => {
    const { registry, project, respondApproval } = await twoWindows();
    const event = {
      type: "approval-request" as const,
      requestId: "approval",
      sessionId: sessionSummary.id,
      toolCallId: "call",
      toolName: "bash",
      trigger: "policy",
      explanationPending: true,
    } as unknown as PineInteractionRequestEvent;
    registry.trackApproval("approval", 1, sessionSummary.id, event);
    registry.explainApproval({
      type: "approval-explanation",
      requestId: "approval",
      sessionId: sessionSummary.id,
      toolCallId: "call",
    });

    await registry.resume(2, project.id, sessionSummary.id);

    expect(registry.pendingInteractionsOf(sessionSummary.id)).toEqual([
      { ...event, explanationPending: false },
    ]);
    registry.respondApproval(2, { requestId: "approval", action: "approve" });
    expect(respondApproval).toHaveBeenCalledOnce();
    expect(registry.pendingInteractionsOf(sessionSummary.id)).toEqual([]);
    await registry.dispose(1);
    await registry.dispose(2);
  });

  it("tells which folders a card asks for, and passes the answer on", async () => {
    const { registry, respondApproval } = await twoWindows();
    const request = {
      folders: [{ path: "/logos", access: "read-write" as const }],
      canAddToProject: true,
    };
    const event = {
      type: "approval-request" as const,
      requestId: "folders",
      sessionId: sessionSummary.id,
      toolCallId: "call",
      toolName: "request_folder_access",
      trigger: "pre-execution",
      folderAccess: request,
    } as unknown as PineInteractionRequestEvent;
    registry.trackApproval("folders", 1, sessionSummary.id, event);
    registry.trackApproval("other", 1, sessionSummary.id);

    expect(registry.pendingFolderAccess(1, "folders")).toEqual({
      sessionId: sessionSummary.id,
      request,
    });
    expect(registry.pendingFolderAccess(1, "other")).toBeUndefined();
    expect(() => registry.pendingFolderAccess(9, "folders")).toThrow(
      "does not belong",
    );
    const folderAccess = { folders: [] };
    registry.respondApproval(1, {
      requestId: "folders",
      action: "approve",
      folderAccess,
    });
    expect(respondApproval).toHaveBeenCalledExactlyOnceWith("folders", {
      kind: "allow",
      folderAccess,
    });
    await registry.dispose(1);
    await registry.dispose(2);
  });

  it("keeps sessions running until the last window closes", async () => {
    const { registry, disposeSession } = await twoWindows();

    await registry.dispose(1);
    expect(disposeSession).not.toHaveBeenCalled();
    expect(registry.controllerOfSession(sessionSummary.id)).toBe(2);

    await registry.dispose(2);
    expect(disposeSession).toHaveBeenCalledWith(sessionSummary.id);
  });
});
