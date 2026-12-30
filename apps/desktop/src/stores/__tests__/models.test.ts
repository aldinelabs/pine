import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { effect } from "vue";
import type { PineModelCatalog, PineModelDescriptor } from "@/shared/models";
import {
  MODEL_FAVORITES_STORAGE_KEY,
  MODEL_RECENTS_STORAGE_KEY,
  defaultThinkingLevel,
  pineModelKey,
  useModelsStore,
} from "../models";

const alpha: PineModelDescriptor = {
  api: "test",
  contextWindow: 128_000,
  id: "alpha",
  input: ["text"],
  maxTokens: 8_192,
  name: "Alpha",
  providerId: "provider",
  providerName: "Provider",
  reasoning: true,
  supportedThinkingLevels: ["off", "high"],
};

const beta: PineModelDescriptor = {
  ...alpha,
  id: "beta",
  name: "Beta",
};

const catalog: PineModelCatalog = {
  models: [alpha, beta],
  providers: [
    {
      authMethods: [{ label: "API key", type: "api_key" }],
      configured: true,
      id: "provider",
      modelCount: 2,
      name: "Provider",
    },
  ],
};

beforeEach(() => {
  window.localStorage.clear();
  setActivePinia(createPinia());
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      getModelCatalog: vi.fn().mockResolvedValue(catalog),
      logoutProvider: vi.fn().mockResolvedValue({ disposed: true }),
      selectImageModel: vi.fn().mockResolvedValue({ updated: true }),
      selectModel: vi.fn().mockResolvedValue(undefined),
      selectUtilityModel: vi.fn().mockResolvedValue({ updated: true }),
      selectApprovalModel: vi.fn().mockResolvedValue({ updated: true }),
      selectDefaultModel: vi.fn().mockResolvedValue({ updated: true }),
    },
  });
});

describe("models store lists", () => {
  it("shows Octavo's models rather than recent ones without favorites", async () => {
    const store = useModelsStore();
    const fish = { ...alpha, id: "fish", providerId: "octavo-account" };
    const titles = { ...fish, id: "titles", specialized: true };
    store.catalog = {
      models: [alpha, titles, fish],
      providers: [
        ...catalog.providers,
        { ...catalog.providers[0], id: "octavo-account", name: "Octavo" },
      ],
    };
    await store.select(alpha);
    expect(store.featuredModels).toEqual([fish]);
    expect(store.pinnedOctavoModels).toEqual([]);
    store.toggleFavorite(alpha);
    expect(store.featuredModels).toEqual([alpha]);
    expect(store.pinnedOctavoModels).toEqual([fish]);

    store.setOctavoInMenu(false);
    expect(store.pinnedOctavoModels).toEqual([]);
    setActivePinia(createPinia());
    expect(useModelsStore().isOctavoInMenu).toBe(false);
    store.setOctavoInMenu(true);
    store.toggleFavorite(fish);
    expect(store.pinnedOctavoModels).toEqual([]);
  });

  it("shows recent models until the user has favorites", async () => {
    const store = useModelsStore();
    store.catalog = catalog;

    await store.select(alpha);
    await store.select(beta);

    expect(store.recentModels).toEqual([beta, alpha]);
    expect(store.featuredModels).toEqual([beta, alpha]);
    expect(
      JSON.parse(localStorage.getItem(MODEL_RECENTS_STORAGE_KEY) ?? "[]"),
    ).toEqual([pineModelKey(beta), pineModelKey(alpha)]);

    store.toggleFavorite(alpha);

    expect(store.favoriteModels).toEqual([alpha]);
    expect(store.featuredModels).toEqual([alpha]);
    expect(
      JSON.parse(localStorage.getItem(MODEL_FAVORITES_STORAGE_KEY) ?? "[]"),
    ).toEqual([pineModelKey(alpha)]);
  });

  it("makes a conversation's pick the next new session's model without a default", async () => {
    const store = useModelsStore();
    store.catalog = {
      ...catalog,
      selection: {
        providerId: alpha.providerId,
        modelId: alpha.id,
        thinkingLevel: "high",
      },
    };

    await store.select(beta, "off", "session-1");

    expect(store.selection).toEqual({
      providerId: beta.providerId,
      modelId: beta.id,
      thinkingLevel: "off",
    });
    expect(store.selectionFor("session-1")).toEqual(store.selection);
    expect(store.recentModels).toEqual([beta]);
  });

  it("keeps a new session on the default model when a conversation picks another", async () => {
    const store = useModelsStore();
    store.catalog = {
      ...catalog,
      defaultSelection: { providerId: alpha.providerId, modelId: alpha.id },
      selection: {
        providerId: alpha.providerId,
        modelId: alpha.id,
        thinkingLevel: "high",
      },
    };

    await store.select(beta, "off", "019cfe51-7166-79b9-a5b9-c652fcca9eab");

    expect(window.pine.selectModel).toHaveBeenCalledWith({
      providerId: beta.providerId,
      modelId: beta.id,
      sessionId: "019cfe51-7166-79b9-a5b9-c652fcca9eab",
      thinkingLevel: "off",
    });
    expect(store.selection).toEqual({
      providerId: alpha.providerId,
      modelId: alpha.id,
      thinkingLevel: "high",
    });
    expect(store.selectionFor("019cfe51-7166-79b9-a5b9-c652fcca9eab")).toEqual({
      providerId: beta.providerId,
      modelId: beta.id,
      thinkingLevel: "off",
    });
  });

  it("restores favorites from Pine local storage", () => {
    localStorage.setItem(
      MODEL_FAVORITES_STORAGE_KEY,
      JSON.stringify([pineModelKey(beta)]),
    );
    const store = useModelsStore();
    store.catalog = catalog;

    expect(store.favoriteModels).toEqual([beta]);

    store.toggleFavorite(beta);

    expect(store.favoriteModels).toEqual([]);
  });

  it("creates a stable snapshot of favorite model keys", () => {
    const store = useModelsStore();
    store.catalog = catalog;
    store.toggleFavorite(alpha);
    const snapshot = store.favoriteModelKeysSnapshot();

    store.toggleFavorite(alpha);
    store.toggleFavorite(beta);

    expect(snapshot).toEqual([pineModelKey(alpha)]);
    expect(store.favoriteModelKeysSnapshot()).toEqual([pineModelKey(beta)]);
  });

  it("deletes provider credentials through the preload API and reloads", async () => {
    const store = useModelsStore();
    store.catalog = catalog;

    await store.logout("provider");

    expect(window.pine.logoutProvider).toHaveBeenCalledWith({
      providerId: "provider",
    });
    expect(window.pine.getModelCatalog).toHaveBeenCalledOnce();
  });

  it("keeps the published catalog when a reload returns the same payload", async () => {
    const store = useModelsStore();
    const published = { ...catalog, models: [...catalog.models] };
    store.catalog = published;

    await store.load();

    expect(store.catalog).toBe(published);
  });

  it("publishes a catalog whose payload changed", async () => {
    const store = useModelsStore();
    const published = { ...catalog, models: [alpha] };
    store.catalog = published;

    await store.load();

    expect(store.catalog).not.toBe(published);
    expect(store.catalog.models).toEqual(catalog.models);
  });

  it("selects a dedicated utility model without changing the session model", async () => {
    const store = useModelsStore();
    store.catalog = {
      ...catalog,
      selection: {
        providerId: alpha.providerId,
        modelId: alpha.id,
        thinkingLevel: "high",
      },
    };

    await store.selectUtilityModel(beta);

    expect(window.pine.selectUtilityModel).toHaveBeenCalledWith({
      providerId: beta.providerId,
      modelId: beta.id,
    });
    expect(store.selectedModel).toBe(alpha);
    expect(store.utilitySelectedModel).toBe(beta);
  });

  it("sets a default model that new sessions start on, and clears it", async () => {
    const store = useModelsStore();
    store.catalog = {
      ...catalog,
      selection: {
        providerId: alpha.providerId,
        modelId: alpha.id,
        thinkingLevel: "high",
      },
    };

    await store.selectDefaultModel(beta);

    expect(window.pine.selectDefaultModel).toHaveBeenCalledWith({
      selection: { providerId: beta.providerId, modelId: beta.id },
    });
    expect(store.defaultSelectedModel).toBe(beta);
    // The composer of a session not yet started moves to the default too.
    expect(store.selection).toEqual({
      providerId: beta.providerId,
      modelId: beta.id,
      thinkingLevel: "high",
    });

    await store.selectDefaultModel(null);

    expect(window.pine.selectDefaultModel).toHaveBeenLastCalledWith({
      selection: null,
    });
    expect(store.defaultSelection).toBeUndefined();
    expect(store.selectedModel).toBe(beta);
  });

  it("points a new session's composer back at the default model", async () => {
    const store = useModelsStore();
    store.catalog = {
      ...catalog,
      defaultSelection: { providerId: alpha.providerId, modelId: alpha.id },
    };
    await store.select(beta, "off");

    store.restoreDefaultSelection();

    expect(store.selection).toEqual({
      providerId: alpha.providerId,
      modelId: alpha.id,
      thinkingLevel: "off",
    });
  });

  it("restores the thinking level last picked for a model on switching back", async () => {
    const store = useModelsStore();
    store.catalog = catalog;
    await store.select(alpha, "off");
    await store.select(beta, "high");

    await store.select(alpha);

    expect(window.pine.selectModel).toHaveBeenLastCalledWith({
      providerId: alpha.providerId,
      modelId: alpha.id,
      thinkingLevel: "off",
    });
    expect(store.selection?.thinkingLevel).toBe("off");
  });

  it("restores a remembered level from the catalog for a conversation", async () => {
    const store = useModelsStore();
    store.catalog = {
      ...catalog,
      modelThinkingLevels: { provider: { beta: "off", alpha: "max" } },
    };

    await store.select(beta, undefined, "session-1");
    await store.select(alpha, undefined, "session-1");

    expect(window.pine.selectModel).toHaveBeenNthCalledWith(1, {
      providerId: beta.providerId,
      modelId: beta.id,
      sessionId: "session-1",
      thinkingLevel: "off",
    });
    // Alpha does not support "max", so it falls back to its usual default.
    expect(store.selectionFor("session-1")?.thinkingLevel).toBe("high");
  });

  it("points a new session's composer at the default model's remembered level", async () => {
    const store = useModelsStore();
    store.catalog = {
      ...catalog,
      defaultSelection: { providerId: alpha.providerId, modelId: alpha.id },
      modelThinkingLevels: { provider: { alpha: "high" } },
    };
    await store.select(beta, "off");

    store.restoreDefaultSelection();

    expect(store.selection).toEqual({
      providerId: alpha.providerId,
      modelId: alpha.id,
      thinkingLevel: "high",
    });
  });

  it("leaves a new session's composer alone without a default model", async () => {
    const store = useModelsStore();
    store.catalog = catalog;
    await store.select(beta);

    store.restoreDefaultSelection();

    expect(store.selectedModel).toBe(beta);
  });

  it("selects the approval model independently from the utility model", async () => {
    const store = useModelsStore();
    store.catalog = {
      ...catalog,
      utilitySelection: { providerId: alpha.providerId, modelId: alpha.id },
    };

    await store.selectApprovalModel(beta);

    expect(window.pine.selectApprovalModel).toHaveBeenCalledWith({
      providerId: beta.providerId,
      modelId: beta.id,
    });
    expect(store.approvalSelectedModel).toBe(beta);
    expect(store.utilitySelectedModel).toBe(alpha);
  });

  it("selects an image model without changing the chat model", async () => {
    const store = useModelsStore();
    const imageModel = {
      acceptsImageInput: true,
      id: "google/gemini-3-pro-image",
      name: "Google: Nano Banana Pro",
      providerId: "openrouter",
      providerName: "OpenRouter",
      returnsText: true,
    };
    store.catalog = {
      ...catalog,
      imageModels: [imageModel],
      selection: {
        providerId: alpha.providerId,
        modelId: alpha.id,
        thinkingLevel: "high",
      },
    };

    await store.selectImageModel(imageModel);

    expect(window.pine.selectImageModel).toHaveBeenCalledWith({
      providerId: imageModel.providerId,
      modelId: imageModel.id,
    });
    expect(store.selectedModel).toBe(alpha);
    expect(store.imageSelectedModel).toBe(imageModel);
    expect(store.imageSelection).toEqual({
      providerId: imageModel.providerId,
      modelId: imageModel.id,
    });
  });
});

describe("defaultThinkingLevel", () => {
  it.each([
    [["off", "high", "medium"], "medium"],
    [["off", "low", "high"], "high"],
    [["off", "low", "xhigh"], "low"],
    [["off", "max", "xhigh"], "xhigh"],
    [["off", "max"], "max"],
    [["off", "minimal"], "off"],
    [["off"], "off"],
  ] as const)("chooses %s as %s", (supported, expected) => {
    expect(defaultThinkingLevel(supported)).toBe(expected);
  });
});

describe("session model selections", () => {
  it("leaves the selections alone when nothing changes", () => {
    const store = useModelsStore();
    const selection = {
      providerId: "provider",
      modelId: "alpha",
      thinkingLevel: "high" as const,
    };
    let runs = 0;
    effect(() => {
      store.selectionFor("session");
      runs += 1;
    });

    store.setSessionSelection("session", selection);
    expect(runs).toBe(2);
    store.setSessionSelection("session", { ...selection });
    store.setSessionSelection("other", undefined);
    expect(runs).toBe(2);
    expect(store.selectionFor("session")).toEqual(selection);

    store.setSessionSelection("session", { ...selection, modelId: "beta" });
    expect(runs).toBe(3);
    expect(store.selectionFor("session")?.modelId).toBe("beta");
    store.setSessionSelection("session", undefined);
    expect(runs).toBe(4);
    expect(store.selectionFor("session")).toBeUndefined();
  });
});

it("shows the known catalog first, then Octavo's current model list", async () => {
  const octavo = (...ids: string[]): PineModelCatalog => ({
    models: ids.map((id) => ({ ...alpha, id, providerId: "octavo-account" })),
    providers: [
      { ...catalog.providers[0], id: "octavo-account", name: "Octavo" },
    ],
  });
  let discover!: (result: { connected: boolean }) => void;
  const discovered = new Promise<{ connected: boolean }>(
    (resolve) => (discover = resolve),
  );
  const getModelCatalog = vi
    .fn()
    .mockResolvedValueOnce(octavo("old"))
    .mockResolvedValue(octavo("old", "new"));
  Object.assign(window.pine, {
    getModelCatalog,
    discoverOctavoModels: () => discovered,
  });
  const store = useModelsStore();

  await store.load();
  expect(store.models.map(({ id }) => id)).toEqual(["old"]);
  discover({ connected: true });
  await vi.waitFor(() =>
    expect(store.models.map(({ id }) => id)).toEqual(["old", "new"]),
  );
  expect(getModelCatalog).toHaveBeenCalledTimes(2);
});
