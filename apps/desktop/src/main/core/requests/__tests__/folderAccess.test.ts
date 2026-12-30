import { describe, expect, it, vi } from "vitest";
import { APPROVAL_RESPONSE_CHANNEL } from "../../../../shared/agent";
import {
  REVOKE_FOLDER_ACCESS_CHANNEL,
  type FolderGrant,
} from "../../../../shared/folderAccess";
import {
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type PineProject,
} from "../../../../shared/projects";
import type { PineCore } from "../../pineCore";
import { registerSessionRequests } from "../sessions";

const sessionId = "11111111-1111-4111-8111-111111111111";
const projectId = "22222222-2222-4222-8222-222222222222";
const requestId = "33333333-3333-4333-8333-333333333333";
const folderId = "77777777-7777-4777-8777-777777777777";

function fixture({
  busy = false,
  inProject = true,
  asked = [
    { path: "/code/logos", access: "read-write" },
    { path: "/code/fonts", access: "read-only" },
  ] as FolderGrant[] | undefined,
} = {}) {
  let project = {
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    schemaVersion: 1,
    defaultFolderId: folderId,
    folders: [
      {
        id: folderId,
        name: "app",
        path: "/code/app",
        access: "read-write",
        isAvailable: true,
      },
    ],
    id: inProject ? projectId : TEMPORARY_WORKSPACE_PROJECT_ID,
    name: "Pine",
    projectIcon: "inbox",
  } as PineProject;
  const update = vi.fn((_id: string, input: object) => {
    project = { ...project, ...input };
    return Promise.resolve(project);
  });
  const respondApproval = vi.fn().mockReturnValue({ accepted: true });
  const revokeFolderAccess = vi.fn().mockResolvedValue({ id: sessionId });
  const scheduled: (() => Promise<void>)[] = [];
  const handlers = new Map<
    string,
    (context: { clientId: number }, request: unknown) => unknown
  >();
  registerSessionRequests({
    handle: (channel: string, handler: never) => handlers.set(channel, handler),
    repository: {
      get: () => Promise.resolve(project),
      update,
      dataPaths: () => ({}),
    },
    runtimes: {
      respondApproval,
      revokeFolderAccess,
      pendingFolderAccess: () =>
        asked && {
          sessionId,
          request: { folders: asked, canAddToProject: inProject },
        },
      projectOfLiveSession: () => project,
      liveSessionIdsOf: () => [],
      clientsOfProject: () => [7],
      refresh: vi.fn().mockResolvedValue(undefined),
    },
    projectHasRunningWork: () => busy,
    scheduleAfterReply: (_id: string, change: () => Promise<void>) =>
      scheduled.push(change),
    notifyLibraryChanged: vi.fn(),
    sendSessionEvent: vi.fn(),
  } as unknown as PineCore);
  const invoke = (channel: string, request: unknown) =>
    Promise.resolve(handlers.get(channel)!({ clientId: 7 }, request));
  return {
    invoke,
    respond: (folders: FolderGrant[], addToProject?: boolean) =>
      invoke(APPROVAL_RESPONSE_CHANNEL, {
        requestId,
        action: "approve",
        folderAccess: { folders, ...(addToProject ? { addToProject } : {}) },
      }),
    respondApproval,
    revokeFolderAccess,
    scheduled,
    update,
    folders: () =>
      project.folders.map(({ access, path }) => ({ access, path })),
  };
}

describe("answering a request for folders", () => {
  it("opens them for the conversation without touching the project", async () => {
    const { respond, respondApproval, scheduled } = fixture();
    const folders: FolderGrant[] = [
      { path: "/code/logos", access: "read-only" },
    ];
    await respond(folders);
    expect(respondApproval).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ folderAccess: { folders } }),
    );
    expect(scheduled).toEqual([]);
  });

  it("adds them to the project once the reply ends, never more than asked", async () => {
    const { folders, respond, respondApproval, scheduled, update } = fixture();
    await respond(
      [
        { path: "/code/logos", access: "read-write" },
        { path: "/code/fonts", access: "read-write" },
        { path: "/code/secret", access: "read-write" },
      ],
      true,
    );
    expect(respondApproval).toHaveBeenCalledOnce();
    expect(update).not.toHaveBeenCalled();
    await scheduled[0]();
    expect(folders()).toEqual([
      { path: "/code/app", access: "read-write" },
      { path: "/code/logos", access: "read-write" },
      { path: "/code/fonts", access: "read-only" },
    ]);
  });

  it.each<[string, Parameters<typeof fixture>[0] & object]>([
    ["other work runs in the project", { busy: true }],
    ["there is no project", { inProject: false }],
    [
      "a folder overlaps the project's",
      { asked: [{ path: "/code", access: "read-only" }] },
    ],
  ])("keeps the card when %s", async (_reason, options) => {
    const { respond, respondApproval, scheduled } = fixture(options);
    await expect(
      respond(
        options.asked ?? [{ path: "/code/logos", access: "read-only" }],
        true,
      ),
    ).rejects.toThrow();
    expect(respondApproval).not.toHaveBeenCalled();
    expect(scheduled).toEqual([]);
  });

  it("takes a folder back", async () => {
    const { invoke, revokeFolderAccess } = fixture();
    await expect(
      invoke(REVOKE_FOLDER_ACCESS_CHANNEL, { sessionId, path: "/code/logos" }),
    ).resolves.toEqual({ session: { id: sessionId } });
    expect(revokeFolderAccess).toHaveBeenCalledWith(
      7,
      sessionId,
      "/code/logos",
    );
  });
});
