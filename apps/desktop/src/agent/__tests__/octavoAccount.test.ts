// @vitest-environment node
import {
  isRetryableAssistantError,
  normalizeContext,
  type AssistantMessage,
  type SimpleStreamOptions,
} from "@earendil-works/pi-ai";
import { AccountError } from "@pine/tessera-client";
import {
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
} from "../octavoAccount";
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
    expect(message.usage.cost.total).toBe(0);
    const [request] = tessera.requests;
    expect(request.headers["x-octavo-session-id"]).toBe("session-7");
    expect(request.headers["x-litellm-session-id"]).toBeUndefined();
    expect(request.headers.authorization).toBe(
      `Bearer ${await access.accessToken()}`,
    );
    expect(JSON.stringify(message)).not.toContain("access-");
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

  it.each([
    ["rate_limited", true],
    ["upstream_error", true],
    ["unavailable", true],
    ["account_unreachable", true],
    ["signed_out", false],
    ["invalid_token", false],
    ["insufficient_scope", false],
    ["account_blocked", false],
    ["invalid_request", false],
    ["model_not_found", false],
    ["usage_limit_reached", false],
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

  it("explains a used-up search allowance to the agent", async () => {
    tessera.behavior.octavo = () =>
      octavoError(429, "search_limit_reached", {
        resetsAt: "2027-01-20T00:00:00Z",
      });
    await expect(
      createOctavoWebClient(access).search({
        objective: "Find it",
        search_queries: ["it"],
      }),
    ).rejects.toThrow(
      "Your Octavo web search allowance is used up. It resets on 2027-01-20 00:00 UTC. Tell the user, or work without web results.",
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
