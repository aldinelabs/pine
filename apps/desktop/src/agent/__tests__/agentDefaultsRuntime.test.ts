// @vitest-environment node
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { accountFlagValues } from "../../shared/accountFlags";
import type { JudgeRequest, JudgeRuling } from "../gate";
import { PineAgentRuntime } from "../runtime";

let agentDir: string;
let octavoModels: { id: string }[];
const askOctavo =
  vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const reviewWithModel =
  vi.fn<(live: unknown, pending: JudgeRequest[]) => Promise<JudgeRuling[]>>();
const request = {
  toolCallId: "one",
  toolName: "bash",
  trigger: "sandbox-denied",
  subject: "ls /",
  turn: { recentUserStatements: [], recentEvents: [], grants: [] },
} as JudgeRequest;

/** A runtime whose approval model and Octavo are only watched. */
async function review(defaults: unknown): Promise<JudgeRuling[]> {
  const runtime = new PineAgentRuntime({ emit: vi.fn() });
  await runtime.setAccountFlags(
    accountFlagValues({ "agent-defaults": defaults }),
  );
  const parts = runtime as unknown as {
    getModelRuntime: () => Promise<unknown>;
    modelService: object;
    runModelJudge: typeof reviewWithModel;
    runJudge(live: object, requests: JudgeRequest[]): Promise<JudgeRuling[]>;
  };
  parts.getModelRuntime = () =>
    Promise.resolve({
      hasConfiguredAuth: () => true,
      getAuth: () => Promise.resolve(undefined),
    });
  Object.defineProperty(parts.modelService, "octavoServices", {
    value: {
      models: { decisions: octavoModels },
      baseUrl: "https://octavo.test/v1",
      fetch: askOctavo,
      replacementFor: () => Promise.resolve(undefined),
    },
  });
  parts.runModelJudge = reviewWithModel;
  return parts.runJudge(
    {
      agentDir,
      approvalMode: "autonomous",
      locale: "en-US",
      session: { sessionId: "s" },
    },
    [request],
  );
}
const save = (autoApproval: object) =>
  writeFile(
    path.join(agentDir, "pine-settings.json"),
    JSON.stringify({ autoApproval }),
  );
const earlier = {
  strategy: "model",
  decisionsModel: "d1.3",
  decisionsProviderId: "octavo-account",
  followsOctavo: true,
};
const D1 = { approvalStrategy: "decisions" };

beforeEach(async () => {
  agentDir = await mkdtemp(path.join(tmpdir(), "pine-judge-"));
  octavoModels = [{ id: "d1.3" }];
  askOctavo.mockReset().mockImplementation(() =>
    Promise.resolve(
      Response.json({
        answers: {
          call_0: { type: "choice", choice: "allow", confidence: 0.98 },
        },
      }),
    ),
  );
  reviewWithModel
    .mockReset()
    .mockResolvedValue([{ toolCallId: "one", verdict: "allow", reason: "ok" }]);
});
afterEach(() => rm(agentDir, { recursive: true, force: true }));

it("reviews with D1 once that is the default, also over an earlier version's file", async () => {
  await save(earlier);
  await review({});
  expect(askOctavo).not.toHaveBeenCalled();
  await review(D1);
  expect(askOctavo).toHaveBeenCalledTimes(1);
  const [url, init] = askOctavo.mock.calls[0];
  expect(url).toBe("https://octavo.test/v1/decisions");
  expect(JSON.parse(init.body as string)).toMatchObject({ model: "d1.3" });
  expect(reviewWithModel).toHaveBeenCalledTimes(1);
});

it.each([
  ["the person chose it", { ...earlier, strategyChosen: true }, ["d1.3"]],
  ["Octavo has no model for it", earlier, []],
])("reviews with the approval model when %s", async (_name, saved, ids) => {
  await save(saved);
  octavoModels = ids.map((id) => ({ id }));
  await review(D1);
  expect(askOctavo).not.toHaveBeenCalled();
  expect(reviewWithModel).toHaveBeenCalledTimes(1);
});
