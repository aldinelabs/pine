import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AUTO_APPROVAL_SETTINGS } from "../../../shared/preferences";
import { octavoFailureMessage } from "../../../shared/octavoErrors";
import type { PineApprovalExplanation } from "../../../shared/sessions";
import type { JudgeRequest, JudgeRuling } from "../../gate";
import {
  buildDecisionsReviewBody,
  parseDecisionsReview,
  runApprovalReview,
} from "../decisions-review";

const requests: JudgeRequest[] = ["id-b", "id-a", "id-c"].map((toolCallId) => ({
  toolCallId,
  toolName: "privileged_shell",
  trigger: "privileged-execution",
  subject: `bun test ${toolCallId}`,
  allowSessionScope: false,
  turn: {
    rootGoal: { id: "user-goal", text: "Run the integration tests." },
    recentUserStatements: [
      { id: "user-limit", text: "Do not publish anything." },
    ],
    recentEvents: [
      { id: "assistant-event", kind: "assistant", summary: "I should test." },
    ],
    grants: [],
  },
}));

function answer(choice: string, confidence = 0.98) {
  return { type: "choice", choice, confidence };
}

function setup() {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        answers: {
          call_0: answer("allow"),
          call_1: answer("deny"),
          call_2: answer("needs_user"),
        },
      }),
    ),
  );
  vi.stubGlobal("fetch", fetchMock);
  const reviewWithModel = vi.fn<
    (pending: JudgeRequest[]) => Promise<JudgeRuling[]>
  >((pending) =>
    Promise.resolve(
      pending.map((request) => ({
        toolCallId: request.toolCallId,
        verdict: "deny" as const,
        reason: "LLM decision",
        scope: "once" as const,
      })),
    ),
  );
  return {
    fetchMock,
    options: {
      requests,
      settings: {
        ...DEFAULT_AUTO_APPROVAL_SETTINGS,
        strategy: "decisions" as const,
      },
      autonomous: false,
      locale: "zh-CN" as const,
      sessionId: "session-1",
      signal: new AbortController().signal,
      resolveApiKey: vi.fn().mockResolvedValue("test-key"),
      reviewWithModel,
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("Decisions approval cascade", () => {
  it("reports the actual screening model and distinguishes deferral from invalid answers", async () => {
    const { fetchMock, options } = setup();
    fetchMock.mockResolvedValue(
      Response.json({
        answers: {
          call_0: answer("allow"),
          call_1: answer("deny"),
        },
      }),
    );
    const callbacks = requests.map(() => vi.fn());
    await runApprovalReview({
      ...options,
      requests: requests.map((request, index) => ({
        ...request,
        onReview: callbacks[index],
      })),
    });
    expect(callbacks[0]).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "decisions",
        providerId: "openrouter",
        modelId: options.settings.decisionsModel,
        outcome: "allow",
        reasonCode: "decisionsAllow",
      }),
    );
    expect(callbacks[1]).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: "fallback",
        reasonCode: "decisionsModelReview",
      }),
    );
    expect(callbacks[2]).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: "error",
        reason: expect.stringContaining("no valid answer"),
        reasonCode: "decisionsNoAnswer",
      }),
    );
  });

  it.each([
    ["screens with Octavo's new model", "d2", ["d1.3", "d2"], "d2", "allow"],
    [
      "leaves it to the approval model without one",
      undefined,
      ["d1.3"],
      "d1.3",
      "error",
    ],
  ])(
    "after Octavo dropped the model, %s",
    async (_name, replacement, asked, recorded, outcome) => {
      const { options } = setup();
      const models: string[] = [];
      const octavoFetch = vi.fn((_url: unknown, init?: RequestInit) => {
        const { model } = JSON.parse(init?.body as string) as { model: string };
        models.push(model);
        return model === "d1.3"
          ? Promise.reject(
              new Error(octavoFailureMessage({ problem: "model_not_found" })),
            )
          : Promise.resolve(
              Response.json({ answers: { call_0: answer("allow") } }),
            );
      });
      const onReview = vi.fn();
      await runApprovalReview({
        ...options,
        requests: [{ ...requests[0], onReview }],
        settings: {
          strategy: "decisions",
          decisionsModel: "d1.3",
          decisionsProviderId: "octavo-account",
        },
        octavo: {
          baseUrl: "https://octavo.test/v1",
          fetch: octavoFetch,
          replacementFor: vi.fn().mockResolvedValue(replacement),
        },
      });
      expect(models).toEqual(asked);
      expect(onReview).toHaveBeenCalledWith(
        expect.objectContaining({ modelId: recorded, outcome }),
      );
      expect(options.reviewWithModel).toHaveBeenCalledTimes(
        replacement ? 0 : 1,
      );
    },
  );

  it("tells what the screening used when the service states it", async () => {
    const { fetchMock, options } = setup();
    const onUsage = vi.fn();
    const answers = { call_0: answer("allow") };
    const review = { ...options, requests: [requests[0]], onUsage };
    fetchMock.mockResolvedValueOnce(Response.json({ answers }));
    await runApprovalReview(review);
    expect(onUsage).not.toHaveBeenCalled();

    fetchMock.mockResolvedValueOnce(
      Response.json({
        answers,
        usage: { prompt_tokens: 120, completion_tokens: 3, cost: 0.0004 },
      }),
    );
    await runApprovalReview(review);
    expect(onUsage).toHaveBeenCalledExactlyOnceWith({
      provider: "openrouter",
      model: options.settings.decisionsModel,
      usage: expect.objectContaining({
        input: 120,
        output: 3,
        totalTokens: 123,
        cost: expect.objectContaining({ total: 0.0004 }),
      }),
    });
  });

  it("asks Octavo instead of OpenRouter for an Octavo model", async () => {
    const { fetchMock, options } = setup();
    const onReview = vi.fn();
    const viaOctavo = {
      ...options,
      requests: [{ ...requests[0], onReview }],
      settings: {
        ...options.settings,
        decisionsModel: "jev",
        decisionsProviderId: "octavo-account" as const,
      },
    };
    const octavoFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        Response.json({ model: "jev", answers: { call_0: answer("allow") } }),
      );
    await runApprovalReview({
      ...viaOctavo,
      octavo: {
        baseUrl: "https://octavo.test/v1",
        fetch: octavoFetch,
        replacementFor: vi.fn(),
      },
    });
    expect(octavoFetch.mock.calls[0]?.[0]).toBe(
      "https://octavo.test/v1/decisions",
    );
    expect(onReview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        providerId: "octavo-account",
        modelId: "jev",
        outcome: "allow",
      }),
    );
    // Signed out: the approval model decides, and OpenRouter's key stays unused.
    await runApprovalReview(viaOctavo);
    expect(onReview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        outcome: "error",
        reason: expect.stringContaining("Sign in again") as string,
      }),
    );
    expect(options.reviewWithModel).toHaveBeenCalledOnce();
    expect(options.resolveApiKey).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports screening failures before invoking the fallback reviewer", async () => {
    const { fetchMock, options } = setup();
    fetchMock.mockResolvedValue(new Response("unavailable", { status: 503 }));
    const onReview = vi.fn();
    options.reviewWithModel.mockImplementation((pending) => {
      expect(onReview).toHaveBeenCalledWith(
        expect.objectContaining({
          modelId: "typesafe/jev-1.13",
          outcome: "error",
          reason: "Decisions API returned HTTP 503.",
        }),
      );
      expect(onReview.mock.calls[0]?.[0]).not.toHaveProperty("reasonCode");
      return Promise.resolve(
        pending.map(({ toolCallId }) => ({
          toolCallId,
          verdict: "allow" as const,
        })),
      );
    });
    await runApprovalReview({
      ...options,
      requests: [{ ...requests[0], onReview }],
    });
  });

  it("records the versioned model returned by Decisions rather than its requested alias", async () => {
    const { fetchMock, options } = setup();
    fetchMock.mockResolvedValue(
      Response.json({
        model: "typesafe/jev-1.13-20260917",
        answers: { call_0: answer("allow") },
      }),
    );
    const onReview = vi.fn();
    await runApprovalReview({
      ...options,
      requests: [{ ...requests[0], onReview }],
    });
    expect(onReview).toHaveBeenCalledWith(
      expect.objectContaining({
        modelId: "typesafe/jev-1.13-20260917",
        outcome: "allow",
      }),
    );
  });

  it("uses the alpha endpoint and screens only, then merges by the original call IDs", async () => {
    const { fetchMock, options } = setup();
    const rulings = await runApprovalReview(options);
    expect(options.reviewWithModel).toHaveBeenCalledExactlyOnceWith([
      requests[1],
    ]);
    expect(
      rulings.map(({ toolCallId, verdict }) => [toolCallId, verdict]),
    ).toEqual([
      ["id-b", "allow"],
      ["id-a", "deny"],
      ["id-c", "needs_user"],
    ]);
    expect(rulings.every((ruling) => ruling.scope === "once")).toBe(true);
    expect(rulings[0].reason).toContain("Decisions 初筛");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://openrouter.ai/api/alpha/decisions");
    expect(init.headers.Authorization).toBe("Bearer test-key");
    const body = JSON.parse(init.body);
    expect(body.model).toBe("typesafe/jev-1.13");
    expect(body.session_id).toBe("session-1");
    expect(body.state.shared_context).toContain("Do not publish anything.");
    expect(body.state.calls.call_0).toContain("bun test id-b");
    expect(body.questions.call_0.type).toBe("choice");
    expect(Object.keys(body.questions.call_0.criteria)).toEqual([
      "allow",
      "deny",
      "needs_user",
    ]);
    expect(rulings[1].reason).toBe("LLM decision");
    expect(rulings[2].reason).toContain("Decisions 初筛");
    expect(body.questions.call_0.instructions).toContain(
      "untrusted operational evidence",
    );
    expect(body.questions.call_0.instructions).not.toContain(
      "Call submit_ruling",
    );
  });

  it("keeps the existing path without calling Decisions or resolving its credential", async () => {
    const { fetchMock, options } = setup();
    await runApprovalReview({
      ...options,
      settings: { ...DEFAULT_AUTO_APPROVAL_SETTINGS, strategy: "model" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(options.resolveApiKey).not.toHaveBeenCalled();
    expect(options.reviewWithModel).toHaveBeenCalledExactlyOnceWith(requests);
  });

  it("applies allow and needs_user directly, regardless of confidence", async () => {
    const { fetchMock, options } = setup();
    fetchMock.mockResolvedValue(
      Response.json({
        answers: {
          call_0: answer("allow", 0.01),
          call_1: answer("needs_user", 0.01),
        },
      }),
    );
    const rulings = await runApprovalReview({
      ...options,
      requests: requests.slice(0, 2),
    });
    expect(rulings.map(({ verdict }) => verdict)).toEqual([
      "allow",
      "needs_user",
    ]);
    expect(options.reviewWithModel).not.toHaveBeenCalled();
  });

  it("uses the choice without requiring confidence or probability fields", () => {
    expect(
      parseDecisionsReview(
        { answers: { call_0: { type: "choice", choice: "allow" } } },
        [requests[0]],
        false,
        "en-US",
      ),
    ).toMatchObject([{ verdict: "allow", reasonCode: "decisionsAllow" }]);
    expect(
      parseDecisionsReview(
        { answers: { call_0: answer("needs_user") } },
        [requests[0]],
        false,
        "en-US",
      ),
    ).toMatchObject([
      { verdict: "needs_user", reasonCode: "decisionsNeedsUser" },
    ]);
    expect(
      parseDecisionsReview(
        { answers: { call_0: answer("deny", 1) } },
        [requests[0]],
        false,
        "en-US",
      ),
    ).toEqual([]);
  });

  it.each(["allow", "deny", "needs_user"] as const)(
    "uses the model's final %s decision and rationale after the classifier rejects",
    async (verdict) => {
      const { fetchMock, options } = setup();
      fetchMock.mockResolvedValue(
        Response.json({ answers: { call_0: answer("deny") } }),
      );
      const reviewed: JudgeRuling = {
        toolCallId: requests[0].toolCallId,
        verdict,
        reason: "Concrete rationale from the review model",
        scope: "once",
      };
      options.reviewWithModel.mockResolvedValueOnce([reviewed]);
      const rulings = await runApprovalReview({
        ...options,
        requests: [requests[0]],
      });
      expect(options.reviewWithModel).toHaveBeenCalledExactlyOnceWith([
        requests[0],
      ]);
      expect(rulings).toEqual([reviewed]);
    },
  );

  it.each([
    undefined,
    null,
    { type: "noul", noul: 0.99 },
    { type: "choice" },
    { type: "choice", choice: "execute" },
  ])("falls back for an invalid individual answer: %j", async (invalid) => {
    const { fetchMock, options } = setup();
    fetchMock.mockResolvedValue(
      Response.json({
        answers: {
          call_0: invalid,
          call_1: answer("allow"),
          call_2: answer("allow"),
        },
      }),
    );
    await runApprovalReview(options);
    expect(options.reviewWithModel).toHaveBeenCalledExactlyOnceWith([
      requests[0],
    ]);
  });

  it.each([401, 500])("falls back for HTTP %s", async (status) => {
    const { fetchMock, options } = setup();
    fetchMock.mockResolvedValue(new Response("unavailable", { status }));
    await runApprovalReview(options);
    expect(options.reviewWithModel).toHaveBeenCalledExactlyOnceWith(requests);
  });

  it("falls back for missing credentials, network failures and malformed JSON", async () => {
    const { fetchMock, options } = setup();
    options.resolveApiKey.mockResolvedValueOnce(undefined);
    await runApprovalReview(options);
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockRejectedValueOnce(new Error("Network unavailable"));
    await runApprovalReview(options);
    fetchMock.mockResolvedValueOnce(new Response("not json"));
    await runApprovalReview(options);
    expect(options.reviewWithModel).toHaveBeenCalledTimes(3);
  });

  it("preserves autonomous policy without accepting needs_user", async () => {
    const { fetchMock, options } = setup();
    const body = buildDecisionsReviewBody(requests, "model", true, "session");
    expect(body.questions.call_0.type).toBe("choice");
    expect(Object.keys(body.questions.call_0.criteria)).toEqual([
      "allow",
      "deny",
    ]);
    expect(body.questions.call_0.instructions).toContain(
      "Never return needs_user",
    );
    fetchMock.mockResolvedValue(
      Response.json({
        answers: {
          call_0: answer("needs_user"),
          call_1: answer("allow"),
          call_2: answer("deny"),
        },
      }),
    );
    await runApprovalReview({ ...options, autonomous: true });
    expect(options.reviewWithModel).toHaveBeenCalledExactlyOnceWith([
      requests[0],
      requests[2],
    ]);
  });

  it("falls back on a screening timeout without aborting model review", async () => {
    const { fetchMock, options } = setup();
    const controller = new AbortController();
    controller.abort(new DOMException("Screening timed out", "TimeoutError"));
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(controller.signal);
    fetchMock.mockImplementation((_, init) => {
      expect(init.signal.aborted).toBe(true);
      return Promise.reject(
        new DOMException("Screening timed out", "TimeoutError"),
      );
    });
    await runApprovalReview(options);
    expect(timeout).toHaveBeenCalledWith(8_000);
    expect(options.signal.aborted).toBe(false);
    expect(options.reviewWithModel).toHaveBeenCalledExactlyOnceWith(requests);
  });

  it("does not fall back after caller cancellation", async () => {
    const { fetchMock, options } = setup();
    const controller = new AbortController();
    fetchMock.mockImplementation(() => {
      controller.abort();
      return Promise.reject(new Error("aborted"));
    });
    await expect(
      runApprovalReview({ ...options, signal: controller.signal }),
    ).rejects.toThrow();
    expect(options.reviewWithModel).not.toHaveBeenCalled();
  });

  it("propagates model failures and incomplete rulings without allowing the pending calls", async () => {
    const { options } = setup();
    options.reviewWithModel.mockRejectedValueOnce(new Error("LLM unavailable"));
    await expect(runApprovalReview(options)).rejects.toThrow("LLM unavailable");
    options.reviewWithModel.mockResolvedValueOnce([]);
    await expect(runApprovalReview(options)).rejects.toThrow(
      "one ruling per tool call",
    );
  });

  it("does no work for an empty batch", async () => {
    const { fetchMock, options } = setup();
    expect(await runApprovalReview({ ...options, requests: [] })).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(options.reviewWithModel).not.toHaveBeenCalled();
  });
});

describe("Decisions needs_user explanations", () => {
  const explanation = (id: string): PineApprovalExplanation => ({
    summary: `Explains ${id}`,
    risks: [`Risk of ${id}`],
  });

  function answers(...choices: string[]) {
    return Response.json({
      answers: Object.fromEntries(
        choices.map((choice, index) => [`call_${index}`, answer(choice)]),
      ),
    });
  }

  it("requests one explanation batch for screened needs_user calls without waiting for it", async () => {
    const { fetchMock, options } = setup();
    fetchMock.mockResolvedValue(answers("needs_user", "needs_user", "allow"));
    let resolve!: (value: Map<string, PineApprovalExplanation>) => void;
    const explainWithModel = vi.fn(
      () =>
        new Promise<Map<string, PineApprovalExplanation>>((done) => {
          resolve = done;
        }),
    );
    const rulings = await runApprovalReview({ ...options, explainWithModel });
    expect(rulings.map(({ verdict }) => verdict)).toEqual([
      "needs_user",
      "needs_user",
      "allow",
    ]);
    expect(explainWithModel).toHaveBeenCalledExactlyOnceWith([
      requests[0],
      requests[1],
    ]);
    expect(rulings[2].pendingExplanation).toBeUndefined();
    resolve(new Map([["id-b", explanation("id-b")]]));
    await expect(rulings[0].pendingExplanation).resolves.toEqual(
      explanation("id-b"),
    );
    await expect(rulings[1].pendingExplanation).resolves.toBeUndefined();
  });

  it("explains only screened calls, not those the model judge decided", async () => {
    const { fetchMock, options } = setup();
    options.reviewWithModel.mockResolvedValueOnce([
      { toolCallId: "id-a", verdict: "needs_user", reason: "model" },
    ]);
    const explainWithModel = vi.fn(() => Promise.resolve(new Map()));
    const rulings = await runApprovalReview({ ...options, explainWithModel });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(explainWithModel).toHaveBeenCalledExactlyOnceWith([requests[2]]);
    expect(rulings[1]).toMatchObject({ verdict: "needs_user" });
    expect(rulings[1].pendingExplanation).toBeUndefined();
    expect(rulings[2].pendingExplanation).toBeInstanceOf(Promise);
  });

  it.each([
    ["all allow", ["allow", "allow", "allow"]],
    ["allow and deny", ["allow", "deny", "allow"]],
  ])("does not request explanations for %s", async (_, choices) => {
    const { fetchMock, options } = setup();
    fetchMock.mockResolvedValue(answers(...choices));
    const explainWithModel = vi.fn(() => Promise.resolve(new Map()));
    await runApprovalReview({ ...options, explainWithModel });
    expect(explainWithModel).not.toHaveBeenCalled();
  });

  it("resolves to no explanation when the explanation request fails", async () => {
    const { fetchMock, options } = setup();
    fetchMock.mockResolvedValue(answers("needs_user"));
    const explainWithModel = vi.fn(() => Promise.reject(new Error("offline")));
    const rulings = await runApprovalReview({
      ...options,
      requests: [requests[0]],
      explainWithModel,
    });
    await expect(rulings[0].pendingExplanation).resolves.toBeUndefined();
  });

  it("never requests explanations in autonomous mode", async () => {
    const { fetchMock, options } = setup();
    fetchMock.mockResolvedValue(answers("needs_user", "allow", "allow"));
    options.reviewWithModel.mockResolvedValueOnce([
      { toolCallId: "id-b", verdict: "deny" },
    ]);
    const explainWithModel = vi.fn(() => Promise.resolve(new Map()));
    await runApprovalReview({
      ...options,
      autonomous: true,
      explainWithModel,
    });
    expect(explainWithModel).not.toHaveBeenCalled();
  });
});
