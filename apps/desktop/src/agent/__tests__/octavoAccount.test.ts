// @vitest-environment node
import {
  getSupportedThinkingLevels,
  isContextOverflow,
  isRetryableAssistantError,
  normalizeContext,
  type AssistantMessage,
  type SimpleStreamOptions,
} from "@earendil-works/pi-ai";
import { AccountError } from "@pine/tessera-client";
import {
  chatAnswer,
  octavoError,
  startFakeTessera,
  type FakeTessera,
} from "@pine/tessera-client/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { octavoFailureMessage } from "../../shared/octavoErrors";
import {
  createOctavoWebClient,
  octavoAccountProvider,
  type OctavoAccountAccess,
  type OctavoAccountModel,
} from "../octavoAccount";
import { nativeMediaSupport } from "../backports/catalog";
import { signedInAccess } from "./signedInAccess";

const known = {
  find: () => undefined,
  findById: () => undefined,
  findByName: () => undefined,
};
const context = normalizeContext({
  messages: [{ role: "user", content: "Hi", timestamp: 0 }],
});

let tessera: FakeTessera;
let access: OctavoAccountAccess;

beforeEach(async () => {
  tessera = await startFakeTessera();
  access = await signedInAccess(tessera);
  tessera.tokenRequests.length = 0;
});
afterEach(() => tessera.close());

const createProvider = () =>
  octavoAccountProvider(access, known, () =>
    Promise.reject(new Error("no catalog")),
  );

async function models() {
  const provider = createProvider();
  await provider.refreshModels?.({
    allowNetwork: true,
    signal: new AbortController().signal,
    publish: ({ update }) => {
      update?.();
      return Promise.resolve(true);
    },
  });
  return { provider, models: provider.getModels() };
}

async function chat(
  options: SimpleStreamOptions = {},
): Promise<{ text: string; message: AssistantMessage }> {
  const { provider, models: list } = await models();
  tessera.requests.length = 0;
  let text = "";
  const stream = provider.streamSimple(list[0], context, {
    apiKey: "aldine-account",
    ...options,
  });
  for await (const event of stream)
    if (event.type === "text_delta") text += event.delta;
  return { text, message: await stream.result() };
}

describe("models of a signed-in account", () => {
  it("takes the limits from Octavo and never a price", async () => {
    expect((await models()).models).toMatchObject([
      {
        id: "fish-1",
        provider: "octavo-account",
        baseUrl: `${tessera.config.octavoUrl}/v1`,
        contextWindow: 64_000,
        maxTokens: 4_000,
        input: ["text", "image"],
        reasoning: false,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      },
    ]);
  });

  it("shows the name Octavo gives a model over a catalog's", async () => {
    tessera.behavior.models = [
      { id: "good", name: "Good One" },
      { id: "plain" },
    ];
    const provider = octavoAccountProvider(access, known, (id) =>
      Promise.resolve({
        sourceId: `maker/${id}`,
        modelName: "Listed",
      } as never),
    );
    await provider.refreshModels?.({
      allowNetwork: true,
      signal: new AbortController().signal,
      publish: ({ update }) => {
        update?.();
        return Promise.resolve(true);
      },
    });
    expect(provider.getModels().map(({ name }) => name)).toEqual([
      "Good One",
      "Listed",
    ]);
  });

  it("asks for test models and marks them", async () => {
    tessera.behavior.models = [{ id: "fish-1" }, { id: "next", test: true }];
    const listed = (await models()).models as readonly OctavoAccountModel[];
    expect(listed.map(({ id, isTest }) => [id, isTest])).toEqual([
      ["fish-1", undefined],
      ["next", true],
    ]);
    expect(tessera.requests.map(({ path }) => path)).toContain(
      "/v1/models?test=true",
    );
  });

  it("knows which models watch video from Octavo alone", async () => {
    tessera.behavior.models = [
      { id: "watches", input_modalities: ["text", "image", "video"] },
      { id: "sees", input_modalities: ["text", "image"] },
      {
        id: "frames",
        input_modalities: ["text", "image"],
        video_frames: true,
      },
      {
        id: "hears",
        input_modalities: ["text", "image"],
        video_frames: true,
        audio_input: true,
      },
      { id: "blind", input_modalities: ["text"], video_frames: true },
      { id: "unsaid" },
    ];
    const listed = (await models()).models;
    expect(listed.map((model) => nativeMediaSupport(model))).toEqual([
      { audio: false, video: true, videoFile: true },
      undefined,
      { audio: false, video: true },
      { audio: true, video: true },
      undefined,
      undefined,
    ]);
    expect(listed[0].input).toEqual(["text", "image"]);
  });

  it("offers exactly the reasoning efforts Octavo states", async () => {
    tessera.behavior.models = [
      { id: "switch", reasoning_efforts: ["none", "high"] },
      { id: "always", reasoning_efforts: ["low", "medium", "max"] },
      { id: "unsaid", supports_reasoning: true },
    ].map((model) => ({ supports_reasoning: true, ...model }));
    // Pi's catalog believes otherwise.
    const provider = octavoAccountProvider(
      access,
      {
        ...known,
        findById: (id) =>
          ({
            id,
            name: id,
            provider: "maker",
            input: ["text"],
            reasoning: id !== "always",
            contextWindow: 10,
            maxTokens: 5,
            cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
          }) as never,
      },
      () => Promise.reject(new Error("no catalog")),
    );
    await provider.refreshModels?.({
      allowNetwork: true,
      signal: new AbortController().signal,
      publish: ({ update }) => {
        update?.();
        return Promise.resolve(true);
      },
    });
    const [toggled, always, unsaid] = provider.getModels();
    expect(getSupportedThinkingLevels(toggled)).toEqual(["off", "high"]);
    // Off is said, not left out: the model would reason otherwise.
    expect(toggled.thinkingLevelMap?.off).toBe("none");
    expect(getSupportedThinkingLevels(always)).toEqual([
      "low",
      "medium",
      "max",
    ]);
    expect(getSupportedThinkingLevels(unsaid)).toEqual([
      "off",
      "minimal",
      "low",
      "medium",
      "high",
    ]);
  });

  it("drops a known model's price and one that takes no tools", async () => {
    tessera.behavior.models = [
      { id: "fish-1" },
      { id: "mute", supports_tools: false },
    ];
    const provider = octavoAccountProvider(
      access,
      {
        ...known,
        findById: () =>
          ({
            id: "fish-1",
            name: "Fish",
            provider: "maker",
            input: ["text"],
            reasoning: false,
            contextWindow: 10,
            maxTokens: 5,
            cost: { input: 3, output: 9, cacheRead: 1, cacheWrite: 1 },
          }) as never,
      },
      () => Promise.reject(new Error("no catalog")),
    );
    await provider.refreshModels?.({
      allowNetwork: true,
      signal: new AbortController().signal,
      publish: ({ update }) => {
        update?.();
        return Promise.resolve(true);
      },
    });
    expect(provider.getModels()).toHaveLength(1);
    expect(provider.getModels()[0]).toMatchObject({
      name: "Fish",
      cost: { input: 0, output: 0 },
    });
  });
});

describe("a conversation through the account", () => {
  it("streams the reply with the token and the conversation's id", async () => {
    const { text, message } = await chat({ sessionId: "session-7" });
    expect(text).toBe("Hello from Octavo");
    expect(message.usage).toMatchObject({ input: 1_000, output: 500 });
    expect(message.usage.cost.total).toBe(0.0125);
    const [request] = tessera.requests;
    expect(request.headers["x-octavo-session-id"]).toBe("session-7");
    expect(request.headers["x-litellm-session-id"]).toBeUndefined();
    expect(request.headers.authorization).toBe(
      `Bearer ${await access.accessToken()}`,
    );
    expect(JSON.stringify(message)).not.toContain("access-");
  });

  it("compresses a long conversation, also when it is sent again", async () => {
    // The first token is refused, so the same request leaves twice.
    const content = "一段很长的对话。".repeat(5_000);
    const { provider, models: list } = await models();
    tessera.expireAccessTokens();
    tessera.requests.length = 0;
    const stream = provider.streamSimple(
      list[0],
      normalizeContext({ messages: [{ role: "user", content, timestamp: 0 }] }),
      { apiKey: "aldine-account" },
    );
    expect((await stream.result()).stopReason).toBe("stop");
    expect(tessera.requests).toHaveLength(2);
    for (const { headers, body } of tessera.requests) {
      expect(headers["content-encoding"]).toBe("gzip");
      expect(headers["content-type"]).toBe("application/json");
      expect(Number(headers["content-length"])).toBeLessThan(5_000);
      expect(JSON.stringify(body)).toContain(content);
    }
  });

  it("sends a short request as it is", async () => {
    await chat();
    expect(tessera.requests[0]?.headers).not.toHaveProperty("content-encoding");
  });

  it("takes what the reply cost from Octavo", async () => {
    tessera.behavior.octavo = ({ path }) =>
      path.startsWith("/v1/models")
        ? undefined
        : chatAnswer("Hi", "fish-1", 0.0125);
    const { message } = await chat();
    expect(message.usage).toMatchObject({
      input: 1_000,
      output: 500,
      cost: { total: 0.0125, totalFromProvider: true },
    });
    // The next reply does not inherit it.
    tessera.behavior.octavo = ({ path }) =>
      path.startsWith("/v1/models") ? undefined : chatAnswer("Hi", "fish-1");
    expect((await chat()).message.usage.cost.total).toBe(0);
    tessera.behavior.octavo = ({ path }) =>
      path.startsWith("/v1/models")
        ? undefined
        : chatAnswer("Hi", "fish-1", -1);
    expect((await chat()).message.usage.cost.total).toBe(0);
  });

  it("keeps how long the cache lasts with the reply", async () => {
    const usageWith = async (cost?: number, ttl?: unknown) => {
      tessera.behavior.octavo = ({ path }) =>
        path.startsWith("/v1/models")
          ? undefined
          : chatAnswer("Hi", "fish-1", cost, ttl as number);
      return (await chat()).message.usage;
    };
    expect(await usageWith(0.0125, 3_600)).toMatchObject({
      cost: { total: 0.0125 },
      cacheTtlSeconds: 3_600,
    });
    expect(await usageWith(undefined, 0)).toHaveProperty("cacheTtlSeconds", 0);
    for (const ttl of [undefined, -1, "300"])
      expect(await usageWith(0.0125, ttl)).not.toHaveProperty(
        "cacheTtlSeconds",
      );
  });

  it("never sends the cache's duration back to the model", async () => {
    tessera.behavior.octavo = ({ path }) =>
      path.startsWith("/v1/models")
        ? undefined
        : chatAnswer("Hi", "fish-1", 0.0125, 3_600);
    const { message } = await chat();
    expect(message.usage).toHaveProperty("cacheTtlSeconds");
    const { provider, models: list } = await models();
    tessera.requests.length = 0;
    const next = (reply: AssistantMessage) =>
      provider
        .streamSimple(
          list[0],
          normalizeContext({
            messages: [
              { role: "user", content: "Hi", timestamp: 0 },
              reply,
              { role: "user", content: "Go on", timestamp: 1 },
            ],
          }),
          { apiKey: "aldine-account" },
        )
        .result();
    await next(message);
    const usage = { ...message.usage };
    Reflect.deleteProperty(usage, "cacheTtlSeconds");
    await next({ ...message, usage });
    const [withIt, without] = tessera.requests.map(({ body }) => body);
    expect(withIt).toBeDefined();
    expect(withIt).toEqual(without);
  });

  it("renews a refused token once and goes on", async () => {
    const before = await access.accessToken();
    const { provider, models: list } = await models();
    tessera.expireAccessTokens();
    tessera.requests.length = 0;
    const message = await provider
      .streamSimple(list[0], context, { apiKey: "aldine-account" })
      .result();
    expect(message.stopReason).toBe("stop");
    expect(tessera.requests).toHaveLength(2);
    expect(tessera.tokenRequests).toHaveLength(1);
    expect(await access.accessToken()).not.toBe(before);
  });

  it("says when a used-up allowance returns, and does not try again", async () => {
    tessera.behavior.octavo = ({ path }) =>
      path === "/v1/chat/completions"
        ? octavoError(429, "usage_limit_reached", {
            resetsAt: "2027-01-20T00:00:00Z",
          })
        : undefined;
    const { message } = await chat({ maxRetries: 3 });
    expect(message.stopReason).toBe("error");
    expect(message.errorMessage).toBe(
      "Your Octavo allowance is used up. It resets on 2027-01-20 00:00 UTC.",
    );
    expect(tessera.requests).toHaveLength(1);
    expect(isRetryableAssistantError(message)).toBe(false);
  });

  it("waits as long as Octavo asks before a second try", async () => {
    let calls = 0;
    tessera.behavior.octavo = ({ path }) =>
      path === "/v1/chat/completions" && ++calls === 1
        ? octavoError(429, "rate_limited", {}, { "Retry-After": "0.05" })
        : undefined;
    expect((await chat()).text).toBe("Hello from Octavo");
    expect(calls).toBe(2);
  });

  it("stops waiting when the user stops the reply", async () => {
    tessera.behavior.octavo = ({ path }) =>
      path === "/v1/chat/completions"
        ? octavoError(429, "rate_limited", {}, { "Retry-After": "15" })
        : undefined;
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 100);
    const { message } = await chat({ signal: controller.signal });
    expect(message.stopReason).toBe("aborted");
    expect(tessera.requests).toHaveLength(1);
  });

  it("asks to sign in again once the sign-in has ended", async () => {
    const { provider, models: list } = await models();
    tessera.expireAccessTokens();
    tessera.endSignIns();
    const message = await provider
      .streamSimple(list[0], context, { apiKey: "aldine-account" })
      .result();
    expect(message.errorMessage).toBe(
      octavoFailureMessage({ problem: "signed_out" }),
    );
    expect(isRetryableAssistantError(message)).toBe(false);
  });

  it("keeps Octavo's words about a request it does not accept", async () => {
    tessera.behavior.octavo = ({ path }) =>
      path === "/v1/chat/completions"
        ? octavoError(400, "invalid_request", {
            message: "The maximum context length is 64000 tokens.",
          })
        : undefined;
    const { message } = await chat();
    expect(message.errorMessage).toContain("maximum context length is 64000");
  });

  it("sends only what Octavo takes", async () => {
    tessera.behavior.models = [
      {
        id: "fish-1",
        input_modalities: ["text", "image"],
        supports_reasoning: true,
      },
    ];
    const image = { type: "image", mimeType: "image/png", data: "AAAA" };
    const { provider, models: list } = await models();
    const message = await provider
      .streamSimple(
        list[0],
        normalizeContext({
          systemPrompt: "Help.",
          tools: [
            {
              name: "look",
              description: "Looks.",
              parameters: { type: "object", properties: {} },
            },
          ],
          messages: [
            {
              role: "user",
              content: [{ type: "text", text: "Look" }, image],
              timestamp: 0,
            },
            {
              role: "assistant",
              api: "openai-completions",
              provider: "octavo-account",
              model: "fish-1",
              stopReason: "toolUse",
              timestamp: 0,
              usage: {
                input: 0,
                output: 0,
                cacheRead: 0,
                cacheWrite: 0,
                totalTokens: 0,
                cost: {
                  input: 0,
                  output: 0,
                  cacheRead: 0,
                  cacheWrite: 0,
                  total: 0,
                },
              },
              content: [
                {
                  type: "thinking",
                  thinking: "Hm",
                  thinkingSignature: "reasoning_content",
                },
                { type: "toolCall", id: "call-1", name: "look", arguments: {} },
              ],
            },
            {
              role: "toolResult",
              toolCallId: "call-1",
              toolName: "look",
              content: [image],
              isError: false,
              timestamp: 0,
            },
          ],
        } as never),
        {
          apiKey: "aldine-account",
          sessionId: "session-7",
          reasoning: "high",
          maxTokens: 100,
          temperature: 0,
          cacheRetention: "long",
        },
      )
      .result();
    expect(message.errorMessage).toBeUndefined();
    const { body } = tessera.requests.at(-1) as { body: object };
    expect(body).toMatchObject({ reasoning_effort: "high", max_tokens: 100 });
    expect(JSON.stringify(body)).toContain("data:image/png;base64,AAAA");
  });

  it("lets Pi compact a conversation that grew too long", async () => {
    tessera.behavior.octavo = ({ path }) =>
      path === "/v1/chat/completions"
        ? octavoError(400, "invalid_request", {
            message:
              "context_length_exceeded: the conversation is longer than this model accepts.",
          })
        : undefined;
    const { message } = await chat();
    expect(message.errorMessage).toBe(
      octavoFailureMessage({ problem: "context_length_exceeded" }),
    );
    expect(isContextOverflow(message)).toBe(true);
    expect(isRetryableAssistantError(message)).toBe(false);
  });

  it("says that the provider failed when a reply breaks off", async () => {
    tessera.behavior.octavo = ({ path }) =>
      path === "/v1/chat/completions"
        ? {
            headers: { "Content-Type": "text/event-stream" },
            body: [
              {
                id: "1",
                model: "fish-1",
                choices: [{ index: 0, delta: { content: "Hel" } }],
              },
              {
                error: {
                  code: "upstream_error",
                  message: "The model provider failed.",
                },
              },
            ]
              .map((event) => `data: ${JSON.stringify(event)}\n\n`)
              .join(""),
          }
        : undefined;
    const { text, message } = await chat();
    expect(text).toBe("Hel");
    expect(message.errorMessage).toBe(
      octavoFailureMessage({ problem: "upstream_error" }),
    );
    expect(isRetryableAssistantError(message)).toBe(true);
  });

  it.each([
    ["rate_limited", true],
    ["upstream_error", true],
    ["unavailable", true],
    ["account_unreachable", true],
    ["signed_out", false],
    ["invalid_token", false],
    ["insufficient_scope", false],
    ["account_blocked", false],
    ["plan_closed", false],
    ["invalid_request", false],
    ["model_not_found", false],
    ["usage_limit_reached", false],
    ["model_limit_reached", false],
  ] as const)("is tried again after %s: %s", (problem, retried) => {
    expect(
      isRetryableAssistantError({
        stopReason: "error",
        errorMessage: octavoFailureMessage({
          problem,
          resetsAt: "2027-05-02T05:00:00.500Z",
        }),
      } as AssistantMessage),
    ).toBe(retried);
  });
});

describe("while Free takes no new accounts", () => {
  beforeEach(() => {
    tessera.behavior.octavo = ({ path }) =>
      path.startsWith("/v1/models")
        ? undefined
        : octavoError(403, "plan_closed");
  });

  it("says so in a conversation and asks once", async () => {
    const { message } = await chat({ maxRetries: 3 });
    expect(message.errorMessage).toBe(
      octavoFailureMessage({ problem: "plan_closed" }),
    );
    expect(tessera.requests).toHaveLength(1);
  });

  it("tells the agent so about web search", async () => {
    tessera.requests.length = 0;
    await expect(
      createOctavoWebClient(access).search({
        objective: "Find it",
        search_queries: ["it"],
      }),
    ).rejects.toThrow(
      /not open to new accounts.*Tell the user, or work without web results/,
    );
    expect(tessera.requests).toHaveLength(1);
  });
});

describe("web search through the account", () => {
  it("searches and reads pages with Parallel's bodies", async () => {
    const client = createOctavoWebClient(access);
    const found = await client.search({
      objective: "Find it",
      search_queries: ["it"],
    });
    expect(found.results[0]).toMatchObject({ text: "An example." });
    const read = await client.fetch({ urls: ["https://example.com"] });
    expect(read.results[0]).toMatchObject({ text: "The whole example." });
    expect(tessera.requests.map(({ path }) => path)).toEqual([
      "/v1/search",
      "/v1/extract",
    ]);
    expect(tessera.requests[0].headers["x-api-key"]).toBeUndefined();
  });

  it("explains a used-up allowance for searches to the agent", async () => {
    tessera.behavior.octavo = () =>
      octavoError(429, "usage_limit_reached", {
        resetsAt: "2027-01-20T00:00:00Z",
      });
    await expect(
      createOctavoWebClient(access).search({
        objective: "Find it",
        search_queries: ["it"],
      }),
    ).rejects.toThrow(
      "Your Octavo allowance is used up. It resets on 2027-01-20 00:00 UTC. Tell the user, or work without web results.",
    );
  });

  it("does not call an unreachable account signed out", async () => {
    access.accessToken = vi
      .fn()
      .mockRejectedValue(new AccountError("unreachable", "offline"));
    await expect(
      createOctavoWebClient(access).fetch({ urls: ["https://example.com"] }),
    ).rejects.toThrow("Aldine Account could not be reached");
  });
});
