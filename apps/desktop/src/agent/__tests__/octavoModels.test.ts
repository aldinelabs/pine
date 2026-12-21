import { streamSimple } from "@earendil-works/pi-ai/api/openai-completions";
import { normalizeContext, type Model } from "@earendil-works/pi-ai";
import { builtinProviders } from "@earendil-works/pi-ai/providers/all";
import { describe, expect, it } from "vitest";
import {
  describeOctavoModel,
  isChatModel,
  type KnownModels,
  type OctavoModelFacts,
} from "../octavoModels";

const catalog = builtinProviders().flatMap((provider) => [
  ...provider.getModels(),
]);
const known: KnownModels = {
  find: (provider, id) =>
    catalog.find((model) => model.provider === provider && model.id === id),
  findById: (id) =>
    catalog.find((model) => model.provider === "openai" && model.id === id),
  findByName: (name) =>
    catalog.find((model) => model.provider === "openai" && model.name === name),
};
const describeModel = (id: string, facts: OctavoModelFacts = {}) =>
  describeOctavoModel(id, "https://octavo.test/v1", facts, known);

const FISH = "大肥鱼 V4.1 极速版";
const fish: OctavoModelFacts = {
  params: { model: "deepseek/deepseek-flash" },
  info: {
    input_cost_per_token: 3e-7,
    output_cost_per_token: 1.2e-6,
    cache_read_input_token_cost: 6e-9,
    cache_creation_input_token_cost: 0,
    max_output_tokens: 393_216,
    supports_reasoning: true,
  },
};

/** The request body Pi builds for `model`. */
async function payload(model: Model<"openai-completions">, effort?: "high") {
  let body: Record<string, unknown> = {};
  const stream = streamSimple(
    model,
    normalizeContext({
      systemPrompt: "Be brief.",
      messages: [{ role: "user", content: "Hi", timestamp: 1 }],
    }),
    {
      apiKey: "sk-test",
      sessionId: "session",
      maxTokens: 100,
      ...(effort ? { reasoning: effort } : {}),
      onPayload: (value) => {
        body = value as Record<string, unknown>;
        throw new Error("not sent");
      },
    },
  );
  await stream.result();
  return body;
}

describe("describeOctavoModel", () => {
  it("describes a renamed model by what Octavo says runs behind it", async () => {
    const model = describeModel(FISH, fish);
    expect(model).toMatchObject({
      id: FISH,
      name: FISH,
      provider: "octavo",
      reasoning: true,
      input: ["text", "image"],
      contextWindow: 1_000_000,
      maxTokens: 384_000,
      cost: { input: 0.3, output: 1.2, cacheRead: 0.006, cacheWrite: 0 },
      thinkingLevelMap: {
        off: "none",
        minimal: null,
        low: "low",
        medium: null,
        high: "high",
        xhigh: null,
        max: "max",
      },
    });
    expect(model.inputLimits).toBeDefined();
    const on = await payload(model, "high");
    expect(on).toMatchObject({
      model: FISH,
      reasoning_effort: "high",
      max_tokens: 100,
    });
    for (const field of ["store", "thinking", "prompt_cache_key"])
      expect(on[field]).toBeUndefined();
    expect(await payload(model)).toMatchObject({ reasoning_effort: "none" });
  });

  it("keeps Pi's window for an OpenAI model and Octavo's prices", async () => {
    const model = describeModel("Fast one", {
      listed: { max_input_tokens: 922_000, max_output_tokens: 128_000 },
      params: { model: "openai/responses/gpt-6-luna" },
      info: {
        input_cost_per_token: 2e-7,
        output_cost_per_token: 1e-6,
        cache_read_input_token_cost: 2e-8,
        input_cost_per_token_above_272k_tokens: 4e-7,
        input_cost_per_token_above_272k_tokens_flex: 9,
        output_cost_per_token_above_272k_tokens: 1.5e-6,
      },
    });
    expect(model.contextWindow).toBe(
      known.find("openai", "gpt-6-luna")?.contextWindow,
    );
    expect(model.cost).toEqual({
      input: 0.2,
      output: 1,
      cacheRead: 0.02,
      cacheWrite: 0.2,
      tiers: [
        {
          inputTokensAbove: 272_000,
          input: 0.4,
          output: 1.5,
          cacheRead: 0.02,
          cacheWrite: 0.2,
        },
      ],
    });
    expect(await payload(model, "high")).toMatchObject({
      reasoning_effort: "high",
      max_completion_tokens: 100,
      prompt_cache_key: "session",
    });
  });

  it("names a model by its id and takes the abilities of that model", () => {
    const listing = {
      sourceId: "openai/gpt-6-luna",
      modelName: "Name from models.dev",
    };
    const luna = known.find("openai", "gpt-6-luna")!;
    const describeId = (...rest: [typeof listing?, string?]) =>
      describeOctavoModel("gpt-6-luna", "https://o.test", {}, known, ...rest);
    expect(describeId(listing)).toMatchObject({
      id: "gpt-6-luna",
      name: "Name from models.dev",
      reasoning: true,
      contextWindow: luna.contextWindow,
    });
    // Without models.dev: the last name, then Pi's.
    expect(describeId(undefined, "Last name").name).toBe("Last name");
    expect(describeId().name).toBe(luna.name);
    expect(describeId().contextWindow).toBe(luna.contextWindow);
    expect(describeModel("gpt-6-luna:fast")).toMatchObject({
      id: "gpt-6-luna:fast",
      name: `${luna.name} (Fast)`,
      contextWindow: luna.contextWindow,
    });
  });

  it("knows a model its maker sells under another name", async () => {
    const model = describeOctavoModel(
      "deepseek-v4.1-flash",
      "https://o.test",
      { info: { supports_reasoning: true } },
      known,
      {
        sourceId: "deepseek/deepseek-v4.1-flash",
        modelName: "DeepSeek V4.1 Flash",
        maxTokens: 384_000,
      },
    );
    expect(known.find("deepseek", "deepseek-v4.1-flash")).toBeUndefined();
    expect(model).toMatchObject({
      name: "DeepSeek V4.1 Flash",
      input: ["text", "image"],
      // OpenRouter's figure is most of the context, not the model's limit.
      maxTokens: 384_000,
      thinkingLevelMap: {
        off: "none",
        low: "low",
        medium: null,
        high: "high",
        max: "max",
      },
      compat: { requiresReasoningContentOnAssistantMessages: true },
    });
    expect((await payload(model)).reasoning_effort).toBe("none");
    expect((await payload(model, "high")).reasoning_effort).toBe("high");
  });

  it("lets Octavo lower a limit and switch an ability off", () => {
    expect(
      describeModel("GPT-6 Luna", {
        listed: { max_input_tokens: 64_000, max_output_tokens: 8_000 },
        info: { supports_vision: false, supports_reasoning: false },
      }),
    ).toMatchObject({
      contextWindow: 64_000,
      maxTokens: 8_000,
      input: ["text"],
      reasoning: false,
    });
  });

  it("relies on Octavo alone for a model Pi does not know", () => {
    expect(
      describeModel("Brand new", {
        listed: { max_input_tokens: 400_000, max_output_tokens: 32_000 },
        params: { model: "somewhere/brand-new" },
        info: {
          supports_reasoning: true,
          supports_vision: true,
          supports_max_reasoning_effort: true,
          supports_medium_reasoning_effort: null,
        },
      }),
    ).toMatchObject({
      contextWindow: 400_000,
      maxTokens: 32_000,
      input: ["text", "image"],
      reasoning: true,
      thinkingLevelMap: {
        minimal: null,
        low: "low",
        medium: "medium",
        high: "high",
        xhigh: null,
        max: "max",
      },
    });
  });

  it("stays on plain defaults rather than guessing from a name", () => {
    expect(describeModel(FISH)).toMatchObject({
      reasoning: false,
      input: ["text"],
      contextWindow: 128_000,
      maxTokens: 16_384,
      cost: { input: 0, output: 0 },
    });
  });

  it("treats an unknown price as Pi's, not as free", () => {
    expect(
      describeModel("GPT-6 Luna", {
        info: { input_cost_per_token: 0, output_cost_per_token: 0 },
      }).cost,
    ).toEqual(known.find("openai", "gpt-6-luna")?.cost);
  });
});

it("lists chat models only", () => {
  expect(isChatModel({})).toBe(true);
  expect(isChatModel({ listed: { mode: "responses" } })).toBe(true);
  expect(isChatModel({ listed: { mode: "embedding" } })).toBe(false);
});
