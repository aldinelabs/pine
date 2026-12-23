import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PineProviderAuthEvent } from "../../../shared/models";
import { USAGE_LEDGER_DIRECTORY } from "../../usageLedger";
import { PineModelService } from "../model-service";

vi.mock("../decisions-models", () => ({
  decisionsModelDescriptors: vi.fn(() => Promise.resolve([])),
}));
vi.mock("../../media/video-models", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../media/video-models")>()),
  videoModelDescriptors: vi.fn(() => Promise.resolve([])),
}));

const KEY = "sk-octavo-test";
const FISH = "大肥鱼 V4.1 极速版";
const MODELS_URL = "https://api.aldine.cn/octavo/v1/models";
const DETAILS_URL = "https://api.aldine.cn/octavo/v1/model/info";
const NAMES_URL = "https://models.dev/models.json";
const INFO_URL = "https://api.aldine.cn/octavo/key/info";
const CHAT_URL = "https://api.aldine.cn/octavo/v1/chat/completions";

let agentDir: string;
let service: PineModelService;
let names: object;
let respond: (url: string, init?: RequestInit) => Response;
const requests: {
  url: string;
  authorization: string | null;
  session: string | null;
  body?: string;
}[] = [];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const modelList = (...ids: string[]) =>
  json({ data: ids.map((id) => ({ id })) });

function createService(key: string): PineModelService {
  const created: PineModelService = new PineModelService({
    emit: (event) => {
      const auth = event as PineProviderAuthEvent;
      if (auth.type !== "provider-auth-prompt") return;
      queueMicrotask(() =>
        created.respondToProviderAuth(auth.loginId, auth.promptId, key),
      );
    },
    getLiveSession: () => undefined,
    getLiveSessions: () => [],
    applyContextCompactionStrategy: vi.fn(),
  });
  return created;
}

const saveKey = () =>
  writeFile(
    path.join(agentDir, "auth.json"),
    JSON.stringify({ octavo: { type: "api_key", key: KEY } }),
  );

const octavoModels = async () =>
  (await service.getModelCatalog(agentDir)).models.filter(
    (model) => model.providerId === "octavo",
  );

beforeEach(async () => {
  agentDir = await mkdtemp(path.join(os.tmpdir(), "pine-octavo-"));
  requests.length = 0;
  names = {};
  respond = () => modelList("GPT-6.3 Astra", FISH);
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const request = input instanceof Request ? input : undefined;
      const url = input instanceof Request ? input.url : input.toString();
      const headers = new Headers(init?.headers ?? request?.headers);
      requests.push({
        url,
        authorization: headers.get("authorization"),
        session: headers.get("x-litellm-session-id"),
        ...(typeof init?.body === "string" ? { body: init.body } : {}),
      });
      return Promise.resolve(
        url === NAMES_URL ? json(names) : respond(url, init),
      );
    }),
  );
  const create = ModelRuntime.create.bind(ModelRuntime);
  vi.spyOn(ModelRuntime, "create").mockImplementation((options) =>
    create({ ...options, allowModelNetwork: false }),
  );
  service = createService(` ${KEY}\n`);
});

afterEach(async () => {
  // Let a check still under way finish against the stub, not the network.
  await service.discoverOctavoModels(agentDir);
  service.dispose();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await rm(agentDir, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 50,
  });
});

describe("Octavo models", () => {
  it("offers no key by itself, but keeps a saved one until it is removed", async () => {
    const isOffered = async () =>
      (await service.getModelCatalog(agentDir)).providers.some(
        (provider) => provider.id === "octavo",
      );
    expect(await isOffered()).toBe(false);
    await service.loginProvider(agentDir, "login", "octavo", "api_key");
    expect(await isOffered()).toBe(true);
    expect(await octavoModels()).toHaveLength(2);
    await service.logoutProvider(agentDir, "octavo");
    expect(await isOffered()).toBe(false);
  });

  it("offers a key when asked to, without contacting Octavo before there is one", async () => {
    vi.stubEnv("PINE_OCTAVO_KEY", "1");
    const catalog = await service.getModelCatalog(agentDir);
    expect(
      catalog.providers.find((provider) => provider.id === "octavo"),
    ).toMatchObject({
      name: "Octavo by Aldine",
      configured: false,
      isCustom: false,
      authMethods: [{ type: "api_key" }],
    });
    expect(requests).toEqual([]);
    expect(await service.getOctavoUsage(agentDir)).toEqual({
      status: "not-connected",
    });
    expect(requests).toEqual([]);
  });

  it("saves an accepted key and lists its models under their own names", async () => {
    await service.loginProvider(agentDir, "login", "octavo", "api_key");
    const auth = JSON.parse(
      await readFile(path.join(agentDir, "auth.json"), "utf8"),
    ) as Record<string, { key: string }>;
    expect(auth.octavo.key).toBe(KEY);

    const models = await octavoModels();
    expect(models.map((model) => model.id)).toEqual(["GPT-6.3 Astra", FISH]);
    // A name Pine knows brings its limits; any other stays on plain defaults.
    expect(models[0]).toMatchObject({ reasoning: true });
    expect(models[0].contextWindow).toBeGreaterThan(128_000);
    expect(models[0].input).toContain("image");
    expect(models[1]).toMatchObject({
      name: FISH,
      reasoning: false,
      input: ["text"],
      contextWindow: 128_000,
    });
    expect(new Set(requests.map(({ url }) => url))).toEqual(
      new Set([MODELS_URL, DETAILS_URL, NAMES_URL]),
    );
    // The key goes to Octavo and nowhere else.
    for (const { url, authorization } of requests)
      expect(authorization).toBe(url === NAMES_URL ? null : `Bearer ${KEY}`);
    expect(requests.filter(({ url }) => url === NAMES_URL)).toHaveLength(1);
    expect(
      JSON.stringify(await service.getModelCatalog(agentDir)),
    ).not.toContain(KEY);
  });

  it("shows the models.dev name of a real model id", async () => {
    names = {
      "openai/gpt-6.3-astra": { name: "GPT-6.3 Astra" },
      "somewhere/brand-new": { name: "Brand New" },
    };
    respond = () => modelList("gpt-6.3-astra", "somewhere/brand-new", FISH);
    await saveKey();
    const models = await octavoModels();
    expect(models.map(({ id, name }) => [id, name])).toEqual([
      ["gpt-6.3-astra", "GPT-6.3 Astra"],
      ["somewhere/brand-new", "Brand New"],
      [FISH, FISH],
    ]);
    expect(models[0].reasoning).toBe(true);
    expect(models[0].contextWindow).toBeGreaterThan(128_000);
  });

  it("names a variant after its model and keeps the id it is called by", async () => {
    names = { "openai/gpt-6.3-astra": { name: "GPT-6.3 Astra" } };
    respond = () => modelList("gpt-6.3-astra:fast", "made-up:fast");
    await saveKey();
    const models = await octavoModels();
    expect(models.map(({ id, name }) => [id, name])).toEqual([
      ["gpt-6.3-astra:fast", "GPT-6.3 Astra (Fast)"],
      ["made-up:fast", "made-up:fast"],
    ]);
    expect(models[0].reasoning).toBe(true);
    expect(models[0].contextWindow).toBeGreaterThan(128_000);
  });

  it("does not save a key Octavo rejects", async () => {
    respond = () => json({ error: {} }, 401);
    await expect(
      service.loginProvider(agentDir, "login", "octavo", "api_key"),
    ).rejects.toThrow("did not accept this key");
    const catalog = await service.getModelCatalog(agentDir);
    expect(catalog.providers.some((provider) => provider.id === "octavo")).toBe(
      false,
    );
  });

  it("keeps the last models when Octavo is out of reach at startup", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await saveKey();
    expect(await octavoModels()).toHaveLength(2);
    service.dispose();
    respond = () => json({}, 502);
    service = createService(KEY);
    expect(await octavoModels()).toHaveLength(2);
  });

  it("finds models added to or removed from the key while running", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await saveKey();
      expect(await octavoModels()).toHaveLength(2);
      respond = () => modelList(FISH, "GPT-6 Luna");
      await service.discoverOctavoModels(agentDir);
      expect((await octavoModels()).map((model) => model.id)).toContain(
        "GPT-6.3 Astra",
      );
      vi.setSystemTime(Date.now() + 61_000);
      expect(await service.discoverOctavoModels(agentDir)).toEqual({
        connected: true,
      });
      expect((await octavoModels()).map((model) => model.id)).toEqual([
        FISH,
        "GPT-6 Luna",
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("takes each model's parameters from Octavo's own description", async () => {
    await saveKey();
    let detailsStatus = 200;
    respond = (url) =>
      url === DETAILS_URL
        ? json(
            {
              data: [
                {
                  model_name: FISH,
                  litellm_params: { model: "deepseek/deepseek-flash" },
                  model_info: { mode: "chat", supports_reasoning: true },
                },
                {
                  model_name: "drawing",
                  model_info: { mode: "image_generation" },
                },
              ],
            },
            detailsStatus,
          )
        : modelList(FISH, "drawing");
    const expected = {
      id: FISH,
      name: FISH,
      reasoning: true,
      contextWindow: 1_000_000,
      input: ["text", "image"],
      supportedThinkingLevels: ["off", "low", "high", "max"],
    };
    expect(await octavoModels()).toMatchObject([expected]);

    // A hiccup of the description keeps what it said before.
    detailsStatus = 502;
    await service.refreshModelCatalog(agentDir).catch(() => undefined);
    expect((await octavoModels())[0]).toMatchObject(expected);
  });

  it("stays a built-in service when a model is added to it by hand", async () => {
    await saveKey();
    await service.addCustomModel(agentDir, {
      providerMode: "existing",
      providerId: "octavo",
      modelId: "Extra",
      contextWindow: 64_000,
      maxTokens: 8_000,
      thinkingLevels: ["off"],
      vision: false,
    });
    const catalog = await service.getModelCatalog(agentDir);
    expect(
      catalog.providers.find((provider) => provider.id === "octavo"),
    ).toMatchObject({ isCustom: false, configured: true });
    expect((await octavoModels()).map((model) => model.id)).toContain("Extra");
  });

  it("streams chat completions with the model name unchanged", async () => {
    await saveKey();
    const runtime = await service.getModelRuntime(agentDir);
    const model = runtime.getModel("octavo", FISH);
    const chunk = (delta: object, finish: string | null) =>
      `data: ${JSON.stringify({
        id: "1",
        object: "chat.completion.chunk",
        created: 1,
        model: FISH,
        choices: [{ index: 0, delta, finish_reason: finish }],
      })}\n\n`;
    respond = () =>
      new Response(
        `${chunk({ role: "assistant", content: "你好" }, null)}${chunk({}, "stop")}data: [DONE]\n\n`,
        { headers: { "content-type": "text/event-stream" } },
      );
    const message = await runtime.completeSimple(model!, {
      systemPrompt: "Be brief.",
      messages: [{ role: "user", content: "Hi", timestamp: 1 }],
    });
    expect(message.content).toMatchObject([{ type: "text", text: "你好" }]);
    const chat = requests.find(({ url }) => url === CHAT_URL);
    expect(chat?.authorization).toBe(`Bearer ${KEY}`);
    expect(JSON.parse(chat?.body ?? "{}")).toMatchObject({
      model: FISH,
      stream: true,
      messages: [{ role: "system" }, { role: "user" }],
    });
  });

  it("names the conversation on every chat request", async () => {
    await saveKey();
    const runtime = await service.getModelRuntime(agentDir);
    const model = runtime.getModel("octavo", FISH)!;
    const context = {
      messages: [{ role: "user" as const, content: "Hi", timestamp: 1 }],
    };
    respond = () =>
      new Response("data: [DONE]\n\n", {
        headers: { "content-type": "text/event-stream" },
      });
    await runtime.completeSimple(model, context, { sessionId: "chat-1" });
    await runtime.completeSimple(model, context, { sessionId: "chat-1" });
    // One-off calls, such as titles, go through either entry point.
    await runtime.completeSimple(model, context);
    await runtime.complete(model, context);

    const sessions = requests
      .filter(({ url }) => url === CHAT_URL)
      .map(({ session }) => session);
    expect(sessions.slice(0, 2)).toEqual(["chat-1", "chat-1"]);
    expect(sessions[2]).toMatch(/^[0-9a-f-]{36}$/);
    expect(sessions[3]).toMatch(/^[0-9a-f-]{36}$/);
    expect(sessions[3]).not.toBe(sessions[2]);
  });
});

describe("Octavo usage", () => {
  const usageWith = async (response: () => Response) => {
    await saveKey();
    respond = (url) => (url === INFO_URL ? response() : modelList(FISH));
    return service.getOctavoUsage(agentDir);
  };

  it("reads the key's own figures", async () => {
    const info = {
      key_alias: "demo",
      spend: 12.5,
      max_budget: 50,
      budget_duration: "30d",
      budget_reset_at: "2027-01-01T00:00:00+00:00",
      rpm_limit: 60,
      tpm_limit: null,
    };
    expect(await usageWith(() => json({ key: "hashed", info }))).toEqual({
      status: "ready",
      usage: {
        keyName: "demo",
        spent: 12.5,
        limit: 50,
        resetPeriod: "30d",
        resetAt: "2027-01-01T00:00:00.000Z",
        requestsPerMinute: 60,
      },
    });
    expect(requests.find(({ url }) => url === INFO_URL)?.authorization).toBe(
      `Bearer ${KEY}`,
    );
  });

  it("reports no limit as null", async () => {
    expect(
      await usageWith(() => json({ info: { spend: 1, max_budget: null } })),
    ).toEqual({ status: "ready", usage: { spent: 1, limit: null } });
  });

  it("reads the limits the key has per stretch of time", async () => {
    const info = {
      spend: 3,
      max_budget: null,
      budget_limits: [
        {
          budget_duration: "7d",
          max_budget: 20,
          reset_at: "2027-01-04T00:00:00+00:00",
        },
        { time_period: "5h", budget_limit: 0.3 },
        { budget_duration: "30d", max_budget: 40 },
        { budget_duration: "1d" },
        { max_budget: 5 },
        "1h",
      ],
      budget_limits_usage: {
        "7d": { current_spend: 25 },
        "5h": { current_spend: 0.1, budget_reset_at: "2027-01-01T05:00:00Z" },
        "12h": { current_spend: 1 },
      },
    };
    expect(await usageWith(() => json({ info }))).toEqual({
      status: "ready",
      usage: {
        spent: 3,
        limit: null,
        budgetWindows: [
          {
            limit: 20,
            spent: 25,
            remaining: 0,
            resetPeriod: "7d",
            resetAt: "2027-01-04T00:00:00.000Z",
          },
          {
            limit: 0.3,
            spent: 0.1,
            remaining: 0.2,
            resetPeriod: "5h",
            resetAt: "2027-01-01T05:00:00.000Z",
          },
          { limit: 40, spent: 0, remaining: 40, resetPeriod: "30d" },
        ],
      },
    });
  });

  it("reads the limits single models have, in Octavo's order", async () => {
    const info = {
      spend: 3,
      max_budget: null,
      model_max_budget: {
        "model-b": { max_budget: 10, budget_duration: "30d" },
        "model-a": { max_budget: 5, budget_duration: "7d" },
        "model-c": { budget_duration: "30d" },
      },
      model_max_budget_usage: {
        "model-d": { current_spend: 4, budget_limit: 2 },
        "model-b": {
          current_spend: 0.1,
          budget_limit: 0.3,
          time_period: "1d",
          budget_reset_at: "2027-01-15T09:36:03.789000+00:00",
        },
      },
    };
    expect(await usageWith(() => json({ info }))).toEqual({
      status: "ready",
      usage: {
        spent: 3,
        limit: null,
        modelBudgets: [
          {
            model: "model-b",
            limit: 0.3,
            spent: 0.1,
            remaining: 0.2,
            resetPeriod: "1d",
            resetAt: "2027-01-15T09:36:03.789Z",
          },
          {
            model: "model-a",
            limit: 5,
            spent: 0,
            remaining: 5,
            resetPeriod: "7d",
          },
          { model: "model-d", limit: 2, spent: 4, remaining: 0 },
        ],
      },
    });
  });

  it.each([
    {},
    { model_max_budget: {}, model_max_budget_usage: {} },
    { model_max_budget: null, model_max_budget_usage: null },
    { budget_limits: null, budget_limits_usage: null },
    { budget_limits: [], budget_limits_usage: {} },
    { budget_limits: { "5h": 5 }, budget_limits_usage: [] },
    { model_max_budget: [1], model_max_budget_usage: "none" },
    { model_max_budget: { a: null, b: { max_budget: "5" } } },
  ])(
    "keeps the key's own figures without separate limits (%#)",
    async (extra) => {
      const info = { spend: 1, max_budget: 50, ...extra };
      const result = await usageWith(() => json({ info }));
      expect(result).toStrictEqual({
        status: "ready",
        usage: { spent: 1, limit: 50 },
      });
    },
  );

  it("does not let a model's limit stand in for missing figures", async () => {
    const info = { model_max_budget: { a: { max_budget: 5 } } };
    expect(await usageWith(() => json({ info }))).toEqual({
      status: "failed",
      problem: "unavailable",
    });
  });

  it.each([
    [() => json({}, 401), "invalid-key"],
    [() => json({}, 403), "not-allowed"],
    [() => json({}, 502), "unavailable"],
    [() => json({ info: { max_budget: 50 } }), "unavailable"],
  ] as const)(
    "never turns a failure into figures (%#)",
    async (response, problem) => {
      expect(await usageWith(response)).toEqual({ status: "failed", problem });
    },
  );

  it("does not send another server's key to Octavo", async () => {
    await writeFile(
      path.join(agentDir, "models.json"),
      JSON.stringify({
        providers: {
          octavo: {
            baseUrl: "https://elsewhere.test/v1",
            api: "openai-completions",
            apiKey: "sk-elsewhere",
            models: [{ id: "other" }],
          },
        },
      }),
    );
    expect(await service.getOctavoUsage(agentDir)).toEqual({
      status: "not-connected",
    });
    expect(requests.some(({ url }) => url.includes("aldine.cn"))).toBe(false);
  });
});

describe("Octavo's other models for a signed-in account", () => {
  it("lists them first, keeps a choice, and drops both on signing out", async () => {
    const image = {
      id: "fish-image",
      name: "Fish Image",
      architecture: { output_modalities: ["image"] },
    };
    respond = (url) =>
      json({ data: url.includes("output_modalities=image") ? [image] : [] });
    await service.setOctavoAccount({
      octavoUrl: "https://octavo.test",
      accessToken: () => Promise.resolve("token"),
    });
    const choice = { modelId: "fish-image", providerId: "octavo-account" };
    await service.selectImageModel(agentDir, choice);
    await expect(
      service.selectImageModel(agentDir, { ...choice, modelId: "gone" }),
    ).rejects.toThrow("not found");

    const catalog = await service.getModelCatalog(agentDir);
    expect(catalog.imageModels?.[0]).toMatchObject({
      id: "fish-image",
      providerId: "octavo-account",
    });
    expect(catalog.imageSelection).toEqual(choice);

    await service.setOctavoAccount(undefined);
    const after = await service.getModelCatalog(agentDir);
    expect(after.imageSelection).toBeUndefined();
    expect(
      after.imageModels?.some(
        ({ providerId }) => providerId === "octavo-account",
      ),
    ).toBe(false);
  });

  it("starts someone who never picked a model on Octavo's defaults", async () => {
    respond = (url) => {
      const kind = new URL(url).searchParams.get("output_modalities");
      return json({
        data: [...(kind ? [] : ["titles"]), "next", "z", "a"].map((name) => ({
          id: `${name}-${kind ?? "chat"}`,
          // First, though Octavo lists them last: never a default all the same.
          test: name === "next",
          specialized: name === "titles",
          badge: name === "z" ? "default" : "unheard-of",
          ...(name === "a" ? { notices: ["retains_data"] } : {}),
          ...(kind ? { architecture: { output_modalities: [kind] } } : {}),
        })),
      });
    };
    const account = {
      octavoUrl: "https://octavo.test",
      accessToken: () => Promise.resolve("token"),
    };
    await service.setOctavoAccount(account);
    await service.getModelCatalog(agentDir);
    await service.setOctavoAccount(account);
    const catalog = await service.getModelCatalog(agentDir);
    expect(
      catalog.models
        .filter(({ providerId }) => providerId === "octavo-account")
        .map(({ id, tier, specialized, notices, isTest }) => [
          id,
          tier,
          specialized,
          notices,
          isTest,
        ]),
    ).toEqual([
      ["titles-chat", undefined, true, undefined, undefined],
      ["next-chat", undefined, undefined, undefined, true],
      ["z-chat", "default", undefined, undefined, undefined],
      ["a-chat", undefined, undefined, ["retains_data"], undefined],
    ]);
    expect(catalog.selection).toMatchObject({
      modelId: "z-chat",
      providerId: "octavo-account",
    });
    expect(catalog.imageSelection).toEqual({
      modelId: "z-image",
      providerId: "octavo-account",
    });
    expect(catalog.videoSelection).toBeUndefined();

    await service.selectModel(agentDir, "octavo-account", "a-chat", "off");
    expect((await service.getModelCatalog(agentDir)).selection?.modelId).toBe(
      "a-chat",
    );
  });

  it("uses what Octavo recommends for work without a pick, and saves none of it", async () => {
    let recommended: Record<string, string[]> = {};
    respond = (url) =>
      new URL(url).searchParams.has("output_modalities")
        ? json({ data: [] })
        : json({
            data: ["chat", "small", "strict"].map((id) => ({
              id,
              recommended_for: recommended[id],
            })),
          });
    const account = {
      octavoUrl: "https://octavo.test",
      accessToken: () => Promise.resolve("token"),
    };
    const inUse = async () => {
      await service.setOctavoAccount(account);
      const runtime = await service.getModelRuntime(agentDir);
      const models = await Promise.all([
        service.utilityModel(agentDir, runtime),
        service.approvalModel(agentDir, runtime),
        service.promptRewriteModel(agentDir, runtime),
        service.liveTranslationModel(agentDir, runtime),
      ]);
      return models.map((model) => model?.id);
    };
    await service.setOctavoAccount(account);
    await service.getModelRuntime(agentDir);
    await service.setOctavoAccount(account);
    await service.getModelCatalog(agentDir);
    expect(await inUse()).toEqual(["chat", "chat", "chat", "chat"]);

    recommended = { small: ["title", "unheard-of"], strict: ["approval"] };
    expect(await inUse()).toEqual(["small", "strict", "small", "small"]);
    const catalog = await service.getModelCatalog(agentDir);
    expect(catalog.utilitySelection?.modelId).toBe("small");
    expect(catalog.approvalSelection?.modelId).toBe("strict");
    expect(catalog.promptRewriteSelection).toBeUndefined();

    // Another recommendation takes effect: the last one was not saved.
    recommended = { chat: ["title"] };
    expect(await inUse()).toEqual(["chat", "chat", "chat", "chat"]);

    // A pick stays, whatever is recommended.
    recommended = { small: ["title", "approval"] };
    await service.selectUtilityModel(agentDir, {
      providerId: "octavo-account",
      modelId: "strict",
    });
    expect(await inUse()).toEqual(["strict", "small", "strict", "strict"]);
  });

  it("follows Octavo's recommendation after a pick of it, but not after another pick", async () => {
    let approval = "a";
    respond = (url) =>
      new URL(url).searchParams.has("output_modalities")
        ? json({ data: [] })
        : json({
            data: ["chat", "a", "b"].map((id) => ({
              id,
              recommended_for: id === approval ? ["approval"] : [],
            })),
          });
    const runtime = await service.getModelRuntime(agentDir);
    const recommend = async (id: string) => {
      approval = id;
      await service.setOctavoAccount({
        octavoUrl: "https://octavo.test",
        accessToken: () => Promise.resolve("token"),
      });
    };
    const pick = (modelId: string) =>
      service.selectApprovalModel(agentDir, {
        providerId: "octavo-account",
        modelId,
      });
    const used = async () =>
      (await service.approvalModel(agentDir, runtime))?.id;

    await recommend("a");
    await pick("a");
    await recommend("b");
    expect(await used()).toBe("b");

    // Picked while something else was recommended: it stays.
    await pick("a");
    expect(await used()).toBe("a");
    await recommend("chat");
    expect(await used()).toBe("a");
  });

  describe("for an account from before picks could follow Octavo", () => {
    const settingsFile = () => path.join(agentDir, "pine-settings.json");
    const saved = async () =>
      JSON.parse(await readFile(settingsFile(), "utf8")) as Record<
        string,
        unknown
      >;
    const connect = (isRestored: boolean) =>
      service.setOctavoAccount({
        octavoUrl: "https://octavo.test",
        accessToken: () => Promise.resolve("token"),
        isRestored,
      });
    const media = (id: string, kind: string) => ({
      id,
      architecture: { output_modalities: [kind] },
    });
    const old = { providerId: "octavo-account", modelId: "old" };
    const pick = (modelId: string) => ({
      providerId: "octavo-account",
      modelId,
      followsOctavo: true,
    });
    let hasMedia: boolean;

    beforeEach(async () => {
      hasMedia = true;
      respond = (url) => {
        const kind = new URL(url).searchParams.get("output_modalities");
        if (kind)
          return json({ data: hasMedia ? [media(`${kind}-1`, kind)] : [] });
        return json({
          data: [
            { id: "special", specialized: true, recommended_for: ["approval"] },
            { id: "chat" },
            { id: "old" },
          ],
        });
      };
      await writeFile(
        settingsFile(),
        JSON.stringify({
          approvalModel: old,
          promptRewriteModel: old,
          defaultSessionModel: old,
          autoApproval: { strategy: "decisions", decisionsModel: "x/y" },
        }),
      );
    });

    it("applies Octavo's whole setup once", async () => {
      await service.getModelRuntime(agentDir);
      await connect(true);
      expect(await saved()).toEqual({
        approvalModel: pick("special"),
        // Octavo names none for it, so the user's stays.
        promptRewriteModel: old,
        imageModel: pick("image-1"),
        defaultSessionModel: { providerId: "octavo-account", modelId: "chat" },
        autoApproval: {
          strategy: "decisions",
          decisionsModel: "decisions-1",
          decisionsProviderId: "octavo-account",
          followsOctavo: true,
        },
        octavoSetupMoved: true,
      });
      expect((await service.getModelCatalog(agentDir)).selection?.modelId).toBe(
        "chat",
      );

      await service.selectApprovalModel(agentDir, old);
      await connect(true);
      expect((await saved()).approvalModel).toEqual({
        ...old,
        followsOctavo: false,
      });
    });

    it("also applies it when the account came before the models were asked for", async () => {
      await connect(true);
      await service.getModelRuntime(agentDir);
      await service.discoverOctavoModels(agentDir);
      expect((await saved()).approvalModel).toEqual(pick("special"));
    });

    it("changes nothing for a new sign-in, now or later", async () => {
      await service.getModelRuntime(agentDir);
      await connect(false);
      await connect(true);
      expect((await saved()).approvalModel).toEqual(old);
    });

    it("waits for a start at which Octavo's lists can be read", async () => {
      hasMedia = false;
      await service.getModelRuntime(agentDir);
      await connect(true);
      expect((await saved()).approvalModel).toEqual(old);
      hasMedia = true;
      await connect(true);
      expect((await saved()).approvalModel).toEqual(pick("special"));
    });
  });

  it("moves work beside the chat to the new recommendation once Octavo drops its model", async () => {
    let offered: Record<string, string[]> = { chat: [], old: ["approval"] };
    const asked: string[] = [];
    respond = (url, init) => {
      if (url.endsWith("/chat/completions")) {
        const { model } = JSON.parse(init?.body as string) as { model: string };
        asked.push(model);
        return model in offered
          ? new Response(
              `data: ${JSON.stringify({ id: "1", choices: [{ index: 0, delta: { content: "ok" }, finish_reason: "stop" }], usage: { prompt_tokens: 9, completion_tokens: 2, total_tokens: 11 } })}\n\ndata: [DONE]\n\n`,
              { headers: { "content-type": "text/event-stream" } },
            )
          : json({ error: { code: "model_not_found", message: "Gone." } }, 404);
      }
      return new URL(url).searchParams.has("output_modalities")
        ? json({ data: [] })
        : json({
            data: Object.entries(offered).map(([id, recommended_for]) => ({
              id,
              recommended_for,
            })),
          });
    };
    const runtime = await service.getModelRuntime(agentDir);
    await service.setOctavoAccount({
      octavoUrl: "https://octavo.test",
      accessToken: () => Promise.resolve("token"),
    });
    await service.selectApprovalModel(agentDir, {
      providerId: "octavo-account",
      modelId: "old",
    });
    const old = (await service.approvalModel(agentDir, runtime))!;
    expect(old.id).toBe("old");
    const ask = async () => {
      const events = [];
      for await (const event of service.streamTask(
        agentDir,
        runtime,
        "approval",
        old,
        { messages: [{ role: "user", content: "Hi", timestamp: 0 }] },
        () => ({}),
      ))
        events.push(event);
      return events.at(-1);
    };

    offered = { chat: [], new: ["approval"] };
    expect(await ask()).toMatchObject({
      type: "done",
      message: { model: "new" },
    });
    expect(asked).toEqual(["old", "new"]);
    // Only the reply that came is noted, under the model that gave it.
    const ledger = path.join(agentDir, USAGE_LEDGER_DIRECTORY);
    const notes = await Promise.all(
      (await readdir(ledger)).map((name) =>
        readFile(path.join(ledger, name), "utf8"),
      ),
    );
    expect(notes.join("").trim().split("\n")).toHaveLength(1);
    expect(JSON.parse(notes[0])).toMatchObject({
      type: "usage",
      kind: "approval",
      provider: "octavo-account",
      model: "new",
      usage: { totalTokens: 11 },
    });
    // Later work goes straight to it, and Settings shows it.
    expect((await service.approvalModel(agentDir, runtime))?.id).toBe("new");
    expect(
      (await service.getModelCatalog(agentDir)).approvalSelection?.modelId,
    ).toBe("new");

    // With nothing left to turn to, the failure stands.
    offered = {};
    expect(await ask()).toMatchObject({ type: "error" });
  });

  it("never puts Octavo in place of another service's model", async () => {
    respond = (url) =>
      new URL(url).searchParams.has("output_modalities")
        ? json({ data: [] })
        : url === MODELS_URL
          ? modelList("mine")
          : json({
              data: [{ id: "small", recommended_for: ["title", "approval"] }],
            });
    await saveKey();
    await service.setOctavoAccount({
      octavoUrl: "https://octavo.test",
      accessToken: () => Promise.resolve("token"),
    });
    const runtime = await service.getModelRuntime(agentDir);
    await service.discoverOctavoModels(agentDir);
    await service.selectModel(agentDir, "octavo", "mine", "off");
    expect((await service.utilityModel(agentDir, runtime))?.id).toBe("mine");
    expect((await service.approvalModel(agentDir, runtime))?.id).toBe("mine");
  });
});
