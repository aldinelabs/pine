import { streamSimple } from "@earendil-works/pi-ai/api/openai-completions";
import { normalizeContext, type Model } from "@earendil-works/pi-ai";
import { builtinProviders } from "@earendil-works/pi-ai/providers/all";
import { describe, expect, it } from "vitest";
import {
  describeOctavoModel,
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
  it("keeps Pi's window and parameters for an OpenAI model, without a price", async () => {
    const model = describeModel("gpt-6-luna", {
      contextWindow: 922_000,
      maxTokens: 128_000,
    });
    expect(model.contextWindow).toBe(
      known.find("openai", "gpt-6-luna")?.contextWindow,
    );
    expect(model.cost).toEqual({
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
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
    expect(
      describeOctavoModel("gpt-6-luna", "https://o.test", {}, known, listing),
    ).toMatchObject({
      id: "gpt-6-luna",
      name: "Name from models.dev",
      reasoning: true,
      contextWindow: luna.contextWindow,
    });
    // Without models.dev, Pi's name.
    expect(describeModel("gpt-6-luna")).toMatchObject({
      name: luna.name,
      contextWindow: luna.contextWindow,
    });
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
      { reasoning: true },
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
        contextWindow: 64_000,
        maxTokens: 8_000,
        vision: false,
        reasoning: false,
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
        contextWindow: 400_000,
        maxTokens: 32_000,
        vision: true,
        efforts: new Set(["low", "high", "max"]),
      }),
    ).toMatchObject({
      contextWindow: 400_000,
      maxTokens: 32_000,
      input: ["text", "image"],
      reasoning: true,
      thinkingLevelMap: {
        off: null,
        minimal: null,
        low: "low",
        medium: null,
        high: "high",
        xhigh: null,
        max: "max",
      },
    });
  });

  it("stays on plain defaults rather than guessing from a name", () => {
    expect(describeModel("大肥鱼 V4.1 极速版")).toMatchObject({
      reasoning: false,
      input: ["text"],
      contextWindow: 128_000,
      maxTokens: 16_384,
      cost: { input: 0, output: 0 },
    });
  });
});
