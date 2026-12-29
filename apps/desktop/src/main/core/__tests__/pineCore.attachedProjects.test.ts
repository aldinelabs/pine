// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../../shared/agent";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "../../../shared/projects";
import { PineCore } from "../pineCore";

describe("the folders of attached projects", () => {
  it("come from the projects' own settings, without a window", async () => {
    const respondHostRequest = vi.fn();
    const setAttachedFolders = vi.fn();
    const get = vi.fn((id: string) =>
      id === "gone"
        ? Promise.reject(new Error("No such project."))
        : Promise.resolve({
            id,
            name: "Library",
            folders: [
              { access: "read-only", path: "/fonts", isAvailable: true },
              { access: "read-write", path: "/usb", isAvailable: false },
            ],
          }),
    );
    const core = Object.create(PineCore.prototype) as PineCore;
    Object.assign(core, {
      agentHost: { respondHostRequest },
      repository: { get },
      runtimes: { setAttachedFolders },
    });
    (
      core as unknown as { routeAgentEvent(event: PineAgentEvent): void }
    ).routeAgentEvent({
      type: "host-request",
      sessionId: "session-1",
      requestId: "request-1",
      request: {
        kind: "attached-projects",
        projectIds: ["library", "gone", TEMPORARY_WORKSPACE_PROJECT_ID],
      },
    });

    await vi.waitFor(() => expect(respondHostRequest).toHaveBeenCalledOnce());
    expect(respondHostRequest).toHaveBeenCalledWith("request-1", {
      ok: true,
      response: {
        kind: "attached-projects",
        projects: [
          {
            id: "library",
            name: "Library",
            folders: [{ access: "read-only", path: "/fonts" }],
          },
        ],
      },
    });
    expect(setAttachedFolders).toHaveBeenCalledWith("session-1", ["/fonts"]);
    expect(get).not.toHaveBeenCalledWith(TEMPORARY_WORKSPACE_PROJECT_ID);
  });
});
