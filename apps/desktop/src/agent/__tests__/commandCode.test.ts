// @vitest-environment node
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Api, Context, Model } from "@earendil-works/pi-ai";
import { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { commandCodeMessage } from "../../shared/commandCode";
import type { PineProviderAuthEvent } from "../../shared/models";
import { PineModelService } from "../runtime/model-service";

vi.mock("../runtime/decisions-models", () => ({
  decisionsModelDescriptors: vi.fn(() => Promise.resolve([])),
}));
vi.mock("../media/video-models", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../media/video-models")>()),
  videoModelDescriptors: vi.fn(() => Promise.resolve([])),
}));

const KEY = "user_test_key_1234567890";
const API = "https://api.commandcode.ai/provider/v1";
const WHOAMI = "https://api.commandcode.ai/alpha/whoami";
const CLAUDE = "claude-sonnet-5-5";
const GPT = "gpt-6.3-astra";
const DEEPSEEK = "deepseek/deepseek-v4-pro";

interface Sent {
  url: string;
  headers: Headers;
  body?: Record<string, unknown>;
}

const realFetch = globalThis.fetch;
let root: string;
let agentDir: string;
let service: PineModelService;
let sent: Sent[];
let respond: (url: string) => Response;
let onAuth: (event: PineProviderAuthEvent) => void;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const events = (...parts: { type?: string }[]) =>
  new Response(
    parts
      .map(
        (part) =>
          `${part.type ? `event: ${part.type}\n` : ""}data: ${JSON.stringify(part)}\n\n`,
      )
      .join(""),
    { headers: { "content-type": "text/event-stream" } },
  );
const modelList = () =>
  json({
    object: "list",
    data: [
      { id: CLAUDE, name: "Claude Sonnet 5.5", context_length: 1_000_000 },
      {
        id: GPT,
        name: "GPT-6.3 Astra",
        context_length: 400_000,
        supported_endpoints: ["/chat/completions", "/responses"],
      },
      { id: DEEPSEEK, name: "DeepSeek V4 Pro", context_length: 1_000_000 },
    ],
  });
const accept = (url: string) =>
  url === `${API}/models` ? modelList() : json({ id: "user" });
const answerPrompt = (value: string) => (event: PineProviderAuthEvent) => {
  if (event.type === "provider-auth-prompt")
    queueMicrotask(() =>
      service.respondToProviderAuth(event.loginId, event.promptId, value),
    );
};
const connect = (method: "api_key" | "oauth" = "api_key") =>
  service.loginProvider(agentDir, "login", "commandcode", method);
const provider = async () =>
  (await service.getModelCatalog(agentDir)).providers.find(
    ({ id }) => id === "commandcode",
  );
const savedCredentials = async () =>
  JSON.parse(
    await readFile(path.join(agentDir, "auth.json"), "utf8"),
  ) as Record<string, Record<string, unknown>>;

beforeEach(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "pine-command-code-"));
  agentDir = path.join(root, "agent");
  await mkdir(agentDir);
  vi.stubEnv("HOME", root);
  sent = [];
  respond = accept;
  onAuth = answerPrompt(` ${KEY}\n`);
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      sent.push({
        url,
        headers: new Headers(
          init?.headers ??
            (input instanceof Request ? input.headers : undefined),
        ),
        ...(typeof init?.body === "string"
          ? { body: JSON.parse(init.body) as Record<string, unknown> }
          : {}),
      });
      return Promise.resolve(respond(url));
    }),
  );
  const create = ModelRuntime.create.bind(ModelRuntime);
  vi.spyOn(ModelRuntime, "create").mockImplementation((options) =>
    create({ ...options, allowModelNetwork: false }),
  );
  service = new PineModelService({
    emit: (event) => onAuth(event as PineProviderAuthEvent),
    getLiveSession: () => undefined,
    getLiveSessions: () => [],
    applyContextCompactionStrategy: vi.fn(),
  });
});

afterEach(async () => {
  service.dispose();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(root, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 50,
  });
});

describe("connecting Command Code", () => {
  it("uses no key of another tool, and asks nothing before it is connected", async () => {
    vi.stubEnv("COMMAND_CODE_API_KEY", "user_from_environment");
    vi.stubEnv("COMMANDCODE_API_KEY", "user_from_environment");
    vi.stubEnv("PI_CODING_AGENT_DIR", path.join(root, ".pi", "agent"));
    for (const directory of [".commandcode", ".pi/agent", ".omp/agent"]) {
      await mkdir(path.join(root, directory), { recursive: true });
      await writeFile(
        path.join(root, directory, "auth.json"),
        JSON.stringify({
          apiKey: "user_from_a_file",
          commandcode: { type: "oauth", access: "user_from_a_file" },
        }),
      );
    }
    expect(await provider()).toMatchObject({
      name: "Command Code",
      configured: false,
      isCustom: false,
      authMethods: [
        { type: "api_key", label: "Command Code API key" },
        { type: "oauth", label: "Sign in with Command Code" },
      ],
    });
    expect(sent).toEqual([]);
  });

  it("saves an accepted key, lists the models and forgets the key again", async () => {
    await connect();
    expect((await savedCredentials()).commandcode).toEqual({
      type: "api_key",
      key: KEY,
    });
    expect(
      sent.map(({ url, headers }) => [url, headers.get("authorization")]),
    ).toEqual([
      [WHOAMI, `Bearer ${KEY}`],
      [`${API}/models`, null],
    ]);
    for (const { headers } of sent)
      expect(headers.get("user-agent")).toMatch(/^Pine\//);

    const catalog = await service.getModelCatalog(agentDir);
    expect(JSON.stringify(catalog)).not.toContain(KEY);
    expect(
      catalog.models.filter(({ providerId }) => providerId === "commandcode"),
    ).toMatchObject([
      {
        id: CLAUDE,
        name: "Claude Sonnet 5.5",
        api: "anthropic-messages",
        reasoning: true,
        input: ["text", "image"],
      },
      { id: GPT, api: "openai-responses", contextWindow: 400_000 },
      { id: DEEPSEEK, api: "openai-completions", input: ["text"] },
    ]);
    await service.selectModel(agentDir, "commandcode", GPT, "high");

    await service.logoutProvider(agentDir, "commandcode");
    expect(await provider()).toMatchObject({ configured: false });
    expect(await savedCredentials()).not.toHaveProperty("commandcode");
  });

  it("knows a new Claude model from Pi before the package lists it", async () => {
    const id = "claude-sonnet-5-6";
    respond = (url) =>
      url === `${API}/models`
        ? json({
            object: "list",
            data: [
              { id, name: "Claude Sonnet 5.6", context_length: 1_000_000 },
              { id: "vendor/new", name: "New", context_length: 100_000 },
            ],
          })
        : json({});
    await connect();
    const runtime = await service.getModelRuntime(agentDir);
    const known = runtime.getModel("anthropic", id);
    expect(runtime.getModel("commandcode", id)).toMatchObject({
      api: "anthropic-messages",
      reasoning: true,
      input: known?.input,
      maxTokens: known?.maxTokens,
      thinkingLevelMap: known?.thinkingLevelMap,
      compat: { forceAdaptiveThinking: true, supportsTemperature: false },
    });
    expect(runtime.getModel("commandcode", "vendor/new")).toMatchObject({
      reasoning: false,
      input: ["text"],
    });
  });

  it("does not save a key Command Code rejects", async () => {
    respond = () => json({}, 401);
    await expect(connect()).rejects.toThrow(commandCodeMessage("invalid_key"));
    expect(await provider()).toMatchObject({ configured: false });
  });

  it("keeps the last models when Command Code is out of reach", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await connect();
    respond = () => json({}, 502);
    const next = new PineModelService({
      emit: () => undefined,
      getLiveSession: () => undefined,
      getLiveSessions: () => [],
      applyContextCompactionStrategy: vi.fn(),
    });
    const runtime = await next.getModelRuntime(agentDir);
    expect(runtime.getModels("commandcode")).toHaveLength(3);
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalled());
    next.dispose();
  });

  it("takes the key the browser hands over, from this sign-in only", async () => {
    const shown: string[] = [];
    let refused: number | undefined;
    onAuth = (event) => {
      if (event.type !== "provider-auth-notice") return;
      if (event.notice.type !== "auth_url") return;
      const url = new URL(event.notice.url);
      shown.push(url.origin + url.pathname);
      const callback = url.searchParams.get("callback") ?? "";
      const hand = (state: string) =>
        realFetch(callback.replace("localhost", "127.0.0.1"), {
          method: "POST",
          headers: { origin: "https://commandcode.ai" },
          body: JSON.stringify({
            apiKey: KEY,
            state,
            userId: "1",
            userName: "someone",
            keyName: "Pine",
          }),
        });
      void (async () => {
        refused = (await hand("someone else's")).status;
        await hand(url.searchParams.get("state") ?? "");
      })();
    };
    await connect("oauth");
    expect(shown).toEqual(["https://commandcode.ai/studio/auth/cli"]);
    expect(refused).toBe(403);
    expect((await savedCredentials()).commandcode).toMatchObject({
      type: "oauth",
      access: KEY,
    });
    expect(await provider()).toMatchObject({ configured: true, modelCount: 3 });
  });

  it("takes a pasted key when the browser cannot reach Pine", async () => {
    await connect("oauth");
    expect(sent[0].url).toBe(WHOAMI);
    expect((await savedCredentials()).commandcode).toMatchObject({
      access: KEY,
    });
  });

  it("stops waiting for the browser when the sign-in is cancelled", async () => {
    onAuth = (event) => {
      if (event.type === "provider-auth-prompt")
        queueMicrotask(() => service.cancelProviderAuth(event.loginId));
    };
    await expect(connect("oauth")).rejects.toThrow();
    expect(await provider()).toMatchObject({ configured: false });
  });

  it("stays a built-in service when a model is added to it by hand", async () => {
    await connect();
    await service.addCustomModel(agentDir, {
      providerMode: "existing",
      providerId: "commandcode",
      modelId: "vendor/extra",
      contextWindow: 64_000,
      maxTokens: 8_000,
      thinkingLevels: ["off"],
      vision: false,
    });
    expect(await provider()).toMatchObject({ isCustom: false, modelCount: 4 });
  });
});

describe("talking to a Command Code model", () => {
  const context: Context = {
    systemPrompt: "Be brief.",
    messages: [{ role: "user", content: "Hello", timestamp: 1 }],
  };
  const ask = async (modelId: string) => {
    const runtime = await service.getModelRuntime(agentDir);
    const model = runtime.getModel("commandcode", modelId) as Model<Api>;
    sent = [];
    return runtime
      .streamSimple(model, context, {
        sessionId: "conversation",
        reasoning: "high",
        maxRetries: 0,
      })
      .result();
  };

  beforeEach(() => connect());

  it("asks Claude over Messages", async () => {
    respond = () =>
      events(
        {
          type: "message_start",
          message: {
            id: "1",
            usage: { input_tokens: 10, output_tokens: 0 },
          },
        } as object,
        {
          type: "content_block_start",
          index: 0,
          content_block: { type: "text", text: "" },
        } as object,
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "text_delta", text: "Hi" },
        } as object,
        { type: "content_block_stop", index: 0 } as object,
        {
          type: "message_delta",
          delta: { stop_reason: "end_turn" },
          usage: { output_tokens: 2 },
        } as object,
        { type: "message_stop" },
      );
    const reply = await ask(CLAUDE);
    expect(reply.errorMessage).toBeUndefined();
    expect(reply.content).toMatchObject([{ type: "text", text: "Hi" }]);
    expect(reply.usage.cost.total).toBeGreaterThan(0);
    const [{ url, headers, body }] = sent;
    expect(new URL(url).pathname).toBe("/provider/v1/messages");
    expect(headers.get("commandcode-session-id")).toBe("conversation");
    expect(headers.get("user-agent")).toMatch(/^Pine\//);
    expect(headers.get("x-api-key") ?? headers.get("authorization")).toContain(
      KEY,
    );
    expect(body).toMatchObject({
      model: CLAUDE,
      thinking: { type: "adaptive" },
    });
  });

  it("asks a model over Responses and shows its reasoning as it arrives", async () => {
    const text = {
      id: "m",
      type: "message",
      role: "assistant",
      content: [{ type: "output_text", text: "Hi", annotations: [] }],
    };
    respond = () =>
      events(
        { type: "response.created", response: { id: "r" } } as object,
        {
          type: "response.output_item.added",
          output_index: 0,
          item: { id: "t", type: "reasoning", summary: [] },
        } as object,
        {
          type: "response.reasoning.delta",
          output_index: 0,
          content_index: 0,
          item_id: "t",
          delta: "Greeting.",
        } as object,
        {
          type: "response.output_item.done",
          output_index: 0,
          item: {
            id: "t",
            type: "reasoning",
            summary: [],
            content: [{ type: "reasoning_text", text: "Greeting." }],
          },
        } as object,
        {
          type: "response.output_item.added",
          output_index: 1,
          item: { ...text, content: [] },
        } as object,
        {
          type: "response.output_item.done",
          output_index: 1,
          item: text,
        } as object,
        {
          type: "response.completed",
          response: {
            id: "r",
            status: "completed",
            usage: { input_tokens: 10, output_tokens: 2, total_tokens: 12 },
          },
        } as object,
      );
    const runtime = await service.getModelRuntime(agentDir);
    const model = runtime.getModel("commandcode", GPT) as Model<Api>;
    sent = [];
    const deltas: string[] = [];
    const stream = runtime.streamSimple(model, context, { reasoning: "high" });
    for await (const event of stream)
      if (event.type === "thinking_delta") deltas.push(event.delta);
    expect(deltas.join("")).toContain("Greeting.");
    expect((await stream.result()).content.at(-1)).toMatchObject({
      type: "text",
      text: "Hi",
    });
    const [{ url, headers, body }] = sent;
    expect(url).toBe(`${API}/responses`);
    expect(headers.get("authorization")).toBe(`Bearer ${KEY}`);
    // A call outside a conversation gets an id of its own.
    expect(headers.get("commandcode-session-id")).toBeTruthy();
    expect(body).toMatchObject({ model: GPT, reasoning: { effort: "high" } });
  });

  it("asks any other model over Chat Completions", async () => {
    respond = () =>
      events({
        id: "1",
        object: "chat.completion.chunk",
        created: 1,
        model: DEEPSEEK,
        choices: [
          { index: 0, delta: { content: "Hi" }, finish_reason: "stop" },
        ],
      } as object);
    const reply = await ask(DEEPSEEK);
    expect(reply.content).toMatchObject([{ type: "text", text: "Hi" }]);
    expect(sent[0].url).toBe(`${API}/chat/completions`);
    expect(sent[0].headers.get("authorization")).toBe(`Bearer ${KEY}`);
    expect(sent[0].body).toMatchObject({ model: DEEPSEEK, stream: true });
  });

  it.each([
    [
      "a plan without API access",
      403,
      { error: { code: "upgrade_required", message: "Upgrade" } },
      commandCodeMessage("plan_without_api"),
    ],
    [
      "a model outside the plan",
      403,
      {
        error: {
          code: "FORBIDDEN",
          type: "permission_error",
          message: "MODEL_NOT_IN_PLAN: no",
        },
      },
      commandCodeMessage("model_not_in_plan"),
    ],
    [
      "any other refusal",
      403,
      { error: { message: `Not for ${KEY}` } },
      commandCodeMessage("access_denied", "Not for [redacted]"),
    ],
    [
      "a revoked key",
      401,
      { error: { message: "Unauthorized" } },
      commandCodeMessage("invalid_key"),
    ],
  ])("explains %s, over each API", async (_name, status, body, expected) => {
    respond = () => json(body, status);
    for (const modelId of [CLAUDE, GPT, DEEPSEEK]) {
      const reply = await ask(modelId);
      expect(reply.stopReason).toBe("error");
      expect(reply.errorMessage).toBe(expected);
    }
  });

  it("words a conversation that is too long so that Pi compacts it", async () => {
    respond = () =>
      json(
        { error: { message: "The prompt is too long for this model" } },
        400,
      );
    expect((await ask(DEEPSEEK)).errorMessage).toMatch(
      /^context_length_exceeded: /,
    );
  });
});
