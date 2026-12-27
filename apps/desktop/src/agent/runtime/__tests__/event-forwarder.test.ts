// @vitest-environment node
import type {
  AgentSession,
  AgentSessionEvent,
} from "@earendil-works/pi-coding-agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PineAgentEvent } from "../../../shared/agent";
import { PineAgentEventForwarder } from "../event-forwarder";
import type { LiveAgentSession } from "../session-state";

const SESSION_ID = "session-1";

function createForwarder() {
  const emitted: PineAgentEvent[] = [];
  const session = {
    sessionId: SESSION_ID,
    sessionManager: { getBranch: () => [] },
  } as unknown as AgentSession;
  const live = { session } as unknown as LiveAgentSession;
  const emitContextUsage = vi.fn();
  const forwarder = new PineAgentEventForwarder({
    emit: (event) => {
      emitted.push(event);
    },
    getLiveSession: () => live,
    getSession: () => live,
    emitSteeringQueue: vi.fn(),
    recordApprovalDecision: vi.fn(),
    generateInitialTitle: vi.fn(() => Promise.resolve()),
    emitContextUsage,
  });
  return {
    emitted,
    emitContextUsage,
    forwarder,
    session,
    forward: (event: unknown) => {
      forwarder.forward(session, event as AgentSessionEvent);
    },
    /** Emitted event types, with the output text of each tool update. */
    trace: () =>
      emitted.map((event) =>
        event.type === "tool-update" ? `update:${outputOf(event)}` : event.type,
      ),
  };
}

function outputOf(event: PineAgentEvent): string | undefined {
  if (event.type !== "tool-update") return undefined;
  const payload = event.payload as { content?: { text?: string }[] } | null;
  return payload?.content?.[0]?.text;
}

function update(text: string, toolCallId = "call-1") {
  return {
    type: "tool_execution_update",
    toolCallId,
    toolName: "bash",
    args: { command: "build" },
    partialResult: { content: [{ type: "text", text }] },
  };
}

function end(text: string, toolCallId = "call-1") {
  return {
    type: "tool_execution_end",
    toolCallId,
    toolName: "bash",
    result: { content: [{ type: "text", text }] },
    isError: false,
  };
}

describe("PineAgentEventForwarder session summary", () => {
  it("goes out once a user message is saved, before any reply", async () => {
    const entries: unknown[] = [];
    const session = {
      sessionId: SESSION_ID,
      sessionManager: {
        getHeader: () => ({ timestamp: "2026-01-01T00:00:00.000Z" }),
        getEntries: () => entries,
        getBranch: () => entries,
      },
    } as unknown as AgentSession;
    const { emitted, forwarder } = createForwarder();
    const message = { role: "user", content: "Hello", timestamp: 1 };

    forwarder.forward(session, {
      type: "message_end",
      message,
    } as AgentSessionEvent);
    // Pi saves the message right after its listeners ran.
    entries.push({
      type: "message",
      id: "entry-1",
      timestamp: "2026-01-01T00:00:01.000Z",
      message,
    });
    expect(emitted.map((event) => event.type)).toEqual(["message-end"]);

    await Promise.resolve();
    expect(emitted.at(-1)).toMatchObject({
      type: "session-updated",
      summary: { id: SESSION_ID, messageCount: 1 },
    });
  });
});

describe("PineAgentEventForwarder tool output", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends the first update at once and the newest of a burst 100 ms later", () => {
    const { forward, trace } = createForwarder();

    forward(update("a"));
    expect(trace()).toEqual(["update:a"]);

    vi.advanceTimersByTime(20);
    forward(update("ab"));
    vi.advanceTimersByTime(20);
    forward(update("abc"));
    expect(trace()).toEqual(["update:a"]);

    vi.advanceTimersByTime(59);
    expect(trace()).toEqual(["update:a"]);
    vi.advanceTimersByTime(1);
    expect(trace()).toEqual(["update:a", "update:abc"]);

    // Updates spaced by the interval are not held back.
    vi.advanceTimersByTime(100);
    forward(update("abcd"));
    expect(trace()).toEqual(["update:a", "update:abc", "update:abcd"]);
  });

  it("flushes a pending update before tool-end and sends nothing after", () => {
    const { forward, trace } = createForwarder();

    forward(update("a"));
    vi.advanceTimersByTime(10);
    forward(update("ab"));
    forward(end("ab done"));
    vi.advanceTimersByTime(1_000);

    expect(trace()).toEqual(["update:a", "update:ab", "tool-end"]);
  });

  it("flushes a pending update before any later event of the session", () => {
    const { forward, trace } = createForwarder();

    forward(update("a"));
    vi.advanceTimersByTime(10);
    forward(update("ab"));
    forward({ type: "auto_retry_end", success: false, attempt: 2 });
    vi.advanceTimersByTime(1_000);

    expect(trace()).toEqual([
      "update:a",
      "update:ab",
      "run-retry",
      "session-error",
    ]);
  });

  it("marks the error after exhausted retries as retryable", () => {
    const { emitted, forward, session } = createForwarder();
    const failed = {
      type: "message",
      id: "a1",
      message: { role: "assistant", stopReason: "error" },
    };
    vi.spyOn(session.sessionManager, "getBranch").mockReturnValue([
      failed,
    ] as never);

    forward({
      type: "auto_retry_end",
      success: false,
      attempt: 3,
      finalError: "Overloaded",
    });

    expect(emitted).toEqual([
      expect.objectContaining({ type: "run-retry", retry: null }),
      expect.objectContaining({ type: "session-error", retryable: true }),
    ]);
  });

  it("tells which retry the run is on, and reports no error for a stop", () => {
    const { emitted, forward } = createForwarder();
    forward({
      type: "auto_retry_start",
      attempt: 1,
      maxAttempts: 3,
      delayMs: 2_000,
      errorMessage: "Connection error.",
    });
    forward({
      type: "auto_retry_end",
      success: false,
      attempt: 1,
      finalError: "Retry cancelled",
    });
    expect(emitted).toEqual([
      expect.objectContaining({
        type: "run-retry",
        retry: { attempt: 1, maxAttempts: 3 },
      }),
      expect.objectContaining({ type: "run-retry", retry: null }),
    ]);
  });

  it("coalesces each tool call on its own", () => {
    const { forward, trace } = createForwarder();

    forward(update("a", "call-1"));
    forward(update("x", "call-2"));
    vi.advanceTimersByTime(10);
    forward(update("ab", "call-1"));
    forward(end("x done", "call-2"));
    vi.advanceTimersByTime(1_000);

    expect(trace()).toEqual([
      "update:a",
      "update:x",
      // tool-end flushes every pending update of the session first.
      "update:ab",
      "tool-end",
    ]);
  });

  it("skips a snapshot identical to the last one sent", () => {
    const { forward, trace } = createForwarder();

    forward(update("a"));
    vi.advanceTimersByTime(100);
    forward(update("a"));
    vi.advanceTimersByTime(100);
    forward(update("ab"));

    expect(trace()).toEqual(["update:a", "update:ab"]);
  });

  it("drops pending output when the session is cleared", () => {
    const { forward, forwarder, trace } = createForwarder();

    forward(update("a"));
    vi.advanceTimersByTime(10);
    forward(update("ab"));
    forwarder.clearSession(SESSION_ID);
    vi.advanceTimersByTime(1_000);

    expect(trace()).toEqual(["update:a"]);
  });

  it("flushes pending output on dispose and stops its timer", () => {
    const { forward, forwarder, trace } = createForwarder();

    forward(update("a"));
    vi.advanceTimersByTime(10);
    forward(update("ab"));
    forwarder.dispose();
    expect(trace()).toEqual(["update:a", "update:ab"]);

    vi.advanceTimersByTime(1_000);
    expect(trace()).toEqual(["update:a", "update:ab"]);
  });

  it("does not repeat a truncated tail in the update details", () => {
    const { forward, emitted } = createForwarder();

    forward({
      ...update("tail"),
      partialResult: {
        content: [{ type: "text", text: "tail" }],
        details: {
          truncation: { content: "tail", truncated: true, totalLines: 9 },
          fullOutputPath: "/tmp/out.log",
        },
      },
    });

    expect(emitted).toEqual([
      expect.objectContaining({
        type: "tool-update",
        payload: {
          content: [{ type: "text", text: "tail" }],
          details: {
            truncation: { truncated: true, totalLines: 9 },
            fullOutputPath: "/tmp/out.log",
          },
        },
      }),
    ]);
  });

  it("keeps the truncated tail in the final tool result", () => {
    const { forward, emitted } = createForwarder();
    const result = {
      content: [{ type: "text", text: "tail" }],
      details: { truncation: { content: "tail", truncated: true } },
    };

    forward({ ...end("tail"), result });

    expect(emitted).toEqual([
      expect.objectContaining({ type: "tool-end", payload: result }),
    ]);
  });
});

describe("PineAgentEventForwarder tool result messages", () => {
  it("does not send message events for a tool result but still tracks it", async () => {
    const { forward, forwarder, emitted, emitContextUsage } = createForwarder();
    const toolResult = {
      role: "toolResult",
      toolCallId: "call-1",
      toolName: "bash",
      content: [{ type: "text", text: "done" }],
      isError: false,
      timestamp: 2,
    };

    forward({ type: "message_start", message: toolResult });
    forward({ type: "message_end", message: toolResult });

    expect(emitted).toEqual([]);
    await Promise.resolve();
    expect(emitContextUsage).toHaveBeenCalledTimes(1);
    // The runtime can still map an id back to the message.
    const ids = [
      ...((
        forwarder as unknown as {
          streamedMessages: Map<string, Map<string, unknown>>;
        }
      ).streamedMessages
        .get(SESSION_ID)
        ?.keys() ?? []),
    ];
    expect(ids).toHaveLength(1);
    expect(forwarder.streamedMessage(SESSION_ID, ids[0] ?? "")).toBe(
      toolResult,
    );
  });
});

describe("PineAgentEventForwarder context usage", () => {
  it("counts a reply's cost once Pi has saved it", async () => {
    const { forward, emitContextUsage } = createForwarder();
    const saved: { cost: number }[] = [];
    const reported: number[] = [];
    emitContextUsage.mockImplementation(() => {
      reported.push(saved.reduce((total, { cost }) => total + cost, 0));
    });
    // Pi announces the message, then saves it in the same step.
    const finish = (cost: number) => {
      forward({ type: "message_end", message: { role: "assistant" } });
      saved.push({ cost });
    };

    finish(1);
    await Promise.resolve();
    finish(2);
    await Promise.resolve();

    expect(reported).toEqual([1, 3]);
  });
});

describe("PineAgentEventForwarder response speed", () => {
  it("keeps each response's speed with its message", () => {
    const now = vi.spyOn(performance, "now");
    const { forward, forwarder } = createForwarder();
    const respond = (durationMs: number, stopReason = "stop") => {
      const message = {
        role: "assistant",
        content: [{ type: "text", text: "word".repeat(100) }],
        usage: { output: 100 },
        stopReason,
      };
      const delta = (at: number) => {
        now.mockReturnValue(at);
        forward({
          type: "message_update",
          message,
          assistantMessageEvent: {
            type: "text_delta",
            contentIndex: 0,
            delta: "word",
            partial: message,
          },
        });
      };
      forward({ type: "message_start", message: { ...message } });
      delta(4_000);
      delta(4_000 + durationMs);
      now.mockReturnValue(60_000);
      forward({ type: "message_end", message });
      return message;
    };
    try {
      const first = respond(1_000);
      const second = respond(2_000);
      const stopped = respond(1_000, "aborted");

      expect(forwarder.responseSpeed(first)).toBe(100);
      expect(forwarder.responseSpeed(second)).toBe(50);
      expect(forwarder.responseSpeed(stopped)).toBeNull();
    } finally {
      now.mockRestore();
      forwarder.dispose();
    }
  });
});

describe("PineAgentEventForwarder session summaries", () => {
  function createSummaryForwarder() {
    const emitted: PineAgentEvent[] = [];
    const entries: { type: string; message?: unknown; timestamp: string }[] =
      [];
    const session = {
      sessionId: SESSION_ID,
      sessionName: undefined as string | undefined,
      model: undefined,
      sessionManager: {
        getHeader: () => ({ timestamp: "2026-01-01T00:00:00.000Z" }),
        getEntries: () => entries,
        // A linear session: the branch is every entry.
        getBranch: () => entries,
      },
    };
    const live = { session } as unknown as LiveAgentSession;
    const forwarder = new PineAgentEventForwarder({
      emit: (event) => {
        emitted.push(event);
      },
      getLiveSession: () => live,
      getSession: () => live,
      emitSteeringQueue: vi.fn(),
      recordApprovalDecision: vi.fn(),
      generateInitialTitle: vi.fn(() => Promise.resolve()),
      emitContextUsage: vi.fn(),
    });
    const forward = (type: string) => {
      forwarder.forward(
        session as unknown as AgentSession,
        { type } as unknown as AgentSessionEvent,
      );
    };
    const summaries = () =>
      emitted.flatMap((event) =>
        event.type === "session-updated" ? [event.summary] : [],
      );
    return { entries, forward, forwarder, session, summaries };
  }

  it("sends the first summary and skips equal ones", () => {
    const { entries, forward, summaries } = createSummaryForwarder();
    entries.push({ type: "custom", timestamp: "2026-01-01T00:00:01.000Z" });
    forward("entry_appended");
    entries.push({ type: "custom", timestamp: "2026-01-01T00:00:02.000Z" });
    forward("entry_appended");
    forward("session_info_changed");

    expect(summaries()).toHaveLength(1);
    expect(summaries()[0]).toMatchObject({ id: SESSION_ID, messageCount: 0 });
  });

  it("sends a summary whose content changed", () => {
    const { entries, forward, session, summaries } = createSummaryForwarder();
    forward("entry_appended");
    entries.push({
      type: "message",
      message: { role: "user", content: "hi", timestamp: Date.UTC(2026, 0, 2) },
      timestamp: "2026-01-02T00:00:00.000Z",
    });
    forward("entry_appended");
    session.sessionName = "Renamed";
    forward("session_info_changed");

    expect(summaries()).toEqual([
      expect.objectContaining({ messageCount: 0 }),
      expect.objectContaining({
        messageCount: 1,
        updatedAt: "2026-01-02T00:00:00.000Z",
      }),
      expect.objectContaining({ messageCount: 1, name: "Renamed" }),
    ]);
  });

  it("always sends the summary when the run settles", () => {
    const { forward, summaries } = createSummaryForwarder();
    forward("entry_appended");
    forward("agent_settled");

    expect(summaries()).toHaveLength(2);
    expect(summaries()[1]).toEqual(summaries()[0]);
  });

  it("sends the first summary again after the session is cleared", () => {
    const { forward, forwarder, summaries } = createSummaryForwarder();
    forward("entry_appended");
    forwarder.clearSession(SESSION_ID);
    forward("entry_appended");

    expect(summaries()).toHaveLength(2);
  });
});

describe("PineAgentEventForwarder stopped tool calls", () => {
  function createStopForwarder() {
    const emitted: PineAgentEvent[] = [];
    const abort = new AbortController();
    const session = {
      sessionId: SESSION_ID,
      agent: {
        get signal() {
          return abort.signal;
        },
      },
    } as unknown as AgentSession;
    const live = { session } as unknown as LiveAgentSession;
    const recordStoppedToolCall = vi.fn();
    const forwarder = new PineAgentEventForwarder({
      emit: (event) => {
        emitted.push(event);
      },
      getLiveSession: () => live,
      getSession: () => live,
      emitSteeringQueue: vi.fn(),
      recordApprovalDecision: vi.fn(),
      recordStoppedToolCall,
      generateInitialTitle: vi.fn(() => Promise.resolve()),
      emitContextUsage: vi.fn(),
    });
    const finish = (toolCallId: string, isError: boolean) => {
      forwarder.forward(session, {
        type: "tool_execution_end",
        toolCallId,
        toolName: "bash",
        result: { content: [{ type: "text", text: "done" }] },
        isError,
      } as unknown as AgentSessionEvent);
    };
    const toolEnds = () =>
      emitted.flatMap((event) =>
        event.type === "tool-end"
          ? [{ id: event.toolCallId, stopped: event.stopped }]
          : [],
      );
    return { abort, finish, live, recordStoppedToolCall, toolEnds };
  }

  it("marks and records a call that fails after the stop", () => {
    const { abort, finish, live, recordStoppedToolCall, toolEnds } =
      createStopForwarder();

    finish("call-before", true);
    abort.abort();
    // Parallel calls each end on their own once the stop reaches them.
    finish("call-a", true);
    finish("call-b", true);

    expect(toolEnds()).toEqual([
      { id: "call-before", stopped: undefined },
      { id: "call-a", stopped: true },
      { id: "call-b", stopped: true },
    ]);
    expect(recordStoppedToolCall.mock.calls).toEqual([
      [live, "call-a"],
      [live, "call-b"],
    ]);
  });

  it("keeps a call that still succeeded after the stop complete", () => {
    const { abort, finish, recordStoppedToolCall, toolEnds } =
      createStopForwarder();

    abort.abort();
    finish("call-a", false);

    expect(toolEnds()).toEqual([{ id: "call-a", stopped: undefined }]);
    expect(recordStoppedToolCall).not.toHaveBeenCalled();
  });
});
