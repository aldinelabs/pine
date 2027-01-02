// @vitest-environment node
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../../shared/agent";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "../../../shared/projects";
import { ProjectRepository } from "../../projects/projectRepository";
import { PineCore } from "../pineCore";
import { SessionLiveOutputs } from "../sessionLiveOutput";
import { TurnAuthors } from "../turnAuthors";

const TEMP = TEMPORARY_WORKSPACE_PROJECT_ID;
const sessionId = "33333333-3333-4333-8333-333333333333";
const thread = "11111111-1111-4111-8111-111111111111";

const roots: string[] = [];
afterEach(async () => {
  for (const root of roots.splice(0))
    await rm(root, { recursive: true, force: true, maxRetries: 5 });
});

/** A session in No Project that asked to move to the Blog project. */
async function fixture(parentIsOrchestrator: boolean) {
  const root = await realpath(
    await mkdtemp(path.join(os.tmpdir(), "pine-move-dispatched-")),
  );
  roots.push(root);
  const repository = new ProjectRepository(path.join(root, "projects"));
  const folder = path.join(root, "blog");
  await mkdir(folder);
  const folderId = "55555555-5555-4555-8555-555555555555";
  const blog = await repository.create({
    name: "Blog",
    defaultFolderId: folderId,
    folders: [
      { id: folderId, name: "blog", path: folder, access: "read-write" },
    ],
  });
  await repository.updateSessionParents(TEMP, () => ({ [sessionId]: thread }));
  let place: string = TEMP;
  let live = true;
  const relay = vi.fn(() => Promise.resolve());
  const sessionMoved = vi.fn(() => Promise.resolve());
  const core = Object.create(PineCore.prototype) as PineCore;
  Object.assign(core, {
    host: {
      observeAgentEvent: vi.fn(),
      sendToClient: vi.fn(() => true),
      libraryChanged: vi.fn(),
    },
    wechat: { observeAgentEvent: vi.fn(), sessionMoved: vi.fn() },
    repository,
    runtimes: {
      sideChatOf: vi.fn(),
      projectOfLiveSession: vi.fn(() => (live ? { id: place } : undefined)),
      summaryOfLiveSession: vi.fn(() =>
        live ? { name: "Fix the home page" } : undefined,
      ),
      controllerOfSession: vi.fn(() => (live ? 7 : undefined)),
      clientsOfSession: vi.fn(() => [7]),
      clientsOfProject: vi.fn(() => []),
      ownerOfProject: vi.fn(() => 7),
      takeScheduledTeleport: vi.fn(() => blog.id),
      clearSessionInteractions: vi.fn(),
      hasPendingApproval: vi.fn(() => false),
      share: vi.fn(() => Promise.resolve()),
      loadMessages: vi.fn(() =>
        Promise.resolve({
          hasMore: false,
          messages: [
            {
              role: "assistant",
              createdAt: "t",
              blocks: [{ type: "text", text: "The home page is fixed" }],
            },
          ],
        }),
      ),
      // The session closes here; the window opens it where it is now.
      teleportSession: vi.fn(() => {
        place = blog.id;
        live = false;
        return Promise.resolve({ fromProjectId: TEMP, webContentsId: 7 });
      }),
    },
    automations: {
      observeAgentEvent: vi.fn(() => false),
      projectsChanged: vi.fn(() => Promise.resolve()),
    },
    assistant: {
      turnEnded: vi.fn(() => Promise.resolve()),
      isConversation: vi.fn(() => Promise.resolve(parentIsOrchestrator)),
      relay,
      sessionMoved,
      watchesOf: vi.fn(() => Promise.resolve([])),
    },
    web: {
      server: { publish: vi.fn() },
      publishSession: vi.fn(),
      libraryChanged: vi.fn(),
    },
    sessionMoves: { workStarted: vi.fn(), workStopped: vi.fn() },
    subSessionUpdates: { forget: vi.fn(() => Promise.resolve()) },
    sessionListChanges: { notify: vi.fn(), flush: vi.fn(() => true) },
    runningSessions: new Set(),
    liveOutputs: new SessionLiveOutputs(),
    turnAuthors: new TurnAuthors(),
    sessionsWithRunningTasks: new Set(),
    afterReply: new Map(),
    agentStops: new Map(),
    abortsInFlight: new Map(),
  });
  const route = (state: string) =>
    (
      core as unknown as { routeAgentEvent(event: PineAgentEvent): void }
    ).routeAgentEvent({
      type: "run-state",
      sessionId,
      state,
    } as PineAgentEvent);
  return { blog, core, relay, repository, route, sessionMoved };
}

describe("a session that moves to another project", () => {
  it("keeps reporting to the Orchestrator that dispatched it", async () => {
    const { blog, relay, repository, route } = await fixture(true);

    route("running");
    route("idle");

    // The turn it moved in counts, and so do the ones after it.
    await vi.waitFor(() =>
      expect(relay).toHaveBeenCalledExactlyOnceWith(
        thread,
        {
          sessionId,
          projectId: blog.id,
          state: "finished",
          title: "Fix the home page",
        },
        expect.stringContaining("The home page is fixed"),
      ),
    );
    await expect(repository.get(blog.id)).resolves.toMatchObject({
      sessionParents: { [sessionId]: thread },
      sessionParentProjects: { [sessionId]: TEMP },
    });
    expect((await repository.get(TEMP)).sessionParents).toEqual({});
  });

  it("leaves the tree of an ordinary parent, which stays behind", async () => {
    const { blog, relay, repository, route, sessionMoved } =
      await fixture(false);

    route("running");
    route("idle");

    await vi.waitFor(async () =>
      expect((await repository.get(TEMP)).sessionParents).toEqual({}),
    );
    expect((await repository.get(blog.id)).sessionParents).toEqual({});
    expect(relay).not.toHaveBeenCalled();
    // The Orchestrator goes on watching it, whoever its parent was.
    expect(sessionMoved).toHaveBeenCalledWith(sessionId, blog.id);
  });
});
