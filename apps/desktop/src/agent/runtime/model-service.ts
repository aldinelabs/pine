import { randomUUID } from "node:crypto";
import path from "node:path";
import {
  clampThinkingLevel,
  getSupportedThinkingLevels,
  type Api,
  type AssistantMessageEvent,
  type AuthPrompt,
  type Context,
  type Model,
  type ProviderStreamOptions,
} from "@earendil-works/pi-ai";
import {
  ModelRuntime as PiModelRuntime,
  SettingsManager,
  type ModelRuntime,
} from "@earendil-works/pi-coding-agent";
import {
  type AddCustomModelRequest,
  type DeleteCustomModelRequest,
  type DeleteCustomProviderRequest,
  type PineAuthType,
  type PineCustomModelApi,
  type PineImageModelSelection,
  type PineVideoModelSelection,
  type PineModelCatalog,
  type PineModelDescriptor,
  type PineProviderAuthEvent,
  type PineThinkingLevel,
  rememberedThinkingLevel,
  type PineApprovalModelSelection,
  type PineAutomaticSelection,
  type PineDefaultModelSelection,
  type PinePromptRewriteModelSelection,
  type PineLiveTranslationModelSelection,
  type PineUtilityModelSelection,
  type ProviderLoginResult,
  type UpdateCustomModelRequest,
  type UpdateCustomProviderRequest,
} from "../../shared/models";
import type { PineAgentEvent } from "../../shared/agent";
import {
  addCustomModel as writeCustomModel,
  deleteCustomModel as removeCustomModel,
  deleteCustomProvider as removeCustomProvider,
  dropModelsWithoutServer,
  isCustomProviderId,
  readCustomModelsFile,
  updateCustomModel as writeUpdatedCustomModel,
  updateCustomProvider as writeUpdatedCustomProvider,
} from "../customModels";
import {
  DEFAULT_IMAGE_MODEL_ID,
  imageModel,
  imageModelDescriptors,
  IMAGE_MODEL_PROVIDER_ID,
} from "../media/models";
import {
  CHATGPT_AUTH_PROVIDER_ID,
  CHATGPT_IMAGE_PROVIDER_ID,
} from "../media/codex-images";
import {
  readPineAgentSettings,
  writeDefaultSessionModelSelection,
  writeImageModelSelection,
  writeVideoModelSelection,
  writeApprovalModelSelection,
  writePromptRewriteModelSelection,
  writeLiveTranslationModelSelection,
  clearModelPicks,
  writeOctavoSetupMove,
  writeUtilityModelSelection,
} from "../pineSettings";
import {
  DEFAULT_AUTO_APPROVAL_SETTINGS,
  type PineContextCompactionStrategy,
} from "../../shared/preferences";
import { decisionsModelDescriptors } from "./decisions-models";
import { videoModelDescriptors } from "../media/video-models";
import {
  sessionsWithMissingModel,
  type LiveAgentSession,
} from "./session-state";
import type { PiProvidersStatus } from "../../shared/piProviders";
import { PiProviderSync } from "./pi-provider-sync";
import { ModelBackportSync } from "../backports/sync";
import { addCommandCode, refreshCommandCodeModels } from "../commandCode";
import {
  isForAnyChat,
  octavoAccountProvider,
  type OctavoAccountAccess,
  type OctavoAccountModel,
} from "../octavoAccount";
import { OctavoServices } from "../octavoServices";
import type { KnownModels, ModelListing } from "../octavoModels";
import {
  OCTAVO_ACCOUNT_PROVIDER_ID,
  RETIRED_OCTAVO_PROVIDER_ID,
  type DiscoverOctavoModelsResult,
} from "../../shared/octavo";
import { followsOctavo } from "../../shared/octavoDefaults";
import { isOctavoModelGone } from "../../shared/octavoErrors";
import { COMMAND_CODE_PROVIDER_ID } from "../../shared/commandCode";
import { ModelMetadataService } from "../modelMetadata";
import {
  identifyAsPine,
  PINE_CLIENT_NAME,
  PINE_CODEX_ORIGINATOR,
} from "../clientIdentity";
import { shrinkOutgoingImages } from "../media/outgoing-images";
import { recordUsage } from "../usageLedger";

const OCTAVO_MODELS_FRESH_FOR_MS = 60_000;
/** Reads of a list that stays empty: cut off each time, or truly without models. */
const OCTAVO_MODELS_ATTEMPTS = 3;

/** Pi's providers that are a model's maker, whose ids and limits are its own. */
const MODEL_MAKERS = [
  "openai",
  "anthropic",
  "google",
  "deepseek",
  "xai",
  "moonshotai",
  "zai",
  "minimax",
  "mistral",
  "xiaomi",
];

interface PendingAuthPrompt {
  loginId: string;
  reject: (error: Error) => void;
  resolve: (value: string) => void;
}

export interface PineModelServiceOptions {
  emit: (event: PineAgentEvent | PineProviderAuthEvent) => void;
  getLiveSession: (sessionId: string) => LiveAgentSession | undefined;
  getLiveSessions: () => Iterable<LiveAgentSession>;
  applyContextCompactionStrategy: (
    live: LiveAgentSession,
    strategy: PineContextCompactionStrategy,
  ) => void;
}

/** Its own when picked or recommended for the work, not the fallback. */
type TaskModel =
  | {
      model: Model<Api>;
      isOwn: true;
      /** Octavo's recommendation, without a pick that stands for it. */
      isAutomatic?: boolean;
    }
  | { model: Model<Api> | undefined; isOwn: false };
type TaskModels = Record<
  "title" | "approval" | "prompt" | "translation",
  TaskModel
>;

/** False for someone's own provider that happens to have the old id. */
function isOctavoKeyRetired(runtime: ModelRuntime): boolean {
  return runtime.getModels(RETIRED_OCTAVO_PROVIDER_ID).length === 0;
}

function selectionOf(model: Model<Api>): PineUtilityModelSelection {
  return { providerId: model.provider, modelId: model.id };
}

/** The selection for the catalog, marked when it is not the user's pick. */
function taskSelectionOf(
  task: TaskModel & { model: Model<Api> },
): PineUtilityModelSelection & PineAutomaticSelection {
  const automatic = !task.isOwn
    ? "session"
    : task.isAutomatic
      ? "octavo"
      : undefined;
  return { ...selectionOf(task.model), ...(automatic ? { automatic } : {}) };
}

/** The model Octavo has for the work; undefined while it names none. */
function recommendedModel(
  runtime: ModelRuntime,
  task: keyof TaskModels,
): Model<Api> | undefined {
  return runtime.hasConfiguredAuth(OCTAVO_ACCOUNT_PROVIDER_ID)
    ? runtime
        .getModels(OCTAVO_ACCOUNT_PROVIDER_ID)
        .find((model) =>
          (model as Partial<OctavoAccountModel>).recommendedFor?.includes(task),
        )
    : undefined;
}

/** Notes on a pick of Octavo's whether it is the default, and so follows it. */
function markPick(
  { providerId, modelId }: PineUtilityModelSelection,
  defaultId: string | undefined,
): PineUtilityModelSelection {
  return {
    providerId,
    modelId,
    ...(providerId === OCTAVO_ACCOUNT_PROVIDER_ID
      ? { followsOctavo: modelId === defaultId }
      : {}),
  };
}

/** Owns provider/model configuration and authentication state for the agent runtime. */
export class PineModelService {
  private readonly modelRuntimes = new Map<string, Promise<ModelRuntime>>();
  private readonly piProviderSyncs = new Map<string, PiProviderSync>();
  private readonly backportSyncs = new Map<string, ModelBackportSync>();
  private readonly octavoChecks = new WeakMap<
    ModelRuntime,
    { at: number; done: Promise<void> }
  >();
  private readonly setupMoves = new WeakMap<ModelRuntime, Promise<void>>();
  private octavoAccount: OctavoAccountAccess | undefined;
  private services: OctavoServices | undefined;
  private readonly loginControllers = new Map<string, AbortController>();
  private readonly pendingAuthPrompts = new Map<string, PendingAuthPrompt>();

  constructor(private readonly options: PineModelServiceOptions) {}

  getModelRuntime(agentDir: string): Promise<ModelRuntime> {
    let runtime = this.modelRuntimes.get(agentDir);
    if (!runtime) {
      runtime = dropModelsWithoutServer(agentDir, RETIRED_OCTAVO_PROVIDER_ID)
        // A file that cannot be read is reported where it is used.
        .catch(() => undefined)
        .then(() =>
          PiModelRuntime.create({
            // Opening a session waits for this, so it starts on the saved
            // catalogs; `refreshCatalogs` goes online afterwards.
            allowModelNetwork: false,
            authPath: path.join(agentDir, "auth.json"),
            modelsPath: path.join(agentDir, "models.json"),
            modelsStorePath: path.join(agentDir, "models-store.json"),
          }),
        )
        .then(async (created) => {
          identifyAsPine(created);
          shrinkOutgoingImages(created);
          const sync = new PiProviderSync(created, agentDir);
          this.piProviderSyncs.set(agentDir, sync);
          // Pi's providers are optional; a broken file never blocks Pine's own.
          await sync.sync().catch(() => undefined);
          const backports = new ModelBackportSync(created);
          this.backportSyncs.set(agentDir, backports);
          this.syncBackports(agentDir);
          await addCommandCode(created).catch((error: unknown) =>
            console.warn("[pine] Command Code was not added", error),
          );
          if (isOctavoKeyRetired(created))
            await clearModelPicks(agentDir, RETIRED_OCTAVO_PROVIDER_ID).catch(
              (error: unknown) =>
                console.warn("[pine] old Octavo picks were not cleared", error),
            );
          if (this.octavoAccount)
            await this.addOctavoAccount(
              created,
              agentDir,
              this.octavoAccount,
            ).catch((error: unknown) =>
              console.warn("[pine] Octavo's account was not added", error),
            );
          void this.refreshCatalogs(agentDir, created);
          return created;
        });
      this.modelRuntimes.set(agentDir, runtime);
    }
    return runtime;
  }

  /**
   * Refreshes the runtime's catalogs, then re-applies Pine's model backports,
   * whose registered list would otherwise hide what the refresh changed.
   */
  private async refreshRuntime(
    agentDir: string,
    runtime: ModelRuntime,
    options: Parameters<ModelRuntime["refresh"]>[0],
  ): Promise<Awaited<ReturnType<ModelRuntime["refresh"]>>> {
    const result = await runtime.refresh(options);
    this.syncBackports(agentDir);
    return result;
  }

  /**
   * Brings the saved catalogs up to date without holding anything up: a slow
   * or unreachable catalog only means the models known so far. Octavo's list
   * has a check of its own, which this must not cut off.
   */
  private async refreshCatalogs(
    agentDir: string,
    runtime: ModelRuntime,
  ): Promise<void> {
    const providers = runtime
      .getProviders()
      .map(({ id }) => id)
      .filter((id) => id !== OCTAVO_ACCOUNT_PROVIDER_ID);
    try {
      // Registering a provider makes Pi restore every catalog, which cancels
      // a refresh under way. This one ends after those already started.
      await runtime.refresh({ allowNetwork: false, providers });
      await runtime.refresh({ providers });
      // Applying the backports can register a provider too.
      await this.octavoChecks.get(runtime)?.done;
      this.syncBackports(agentDir);
    } catch (error) {
      console.warn("[pine] model catalogs were not refreshed", error);
    }
  }

  /** A broken backport never blocks the catalog pi-ai provides. */
  private syncBackports(agentDir: string): void {
    try {
      this.backportSyncs.get(agentDir)?.sync();
    } catch (error) {
      console.warn("[pine] model backports were not applied", error);
    }
  }

  /**
   * Lists Octavo with the models the signed-in account was last offered. The
   * list is checked again in the background; only an account without any waits
   * for the answer.
   */
  private async addOctavoAccount(
    runtime: ModelRuntime,
    agentDir: string,
    account: OctavoAccountAccess,
  ): Promise<void> {
    const { known, lookup } = this.octavoCatalogs(runtime, agentDir);
    runtime.registerNativeProvider(
      octavoAccountProvider(account, known, lookup, (modelId) => {
        // A list without the model is newer than the change.
        if (runtime.getModel(OCTAVO_ACCOUNT_PROVIDER_ID, modelId))
          void this.refreshOctavoModels(runtime);
      }),
    );
    await this.loadOctavoModels(runtime);
    this.setupMoves.set(
      runtime,
      this.moveToSetup(runtime, agentDir, account).catch((error: unknown) =>
        console.warn("[pine] Octavo's setup was not applied", error),
      ),
    );
  }

  /**
   * Once, for an account that was signed in before picks could follow Octavo's
   * defaults: saves Octavo's whole setup, as "Use setup" would, for all work
   * and for new conversations. Open conversations keep their models. A new
   * sign-in is asked instead. Tried again at the next start while Octavo's
   * lists cannot be read.
   */
  private async moveToSetup(
    runtime: ModelRuntime,
    agentDir: string,
    account: OctavoAccountAccess,
  ): Promise<void> {
    const saved = await readPineAgentSettings(agentDir);
    if (saved.octavoSetupMoved) return;
    if (!account.isRestored) {
      await writeOctavoSetupMove(agentDir);
      return;
    }
    const { services } = this;
    await Promise.all([
      services?.refresh(),
      this.octavoChecks.get(runtime)?.done,
    ]);
    const chat = runtime
      .getModels(OCTAVO_ACCOUNT_PROVIDER_ID)
      .find(isForAnyChat);
    const image = services?.knownDefault("image");
    const decisions = services?.knownDefault("decisions");
    if (!chat || !image || !decisions || this.octavoAccount !== account) return;

    const pick = (modelId: string) => ({
      providerId: OCTAVO_ACCOUNT_PROVIDER_ID,
      modelId,
      followsOctavo: true,
    });
    const recommended = (task: keyof TaskModels) => {
      const model = recommendedModel(runtime, task);
      return model && pick(model.id);
    };
    const title = recommended("title");
    const approval = recommended("approval");
    const prompt = recommended("prompt");
    const translation = recommended("translation");
    const settings = SettingsManager.create(process.cwd(), agentDir, {
      projectTrusted: false,
    });
    await settings.reload();
    settings.setDefaultModelAndProvider(chat.provider, chat.id);
    await settings.flush();
    await writeOctavoSetupMove(agentDir, {
      ...(title ? { utilityModel: title } : {}),
      ...(approval ? { approvalModel: approval } : {}),
      ...(prompt ? { promptRewriteModel: prompt } : {}),
      ...(translation ? { liveTranslationModel: translation } : {}),
      imageModel: pick(image),
      autoApproval: {
        strategy: (saved.autoApproval ?? DEFAULT_AUTO_APPROVAL_SETTINGS)
          .strategy,
        decisionsModel: decisions,
        decisionsProviderId: OCTAVO_ACCOUNT_PROVIDER_ID,
        followsOctavo: true,
      },
      // A default model of the user's would win over the one saved above.
      ...(saved.defaultSessionModel
        ? { defaultSessionModel: selectionOf(chat) }
        : {}),
    });
  }

  /**
   * Adds or removes the signed-in account's Octavo. Waits for its current
   * model list, which depends on who signed in.
   */
  async setOctavoAccount(
    account: OctavoAccountAccess | undefined,
  ): Promise<void> {
    // Set first: a runtime being created reads it once it gets there.
    this.octavoAccount = account;
    this.services = account ? new OctavoServices(account) : undefined;
    const services = this.services?.refresh();
    for (const [agentDir, pending] of [...this.modelRuntimes]) {
      const runtime = await pending.catch(() => undefined);
      if (!runtime || this.octavoAccount !== account) continue;
      this.octavoChecks.delete(runtime);
      if (!account) {
        runtime.unregisterProvider(OCTAVO_ACCOUNT_PROVIDER_ID);
        continue;
      }
      await this.addOctavoAccount(runtime, agentDir, account);
      await this.octavoChecks.get(runtime)?.done;
      await this.setupMoves.get(runtime);
    }
    await services;
  }

  /** The signed-in account's images, videos and Decisions. */
  get octavoServices(): OctavoServices | undefined {
    return this.services;
  }

  private octavoCatalogs(
    runtime: ModelRuntime,
    agentDir: string,
  ): {
    known: KnownModels;
    lookup: (modelId: string) => Promise<ModelListing>;
  } {
    const metadata = new ModelMetadataService(agentDir);
    return {
      known: {
        find: (providerId, modelId) => runtime.getModel(providerId, modelId),
        findById: (modelId) =>
          MODEL_MAKERS.map((maker) =>
            runtime.getModel(
              maker,
              modelId.startsWith(`${maker}/`)
                ? modelId.slice(maker.length + 1)
                : modelId,
            ),
          ).find(Boolean),
        // The backports are part of OpenAI's list by now.
        findByName: (name) =>
          runtime.getModels("openai").find((model) => model.name === name),
      },
      lookup: (modelId) => metadata.lookup({ modelId }),
    };
  }

  private async loadOctavoModels(runtime: ModelRuntime): Promise<void> {
    await runtime.refresh({
      allowNetwork: false,
      providers: [OCTAVO_ACCOUNT_PROVIDER_ID],
    });
    const refreshed = this.refreshOctavoModels(runtime);
    if (runtime.getModels(OCTAVO_ACCOUNT_PROVIDER_ID).length === 0)
      await refreshed;
  }

  /**
   * Looks for models added to or removed from the user's Octavo, unless Pine
   * looked moments ago; a check already under way is shared.
   */
  async discoverOctavoModels(
    agentDir: string,
  ): Promise<DiscoverOctavoModelsResult> {
    const runtime = await this.getModelRuntime(agentDir);
    const connected = runtime.hasConfiguredAuth(OCTAVO_ACCOUNT_PROVIDER_ID);
    const check = this.octavoChecks.get(runtime);
    await Promise.all([
      this.services?.refresh(),
      connected &&
      (!check || Date.now() - check.at >= OCTAVO_MODELS_FRESH_FOR_MS)
        ? this.refreshOctavoModels(runtime)
        : check?.done,
      // What is shown next has the models it saves.
      this.setupMoves.get(runtime),
    ]);
    return { connected };
  }

  private refreshOctavoModels(runtime: ModelRuntime): Promise<void> {
    const done = this.readOctavoModels(runtime);
    this.octavoChecks.set(runtime, { at: Date.now(), done });
    return done;
  }

  /**
   * Keeps the known models when Octavo cannot be reached. Pi refreshes every
   * provider in the background whenever one is registered, which cancels this
   * read without an error; an account left without any models reads again.
   */
  private async readOctavoModels(runtime: ModelRuntime): Promise<void> {
    const providerId = OCTAVO_ACCOUNT_PROVIDER_ID;
    for (let attempt = 0; attempt < OCTAVO_MODELS_ATTEMPTS; attempt += 1) {
      const result = await runtime
        .refresh({ providers: [providerId], force: true })
        .catch((error: unknown) => ({
          errors: new Map([[providerId, error]]),
        }));
      const error = result.errors.get(providerId);
      if (error) {
        console.warn("[pine] Octavo models were not refreshed", error);
        return;
      }
      // Signed out meanwhile, or the list is here.
      if (
        !runtime.getProvider(providerId) ||
        runtime.getModels(providerId).length > 0
      )
        return;
    }
  }

  /** What Pine reads from Pi's models.json; never includes keys. */
  async getPiProvidersStatus(agentDir: string): Promise<PiProvidersStatus> {
    await this.getModelRuntime(agentDir);
    return this.requirePiProviderSync(agentDir).status();
  }

  /** Applies the saved Pi providers setting and re-reads Pi's models.json. */
  async syncPiProviders(agentDir: string): Promise<PiProvidersStatus> {
    await this.getModelRuntime(agentDir);
    return this.requirePiProviderSync(agentDir).sync();
  }

  private requirePiProviderSync(agentDir: string): PiProviderSync {
    const sync = this.piProviderSyncs.get(agentDir);
    if (!sync) throw new Error("The model runtime is not ready.");
    return sync;
  }

  private isPiProvider(agentDir: string, providerId: string): boolean {
    return this.piProviderSyncs.get(agentDir)?.has(providerId) ?? false;
  }

  async getModelCatalog(agentDir: string): Promise<PineModelCatalog> {
    const runtime = await this.getModelRuntime(agentDir);
    const customModelsFile = await readCustomModelsFile(agentDir);
    const settings = SettingsManager.create(process.cwd(), agentDir, {
      projectTrusted: false,
    });
    await settings.reload();
    const models = runtime.getModels();
    const providers = runtime.getProviders().map((provider) => {
      const status = runtime.getProviderAuthStatus(provider.id);
      const config = customModelsFile.providers[provider.id];
      const isCustom =
        isCustomProviderId(provider.id) &&
        config !== undefined &&
        // Models added to Command Code by hand do not make it a custom provider.
        (provider.id !== COMMAND_CODE_PROVIDER_ID ||
          config.baseUrl !== undefined);
      const fromPi = this.isPiProvider(agentDir, provider.id);
      // Keys for Pi's providers are managed in Pi or CC Switch, not here.
      const authMethods = [];
      if (!fromPi && provider.auth.apiKey?.login) {
        authMethods.push({
          type: "api_key" as const,
          label: provider.auth.apiKey.name,
        });
      }
      if (!fromPi && provider.auth.oauth) {
        authMethods.push({
          type: "oauth" as const,
          label: provider.auth.oauth.loginLabel ?? provider.auth.oauth.name,
        });
      }
      return {
        id: provider.id,
        name: provider.name,
        configured: status.configured,
        ...(status.label
          ? { authSource: status.label }
          : status.configured
            ? { authSource: status.source }
            : {}),
        authMethods,
        ...(isCustom ? { isCustom: true } : { isCustom: false }),
        ...(isCustom && typeof config.api === "string"
          ? { api: config.api as PineCustomModelApi }
          : {}),
        ...(isCustom && typeof config.baseUrl === "string"
          ? { baseUrl: config.baseUrl }
          : {}),
        ...(isCustom
          ? {
              hasApiKey:
                typeof config.apiKey === "string" && config.apiKey.length > 0,
            }
          : {}),
        modelCount: models.filter((model) => model.provider === provider.id)
          .length,
        ...(fromPi ? { source: "pi" as const, readOnly: true } : {}),
        // It comes and goes with the sign-in, which Octavo's settings manage.
        ...(provider.id === OCTAVO_ACCOUNT_PROVIDER_ID
          ? { readOnly: true }
          : {}),
      };
    });
    await this.startOnOctavo(runtime, settings);
    const sessionModel = await this.savedSessionModel(
      agentDir,
      runtime,
      settings,
    );
    const pineSettings = await readPineAgentSettings(agentDir);
    const tasks = await this.taskModels(agentDir, runtime, settings);

    const defaultSessionSelection = pineSettings.defaultSessionModel;
    const validDefaultSessionSelection =
      defaultSessionSelection &&
      runtime.hasConfiguredAuth(defaultSessionSelection.providerId) &&
      runtime.getModel(
        defaultSessionSelection.providerId,
        defaultSessionSelection.modelId,
      )
        ? defaultSessionSelection
        : undefined;

    const chatGptSignedIn = runtime.hasConfiguredAuth(CHATGPT_AUTH_PROVIDER_ID);
    const effectiveImageSelection = effectiveImageModelSelection(
      pineSettings.imageModel,
      {
        chatGpt: chatGptSignedIn,
        openRouter: runtime.hasConfiguredAuth(IMAGE_MODEL_PROVIDER_ID),
        octavo: this.services !== undefined,
        octavoDefault: this.services?.knownDefault("image"),
      },
    );

    const [videoModels, decisionsModels] = await Promise.all([
      videoModelDescriptors(agentDir),
      decisionsModelDescriptors(agentDir),
    ]);
    const hasRetiredOctavoKey =
      isOctavoKeyRetired(runtime) &&
      (await runtime.listCredentials()).some(
        ({ providerId }) => providerId === RETIRED_OCTAVO_PROVIDER_ID,
      );
    const videoSelection = pineSettings.videoModel;
    const octavo = this.services?.models;
    return {
      ...(hasRetiredOctavoKey ? { hasRetiredOctavoKey } : {}),
      videoModels: [...(octavo?.video ?? []), ...videoModels],
      ...(videoSelection &&
      (videoSelection.providerId === OCTAVO_ACCOUNT_PROVIDER_ID
        ? this.services
        : runtime.hasConfiguredAuth("openrouter"))
        ? { videoSelection }
        : {}),
      decisionsModels: [...(octavo?.decisions ?? []), ...decisionsModels],
      imageModels: [
        ...(octavo?.image ?? []),
        ...imageModelDescriptors({ chatGptSignedIn }),
      ],
      ...(effectiveImageSelection
        ? {
            imageSelection: isImagePick(
              pineSettings.imageModel,
              effectiveImageSelection,
            )
              ? effectiveImageSelection
              : { ...effectiveImageSelection, automatic: "default" as const },
          }
        : {}),
      providers,
      models: models.map((model) => {
        const descriptor = this.describeModel(
          model,
          providers,
          customModelsFile,
          () => runtime.isUsingOAuth(model.provider),
        );
        return this.isPiProvider(agentDir, model.provider)
          ? { ...descriptor, source: "pi" as const }
          : descriptor;
      }),
      ...(validDefaultSessionSelection
        ? { defaultSelection: validDefaultSessionSelection }
        : {}),
      ...(pineSettings.modelThinkingLevels
        ? { modelThinkingLevels: pineSettings.modelThinkingLevels }
        : {}),
      ...(tasks.title.model
        ? {
            utilitySelection: taskSelectionOf({
              ...tasks.title,
              model: tasks.title.model,
            }),
          }
        : {}),
      // Absent while the title model does the work.
      ...(tasks.approval.isOwn
        ? { approvalSelection: taskSelectionOf(tasks.approval) }
        : {}),
      ...(tasks.prompt.isOwn
        ? { promptRewriteSelection: taskSelectionOf(tasks.prompt) }
        : {}),
      ...(tasks.translation.isOwn
        ? { liveTranslationSelection: taskSelectionOf(tasks.translation) }
        : {}),
      ...(sessionModel
        ? {
            selection: {
              providerId: sessionModel.provider,
              modelId: sessionModel.id,
              // The level a session gets: the saved one may be another
              // model's, or one this model no longer has.
              thinkingLevel: clampThinkingLevel(
                sessionModel,
                settings.getDefaultThinkingLevel() ?? "medium",
              ),
            },
          }
        : {}),
    };
  }

  /**
   * Saves Octavo's default chat model, the first it lists for chats, for a signed-in
   * account whose user never picked a model, or last picked one of the key's.
   */
  private async startOnOctavo(
    runtime: ModelRuntime,
    settings: SettingsManager,
  ): Promise<void> {
    const isRetiredPick =
      settings.getDefaultProvider() === RETIRED_OCTAVO_PROVIDER_ID &&
      isOctavoKeyRetired(runtime);
    if (
      !isRetiredPick &&
      (settings.getDefaultProvider() || settings.getDefaultModel())
    )
      return;
    const model = runtime
      .getModels(OCTAVO_ACCOUNT_PROVIDER_ID)
      .find(isForAnyChat);
    if (!model || !runtime.hasConfiguredAuth(OCTAVO_ACCOUNT_PROVIDER_ID))
      return;
    settings.setDefaultModelAndProvider(model.provider, model.id);
    await settings.flush();
  }

  async refreshModelCatalog(agentDir: string): Promise<PineModelCatalog> {
    const runtime = await this.getModelRuntime(agentDir);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const result = await this.refreshRuntime(agentDir, runtime, {
        allowNetwork: true,
        force: true,
        signal: controller.signal,
      });
      if (result.aborted) {
        throw new Error("Model catalog refresh timed out.");
      }
      if (result.errors.size > 0) {
        const details = Array.from(
          result.errors,
          ([provider, error]) => `${provider}: ${error.message}`,
        ).join("; ");
        throw new Error(`Could not refresh model catalogs: ${details}`);
      }
      await decisionsModelDescriptors(agentDir, { force: true });
      await videoModelDescriptors(agentDir, { force: true });
    } finally {
      clearTimeout(timeout);
    }
    return this.getModelCatalog(agentDir);
  }

  async addCustomModel(
    agentDir: string,
    input: AddCustomModelRequest,
  ): Promise<PineModelCatalog> {
    const runtime = await this.getModelRuntime(agentDir);
    if (this.isPiProvider(agentDir, input.providerId)) {
      throw new Error(
        `Provider "${input.providerId}" comes from Pi's models.json. Change it in Pi or CC Switch.`,
      );
    }
    const provider = runtime.getProvider(input.providerId);
    if (input.providerMode === "existing" && !provider) {
      throw new Error(`Provider "${input.providerId}" was not found.`);
    }
    if (input.providerMode === "new" && provider) {
      throw new Error(
        `Provider "${input.providerId}" already exists. Select it as an existing provider instead.`,
      );
    }
    if (runtime.getModel(input.providerId, input.modelId)) {
      throw new Error(
        `Model "${input.modelId}" already exists on provider "${input.providerId}".`,
      );
    }
    await writeCustomModel(agentDir, input);
    await this.refreshRuntime(agentDir, runtime, { allowNetwork: false });
    const configError = runtime.getError();
    if (configError) throw new Error(configError);
    return this.getModelCatalog(agentDir);
  }

  async updateCustomModel(
    agentDir: string,
    input: UpdateCustomModelRequest,
  ): Promise<PineModelCatalog> {
    const runtime = await this.getModelRuntime(agentDir);
    if (!runtime.getModel(input.providerId, input.originalModelId)) {
      throw new Error(
        `Model "${input.originalModelId}" was not found on provider "${input.providerId}".`,
      );
    }
    await writeUpdatedCustomModel(agentDir, input);
    await this.refreshRuntime(agentDir, runtime, { allowNetwork: false });
    const configError = runtime.getError();
    if (configError) throw new Error(configError);
    return this.getModelCatalog(agentDir);
  }

  async deleteCustomModel(
    agentDir: string,
    input: DeleteCustomModelRequest,
  ): Promise<PineModelCatalog> {
    const runtime = await this.getModelRuntime(agentDir);
    await removeCustomModel(agentDir, input);
    await this.refreshRuntime(agentDir, runtime, { allowNetwork: false });
    const configError = runtime.getError();
    if (configError) throw new Error(configError);
    return this.getModelCatalog(agentDir);
  }

  async updateCustomProvider(
    agentDir: string,
    input: UpdateCustomProviderRequest,
  ): Promise<PineModelCatalog> {
    const runtime = await this.getModelRuntime(agentDir);
    await writeUpdatedCustomProvider(agentDir, input);
    await this.refreshRuntime(agentDir, runtime, { allowNetwork: false });
    const configError = runtime.getError();
    if (configError) throw new Error(configError);
    return this.getModelCatalog(agentDir);
  }

  async deleteCustomProvider(
    agentDir: string,
    input: DeleteCustomProviderRequest,
  ): Promise<PineModelCatalog> {
    const runtime = await this.getModelRuntime(agentDir);
    await removeCustomProvider(agentDir, input);
    await this.refreshRuntime(agentDir, runtime, { allowNetwork: false });
    const configError = runtime.getError();
    if (configError) throw new Error(configError);
    return this.getModelCatalog(agentDir);
  }

  async loginProvider(
    agentDir: string,
    loginId: string,
    providerId: string,
    authType: PineAuthType,
  ): Promise<ProviderLoginResult> {
    if (this.isPiProvider(agentDir, providerId)) {
      throw new Error(
        `Provider "${providerId}" comes from Pi's models.json. Change its key in Pi or CC Switch.`,
      );
    }
    if (this.loginControllers.has(loginId)) {
      throw new Error("Provider login is already in progress.");
    }
    const controller = new AbortController();
    this.loginControllers.set(loginId, controller);
    try {
      const runtime = await this.getModelRuntime(agentDir);
      const credential = await runtime.login(
        providerId,
        authType,
        {
          signal: controller.signal,
          notify: (notice) => {
            this.options.emit({
              type: "provider-auth-notice",
              loginId,
              notice,
            });
          },
          prompt: (prompt) => this.waitForAuthPrompt(loginId, prompt),
        },
        {
          agentName:
            providerId === "openai-codex"
              ? PINE_CODEX_ORIGINATOR
              : PINE_CLIENT_NAME,
        },
      );
      // A key can narrow a provider's catalog, as OpenRouter's does.
      this.syncBackports(agentDir);
      if (providerId === COMMAND_CODE_PROVIDER_ID) {
        await refreshCommandCodeModels(runtime);
      }
      return { credentialType: credential.type };
    } finally {
      this.loginControllers.delete(loginId);
      this.rejectAuthPrompts(loginId, "Provider login ended.");
    }
  }

  respondToProviderAuth(
    loginId: string,
    promptId: string,
    value: string,
  ): { accepted: boolean } {
    const pending = this.pendingAuthPrompts.get(promptId);
    if (!pending || pending.loginId !== loginId) return { accepted: false };
    this.pendingAuthPrompts.delete(promptId);
    pending.resolve(value);
    return { accepted: true };
  }

  cancelProviderAuth(loginId: string): { cancelled: boolean } {
    const controller = this.loginControllers.get(loginId);
    if (!controller) return { cancelled: false };
    controller.abort();
    this.rejectAuthPrompts(loginId, "Provider login was cancelled.");
    return { cancelled: true };
  }

  async logoutProvider(
    agentDir: string,
    providerId: string,
  ): Promise<{ disposed: boolean }> {
    await (await this.getModelRuntime(agentDir)).logout(providerId);
    this.syncBackports(agentDir);
    return { disposed: true };
  }

  async selectModel(
    agentDir: string,
    providerId: string,
    modelId: string,
    thinkingLevel: PineThinkingLevel,
    sessionId?: string,
    transient = false,
  ): Promise<{ disposed: boolean }> {
    const runtime = await this.getModelRuntime(agentDir);
    const model = runtime.getModel(providerId, modelId);
    if (!model) throw new Error("Model not found.");
    const available = await runtime.getAvailable(providerId);
    if (!available.some((candidate) => candidate.id === modelId)) {
      throw new Error("Configure this provider before selecting its model.");
    }

    const supported = getSupportedThinkingLevels(model);
    const normalizedThinkingLevel = supported.includes(thinkingLevel)
      ? thinkingLevel
      : (supported.at(-1) ?? "off");
    const live = sessionId ? this.options.getLiveSession(sessionId) : undefined;
    if (sessionId && !live) throw new Error("Session is not active.");
    if (live) {
      // The user's pick in a running session is also the model the next new
      // session starts on, saved right away. A default model the user set
      // keeps that role instead.
      const persist =
        !transient &&
        !(await readPineAgentSettings(agentDir)).defaultSessionModel;
      await live.session.setModel(model, { persist });
      sessionsWithMissingModel.delete(live.session);
      live.session.setThinkingLevel(normalizedThinkingLevel, { persist });
      this.options.applyContextCompactionStrategy(
        live,
        live.contextCompactionStrategy,
      );
      await live.session.settingsManager.flush();
    } else {
      const settings = SettingsManager.create(process.cwd(), agentDir, {
        projectTrusted: false,
      });
      settings.setDefaultModelAndProvider(providerId, modelId);
      settings.setDefaultThinkingLevel(normalizedThinkingLevel);
      await settings.flush();
    }
    return { disposed: true };
  }

  /**
   * Sets the model every new session starts on, or clears it (`null`) so new
   * sessions keep starting on the last model picked for one.
   */
  async selectDefaultModel(
    agentDir: string,
    selection: PineDefaultModelSelection | null,
  ): Promise<{ updated: boolean }> {
    if (!selection) {
      await writeDefaultSessionModelSelection(agentDir, undefined);
      return { updated: true };
    }
    const runtime = await this.getModelRuntime(agentDir);
    const model = runtime.getModel(selection.providerId, selection.modelId);
    if (!model) throw new Error("Model not found.");
    const available = await runtime.getAvailable(selection.providerId);
    if (!available.some((candidate) => candidate.id === selection.modelId)) {
      throw new Error("Configure this provider before selecting its model.");
    }
    await writeDefaultSessionModelSelection(agentDir, {
      providerId: selection.providerId,
      modelId: selection.modelId,
    });
    await this.restoreDefaultSessionModel(agentDir);
    return { updated: true };
  }

  /**
   * Points the next new session back at the default model, when one is set.
   * A new session starts on Pi's saved model, which the composer of a session
   * not yet started changes; once that session exists, the next one starts
   * on the default again, at the thinking level last picked for that model
   * (or the current level when none was picked yet).
   */
  async restoreDefaultSessionModel(agentDir: string): Promise<void> {
    const pineSettings = await readPineAgentSettings(agentDir);
    const selection = pineSettings.defaultSessionModel;
    if (!selection) return;
    const runtime = await this.getModelRuntime(agentDir);
    const model = runtime.getModel(selection.providerId, selection.modelId);
    if (!runtime.hasConfiguredAuth(selection.providerId) || !model) return;
    const thinkingLevel = rememberedThinkingLevel(
      pineSettings.modelThinkingLevels,
      {
        providerId: selection.providerId,
        id: selection.modelId,
        supportedThinkingLevels: getSupportedThinkingLevels(model),
      },
    );
    const settings = SettingsManager.create(process.cwd(), agentDir, {
      projectTrusted: false,
    });
    await settings.reload();
    const modelChanged =
      settings.getDefaultProvider() !== selection.providerId ||
      settings.getDefaultModel() !== selection.modelId;
    const levelChanged =
      thinkingLevel !== undefined &&
      settings.getDefaultThinkingLevel() !== thinkingLevel;
    if (!modelChanged && !levelChanged) return;
    if (modelChanged)
      settings.setDefaultModelAndProvider(
        selection.providerId,
        selection.modelId,
      );
    if (thinkingLevel && levelChanged)
      settings.setDefaultThinkingLevel(thinkingLevel);
    await settings.flush();
  }

  async selectUtilityModel(
    agentDir: string,
    selection: PineUtilityModelSelection,
  ): Promise<{ updated: boolean }> {
    const runtime = await this.getModelRuntime(agentDir);
    const model = runtime.getModel(selection.providerId, selection.modelId);
    if (!model) throw new Error("Model not found.");
    const available = await runtime.getAvailable(selection.providerId);
    if (!available.some((candidate) => candidate.id === selection.modelId)) {
      throw new Error("Configure this provider before selecting its model.");
    }
    await writeUtilityModelSelection(
      agentDir,
      markPick(selection, recommendedModel(runtime, "title")?.id),
    );
    return { updated: true };
  }

  async selectApprovalModel(
    agentDir: string,
    selection: PineApprovalModelSelection,
  ): Promise<{ updated: boolean }> {
    const runtime = await this.getModelRuntime(agentDir);
    const model = runtime.getModel(selection.providerId, selection.modelId);
    if (!model) throw new Error("Model not found.");
    const available = await runtime.getAvailable(selection.providerId);
    if (!available.some((candidate) => candidate.id === selection.modelId)) {
      throw new Error("Configure this provider before selecting its model.");
    }
    await writeApprovalModelSelection(
      agentDir,
      markPick(selection, recommendedModel(runtime, "approval")?.id),
    );
    return { updated: true };
  }

  async selectPromptRewriteModel(
    agentDir: string,
    selection: PinePromptRewriteModelSelection,
  ): Promise<{ updated: boolean }> {
    const runtime = await this.getModelRuntime(agentDir);
    const model = runtime.getModel(selection.providerId, selection.modelId);
    if (!model) throw new Error("Model not found.");
    const available = await runtime.getAvailable(selection.providerId);
    if (!available.some((candidate) => candidate.id === selection.modelId)) {
      throw new Error("Configure this provider before selecting its model.");
    }
    await writePromptRewriteModelSelection(
      agentDir,
      markPick(selection, recommendedModel(runtime, "prompt")?.id),
    );
    return { updated: true };
  }

  async selectLiveTranslationModel(
    agentDir: string,
    selection: PineLiveTranslationModelSelection,
  ): Promise<{ updated: boolean }> {
    const runtime = await this.getModelRuntime(agentDir);
    const model = runtime.getModel(selection.providerId, selection.modelId);
    if (!model) throw new Error("Model not found.");
    const available = await runtime.getAvailable(selection.providerId);
    if (!available.some((candidate) => candidate.id === selection.modelId)) {
      throw new Error("Configure this provider before selecting its model.");
    }
    await writeLiveTranslationModelSelection(
      agentDir,
      markPick(selection, recommendedModel(runtime, "translation")?.id),
    );
    return { updated: true };
  }

  async selectVideoModel(
    agentDir: string,
    selection: PineVideoModelSelection,
  ): Promise<{ updated: boolean }> {
    if (selection.providerId === OCTAVO_ACCOUNT_PROVIDER_ID) {
      if (!(await this.services?.find("video", selection.modelId)))
        throw new Error("Video model not found.");
      await writeVideoModelSelection(agentDir, selection);
      return { updated: true };
    }
    const runtime = await this.getModelRuntime(agentDir);
    if (
      selection.providerId !== "openrouter" ||
      !runtime.hasConfiguredAuth("openrouter")
    ) {
      throw new Error("Configure OpenRouter before selecting a video model.");
    }
    const models = await videoModelDescriptors(agentDir, { force: true });
    if (!models.some((model) => model.id === selection.modelId))
      throw new Error("Video model not found.");
    await writeVideoModelSelection(agentDir, selection);
    return { updated: true };
  }

  async selectImageModel(
    agentDir: string,
    selection: PineImageModelSelection,
  ): Promise<{ updated: boolean }> {
    if (selection.providerId === OCTAVO_ACCOUNT_PROVIDER_ID) {
      if (!(await this.services?.find("image", selection.modelId)))
        throw new Error("Image model not found.");
      await writeImageModelSelection(
        agentDir,
        markPick(selection, this.services?.knownDefault("image")),
      );
      return { updated: true };
    }
    const runtime = await this.getModelRuntime(agentDir);
    if (selection.providerId === CHATGPT_IMAGE_PROVIDER_ID) {
      if (!runtime.hasConfiguredAuth(CHATGPT_AUTH_PROVIDER_ID)) {
        throw new Error(
          "Sign in to OpenAI Codex before selecting ChatGPT image generation.",
        );
      }
    } else if (selection.providerId === IMAGE_MODEL_PROVIDER_ID) {
      if (!runtime.hasConfiguredAuth(IMAGE_MODEL_PROVIDER_ID)) {
        throw new Error(
          "Configure OpenRouter before selecting an image model.",
        );
      }
    } else {
      throw new Error("Unsupported image model provider.");
    }
    if (!imageModel(selection.modelId, selection.providerId)) {
      throw new Error("Image model not found.");
    }
    await writeImageModelSelection(agentDir, selection);
    return { updated: true };
  }

  setContextCompactionStrategy(strategy: PineContextCompactionStrategy): {
    updated: boolean;
  } {
    for (const live of this.options.getLiveSessions()) {
      this.options.applyContextCompactionStrategy(live, strategy);
    }
    return { updated: true };
  }

  /**
   * Streams a reply for the work beside the chat. When Octavo no longer has
   * the model, the one that does this work by its new list answers instead.
   * What it used is recorded, as no conversation keeps it.
   */
  async *streamTask(
    agentDir: string,
    runtime: Pick<ModelRuntime, "stream">,
    task: keyof TaskModels,
    model: Model<Api>,
    context: Context,
    optionsFor: (model: Model<Api>) => ProviderStreamOptions,
  ): AsyncGenerator<AssistantMessageEvent> {
    const note = async (event: AssistantMessageEvent, used: Model<Api>) => {
      const reply =
        event.type === "done"
          ? event.message
          : event.type === "error"
            ? event.error
            : undefined;
      if (reply)
        await recordUsage(agentDir, {
          kind: task,
          provider: used.provider,
          model: used.id,
          usage: reply.usage,
        });
    };
    for await (const event of runtime.stream(
      model,
      context,
      optionsFor(model),
    )) {
      await note(event, model);
      if (
        event.type === "error" &&
        model.provider === OCTAVO_ACCOUNT_PROVIDER_ID &&
        isOctavoModelGone(event.error.errorMessage)
      ) {
        const next = await this.taskModelAfterChange(agentDir, task);
        if (
          next &&
          !(next.provider === model.provider && next.id === model.id)
        ) {
          for await (const retried of runtime.stream(
            next,
            context,
            optionsFor(next),
          )) {
            await note(retried, next);
            yield retried;
          }
          return;
        }
      }
      yield event;
    }
  }

  /** The task's model once the list that a failed request asked for is read. */
  private async taskModelAfterChange(
    agentDir: string,
    task: keyof TaskModels,
  ): Promise<Model<Api> | undefined> {
    const runtime = await this.getModelRuntime(agentDir);
    await this.octavoChecks.get(runtime)?.done;
    return (await this.taskModels(agentDir, runtime))[task].model;
  }

  /** The model that writes titles and does other small work. */
  async utilityModel(
    agentDir: string,
    runtime: ModelRuntime,
  ): Promise<Model<Api> | undefined> {
    return (await this.taskModels(agentDir, runtime)).title.model;
  }

  /** The approval reviewer's model; falls back to the title/utility model. */
  async approvalModel(
    agentDir: string,
    runtime: ModelRuntime,
  ): Promise<Model<Api> | undefined> {
    return (await this.taskModels(agentDir, runtime)).approval.model;
  }

  /** The prompt rewriter's model; falls back to the title/utility model. */
  async promptRewriteModel(
    agentDir: string,
    runtime: ModelRuntime,
  ): Promise<Model<Api> | undefined> {
    return (await this.taskModels(agentDir, runtime)).prompt.model;
  }

  /** Live Context translation's model; falls back to the title/utility model. */
  async liveTranslationModel(
    agentDir: string,
    runtime: ModelRuntime,
  ): Promise<Model<Api> | undefined> {
    return (await this.taskModels(agentDir, runtime)).translation.model;
  }

  /**
   * The models for the work beside the chat. A pick counts first. Without one,
   * Octavo's recommendation takes the place of an Octavo model or of none, but
   * never of another service's, which would move content and usage to Octavo
   * unasked. It is not saved, so a later recommendation takes effect. A pick of
   * what was Octavo's default follows it, as does one Octavo no longer lists.
   */
  private async taskModels(
    agentDir: string,
    runtime: ModelRuntime,
    settings?: SettingsManager,
  ): Promise<TaskModels> {
    const usable = (selection: PineUtilityModelSelection | undefined) =>
      selection && runtime.hasConfiguredAuth(selection.providerId)
        ? runtime.getModel(selection.providerId, selection.modelId)
        : undefined;
    const isGone = (pick: PineUtilityModelSelection | undefined) =>
      pick?.providerId === OCTAVO_ACCOUNT_PROVIDER_ID &&
      runtime.hasConfiguredAuth(OCTAVO_ACCOUNT_PROVIDER_ID) &&
      runtime.getModels(OCTAVO_ACCOUNT_PROVIDER_ID).length > 0 &&
      !runtime.getModel(OCTAVO_ACCOUNT_PROVIDER_ID, pick.modelId);
    const choose = (
      task: keyof TaskModels,
      pick: PineUtilityModelSelection | undefined,
      fallback: Model<Api> | undefined,
    ): TaskModel => {
      const picked = usable(pick);
      const follows = followsOctavo(pick);
      if (picked && !follows) return { model: picked, isOwn: true };
      const mayRecommend =
        follows ||
        isGone(pick) ||
        (!pick &&
          (!fallback || fallback.provider === OCTAVO_ACCOUNT_PROVIDER_ID));
      const recommended = mayRecommend
        ? recommendedModel(runtime, task)
        : undefined;
      if (recommended)
        return { model: recommended, isOwn: true, isAutomatic: !follows };
      return picked
        ? { model: picked, isOwn: true }
        : { model: fallback, isOwn: false };
    };

    const picks = await readPineAgentSettings(agentDir);
    let titlePick = picks.utilityModel;
    let sessionModel: Model<Api> | undefined;
    if (!picks.utilityModel || isGone(picks.utilityModel)) {
      sessionModel = await this.savedSessionModel(agentDir, runtime, settings);
      // Another service's model stays the title model from here on.
      if (
        !picks.utilityModel &&
        sessionModel &&
        sessionModel.provider !== OCTAVO_ACCOUNT_PROVIDER_ID
      ) {
        titlePick = selectionOf(sessionModel);
        await writeUtilityModelSelection(agentDir, titlePick);
      }
    }
    const title = choose("title", titlePick, sessionModel);
    return {
      title,
      approval: choose("approval", picks.approvalModel, title.model),
      prompt: choose("prompt", picks.promptRewriteModel, title.model),
      translation: choose(
        "translation",
        picks.liveTranslationModel,
        title.model,
      ),
    };
  }

  /** The model new sessions start on, while its service is connected. */
  private async savedSessionModel(
    agentDir: string,
    runtime: ModelRuntime,
    settings?: SettingsManager,
  ): Promise<Model<Api> | undefined> {
    if (!settings) {
      settings = SettingsManager.create(process.cwd(), agentDir, {
        projectTrusted: false,
      });
      await settings.reload();
    }
    const providerId = settings.getDefaultProvider();
    const modelId = settings.getDefaultModel();
    return providerId && modelId && runtime.hasConfiguredAuth(providerId)
      ? runtime.getModel(providerId, modelId)
      : undefined;
  }

  dispose(): void {
    for (const controller of this.loginControllers.values()) controller.abort();
    for (const sync of this.piProviderSyncs.values()) sync.dispose();
    this.piProviderSyncs.clear();
  }

  private describeModel(
    model: Model<Api>,
    providers: PineModelCatalog["providers"],
    customModelsFile: Awaited<ReturnType<typeof readCustomModelsFile>>,
    usesOAuth: () => boolean,
  ): PineModelCatalog["models"][number] {
    const providerConfig = customModelsFile.providers[model.provider];
    const customModels = providerConfig?.models;
    const isCustom =
      Array.isArray(customModels) &&
      customModels.some(
        (candidate) =>
          typeof candidate === "object" &&
          candidate !== null &&
          !Array.isArray(candidate) &&
          (candidate as { id?: unknown }).id === model.id,
      );
    const { tier, recommendedFor, specialized, notices, isTest } =
      model as Partial<OctavoAccountModel>;
    const keptAcross = cacheKeptAcrossLevels(model, usesOAuth);
    return {
      api: model.api,
      contextWindow: model.contextWindow,
      id: model.id,
      input: model.input,
      maxTokens: model.maxTokens,
      name: model.name,
      providerId: model.provider,
      providerName:
        providers.find((provider) => provider.id === model.provider)?.name ??
        model.provider,
      reasoning: model.reasoning,
      supportedThinkingLevels: getSupportedThinkingLevels(model),
      ...(keptAcross ? { cacheKeptAcrossLevels: keptAcross } : {}),
      ...(tier ? { tier } : {}),
      ...(isTest ? { isTest } : {}),
      ...(recommendedFor?.length ? { recommendedFor } : {}),
      ...(specialized ? { specialized } : {}),
      ...(notices?.length ? { notices } : {}),
      isCustom,
    };
  }

  private waitForAuthPrompt(
    loginId: string,
    prompt: AuthPrompt,
  ): Promise<string> {
    const promptId = randomUUID();
    return new Promise<string>((resolve, reject) => {
      const pending = { loginId, resolve, reject };
      this.pendingAuthPrompts.set(promptId, pending);
      const abort = () => {
        if (this.pendingAuthPrompts.get(promptId) !== pending) return;
        this.pendingAuthPrompts.delete(promptId);
        reject(new Error("Provider login was cancelled."));
      };
      prompt.signal?.addEventListener("abort", abort, { once: true });
      this.loginControllers
        .get(loginId)
        ?.signal.addEventListener("abort", abort, { once: true });
      const serializablePrompt = { ...prompt };
      delete serializablePrompt.signal;
      this.options.emit({
        type: "provider-auth-prompt",
        loginId,
        promptId,
        prompt: serializablePrompt,
      });
    });
  }

  private rejectAuthPrompts(loginId: string, message: string): void {
    for (const [promptId, pending] of this.pendingAuthPrompts) {
      if (pending.loginId !== loginId) continue;
      this.pendingAuthPrompts.delete(promptId);
      pending.reject(new Error(message));
    }
  }
}

/**
 * Pi changes the level of these models by adding to the conversation, which
 * leaves what is cached as it is. Everything else gets the level as a parameter
 * of the request, which providers may put ahead of the conversation.
 */
export function cacheKeptAcrossLevels(
  model: Model<Api>,
  usesOAuth: () => boolean,
): PineModelDescriptor["cacheKeptAcrossLevels"] {
  const compat = model.compat as
    { supportsMidConvoEffort?: boolean } | undefined;
  if (!compat?.supportsMidConvoEffort) return undefined;
  switch (model.api) {
    case "anthropic-messages":
      // Turning thinking off is still a parameter.
      return "thinking";
    case "openai-codex-responses":
      return "all";
    case "openai-responses":
      // OpenAI's API refuses the addition with a ChatGPT sign-in.
      return model.provider === "openai" && usesOAuth() ? undefined : "all";
    default:
      return undefined;
  }
}

/** Whether the image model in use is the saved pick, or what it follows. */
function isImagePick(
  stored: PineImageModelSelection | undefined,
  used: PineImageModelSelection,
): boolean {
  return (
    stored?.providerId === used.providerId &&
    (stored.modelId === used.modelId || followsOctavo(stored))
  );
}

/**
 * The image model Pine actually uses. A stored choice wins while its provider
 * is signed in; otherwise OpenRouter's default applies when OpenRouter is
 * configured, or else Octavo's while nothing was ever picked. ChatGPT is never
 * chosen on the user's behalf.
 */
export function effectiveImageModelSelection(
  stored: PineImageModelSelection | undefined,
  signedIn: {
    chatGpt: boolean;
    openRouter: boolean;
    octavo?: boolean;
    /** The image model Octavo offers first. */
    octavoDefault?: string;
  },
): PineImageModelSelection | undefined {
  // Kept while signed in even when its list cannot be read, so that a passing
  // failure does not send the image to a service the user did not pick.
  if (stored?.providerId === OCTAVO_ACCOUNT_PROVIDER_ID && signedIn.octavo) {
    return {
      modelId:
        (followsOctavo(stored) && signedIn.octavoDefault) || stored.modelId,
      providerId: OCTAVO_ACCOUNT_PROVIDER_ID,
    };
  }
  if (stored && imageModel(stored.modelId, stored.providerId)) {
    if (stored.providerId === CHATGPT_IMAGE_PROVIDER_ID && signedIn.chatGpt) {
      return stored;
    }
    if (stored.providerId === IMAGE_MODEL_PROVIDER_ID && signedIn.openRouter) {
      return stored;
    }
  }
  if (signedIn.openRouter)
    return {
      modelId: DEFAULT_IMAGE_MODEL_ID,
      providerId: IMAGE_MODEL_PROVIDER_ID,
    };
  return !stored && signedIn.octavoDefault
    ? {
        modelId: signedIn.octavoDefault,
        providerId: OCTAVO_ACCOUNT_PROVIDER_ID,
      }
    : undefined;
}
