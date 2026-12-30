import { describe, expect, it, vi } from "vitest";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { normalizeContext } from "@earendil-works/pi-ai";
import {
  SESSION_SUMMARY_OUTPUT_BUFFER_TOKENS,
  SUBMIT_SESSION_SUMMARY_TOOL_NAME,
  createSessionSummaryCompactionExtension,
  createSubmitSessionSummaryToolDefinition,
  extractSessionSummary,
  requestSessionSummary,
  summarizeWithFallback,
} from "../session-summary";

const usage = { input: 10, output: 5, cacheRead: 100, cacheWrite: 0 };

function assistant(content: unknown[], stopReason = "toolUse") {
  return { role: "assistant", content, stopReason, usage, timestamp: 2 };
}

const history = [
  { role: "user", content: [{ type: "text", text: "hello" }], timestamp: 1 },
  assistant([{ type: "text", text: "hi" }], "stop"),
];

function fakeSession(options: {
  api?: string;
  response?: unknown;
  stream?: ReturnType<typeof vi.fn>;
}) {
  const stream =
    options.stream ??
    vi.fn(() =>
      Promise.resolve({
        result: () =>
          Promise.resolve(
            options.response ??
              assistant([
                {
                  type: "toolCall",
                  id: "1",
                  name: SUBMIT_SESSION_SUMMARY_TOOL_NAME,
                  arguments: { summary: "  ## Goal\nship it  " },
                },
              ]),
          ),
      }),
    );
  const transformContext = vi.fn((messages: unknown[]) =>
    Promise.resolve(messages),
  );
  const convertToLlm = vi.fn((messages: unknown[]) => messages);
  const session = {
    model: { contextWindow: 200_000 },
    agent: {
      state: {
        model: { api: options.api ?? "anthropic-messages", provider: "p" },
        thinkingLevel: "high",
      },
      transformContext,
      convertToLlm,
      getApiKey: () => "key",
      streamFunction: stream,
      sessionId: "session-1",
      transport: "sse",
      thinkingBudgets: { high: 1000 },
      maxRetryDelayMs: 5000,
      onPayload: undefined,
    },
    sessionManager: {
      buildSessionProjection: () => ({ messages: history }),
    },
  };
  return { session: session as unknown as AgentSession, stream, convertToLlm };
}

describe("extractSessionSummary", () => {
  it("reads the submitted summary", () => {
    expect(
      extractSessionSummary({
        content: [
          {
            type: "toolCall",
            id: "1",
            name: SUBMIT_SESSION_SUMMARY_TOOL_NAME,
            arguments: { summary: " done " },
          },
        ],
      } as never),
    ).toBe("done");
  });

  it("falls back to the text reply when the tool was skipped", () => {
    expect(
      extractSessionSummary({
        content: [{ type: "text", text: "  plain summary " }],
      } as never),
    ).toBe("plain summary");
  });

  it("returns nothing for an empty reply", () => {
    expect(extractSessionSummary({ content: [] })).toBeUndefined();
  });
});

describe("submit_session_summary tool", () => {
  it("rejects calls outside a compaction", async () => {
    const tool = createSubmitSessionSummaryToolDefinition();
    expect(tool.name).toBe(SUBMIT_SESSION_SUMMARY_TOOL_NAME);
    await expect(
      (tool.execute as unknown as () => Promise<unknown>)(),
    ).rejects.toThrow(/No summary was requested/);
  });
});

describe("requestSessionSummary", () => {
  it("sends the conversation's own messages with one request appended", async () => {
    const { session, stream, convertToLlm } = fakeSession({});
    const result = await requestSessionSummary(
      session,
      new AbortController().signal,
    );
    expect(result?.summary).toBe("## Goal\nship it");

    // The main request's pipeline over the same projection.
    const main = normalizeContext({
      messages: convertToLlm(history) as never,
    });
    const [, context, options] = stream.mock.calls[0] as [
      unknown,
      { messages: unknown[] },
      Record<string, unknown>,
    ];
    expect(context.messages.slice(0, -1)).toEqual(main.messages);
    expect(context.messages).toHaveLength(main.messages.length + 1);
    const last = context.messages.at(-1) as { role: string };
    expect(last.role).toBe("user");

    // Routing and reasoning match the conversation's own requests.
    expect(options).toMatchObject({
      apiKey: "key",
      sessionId: "session-1",
      transport: "sse",
      reasoning: "high",
      maxRetryDelayMs: 5000,
    });
  });

  it("does not ask a virtual model", async () => {
    const { session, stream } = fakeSession({ api: "pi-virtual" });
    expect(
      await requestSessionSummary(session, new AbortController().signal),
    ).toBeUndefined();
    expect(stream).not.toHaveBeenCalled();
  });

  it("discards a reply that was cut off", async () => {
    const { session } = fakeSession({
      response: assistant([{ type: "text", text: "partial" }], "length"),
    });
    expect(
      await requestSessionSummary(session, new AbortController().signal),
    ).toBeUndefined();
  });
});

describe("session summary compaction extension", () => {
  async function setup(enabled = true, session?: AgentSession) {
    let handler: ((event: unknown) => unknown) | undefined;
    const extension = createSessionSummaryCompactionExtension({
      getSession: () => session ?? fakeSession({}).session,
      isEnabled: () => enabled,
    });
    await extension.factory({
      on: (name: string, fn: (event: unknown) => unknown) => {
        if (name === "session_before_compact") handler = fn;
      },
    } as never);
    return handler!;
  }
  const event = (overrides: Record<string, unknown> = {}) => ({
    reason: "threshold",
    signal: new AbortController().signal,
    preparation: { tokensBefore: 150_000, firstKeptEntryId: "entry-9" },
    ...overrides,
  });

  it("returns the summary with pi's cut point", async () => {
    const result = await (await setup())(event());
    expect(result).toEqual({
      compaction: {
        summary: "## Goal\nship it",
        firstKeptEntryId: "entry-9",
        tokensBefore: 150_000,
        usage,
      },
    });
  });

  it("follows a focus, on every route, at the end of the request only", async () => {
    const plain = fakeSession({});
    await (
      await setup(true, plain.session)
    )(event({ reason: "manual" }));
    const focused = fakeSession({});
    const result = await (
      await setup(false, focused.session)
    )(event({ reason: "manual", customInstructions: "the ryokan prices" }));
    expect(result).toHaveProperty("compaction.summary", "## Goal\nship it");

    const messagesOf = (stream: typeof plain.stream) =>
      (stream.mock.calls[0] as [unknown, { messages: unknown[] }])[1].messages;
    // Everything before the request stays as it was, for the prompt cache.
    expect(messagesOf(focused.stream).slice(0, -1)).toEqual(
      messagesOf(plain.stream).slice(0, -1),
    );
    const request = JSON.stringify(messagesOf(focused.stream).at(-1));
    expect(request).toContain("the ryokan prices");
    expect(JSON.stringify(messagesOf(plain.stream).at(-1))).not.toContain(
      "focus on",
    );
  });

  it("leaves other routes and overflow recovery to pi", async () => {
    expect(await (await setup(false))(event())).toBeUndefined();
    expect(
      await (
        await setup()
      )(event({ reason: "overflow" })),
    ).toBeUndefined();
  });

  it("leaves a context with no room for the reply to pi", async () => {
    const tooLong = 200_000 - SESSION_SUMMARY_OUTPUT_BUFFER_TOKENS + 1;
    expect(
      await (
        await setup()
      )(
        event({
          preparation: { tokensBefore: tooLong, firstKeptEntryId: "e" },
        }),
      ),
    ).toBeUndefined();
  });

  it("falls back to pi when the request fails", async () => {
    const stream = vi.fn(() => Promise.reject(new Error("boom")));
    const { session } = fakeSession({ stream });
    expect(await (await setup(true, session))(event())).toBeUndefined();
  });
});

describe("summarizeWithFallback", () => {
  const chosen = { provider: "p", id: "chosen" };
  const other = { provider: "p", id: "other" };

  function setUp(run: (model: typeof chosen) => Promise<unknown>) {
    const models: string[] = [];
    const inner = {
      _runDefaultCompaction: (_preparation: unknown, model: typeof chosen) => {
        models.push(model.id);
        return run(model);
      },
    };
    return { inner, models, session: inner as unknown as AgentSession };
  }
  const summarize = (inner: object, signal = new AbortController().signal) =>
    (
      inner as {
        _runDefaultCompaction(...args: unknown[]): Promise<unknown>;
      }
    )._runDefaultCompaction({}, chosen, "focus", signal, "manual");

  it("asks the other model once the conversation's own one fails", async () => {
    const { inner, models, session } = setUp((model) =>
      model === chosen ? Promise.reject(new Error("down")) : Promise.resolve(1),
    );
    summarizeWithFallback(session, () => Promise.resolve(other as never));
    await expect(summarize(inner)).resolves.toBe(1);
    expect(models).toEqual(["chosen", "other"]);
  });

  it("says what went wrong first when neither can", async () => {
    const { inner, session } = setUp((model) =>
      Promise.reject(new Error(`${model.id} is down`)),
    );
    summarizeWithFallback(session, () => Promise.resolve(other as never));
    await expect(summarize(inner)).rejects.toThrow("chosen is down");
  });

  it("does not try again after a cancel, or with the same model", async () => {
    const { inner, models, session } = setUp(() =>
      Promise.reject(new Error("down")),
    );
    summarizeWithFallback(session, () => Promise.resolve(other as never));
    await expect(summarize(inner, AbortSignal.abort())).rejects.toThrow();
    expect(models).toEqual(["chosen"]);

    const same = setUp(() => Promise.reject(new Error("down")));
    summarizeWithFallback(same.session, () => Promise.resolve(chosen as never));
    await expect(summarize(same.inner)).rejects.toThrow("down");
    expect(same.models).toEqual(["chosen"]);
  });

  it("finds the method it wraps in the installed pi", async () => {
    const { AgentSession: Session } =
      await import("@earendil-works/pi-coding-agent");
    expect(Session.prototype).toHaveProperty("_runDefaultCompaction");
  });
});
