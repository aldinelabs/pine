import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref, shallowRef } from "vue";
import { randomId } from "@/lib/randomId";
import type {
  AddCustomModelRequest,
  DeleteCustomModelRequest,
  DeleteCustomProviderRequest,
  PineAuthType,
  PineImageModelDescriptor,
  PineVideoModelDescriptor,
  PineModelCatalog,
  PineModelDescriptor,
  PineModelSelection,
  PineProviderAuthNotice,
  PineProviderAuthPrompt,
  PineProviderDescriptor,
  UpdateCustomModelRequest,
  UpdateCustomProviderRequest,
} from "@/shared/models";
import { rememberedThinkingLevel } from "@/shared/models";
import { isOctavoProvider } from "@/shared/octavo";
import { effectiveDecisionsSettings } from "@/shared/decisionsModel";
import type { PineAutoApprovalSettings } from "@/shared/preferences";
import {
  preferenceStorage,
  subscribePreference,
} from "@/lib/preferenceStorage";
import {
  OCTAVO_IN_MODEL_MENU_PREFERENCE_KEY,
  SYNCED_UI_PREFERENCE_KEYS,
} from "@/shared/preferenceStorage";

interface ProviderLoginState {
  authType: PineAuthType;
  error?: string;
  isRunning: boolean;
  loginId: string;
  notices: PineProviderAuthNotice[];
  prompt?: PineProviderAuthPrompt & { promptId: string };
  providerId: string;
}

export const MODEL_FAVORITES_STORAGE_KEY =
  SYNCED_UI_PREFERENCE_KEYS.modelFavorites;
export const MODEL_RECENTS_STORAGE_KEY = "pine.models.recents";
const RECENT_MODEL_LIMIT = 5;
const DEFAULT_THINKING_LEVEL_PRIORITY: readonly PineModelSelection["thinkingLevel"][] =
  ["medium", "high", "low", "xhigh", "max", "off"];

export function pineModelKey(
  model: Pick<PineModelDescriptor, "id" | "providerId">,
): string {
  return JSON.stringify([model.providerId, model.id]);
}

export function defaultThinkingLevel(
  supportedLevels: readonly PineModelSelection["thinkingLevel"][],
): PineModelSelection["thinkingLevel"] {
  return (
    DEFAULT_THINKING_LEVEL_PRIORITY.find((level) =>
      supportedLevels.includes(level),
    ) ?? "off"
  );
}

function readStoredModelKeys(storageKey: string): string[] {
  try {
    const value: unknown = JSON.parse(
      preferenceStorage.getItem(storageKey) ?? "[]",
    );
    return Array.isArray(value)
      ? [
          ...new Set(
            value.filter((item): item is string => typeof item === "string"),
          ),
        ]
      : [];
  } catch {
    return [];
  }
}

function persistModelKeys(storageKey: string, keys: readonly string[]): void {
  try {
    preferenceStorage.setItem(storageKey, JSON.stringify(keys));
  } catch {
    // The model list still works for this session if storage is unavailable.
  }
}

/**
 * The catalog comes back from the main process as fresh objects on every read,
 * so identity comparison can never short-circuit a re-render. Comparing the
 * payload keeps the store from republishing an identical catalog (and dragging
 * every model row through another render pass) each time a picker opens.
 */
function isSameCatalog(
  next: PineModelCatalog,
  current: PineModelCatalog,
): boolean {
  if (
    next.models.length !== current.models.length ||
    next.providers.length !== current.providers.length
  ) {
    return false;
  }
  return JSON.stringify(next) === JSON.stringify(current);
}

export const useModelsStore = defineStore("models", () => {
  const catalog = shallowRef<PineModelCatalog>({ models: [], providers: [] });
  const favoriteModelKeys = ref<string[]>(
    readStoredModelKeys(MODEL_FAVORITES_STORAGE_KEY),
  );
  subscribePreference(MODEL_FAVORITES_STORAGE_KEY, () => {
    favoriteModelKeys.value = readStoredModelKeys(MODEL_FAVORITES_STORAGE_KEY);
  });
  const readOctavoInMenu = () => {
    try {
      return (
        preferenceStorage.getItem(OCTAVO_IN_MODEL_MENU_PREFERENCE_KEY) !==
        "false"
      );
    } catch {
      return true;
    }
  };
  /** Whether the Model menu lists Octavo's models beside favorites too. */
  const isOctavoInMenu = ref(readOctavoInMenu());
  subscribePreference(OCTAVO_IN_MODEL_MENU_PREFERENCE_KEY, () => {
    isOctavoInMenu.value = readOctavoInMenu();
  });
  const recentModelKeys = ref<string[]>(
    readStoredModelKeys(MODEL_RECENTS_STORAGE_KEY),
  );
  const isLoading = ref(false);
  const login = ref<ProviderLoginState | null>(null);
  const sessionSelections = ref<Record<string, PineModelSelection>>({});
  let stopAuthEvents: (() => void) | null = null;

  const models = computed(() => catalog.value.models);
  const providers = computed(() => catalog.value.providers);
  const selection = computed(() => catalog.value.selection);
  const defaultSelection = computed(() => catalog.value.defaultSelection);
  const utilitySelection = computed(() => catalog.value.utilitySelection);
  const approvalSelection = computed(() => catalog.value.approvalSelection);
  const promptRewriteSelection = computed(
    () => catalog.value.promptRewriteSelection,
  );
  const liveTranslationSelection = computed(
    () => catalog.value.liveTranslationSelection,
  );
  const selectedModel = computed(() => {
    const selected = selection.value;
    return selected
      ? models.value.find(
          (model) =>
            model.providerId === selected.providerId &&
            model.id === selected.modelId,
        )
      : undefined;
  });

  function selectionFor(sessionId?: string): PineModelSelection | undefined {
    return sessionId ? sessionSelections.value[sessionId] : selection.value;
  }

  function selectedModelFor(
    sessionId?: string,
  ): PineModelDescriptor | undefined {
    const selected = selectionFor(sessionId);
    return selected
      ? models.value.find(
          (model) =>
            model.providerId === selected.providerId &&
            model.id === selected.modelId,
        )
      : undefined;
  }

  function setSessionSelection(
    sessionId: string,
    nextSelection: PineModelSelection | undefined,
  ): void {
    const current = sessionSelections.value[sessionId];
    if (nextSelection) {
      // Every session-updated event repeats the selection; an unchanged one
      // must not replace the map and wake everything that reads it.
      if (
        current &&
        current.providerId === nextSelection.providerId &&
        current.modelId === nextSelection.modelId &&
        current.thinkingLevel === nextSelection.thinkingLevel
      )
        return;
      sessionSelections.value = {
        ...sessionSelections.value,
        [sessionId]: nextSelection,
      };
      return;
    }
    if (!(sessionId in sessionSelections.value)) return;
    const next = { ...sessionSelections.value };
    delete next[sessionId];
    sessionSelections.value = next;
  }

  function clearSessionSelections(): void {
    sessionSelections.value = {};
  }

  const defaultSelectedModel = computed(() => {
    const selected = defaultSelection.value;
    return selected
      ? models.value.find(
          (model) =>
            model.providerId === selected.providerId &&
            model.id === selected.modelId,
        )
      : undefined;
  });

  /**
   * Points the composer of a session not yet started back at the default
   * model, as the main process does once a new session exists, at the thinking
   * level last picked for that model. Without one, the current level stays
   * when the default model supports it.
   */
  function restoreDefaultSelection(): void {
    const model = defaultSelectedModel.value;
    if (!model) return;
    const current = selection.value;
    if (
      current?.providerId === model.providerId &&
      current.modelId === model.id
    )
      return;
    const thinkingLevel =
      rememberedThinkingLevel(catalog.value.modelThinkingLevels, model) ??
      (current && model.supportedThinkingLevels.includes(current.thinkingLevel)
        ? current.thinkingLevel
        : defaultThinkingLevel(model.supportedThinkingLevels));
    catalog.value = {
      ...catalog.value,
      selection: {
        providerId: model.providerId,
        modelId: model.id,
        thinkingLevel,
      },
    };
  }

  const utilitySelectedModel = computed(() => {
    const selected = utilitySelection.value;
    return selected
      ? models.value.find(
          (model) =>
            model.providerId === selected.providerId &&
            model.id === selected.modelId,
        )
      : undefined;
  });
  const promptRewriteSelectedModel = computed(() => {
    const selected = promptRewriteSelection.value;
    return selected
      ? models.value.find(
          (model) =>
            model.providerId === selected.providerId &&
            model.id === selected.modelId,
        )
      : undefined;
  });
  const liveTranslationSelectedModel = computed(() => {
    const selected = liveTranslationSelection.value;
    return selected
      ? models.value.find(
          (model) =>
            model.providerId === selected.providerId &&
            model.id === selected.modelId,
        )
      : undefined;
  });
  const approvalSelectedModel = computed(() => {
    const selected = approvalSelection.value;
    return selected
      ? models.value.find(
          (model) =>
            model.providerId === selected.providerId &&
            model.id === selected.modelId,
        )
      : undefined;
  });
  const decisionsModels = computed(() => catalog.value.decisionsModels ?? []);
  /** The approval settings with the Decisions model that is really used. */
  function effectiveDecisions(
    settings: PineAutoApprovalSettings,
  ): PineAutoApprovalSettings {
    return effectiveDecisionsSettings(
      settings,
      providers.value.some(
        ({ id, configured }) => id === "openrouter" && configured,
      ),
      decisionsModels.value.filter(({ providerId }) =>
        isOctavoProvider(providerId),
      ),
    );
  }
  const hasRetiredOctavoKey = computed(
    () => catalog.value.hasRetiredOctavoKey === true,
  );
  const imageModels = computed(() => catalog.value.imageModels ?? []);
  const imageSelection = computed(() => catalog.value.imageSelection);
  // OpenRouter, a ChatGPT sign-in for the opt-in subscription source, or an
  // Octavo that has image models, which it lists only while signed in.
  const imageProviderConfigured = computed(
    () =>
      imageModels.value.some((model) => isOctavoProvider(model.providerId)) ||
      providers.value.some(
        (provider) =>
          (provider.id === "openrouter" || provider.id === "openai-codex") &&
          provider.configured,
      ),
  );
  const imageSelectedModel = computed(() => {
    const selected = imageSelection.value;
    return selected
      ? imageModels.value.find(
          (model) =>
            model.providerId === selected.providerId &&
            model.id === selected.modelId,
        )
      : undefined;
  });

  const videoModels = computed(() => catalog.value.videoModels ?? []);
  const videoSelection = computed(() => catalog.value.videoSelection);
  const videoProviderConfigured = computed(
    () =>
      videoModels.value.some((model) => isOctavoProvider(model.providerId)) ||
      providers.value.find((provider) => provider.id === "openrouter")
        ?.configured === true,
  );
  const videoSelectedModel = computed(() => {
    const selected = videoSelection.value;
    return selected
      ? videoModels.value.find(
          (model) =>
            model.providerId === selected.providerId &&
            model.id === selected.modelId,
        )
      : undefined;
  });
  const configuredProviders = computed(() =>
    providers.value.filter((provider) => provider.configured),
  );
  const configuredProviderIds = computed(
    () => new Set(configuredProviders.value.map((provider) => provider.id)),
  );
  /** The models a conversation can use. */
  const availableModelsByKey = computed(
    () =>
      new Map(
        models.value
          .filter(
            (model) =>
              configuredProviderIds.value.has(model.providerId) &&
              !model.specialized,
          )
          .map((model) => [pineModelKey(model), model]),
      ),
  );
  /** Every model of a connected provider that a conversation can use. */
  const availableModels = computed(() => [
    ...availableModelsByKey.value.values(),
  ]);
  const favoriteModels = computed(() =>
    favoriteModelKeys.value.flatMap((key) => {
      const model = availableModelsByKey.value.get(key);
      return model ? [model] : [];
    }),
  );
  const recentModels = computed(() =>
    recentModelKeys.value.flatMap((key) => {
      const model = availableModelsByKey.value.get(key);
      return model ? [model] : [];
    }),
  );
  const octavoModels = computed(() =>
    availableModels.value.filter(({ providerId }) =>
      isOctavoProvider(providerId),
    ),
  );
  /** The Model menu's short list: Octavo's models stand in for favorites. */
  const featuredModels = computed(
    () =>
      [favoriteModels.value, octavoModels.value, recentModels.value].find(
        (list) => list.length > 0,
      ) ?? [],
  );
  /** Octavo's models the Model menu lists after favorites, each only once. */
  const pinnedOctavoModels = computed(() =>
    isOctavoInMenu.value && favoriteModels.value.length > 0
      ? octavoModels.value.filter((model) => !isFavorite(model))
      : [],
  );

  function setOctavoInMenu(enabled: boolean): void {
    isOctavoInMenu.value = enabled;
    try {
      preferenceStorage.setItem(
        OCTAVO_IN_MODEL_MENU_PREFERENCE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }

  function recordRecent(model: PineModelDescriptor): void {
    const key = pineModelKey(model);
    const next = [
      key,
      ...recentModelKeys.value.filter((candidate) => candidate !== key),
    ].slice(0, RECENT_MODEL_LIMIT);
    if (
      next.length === recentModelKeys.value.length &&
      next.every(
        (candidate, index) => candidate === recentModelKeys.value[index],
      )
    ) {
      return;
    }
    recentModelKeys.value = next;
    persistModelKeys(MODEL_RECENTS_STORAGE_KEY, recentModelKeys.value);
  }

  function isFavorite(model: PineModelDescriptor): boolean {
    return favoriteModelKeys.value.includes(pineModelKey(model));
  }

  function favoriteModelKeysSnapshot(): readonly string[] {
    return [...favoriteModelKeys.value];
  }

  function toggleFavorite(model: PineModelDescriptor): void {
    const key = pineModelKey(model);
    favoriteModelKeys.value = isFavorite(model)
      ? favoriteModelKeys.value.filter((candidate) => candidate !== key)
      : [...favoriteModelKeys.value, key];
    persistModelKeys(MODEL_FAVORITES_STORAGE_KEY, favoriteModelKeys.value);
  }

  function connectAuthEvents(): void {
    if (stopAuthEvents) return;
    stopAuthEvents = window.pine.onProviderAuthEvent((event) => {
      if (!login.value || event.loginId !== login.value.loginId) return;
      if (event.type === "provider-auth-prompt") {
        login.value.prompt = {
          ...event.prompt,
          promptId: event.promptId,
        };
      } else {
        login.value.notices.push(event.notice);
      }
    });
  }

  /** Shows the known catalog at once, then Octavo's current model list. */
  async function load(): Promise<void> {
    await loadCatalog();
    void discoverOctavoModels();
  }

  /** Loads the models and waits for Octavo's current list. */
  async function loadWithOctavo(): Promise<void> {
    await loadCatalog();
    await discoverOctavoModels();
  }

  /** The known models stay when Octavo cannot be reached. */
  async function discoverOctavoModels(): Promise<void> {
    const isConnected = providers.value.some(
      ({ id, configured }) => configured && isOctavoProvider(id),
    );
    if (!isConnected) return;
    try {
      const { connected } = await window.pine.discoverOctavoModels();
      if (connected) await loadCatalog();
    } catch {
      // The next time a model list opens, Pine looks again.
    }
  }

  async function loadCatalog(): Promise<void> {
    isLoading.value = true;
    try {
      const nextCatalog = await window.pine.getModelCatalog();
      if (!isSameCatalog(nextCatalog, catalog.value)) {
        catalog.value = nextCatalog;
      }
      const selected = selectedModel.value;
      if (selected) recordRecent(selected);
    } finally {
      isLoading.value = false;
    }
  }

  async function addCustomModel(input: AddCustomModelRequest): Promise<void> {
    catalog.value = await window.pine.addCustomModel(input);
  }

  async function updateCustomModel(
    input: UpdateCustomModelRequest,
  ): Promise<void> {
    catalog.value = await window.pine.updateCustomModel(input);
  }

  async function deleteCustomModel(
    input: DeleteCustomModelRequest,
  ): Promise<void> {
    catalog.value = await window.pine.deleteCustomModel(input);
  }

  async function updateCustomProvider(
    input: UpdateCustomProviderRequest,
  ): Promise<void> {
    catalog.value = await window.pine.updateCustomProvider(input);
  }

  async function deleteCustomProvider(
    input: DeleteCustomProviderRequest,
  ): Promise<void> {
    catalog.value = await window.pine.deleteCustomProvider(input);
  }

  async function select(
    model: PineModelDescriptor,
    thinkingLevel?: PineModelSelection["thinkingLevel"],
    sessionId?: string,
  ): Promise<void> {
    const nextThinkingLevel =
      thinkingLevel ??
      rememberedThinkingLevel(catalog.value.modelThinkingLevels, model) ??
      defaultThinkingLevel(model.supportedThinkingLevels);
    await window.pine.selectModel({
      providerId: model.providerId,
      modelId: model.id,
      ...(sessionId ? { sessionId } : {}),
      thinkingLevel: nextThinkingLevel,
    });
    const nextSelection: PineModelSelection = {
      providerId: model.providerId,
      modelId: model.id,
      thinkingLevel: nextThinkingLevel,
    };
    // The main process remembers this level for the model, and without a
    // default model also makes a session's pick the one the next new session
    // starts on; mirror both so they apply without a catalog reload.
    const levels = catalog.value.modelThinkingLevels ?? {};
    const followsPick = !sessionId || !catalog.value.defaultSelection;
    catalog.value = {
      ...catalog.value,
      ...(followsPick ? { selection: nextSelection } : {}),
      modelThinkingLevels: {
        ...levels,
        [model.providerId]: {
          ...levels[model.providerId],
          [model.id]: nextThinkingLevel,
        },
      },
    };
    if (sessionId) setSessionSelection(sessionId, nextSelection);
    recordRecent(model);
  }

  async function setThinkingLevel(
    thinkingLevel: PineModelSelection["thinkingLevel"],
    sessionId?: string,
  ): Promise<void> {
    const model = selectedModelFor(sessionId);
    if (!model) return;
    await select(model, thinkingLevel, sessionId);
  }

  /** Every new session starts on `model`; `null` goes back to the last pick. */
  async function selectDefaultModel(
    model: PineModelDescriptor | null,
  ): Promise<void> {
    await window.pine.selectDefaultModel({
      selection: model
        ? { providerId: model.providerId, modelId: model.id }
        : null,
    });
    const next = { ...catalog.value };
    if (model)
      next.defaultSelection = {
        providerId: model.providerId,
        modelId: model.id,
      };
    else delete next.defaultSelection;
    catalog.value = next;
    restoreDefaultSelection();
    await refreshOctavoChoices();
  }

  /**
   * What Octavo recommends for work without a picked model depends on the
   * default and the title model.
   */
  async function refreshOctavoChoices(): Promise<void> {
    if (models.value.some(({ providerId }) => isOctavoProvider(providerId)))
      await loadCatalog();
  }

  async function selectUtilityModel(model: PineModelDescriptor): Promise<void> {
    await window.pine.selectUtilityModel({
      providerId: model.providerId,
      modelId: model.id,
    });
    catalog.value = {
      ...catalog.value,
      utilitySelection: {
        providerId: model.providerId,
        modelId: model.id,
      },
    };
    await refreshOctavoChoices();
  }

  async function selectApprovalModel(
    model: PineModelDescriptor,
  ): Promise<void> {
    await window.pine.selectApprovalModel({
      providerId: model.providerId,
      modelId: model.id,
    });
    catalog.value = {
      ...catalog.value,
      approvalSelection: {
        providerId: model.providerId,
        modelId: model.id,
      },
    };
  }

  async function selectPromptRewriteModel(
    model: PineModelDescriptor,
  ): Promise<void> {
    await window.pine.selectPromptRewriteModel({
      providerId: model.providerId,
      modelId: model.id,
    });
    catalog.value = {
      ...catalog.value,
      promptRewriteSelection: {
        providerId: model.providerId,
        modelId: model.id,
      },
    };
  }

  async function selectLiveTranslationModel(
    model: PineModelDescriptor,
  ): Promise<void> {
    await window.pine.selectLiveTranslationModel({
      providerId: model.providerId,
      modelId: model.id,
    });
    catalog.value = {
      ...catalog.value,
      liveTranslationSelection: {
        providerId: model.providerId,
        modelId: model.id,
      },
    };
  }

  async function selectImageModel(
    model: PineImageModelDescriptor,
  ): Promise<void> {
    await window.pine.selectImageModel({
      providerId: model.providerId,
      modelId: model.id,
    });
    catalog.value = {
      ...catalog.value,
      imageSelection: {
        providerId: model.providerId,
        modelId: model.id,
      },
    };
  }
  async function selectVideoModel(
    model: PineVideoModelDescriptor,
  ): Promise<void> {
    await window.pine.selectVideoModel({
      providerId: model.providerId,
      modelId: model.id,
    });
    catalog.value = {
      ...catalog.value,
      videoSelection: {
        providerId: model.providerId,
        modelId: model.id,
      },
    };
  }

  async function beginLogin(
    provider: PineProviderDescriptor,
    authType: PineAuthType,
  ): Promise<void> {
    connectAuthEvents();
    const loginId = randomId();
    login.value = {
      authType,
      isRunning: true,
      loginId,
      notices: [],
      providerId: provider.id,
    };
    try {
      await window.pine.loginProvider({
        authType,
        loginId,
        providerId: provider.id,
      });
      await load();
      if (login.value?.loginId === loginId) login.value.isRunning = false;
    } catch (error) {
      if (login.value?.loginId === loginId) {
        login.value.isRunning = false;
        login.value.error =
          error instanceof Error ? error.message : String(error);
      }
      throw error;
    }
  }

  async function respondToPrompt(value: string): Promise<void> {
    const activeLogin = login.value;
    const prompt = activeLogin?.prompt;
    if (!activeLogin || !prompt) return;
    const result = await window.pine.respondToProviderAuth({
      loginId: activeLogin.loginId,
      promptId: prompt.promptId,
      value,
    });
    if (result.accepted && login.value?.loginId === activeLogin.loginId) {
      login.value.prompt = undefined;
    }
  }

  async function cancelLogin(): Promise<void> {
    const activeLogin = login.value;
    login.value = null;
    if (activeLogin?.isRunning) {
      await window.pine.cancelProviderAuth({ loginId: activeLogin.loginId });
    }
  }

  function clearLogin(): void {
    if (!login.value?.isRunning) login.value = null;
  }

  async function logout(providerId: string): Promise<void> {
    await window.pine.logoutProvider({ providerId });
    await load();
  }

  return {
    addCustomModel,
    deleteCustomModel,
    deleteCustomProvider,
    beginLogin,
    cancelLogin,
    catalog,
    clearSessionSelections,
    clearLogin,
    configuredProviders,
    connectAuthEvents,
    favoriteModels,
    favoriteModelKeysSnapshot,
    availableModels,
    featuredModels,
    decisionsModels,
    effectiveDecisions,
    imageModels,
    videoModels,
    imageProviderConfigured,
    videoProviderConfigured,
    imageSelectedModel,
    videoSelectedModel,
    imageSelection,
    videoSelection,
    isFavorite,
    isOctavoInMenu,
    pinnedOctavoModels,
    setOctavoInMenu,
    isLoading,
    load,
    loadWithOctavo,
    login,
    logout,
    hasRetiredOctavoKey,
    models,
    providers,
    recentModels,
    respondToPrompt,
    select,
    selectImageModel,
    selectVideoModel,
    selectDefaultModel,
    selectUtilityModel,
    selectApprovalModel,
    selectPromptRewriteModel,
    selectLiveTranslationModel,
    selectedModel,
    selectedModelFor,
    selection,
    selectionFor,
    sessionSelections,
    setSessionSelection,
    setThinkingLevel,
    toggleFavorite,
    updateCustomModel,
    updateCustomProvider,
    defaultSelectedModel,
    defaultSelection,
    restoreDefaultSelection,
    utilitySelectedModel,
    approvalSelectedModel,
    promptRewriteSelectedModel,
    liveTranslationSelectedModel,
    approvalSelection,
    promptRewriteSelection,
    liveTranslationSelection,
    utilitySelection,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useModelsStore, import.meta.hot));
}
