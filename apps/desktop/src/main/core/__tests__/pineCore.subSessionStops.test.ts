// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../../shared/agent";
import { PineCore } from "../pineCore";
import { SessionLiveOutputs } from "../sessionLiveOutput";
import { TurnAuthors } from "../turnAuthors";

const notifyParentOf = vi.hoisted(() => vi.fn());
const notifyWatchersOf = vi.hoisted(() => vi.fn());
vi.mock("../subSessions", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  notifyParentOf,
  notifyWatchersOf,
}));

const sessionId = "33333333-3333-4333-8333-333333333333";

interface Internals {
  routeAgentEvent(event: PineAgentEvent): void;
}

/** A PineCore built without its constructor: only what routing a run touches. */
function fixture() {
  const assistant = {
    turnEnded: vi.fn(() => Promise.resolve()),
    reportTaken: vi.fn(),
  };
  const core = Object.create(PineCore.prototype) as PineCore;
  Object.assign(core, {
    host: {
      observeAgentEvent: vi.fn(),
      sendToClient: vi.fn(() => true),
      libraryChanged: vi.fn(),
    },
    wechat: { observeAgentEvent: vi.fn() },
    runtimes: {
      sideChatOf: vi.fn(),
      projectOfLiveSession: vi.fn(),
      controllerOfSession: vi.fn(() => 7),
      clientsOfSession: vi.fn(() => [7]),
      clientsOfProject: vi.fn(() => []),
      takeScheduledTeleport: vi.fn(),
      clearSessionInteractions: vi.fn(),
      hasPendingApproval: vi.fn(() => false),
    },
    automations: { observeAgentEvent: vi.fn(() => false) },
    assistant,
    web: {
      server: { publish: vi.fn() },
      publishSession: vi.fn(),
      libraryChanged: vi.fn(),
    },
    sessionListChanges: { notify: vi.fn(), flush: vi.fn(() => true) },
    runningSessions: new Set(),
    liveOutputs: new SessionLiveOutputs(),
    turnAuthors: new TurnAuthors(),
    sessionsWithRunningTasks: new Set(),
    afterReply: new Map(),
    agentStops: new Map(),
    abortsInFlight: new Map(),
  });
  return { core, assistant, internals: core as unknown as Internals };
}

function runState(state: "running" | "aborting" | "idle" | "failed") {
  return { type: "run-state", sessionId, state } as PineAgentEvent;
}

beforeEach(() => {
  notifyParentOf.mockReset();
  notifyParentOf.mockResolvedValue(undefined);
  notifyWatchersOf.mockReset();
  notifyWatchersOf.mockResolvedValue(undefined);
});

describe("a sub-session's stopped turn", () => {
  it("reports a turn that ends on its own as finished", () => {
    const { core, internals } = fixture();

    internals.routeAgentEvent(runState("running"));
    internals.routeAgentEvent(runState("idle"));

    expect(notifyParentOf).toHaveBeenCalledExactlyOnceWith(
      core,
      sessionId,
      "finished",
      expect.anything(),
    );
  });

  it("reports the user's Stop as stopped, once", () => {
    const { core, internals } = fixture();

    internals.routeAgentEvent(runState("aborting"));
    internals.routeAgentEvent(runState("idle"));
    internals.routeAgentEvent(runState("idle"));

    expect(notifyParentOf.mock.calls).toEqual([
      [core, sessionId, "stopped", expect.anything()],
      [core, sessionId, "finished", expect.anything()],
    ]);
  });

  it("tells the parent nothing about a stop it made itself", async () => {
    const { core, internals } = fixture();

    await core.stopForSession(sessionId, "parent", () => {
      internals.routeAgentEvent(runState("aborting"));
      internals.routeAgentEvent(runState("idle"));
      return Promise.resolve({ aborted: true });
    });

    expect(notifyParentOf).not.toHaveBeenCalled();
  });

  it("reports another session's stop as an ordinary end of the turn", async () => {
    const { core, internals } = fixture();

    await core.stopForSession(sessionId, "session", () => {
      internals.routeAgentEvent(runState("aborting"));
      return Promise.resolve({ aborted: true });
    });
    internals.routeAgentEvent(runState("idle"));

    expect(notifyParentOf).toHaveBeenCalledExactlyOnceWith(
      core,
      sessionId,
      "finished",
      expect.anything(),
    );
  });

  it("counts a Stop after the parent's stop call returned as the user's", async () => {
    const { core, internals } = fixture();

    await core.stopForSession(sessionId, "parent", () =>
      Promise.resolve({ aborted: false }),
    );
    internals.routeAgentEvent(runState("aborting"));
    internals.routeAgentEvent(runState("idle"));

    expect(notifyParentOf).toHaveBeenCalledExactlyOnceWith(
      core,
      sessionId,
      "stopped",
      expect.anything(),
    );
  });
});

describe("the Orchestrator's reports", () => {
  it("are taken once its conversation has them", () => {
    const { assistant, internals } = fixture();
    const details = { sessionId, projectId: "p", state: "finished" };
    const message = { role: "custom", customType: "pine.session-notice" };
    for (const given of [details, { ...details, reportId: "r1" }])
      internals.routeAgentEvent({
        type: "message-end",
        sessionId,
        messageId: "m",
        message: { ...message, details: given },
      });

    expect(assistant.reportTaken).toHaveBeenCalledExactlyOnceWith("r1");
  });

  it("learn of a turn that was stopped", () => {
    const { assistant, internals } = fixture();
    internals.routeAgentEvent(runState("aborting"));
    internals.routeAgentEvent(runState("idle"));
    internals.routeAgentEvent(runState("running"));
    internals.routeAgentEvent(runState("idle"));

    expect(assistant.turnEnded.mock.calls).toEqual([
      [sessionId, "idle", true],
      [sessionId, "idle", false],
    ]);
  });
});

describe("whose turn the parent hears about", () => {
  function userMessage(text: string) {
    return {
      type: "message-start",
      sessionId,
      messageId: "u",
      message: { role: "user", content: [{ type: "text", text }] },
    } as PineAgentEvent;
  }

  it("says what the user wrote, and who wrote", () => {
    const { internals } = fixture();
    internals.routeAgentEvent(runState("running"));
    internals.routeAgentEvent(userMessage("Shorter, please"));
    internals.routeAgentEvent(runState("idle"));
    expect(notifyParentOf.mock.lastCall?.[3]).toEqual({
      by: "user",
      said: ["Shorter, please"],
      ran: true,
    });
  });

  it("counts a turn as the session's when the user only adds to it", () => {
    const { internals } = fixture();
    internals.routeAgentEvent(runState("running"));
    internals.routeAgentEvent(
      userMessage('[Message from session "Plan" (p)]\n\nLook into it'),
    );
    internals.routeAgentEvent(userMessage("And the tests"));
    internals.routeAgentEvent(runState("idle"));
    expect(notifyParentOf.mock.lastCall?.[3]).toMatchObject({ by: "session" });
    // A background task ends later: still that session's work.
    internals.routeAgentEvent(runState("running"));
    internals.routeAgentEvent(runState("idle"));
    expect(notifyParentOf.mock.lastCall?.[3]).toEqual({
      by: "session",
      said: [],
      ran: true,
    });
  });
});

describe("a running session's live output", () => {
  it("is readable while the turn runs and gone once it ends", () => {
    const { core, internals } = fixture();

    internals.routeAgentEvent(runState("running"));
    internals.routeAgentEvent({
      type: "message-start",
      sessionId,
      messageId: "m",
      message: { role: "assistant" },
    });
    internals.routeAgentEvent({
      type: "message-update",
      sessionId,
      messageId: "m",
      updates: [{ type: "text-start", contentIndex: 0, text: "Half" }],
    });

    expect(core.sessionLiveOutput(sessionId)).toEqual({
      activity: { kind: "writing" },
      messageId: "m",
      text: "Half",
    });
    internals.routeAgentEvent(runState("idle"));
    expect(core.sessionLiveOutput(sessionId)).toBeUndefined();
  });
});

describe("a session the Orchestrator watches", () => {
  const stoppedBy = async (by: "parent" | "session" | "watcher") => {
    const { core, internals } = fixture();
    await core.stopForSession(sessionId, by, () => {
      internals.routeAgentEvent(runState("running"));
      internals.routeAgentEvent(runState("aborting"));
      internals.routeAgentEvent(runState("idle"));
      return Promise.resolve({ aborted: true });
    });
  };

  it("is heard of when its parent stops it", async () => {
    await stoppedBy("parent");
    expect(notifyParentOf).not.toHaveBeenCalled();
    expect(notifyWatchersOf).toHaveBeenCalledOnce();
  });

  it("is not reported for a stop the Orchestrator made itself", async () => {
    await stoppedBy("watcher");
    expect(notifyWatchersOf).not.toHaveBeenCalled();
    // A parent of its own did not ask for it.
    expect(notifyParentOf).toHaveBeenCalledOnce();
  });
});
