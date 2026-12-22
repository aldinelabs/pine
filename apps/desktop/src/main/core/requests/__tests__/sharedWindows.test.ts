// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  OPEN_PROJECT_CHANNEL,
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type PineProject,
} from "../../../../shared/projects";
import {
  LOAD_SESSION_MESSAGES_CHANNEL,
  RESUME_SESSION_CHANNEL,
  type LoadSessionMessagesResult,
  type ResumeSessionResult,
} from "../../../../shared/sessions";
import { projectSessionDirectory } from "../../../../shared/sessionPaths";
import { createAgentHost } from "../../../__tests__/agentHostFixture";
import { ProjectRuntimeRegistry } from "../../../projectRuntime";
import type { PineCore } from "../../pineCore";
import { registerProjectRequests } from "../projects";
import { registerSessionRequests } from "../sessions";

const windowA = 1;
const windowB = 2;
const sessionId = "0198e338-fb55-7e18-a23e-a7028500f123";
const time = "2026-12-21T00:00:00.000Z";

const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
});

/** Two windows on the real request handlers, runtimes and session files. */
async function twoWindows(projectId: string, running: boolean) {
  const root = await mkdtemp(path.join(os.tmpdir(), "pine-two-windows-"));
  cleanups.push(() => rm(root, { recursive: true, force: true }));
  const folder = path.join(root, "folder");
  const dataPaths = {
    attachmentsRoot: path.join(root, "attachments"),
    cacheRoot: path.join(root, "cache"),
    projectRoot: root,
    sessionsRoot: path.join(root, "sessions"),
  };
  const sessions = projectSessionDirectory(dataPaths.sessionsRoot, folder);
  await mkdir(folder);
  await mkdir(sessions, { recursive: true });
  const records = [
    {
      type: "session",
      version: 3,
      id: sessionId,
      timestamp: time,
      cwd: folder,
    },
    {
      type: "message",
      id: "m1",
      parentId: null,
      timestamp: time,
      message: { role: "user", content: "Hello from A", timestamp: 1 },
    },
  ];
  await writeFile(
    path.join(sessions, `s_${sessionId}.jsonl`),
    `${records.map((record) => JSON.stringify(record)).join("\n")}\n`,
  );
  const project: PineProject = {
    createdAt: time,
    updatedAt: time,
    defaultFolderId: "f",
    folders: [
      {
        access: "read-write",
        id: "f",
        isAvailable: true,
        name: "folder",
        path: folder,
      },
    ],
    id: projectId,
    name: "Pine",
    schemaVersion: 1,
  };
  const agentHost = createAgentHost({
    id: sessionId,
    createdAt: time,
    updatedAt: time,
    messageCount: 1,
  });
  const openSession = vi.spyOn(agentHost, "openSession");
  const disposeSession = vi.spyOn(agentHost, "disposeSession");
  const runtimes = new ProjectRuntimeRegistry(agentHost, "/pine/agent");
  cleanups.push(async () => {
    await runtimes.dispose(windowA);
    await runtimes.dispose(windowB);
  });
  const handlers = new Map<string, (...args: unknown[]) => unknown>();
  const core = {
    runtimes,
    repository: {
      open: () => Promise.resolve(project),
      get: () => Promise.resolve(project),
      dataPaths: () => dataPaths,
    },
    host: { hasClient: () => true },
    automations: { runSessions: () => Promise.resolve(new Map()) },
    wechat: { originOf: () => undefined },
    sessionActivity: () => (running ? "running" : "idle"),
    handle: (channel: string, handler: (...args: unknown[]) => unknown) =>
      handlers.set(channel, handler),
  } as unknown as PineCore;
  registerProjectRequests(core);
  registerSessionRequests(core);

  /** What a window asks for when the user clicks a conversation. */
  async function click(clientId: number) {
    const ask = (channel: string, request: object) =>
      handlers.get(channel)?.({ clientId, source: "desktop" }, request);
    await ask(OPEN_PROJECT_CHANNEL, { id: projectId });
    const resumed = (await ask(RESUME_SESSION_CHANNEL, {
      projectId,
      sessionId,
    })) as ResumeSessionResult;
    const history = (await ask(LOAD_SESSION_MESSAGES_CHANNEL, {
      projectId,
      sessionId,
    })) as LoadSessionMessagesResult;
    return { resumed, history };
  }
  return { click, disposeSession, openSession, runtimes };
}

describe("a conversation open in another window", () => {
  it.each([
    ["No Project", TEMPORARY_WORKSPACE_PROJECT_ID, false],
    ["No Project", TEMPORARY_WORKSPACE_PROJECT_ID, true],
    ["a project", "7f48c81c-f1dc-4be6-a8ee-55729ef647ba", false],
    ["a project", "7f48c81c-f1dc-4be6-a8ee-55729ef647ba", true],
  ])(
    "opens with its content where it is clicked (%s, %s, running: %s)",
    async (_name, projectId, running) => {
      const { click, disposeSession, openSession, runtimes } = await twoWindows(
        projectId,
        running,
      );
      await click(windowA);

      const { resumed, history } = await click(windowB);

      expect(resumed.session.id).toBe(sessionId);
      expect(resumed.running ?? false).toBe(running);
      expect(JSON.stringify(history.messages)).toContain("Hello from A");
      // Both windows are on the one live session; the first keeps it.
      expect(openSession).toHaveBeenCalledOnce();
      expect(disposeSession).not.toHaveBeenCalled();
      expect(runtimes.clientsOfSession(sessionId)).toEqual([windowA, windowB]);
    },
  );
});
