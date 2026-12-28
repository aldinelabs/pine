import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ModelRuntime } from "@earendil-works/pi-coding-agent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
const NAMES_URL = "https://models.dev/models.json";
const ACCOUNT = {
  octavoUrl: "https://octavo.test",
  accessToken: () => Promise.resolve("token"),
};

let agentDir: string;
let service: PineModelService;
let names: object;
let respond: (url: string, init?: RequestInit) => Response;
const requests: string[] = [];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
const modelList = (...ids: string[]) =>
  json({ data: ids.map((id) => ({ id })) });

function createService(): PineModelService {
  return new PineModelService({
    emit: vi.fn(),
    getLiveSession: () => undefined,
    getLiveSessions: () => [],
    applyContextCompactionStrategy: vi.fn(),
  });
}

const write = (name: string, content: unknown) =>
  writeFile(path.join(agentDir, name), JSON.stringify(content));
const read = async (name: string) =>
  JSON.parse(await readFile(path.join(agentDir, name), "utf8")) as Record<
    string,
    unknown
  >;
const octavoModels = async () =>
  (await service.getModelCatalog(agentDir)).models.filter(
    (model) => model.providerId === "octavo-account",
  );

beforeEach(async () => {
  agentDir = await mkdtemp(path.join(os.tmpdir(), "pine-octavo-"));
  requests.length = 0;
  names = {};
  respond = () => modelList("GPT-6.3 Astra", FISH);
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : input.toString();
      requests.push(url);
      return Promise.resolve(
        url === NAMES_URL ? json(names) : respond(url, init),
      );
    }),
  );
  const create = ModelRuntime.create.bind(ModelRuntime);
  vi.spyOn(ModelRuntime, "create").mockImplementation((options) =>
    create({ ...options, allowModelNetwork: false }),
  );
  service = createService();
});

afterEach(async () => {
  // Let a check still under way finish against the stub, not the network.
  await service.discoverOctavoModels(agentDir);
  service.dispose();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await rm(agentDir, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 50,
  });
});

describe("Octavo models", () => {
  it("shows the models.dev name of a real model id and of its variant", async () => {
    names = {
      "openai/gpt-6.3-astra": { name: "GPT-6.3 Astra" },
      "somewhere/brand-new": { name: "Brand New" },
    };
    respond = () =>
      modelList(
        "gpt-6.3-astra",
        "gpt-6.3-astra:fast",
        "somewhere/brand-new",
        "made-up:fast",
        FISH,
      );
    await service.setOctavoAccount(ACCOUNT);
    const models = await octavoModels();
    expect(models.map(({ id, name }) => [id, name])).toEqual([
      ["gpt-6.3-astra", "GPT-6.3 Astra"],
      ["gpt-6.3-astra:fast", "GPT-6.3 Astra (Fast)"],
      ["somewhere/brand-new", "Brand New"],
      ["made-up:fast", "made-up:fast"],
      [FISH, FISH],
    ]);
    expect(models[1].reasoning).toBe(true);
    expect(models[1].contextWindow).toBeGreaterThan(128_000);
  });

  it("reads a new account's models again when Pi's own refresh cut the first read off", async () => {
    const runtime = await service.getModelRuntime(agentDir);
    const answer = vi.mocked(fetch).getMockImplementation()!;
    let cutOff = false;
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const response = await answer(input, init);
      const url = input instanceof Request ? input.url : input.toString();
      if (!cutOff && url.endsWith("/v1/models?test=true")) {
        cutOff = true;
        // What registering any provider sets off, arriving late.
        await runtime.refresh({ allowNetwork: false });
      }
      return response;
    });
    await service.setOctavoAccount(ACCOUNT);
    expect(cutOff).toBe(true);
    expect(runtime.getModels("octavo-account")).toHaveLength(2);
  });

  it("does not keep asking for an account that is offered no models", async () => {
    respond = () => modelList();
    await service.setOctavoAccount(ACCOUNT);
    expect(await octavoModels()).toEqual([]);
    expect(
      requests.filter((url) => url.endsWith("/v1/models?test=true")),
    ).toHaveLength(3);
  });

  it("keeps the last models when Octavo is out of reach at startup", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await service.setOctavoAccount(ACCOUNT);
    expect(await octavoModels()).toHaveLength(2);
    service.dispose();
    respond = () => json({}, 502);
    service = createService();
    await service.setOctavoAccount(ACCOUNT);
    expect(await octavoModels()).toHaveLength(2);
  });

  it("sends saved models to Octavo's new address before it was read again", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await service.setOctavoAccount(ACCOUNT);
    expect(await octavoModels()).toHaveLength(2);
    service.dispose();
    expect(JSON.stringify(await read("models-store.json"))).toContain(
      `${ACCOUNT.octavoUrl}/v1`,
    );
    respond = () => json({}, 502);
    service = createService();
    const octavoUrl = "https://octavo.moved.test";
    await service.setOctavoAccount({ ...ACCOUNT, octavoUrl });
    const runtime = await service.getModelRuntime(agentDir);
    const models = runtime.getModels("octavo-account");
    expect(models.map(({ baseUrl }) => baseUrl)).toEqual([
      `${octavoUrl}/v1`,
      `${octavoUrl}/v1`,
    ]);
    requests.length = 0;
    await runtime
      .streamSimple(models[0], {
        messages: [{ role: "user", content: "Hi", timestamp: 0 }],
      })
      .result();
    expect(requests).toContain(`${octavoUrl}/v1/chat/completions`);
  });

  it("finds models added to or removed from the plan while running", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      await service.setOctavoAccount(ACCOUNT);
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
});

describe("a key saved for Octavo before accounts", () => {
  const own = {
    baseUrl: "https://own.test/v1",
    api: "openai-completions",
    apiKey: "sk-own",
    models: [{ id: "own-1" }],
  };
  const retired = { providerId: "octavo", modelId: FISH };
  const saveKey = () =>
    write("auth.json", { octavo: { type: "api_key", key: KEY } });

  it("is noticed, not used, and stays until the user removes it", async () => {
    await saveKey();
    const catalog = await service.getModelCatalog(agentDir);
    expect(catalog.hasRetiredOctavoKey).toBe(true);
    expect(catalog.providers.some(({ id }) => id === "octavo")).toBe(false);
    expect(catalog.models.some((m) => m.providerId === "octavo")).toBe(false);
    expect(JSON.stringify(catalog)).not.toContain(KEY);
    expect(await service.discoverOctavoModels(agentDir)).toEqual({
      connected: false,
    });
    expect(requests.filter((url) => url.includes("aldine.cn"))).toEqual([]);
    expect(await read("auth.json")).toEqual({
      octavo: { type: "api_key", key: KEY },
    });

    await service.logoutProvider(agentDir, "octavo");
    expect(await read("auth.json")).toEqual({});
    expect(
      (await service.getModelCatalog(agentDir)).hasRetiredOctavoKey,
    ).toBeUndefined();
  });

  it("is not reported to someone who never had one", async () => {
    const picks = { approvalModel: { providerId: "own", modelId: "own-1" } };
    await write("models.json", { providers: { own } });
    await write("pine-settings.json", picks);
    const catalog = await service.getModelCatalog(agentDir);
    expect(catalog).not.toHaveProperty("hasRetiredOctavoKey");
    expect(await read("pine-settings.json")).toEqual(picks);
    expect(await read("models.json")).toEqual({ providers: { own } });
  });

  it("leaves no pick of its models behind, and other picks alone", async () => {
    const kept = { providerId: "own", modelId: "own-1" };
    await saveKey();
    await write("models.json", { providers: { own } });
    await write("settings.json", {
      defaultProvider: "octavo",
      defaultModel: FISH,
    });
    await write("pine-settings.json", {
      defaultSessionModel: retired,
      utilityModel: retired,
      approvalModel: kept,
      promptRewriteModel: retired,
      liveTranslationModel: retired,
    });
    const catalog = await service.getModelCatalog(agentDir);
    expect(await read("pine-settings.json")).toEqual({ approvalModel: kept });
    expect(catalog.utilitySelection).toBeUndefined();
    expect(catalog.approvalSelection).toMatchObject(kept);
    expect(catalog.selection?.providerId).not.toBe("octavo");
  });

  it("makes room for Octavo's default model once the account is signed in", async () => {
    await saveKey();
    await write("settings.json", {
      defaultProvider: "octavo",
      defaultModel: FISH,
    });
    respond = () => modelList("first", "second");
    await service.getModelRuntime(agentDir);
    await service.setOctavoAccount(ACCOUNT);
    expect((await service.getModelCatalog(agentDir)).selection).toMatchObject({
      providerId: "octavo-account",
      modelId: "first",
    });
  });

  it("takes along models added to it by hand, which would break every later change", async () => {
    await saveKey();
    await write("models.json", {
      providers: { octavo: { models: [{ id: "Extra" }] }, own },
    });
    const model = {
      contextWindow: 64_000,
      maxTokens: 8_000,
      thinkingLevels: ["off" as const],
      vision: false,
    };
    const catalog = await service.addCustomModel(agentDir, {
      providerMode: "existing",
      providerId: "own",
      modelId: "own-2",
      ...model,
    });
    expect(
      catalog.models
        .filter(({ providerId }) => providerId === "own")
        .map(({ id }) => id)
        .sort(),
    ).toEqual(["own-1", "own-2"]);
    expect(
      Object.keys((await read("models.json")).providers as object),
    ).toEqual(["own"]);
  });

  it("is not confused with a user's own provider of the same id", async () => {
    await write("models.json", { providers: { octavo: own } });
    await write("pine-settings.json", {
      approvalModel: { providerId: "octavo", modelId: "own-1" },
    });
    const catalog = await service.getModelCatalog(agentDir);
    expect(catalog).not.toHaveProperty("hasRetiredOctavoKey");
    expect(catalog.providers.find(({ id }) => id === "octavo")).toMatchObject({
      isCustom: true,
      configured: true,
    });
    expect(catalog.approvalSelection?.modelId).toBe("own-1");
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
      automatic: "default",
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
    expect((await service.getModelCatalog(agentDir)).utilitySelection).toEqual({
      automatic: "session",
      modelId: "chat",
      providerId: "octavo-account",
    });

    recommended = { small: ["title", "unheard-of"], strict: ["approval"] };
    expect(await inUse()).toEqual(["small", "strict", "small", "small"]);
    const catalog = await service.getModelCatalog(agentDir);
    expect(catalog.utilitySelection).toMatchObject({
      automatic: "octavo",
      modelId: "small",
    });
    expect(catalog.approvalSelection).toMatchObject({
      automatic: "octavo",
      modelId: "strict",
    });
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
    expect((await service.getModelCatalog(agentDir)).utilitySelection).toEqual({
      modelId: "strict",
      providerId: "octavo-account",
    });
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
    // The user chose it, so Settings does not call it automatic.
    expect((await service.getModelCatalog(agentDir)).approvalSelection).toEqual(
      { modelId: "b", providerId: "octavo-account" },
    );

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
        : json({
            data: [{ id: "small", recommended_for: ["title", "approval"] }],
          });
    await write("models.json", {
      providers: {
        own: {
          baseUrl: "https://own.test/v1",
          api: "openai-completions",
          apiKey: "sk-own",
          models: [{ id: "mine" }],
        },
      },
    });
    await service.setOctavoAccount(ACCOUNT);
    const runtime = await service.getModelRuntime(agentDir);
    await service.discoverOctavoModels(agentDir);
    await service.selectModel(agentDir, "own", "mine", "off");
    expect((await service.utilityModel(agentDir, runtime))?.id).toBe("mine");
    expect((await service.approvalModel(agentDir, runtime))?.id).toBe("mine");
  });
});
