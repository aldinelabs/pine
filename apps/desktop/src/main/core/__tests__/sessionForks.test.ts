// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { PineProject } from "../../../shared/projects";
import type { PineCore } from "../pineCore";
import { forkSessionInPlace } from "../sessionForks";

function setup(project: Partial<PineProject> = {}, isAssistant = false) {
  let stored = { id: "p1", ...project } as PineProject;
  const save = (change: Partial<PineProject>) => {
    stored = { ...stored, ...change };
    return Promise.resolve(stored);
  };
  const core = {
    assistant: {
      isConversation: vi.fn(() => Promise.resolve(isAssistant)),
    },
    notifyLibraryChanged: vi.fn(),
    repository: {
      get: vi.fn(() => Promise.resolve(stored)),
      updatePinnedSessions: vi.fn<
        PineCore["repository"]["updatePinnedSessions"]
      >((_id, change) =>
        save({ pinnedSessions: change({ ...stored.pinnedSessions }) }),
      ),
      updateSessionGroups: vi.fn<PineCore["repository"]["updateSessionGroups"]>(
        (_id, sessionGroups) => save({ sessionGroups }),
      ),
      updateSessionParents: vi.fn<
        PineCore["repository"]["updateSessionParents"]
      >((_id, change) =>
        save({ sessionParents: change({ ...stored.sessionParents }) }),
      ),
    },
    runtimes: {
      forkSession: vi.fn(() =>
        Promise.resolve({
          id: "copy",
          createdAt: "2026-12-31T00:00:00.000Z",
          updatedAt: "2026-12-31T00:00:00.000Z",
          messageCount: 1,
        }),
      ),
    },
    wechat: { sessionRelayed: vi.fn(() => Promise.resolve()) },
  };
  const fork = () =>
    forkSessionInPlace(core, 1, {
      projectId: "p1",
      sessionId: "source",
      name: "Copy",
    });
  return { core, fork };
}

describe("forkSessionInPlace", () => {
  it("lists the copy in the original's folder and pins it with it", async () => {
    const { core, fork } = setup({
      sessionGroups: [{ id: "g", name: "Folder", sessionIds: ["source", "x"] }],
      pinnedSessions: { source: "2026-12-30T00:00:00.000Z" },
    });

    const { project, session } = await fork();

    expect(session.id).toBe("copy");
    expect(project.sessionGroups?.[0].sessionIds).toEqual([
      "source",
      "copy",
      "x",
    ]);
    expect(project.pinnedSessions?.copy).toBe("2026-12-30T00:00:00.000Z");
    expect(core.repository.updateSessionParents).not.toHaveBeenCalled();
    expect(core.wechat.sessionRelayed).toHaveBeenCalledWith(
      "source",
      "copy",
      "p1",
    );
  });

  it("puts a sub-session's copy under the same parent, and gives it none of the sub-sessions", async () => {
    const { fork } = setup({
      sessionParents: { source: "parent", child: "source" },
    });

    const { project } = await fork();

    expect(project.sessionParents).toEqual({
      source: "parent",
      child: "source",
      copy: "parent",
    });
    expect(project.pinnedSessions).toBeUndefined();
  });

  it("refuses the Orchestrator's conversation", async () => {
    const { core, fork } = setup({}, true);

    await expect(fork()).rejects.toThrow("cannot be copied");
    expect(core.runtimes.forkSession).not.toHaveBeenCalled();
  });
});
