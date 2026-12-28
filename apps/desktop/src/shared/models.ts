import type { OctavoPick } from "./octavoDefaults";
import type { PineAutoApprovalSettings } from "./preferences";
export const GET_MODEL_CATALOG_CHANNEL = "models:catalog" as const;
export const REFRESH_MODEL_CATALOG_CHANNEL = "models:refresh-catalog" as const;
export const ADD_CUSTOM_MODEL_CHANNEL = "models:add-custom" as const;
export const UPDATE_CUSTOM_MODEL_CHANNEL = "models:update-custom" as const;
export const DELETE_CUSTOM_MODEL_CHANNEL = "models:delete-custom" as const;
export const UPDATE_CUSTOM_PROVIDER_CHANNEL =
  "providers:update-custom" as const;
export const DELETE_CUSTOM_PROVIDER_CHANNEL =
  "providers:delete-custom" as const;
export const LOOKUP_MODEL_METADATA_CHANNEL = "models:lookup-metadata" as const;
export const SELECT_MODEL_CHANNEL = "models:select" as const;
export const SELECT_DEFAULT_MODEL_CHANNEL = "models:select-default" as const;
export const SELECT_UTILITY_MODEL_CHANNEL = "models:select-utility" as const;
export const SELECT_APPROVAL_MODEL_CHANNEL = "models:select-approval" as const;
export const SELECT_PROMPT_REWRITE_MODEL_CHANNEL =
  "models:select-prompt-rewrite" as const;
export const SELECT_LIVE_TRANSLATION_MODEL_CHANNEL =
  "models:select-live-translation" as const;
export const GET_MODEL_PICKS_CHANNEL = "models:get-picks" as const;
export const RESTORE_MODEL_PICKS_CHANNEL = "models:restore-picks" as const;
export const SELECT_IMAGE_MODEL_CHANNEL = "models:select-image" as const;
export const SELECT_VIDEO_MODEL_CHANNEL = "models:select-video" as const;
export const LOGIN_PROVIDER_CHANNEL = "providers:login" as const;
export const RESPOND_PROVIDER_AUTH_CHANNEL = "providers:auth-response" as const;
export const CANCEL_PROVIDER_AUTH_CHANNEL = "providers:auth-cancel" as const;
export const LOGOUT_PROVIDER_CHANNEL = "providers:logout" as const;
export const OPEN_PROVIDER_AUTH_URL_CHANNEL =
  "providers:open-auth-url" as const;
export const PROVIDER_AUTH_EVENT_CHANNEL = "providers:auth-event" as const;

export type PineAuthType = "api_key" | "oauth";
export type PineCustomModelApi =
  | "anthropic-messages"
  | "google-generative-ai"
  | "openai-completions"
  | "openai-responses";
export type PineThinkingLevel =
  "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max";

const PINE_THINKING_LEVELS: readonly PineThinkingLevel[] = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
];

export function isPineThinkingLevel(
  value: unknown,
): value is PineThinkingLevel {
  return PINE_THINKING_LEVELS.includes(value as PineThinkingLevel);
}

/**
 * The thinking level the user last picked for each model, by provider ID and
 * then model ID (a model ID can itself contain a slash).
 */
export type PineModelThinkingLevels = Readonly<
  Record<string, Readonly<Record<string, PineThinkingLevel>>>
>;

/** The level last picked for `model`, when the model still supports it. */
export function rememberedThinkingLevel(
  levels: PineModelThinkingLevels | undefined,
  model: Pick<PineModelDescriptor, "id" | "providerId"> & {
    supportedThinkingLevels: readonly PineThinkingLevel[];
  },
): PineThinkingLevel | undefined {
  const level = levels?.[model.providerId]?.[model.id];
  return level && model.supportedThinkingLevels.includes(level)
    ? level
    : undefined;
}

export interface PineProviderAuthMethod {
  label: string;
  type: PineAuthType;
}

const PINE_MODEL_TIERS = ["default", "light", "flagship"] as const;
export type PineModelTier = (typeof PINE_MODEL_TIERS)[number];

export function isPineModelTier(value: unknown): value is PineModelTier {
  return PINE_MODEL_TIERS.includes(value as PineModelTier);
}

export interface PineModelDescriptor {
  api: string;
  contextWindow: number;
  id: string;
  input: readonly ("image" | "text")[];
  maxTokens: number;
  name: string;
  providerId: string;
  providerName: string;
  reasoning: boolean;
  supportedThinkingLevels: readonly PineThinkingLevel[];
  /**
   * The levels among which a change is known to keep the prompt cache: all, or
   * all but "off". Absent when a change loses it or nobody can tell.
   */
  cacheKeptAcrossLevels?: "all" | "thinking";
  /** The work besides the chat that Octavo recommends the model for. */
  recommendedFor?: readonly string[];
  /** Only for the work it is recommended for: not offered for conversations. */
  specialized?: boolean;
  /** What Octavo marks the model as. */
  tier?: PineModelTier;
  /** Octavo tries it out with this account: used only when picked by hand. */
  isTest?: boolean;
  /** Names of what to know before picking it; Octavo's content has the texts. */
  notices?: readonly string[];
  isCustom?: boolean;
  /** Set when the provider comes from Pi's models.json (Pi or CC Switch). */
  source?: "pi";
}

export interface PineProviderDescriptor {
  authMethods: readonly PineProviderAuthMethod[];
  authSource?: string;
  configured: boolean;
  id: string;
  isCustom?: boolean;
  modelCount: number;
  name: string;
  api?: PineCustomModelApi;
  baseUrl?: string;
  hasApiKey?: boolean;
  /** Set when the provider comes from Pi's models.json (Pi or CC Switch). */
  source?: "pi";
  /** Pine cannot edit, sign in to or remove this provider. */
  readOnly?: boolean;
}

export interface PineModelSelection {
  modelId: string;
  providerId: string;
  thinkingLevel: PineThinkingLevel;
}

export type PineUtilityModelSelection = Pick<
  PineModelSelection,
  "modelId" | "providerId"
> &
  OctavoPick;
export type PineApprovalModelSelection = PineUtilityModelSelection;
/** The model every new session starts on; none means the last one picked. */
export type PineDefaultModelSelection = PineUtilityModelSelection;
/** The model that rewrites a composer prompt; falls back to the utility model. */
export type PinePromptRewriteModelSelection = PineUtilityModelSelection;
/** The model that translates Live Context; falls back to the utility model. */
export type PineLiveTranslationModelSelection = PineUtilityModelSelection;

/**
 * An image-generation model from pi-ai's image catalog. Image models live in
 * their own collection rather than in the chat model list, so they are
 * described separately and never appear in the chat model picker.
 */
export interface PineImageModelDescriptor {
  id: string;
  name: string;
  providerId: string;
  providerName: string;
  /** The model can take reference images as additional input. */
  acceptsImageInput: boolean;
  /** The model answers with text besides images. */
  returnsText: boolean;
  /** False while the model needs a sign-in first; omitted means available. */
  available?: boolean;
  /** Runs on the user's ChatGPT plan and uses its Codex usage. */
  usesSubscription?: boolean;
  /** Names of what to know before picking it; Octavo's content has the texts. */
  notices?: readonly string[];
  /** What Octavo marks the model as. */
  tier?: PineModelTier;
  /** Octavo tries it out with this account: used only when picked by hand. */
  isTest?: boolean;
}

export type PineImageModelSelection = Pick<
  PineModelSelection,
  "modelId" | "providerId"
> &
  OctavoPick;
export type PineVideoModelSelection = Pick<
  PineModelSelection,
  "modelId" | "providerId"
>;

/** A typed decision model, separate from chat and image generation models. */
export interface PineDecisionsModelDescriptor {
  id: string;
  name: string;
  providerId: string;
  providerName: string;
  /** Names of what to know before picking it; Octavo's content has the texts. */
  notices?: readonly string[];
  /** What Octavo marks the model as. */
  tier?: PineModelTier;
  /** Octavo tries it out with this account: used only when picked by hand. */
  isTest?: boolean;
}

export interface PineVideoModelDescriptor {
  id: string;
  name: string;
  providerId: string;
  providerName: string;
  /** Names of what to know before picking it; Octavo's content has the texts. */
  notices?: readonly string[];
  /** What Octavo marks the model as. */
  tier?: PineModelTier;
  /** Octavo tries it out with this account: used only when picked by hand. */
  isTest?: boolean;
  /** In seconds; -1 lets the model choose the length. */
  supportedDurations: number[];
  supportedResolutions: string[];
  supportedAspectRatios: string[];
  supportedSizes?: string[];
  supportedFrameImages?: string[];
  /** The kinds of input the model takes: text, image, video, audio. */
  inputModalities?: string[];
  /** The kinds every request to the model has to bring. */
  requiredInputModalities?: string[];
  /** The kinds a local file can be sent as; the others need a public link. */
  localFileInputs?: string[];
  /** What a request can ask for: generate, edit, extend. */
  supportedTasks?: string[];
  supportedQualities?: string[];
  /** Whether the model makes sound unless told otherwise. */
  generatesAudio?: boolean;
  /** Whether a request can turn the sound on and off. */
  audioOptional?: boolean;
  supportsSeed?: boolean;
  upscaleFactor?: { min: number; max: number };
  creativity?: number[];
  allowedPassthroughParameters?: string[];
  description?: string;
  pricingSkus?: Record<string, string>;
}

/** Marks a selection of the catalog that Pine made because no pick is in use. */
export interface PineAutomaticSelection {
  /**
   * Where the model comes from: the one new sessions start on, Octavo's
   * recommendation for the work, or the default for this kind of model.
   */
  automatic?: "session" | "octavo" | "default";
}

export interface PineModelCatalog {
  /** A key for Octavo is still saved, though Pine no longer uses it. */
  hasRetiredOctavoKey?: boolean;
  videoModels?: readonly PineVideoModelDescriptor[];
  videoSelection?: PineVideoModelSelection;
  decisionsModels?: readonly PineDecisionsModelDescriptor[];
  imageModels?: readonly PineImageModelDescriptor[];
  imageSelection?: PineImageModelSelection & PineAutomaticSelection;
  models: readonly PineModelDescriptor[];
  providers: readonly PineProviderDescriptor[];
  selection?: PineModelSelection;
  /** Settings › Models › Default model; absent when not set. */
  defaultSelection?: PineDefaultModelSelection;
  /** The thinking level last picked for each model. */
  modelThinkingLevels?: PineModelThinkingLevels;
  utilitySelection?: PineUtilityModelSelection & PineAutomaticSelection;
  /** This and the two below are absent while the title model does the work. */
  approvalSelection?: PineApprovalModelSelection & PineAutomaticSelection;
  promptRewriteSelection?: PinePromptRewriteModelSelection &
    PineAutomaticSelection;
  liveTranslationSelection?: PineLiveTranslationModelSelection &
    PineAutomaticSelection;
}

export interface CustomModelDefinition {
  contextWindow: number;
  maxTokens: number;
  modelId: string;
  modelName?: string;
  thinkingLevels: readonly PineThinkingLevel[];
  vision: boolean;
}

export type AddCustomModelRequest = CustomModelDefinition &
  (
    | {
        api: PineCustomModelApi;
        apiKey: string;
        baseUrl: string;
        providerId: string;
        providerMode: "new";
        providerName: string;
      }
    | {
        providerId: string;
        providerMode: "existing";
      }
  );

export type UpdateCustomModelRequest = CustomModelDefinition & {
  originalModelId: string;
  providerId: string;
};

export interface UpdateCustomProviderRequest {
  api: PineCustomModelApi;
  apiKey?: string;
  baseUrl: string;
  providerId: string;
  providerName: string;
}

export interface DeleteCustomModelRequest {
  modelId: string;
  providerId: string;
}

export interface DeleteCustomProviderRequest {
  providerId: string;
}

export interface LookupModelMetadataRequest {
  modelId: string;
  providerId?: string;
}

export interface PineModelMetadata {
  contextWindow?: number;
  maxTokens?: number;
  modelName: string;
  sourceId: string;
  thinkingLevels: readonly PineThinkingLevel[];
  vision: boolean;
}

export type PineProviderAuthPrompt =
  | {
      type: "text" | "secret" | "manual_code";
      message: string;
      placeholder?: string;
    }
  | {
      type: "select";
      message: string;
      options: readonly {
        id: string;
        label: string;
        description?: string;
      }[];
    };

export type PineProviderAuthNotice =
  | {
      type: "info";
      message: string;
      links?: readonly { label?: string; url: string }[];
    }
  | { type: "auth_url"; url: string; instructions?: string }
  | {
      type: "device_code";
      userCode: string;
      verificationUri: string;
      intervalSeconds?: number;
      expiresInSeconds?: number;
    }
  | { type: "progress"; message: string };

export type PineProviderAuthEvent =
  | {
      type: "provider-auth-prompt";
      loginId: string;
      promptId: string;
      prompt: PineProviderAuthPrompt;
    }
  | {
      type: "provider-auth-notice";
      loginId: string;
      notice: PineProviderAuthNotice;
    };

export interface LoginProviderRequest {
  authType: PineAuthType;
  loginId: string;
  providerId: string;
}

export interface ProviderAuthResponseRequest {
  loginId: string;
  promptId: string;
  value: string;
}

export interface ProviderLoginResult {
  credentialType: PineAuthType;
}

export type SelectModelRequest = PineModelSelection & {
  /** The conversation whose persisted model should change. Omit for defaults. */
  sessionId?: string;
  /** Project that owns `sessionId`; required to resume it when not live. */
  projectId?: string;
};
/**
 * The models picked for each kind of work, as saved. Without a pick, Pine
 * chooses by itself, and restoring one that is absent goes back to that.
 */
export interface PineModelPicks {
  defaultSessionModel?: PineDefaultModelSelection;
  utilityModel?: PineUtilityModelSelection;
  approvalModel?: PineApprovalModelSelection;
  promptRewriteModel?: PinePromptRewriteModelSelection;
  liveTranslationModel?: PineLiveTranslationModelSelection;
  imageModel?: PineImageModelSelection;
  autoApproval?: PineAutoApprovalSettings;
}

/** `null` clears the default, so new sessions start on the last model picked. */
export interface SelectDefaultModelRequest {
  selection: PineDefaultModelSelection | null;
}
export type SelectUtilityModelRequest = PineUtilityModelSelection;
export type SelectApprovalModelRequest = PineApprovalModelSelection;
export type SelectPromptRewriteModelRequest = PinePromptRewriteModelSelection;
export type SelectLiveTranslationModelRequest =
  PineLiveTranslationModelSelection;
export type SelectImageModelRequest = PineImageModelSelection;
export type SelectVideoModelRequest = PineVideoModelSelection;

export interface LogoutProviderRequest {
  providerId: string;
}

export type ProviderAuthEventListener = (event: PineProviderAuthEvent) => void;

export function isProviderAuthEvent(
  value: unknown,
): value is PineProviderAuthEvent {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const event = value as { type?: unknown };
  return (
    event.type === "provider-auth-prompt" ||
    event.type === "provider-auth-notice"
  );
}
