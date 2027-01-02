import {
  accountFlagValues,
  type AccountFlagValues,
} from "../shared/accountFlags";
import type { KeptReplySuggestion } from "../shared/sessions";
import { createSessionPowerShell } from "./bash-env";
import {
  MAX_REPLY_SUGGESTION_LENGTH,
  type PromptRewriteContext,
  type ReplySuggestionStreamTarget,
} from "../shared/promptRewrite";
import {
  PINE_SESSION_NOTICE_TYPE,
  PINE_LIVE_CONTEXT_ENTRY,
  PINE_ORCHESTRATOR_ENTRY,
  isOrchestratorSession,
  PINE_SUB_SESSION_ENTRY,
  PINE_TITLE_SUGGESTION_ENTRY,
  PINE_REPLY_SUGGESTION_ENTRY,
  replySuggestionEntryData,
  PINE_TITLE_SUGGESTION_REPLY_ENTRY,
  PINE_USER_TITLE_ENTRY,
  approvalModeFromEntries,
  isUserChosenTitle,
  titleSuggestionFromEntries,
  sessionNoticeOf,
  type TitleSuggestionReply,
  subSessionParentOf,
  type PineSessionNotice,
  type PineSessionSummary,
  type SessionRenamer,
} from "../shared/sessions";
import type { PiProvidersStatus } from "../shared/piProviders";
import type { DiscoverOctavoModelsResult } from "../shared/octavo";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "../shared/octavo";
import { octavoPlanFacts, type OctavoPlanFacts } from "../shared/octavoContent";
import { octavoFailureMessage } from "../shared/octavoErrors";
import {
  createAgentSession,
  DefaultResourceLoader,
  SessionManager,
  SettingsManager,
  loadSkills,
  type AgentSession,
  type AgentSessionEvent,
  type InlineExtension,
  type ModelRuntime,
} from "@earendil-works/pi-coding-agent";
import {
  type Api,
  type AssistantMessage,
  type Context,
  type Model,
} from "@earendil-works/pi-ai";
import type { OctavoPlanUsage } from "@pine/tessera-client";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import {
  createMcpAdapter,
  MCP_STATUS_EVENT,
  MCP_TOOL_APPROVAL_REQUEST_EVENT,
  type McpStatusSnapshot,
  type McpToolApprovalRequest,
} from "pi-mcp-adapter";
import { McpScriptApprovalCache } from "./mcp-approval";
import { automationMcpConfig, isGrantedMcpTool } from "./automation/mcp";
import { loadMcpConfig } from "pi-mcp-adapter/config";
import {
  RECALL_TOOL_NAME,
  type PineApprovalMode,
  type PineJsonValue,
  type PineMessageRewriteTarget,
  type PinePromptChannel,
} from "../shared/agent";
import type {
  AddCustomModelRequest,
  DeleteCustomModelRequest,
  DeleteCustomProviderRequest,
  PineAuthType,
  PineImageModelSelection,
  PineVideoModelSelection,
  PineModelCatalog,
  PineModelSelection,
  PineThinkingLevel,
  PineApprovalModelSelection,
  PinePromptRewriteModelSelection,
  PineLiveTranslationModelSelection,
  PineUtilityModelSelection,
  PineDefaultModelSelection,
  ProviderLoginResult,
  UpdateCustomModelRequest,
  UpdateCustomProviderRequest,
} from "../shared/models";
import {
  PINE_AUTHORIZATION_GRANT_ENTRY,
  PINE_APPROVAL_DECISION_ENTRY,
  PINE_APPROVAL_MODE_ENTRY,
  PINE_COMPUTER_USE_ACTIVE_ENTRY,
  PINE_MEDIA_GENERATION_ACTIVE_ENTRY,
  PINE_SKILL_AUTHORING_ACTIVE_ENTRY,
  PINE_AUTOMATION_AUTHORING_ACTIVE_ENTRY,
  PINE_MCP_AUTHORING_ACTIVE_ENTRY,
  PINE_STOPPED_TOOL_CALL_ENTRY,
  type PineApprovalDecision,
  type PineApprovalExplanation,
  type PineApprovalReview,
  type PineContextUsage,
  withoutRelayPrefix,
} from "../shared/sessions";
import {
  callSessionHost,
  type RenameCurrentSessionResult,
  type UsableModels,
} from "./sessionTools";
import { attachmentMessagePreview } from "../shared/attachments";
import { withChoiceValues } from "../shared/choices";
import { REVIEW_FAILURE_MESSAGES } from "../shared/approvalReasons";
import {
  type AgentHostReply,
  type AgentHostRequest,
  type OctavoAccountConnection,
  type AgentHostResponse,
  type AgentSessionLocation,
  type AttachedProjectGrant,
  type AgentWorkerPromptResult,
  type AgentWorkerMutateResult,
  type AgentWorkerSessionResult,
  type AgentSideChatOpenRequest,
  type AgentWorkerSideChatResult,
  GateDecision,
  toErrorMessage,
  toPineJsonValue,
} from "./protocol";
import {
  PINE_SYSTEM_PROMPT,
  systemPromptForPlatform,
  systemPromptWithUserProfile,
  approvalModeNotice,
  workStyleSystemPrompt,
} from "./system-prompt";
import {
  AutoReviewGate,
  RULING_TOOL,
  AUTONOMOUS_RULING_TOOL,
  EXPLANATION_TOOL,
  JudgeUnavailableError,
  UserApprovalGate,
  type AuthorizationGrant,
  type DenialReviewInput,
  type GateHost,
  type JudgeRequest,
  type JudgeRuling,
  type ToolGate,
  type UserApprovalRequest,
} from "./gate";
import { currentPlace } from "./workspaceTools";
import {
  createPineToolDefinitions,
  PineAttachedPathAccess,
  projectTemporaryDirectory,
} from "./tools";
import {
  createSideChatExtension,
  forkEntries,
  isSideChatEntry,
  PINE_SIDE_CHAT_ENTRY,
  PINE_SIDE_CHAT_NOTICE,
  SIDE_CHAT_APPROVAL_REASON,
  resolveAnchorMessage,
  sideChatEntry,
  sideChatMessages,
  sideChatPassage,
  writeForkFile,
} from "./sideChat";
import {
  ASSISTANT_TOOL_NAMES,
  createAssistantToolDefinitions,
  createAssistantToolGuardExtension,
} from "./assistant/tools";
import { ASSISTANT_SYSTEM_PROMPT } from "./assistant/prompt";
import { assistantContextMessages } from "./assistant/attachments";
import { ForegroundPromoter } from "./foreground-promotion";
import { createModelToolDefinitions, listUsableModels } from "./modelTools";
import { createActivatePineOpsToolDefinition } from "./pine-ops/tools";
import type {
  FilePresentationDisplay,
  FileReveal,
} from "../shared/projectFiles";
import type { BackgroundTaskNotificationMessage } from "@pine/pi-background-tasks";
import type { BackgroundTaskRegistry } from "@pine/pi-background-tasks/registry";
import {
  BACKGROUND_TASK_OUTPUT_TAIL_BYTES,
  type BackgroundTaskResult,
  type ListBackgroundTasksResult,
  type ReadBackgroundTaskOutputResult,
} from "../shared/backgroundTasks";
import type {
  AskUserQuestionParams,
  AskUserQuestionSubmission,
} from "@pine/rpiv-ask-user-question";
import {
  ACTIVATE_COMPUTER_USE_TOOL_NAME,
  COMPUTER_USE_DYNAMIC_TOOL_NAMES,
  createComputerUseExtension,
} from "./computer-use/tools";
import {
  ACTIVATE_SKILL_AUTHORING_TOOL_NAME,
  INVOKE_SKILL_TOOL_NAME,
  LIST_SKILL_RESOURCES_TOOL_NAME,
  READ_SKILL_RESOURCE_TOOL_NAME,
  SKILL_AUTHORING_DYNAMIC_TOOL_NAMES,
  createSkillToolsExtension,
  skillAuthoringInstructions,
} from "./skills/tools";
import { guardMcpTool } from "./mcp/guard";
import {
  ACTIVATE_MCP_AUTHORING_TOOL_NAME,
  MCP_AUTHORING_DYNAMIC_TOOL_NAMES,
  createMcpAuthoringExtension,
  mcpAuthoringInstructions,
} from "./mcp/tools";
import type { McpHostOperation } from "../shared/mcp";
import {
  AUTHORING_ACTIVATION_TOOL_NAME,
  PINE_SESSION_MUTATION_MESSAGE,
  isRetiredSkillMutation,
  uniqueSessionMutators,
  type PineAuthoringTarget,
  type PineSessionMutationDetails,
  type PineSessionMutator,
} from "../shared/sessionMutators";
import {
  failedResponseEntry,
  isRetryMessage,
  omitFailedResponse,
  CUT_OFF_NOTICE,
  isCutOff,
  PINE_CUT_OFF_MESSAGE,
  PINE_RETRY_MESSAGE,
} from "./runtime/retry";
import { deleteTurnFromSession } from "./runtime/turn-deletion";
import { createProgressRemindersExtension } from "./runtime/progress-reminders";
import { createArtifactRemindersExtension } from "./runtime/artifact-reminders";
import {
  AUTOMATION_AUTHORING_DYNAMIC_TOOL_NAMES,
  automationAuthoringInstructions,
  createAutomationAuthoringExtension,
  createAutomationReportTool,
} from "./automation/tools";
import {
  createAutomationRunExtension,
  PINE_AUTOMATION_PAYLOAD,
} from "./automation/run";
import {
  ACTIVATE_AUTOMATION_AUTHORING_TOOL_NAME,
  type AutomationHostOperation,
} from "../shared/automation";
import { IMAGE_MODEL_PROVIDER_ID } from "./media/models";
import { CHATGPT_AUTH_PROVIDER_ID } from "./media/codex-images";
import {
  audioWouldPushOut,
  mediaMarkersIn,
  tokensAfterRefusedAudio,
} from "./media/audio-room";
import {
  NativeMediaUploads,
  READ_MEDIA_TOOL_NAME,
  transformNativeMediaPayload,
  withoutNativeMedia,
  type NativeMediaMarker,
} from "./media/native-media";
import { transformChatVideoPayload } from "./media/chat-video";
import {
  nativeMediaSupport,
  supportsFilesApi,
  type NativeMediaSupport,
} from "./backports/catalog";
import { PineSkillRepository } from "./skills/repository";
import { PineMemoryRepository } from "./memory/repository";
import { MEMORY_SYSTEM_PROMPT, memoryNotice } from "./memory/prompt";
import { createMemoryToolDefinitions } from "./memory/tools";
import { DEFAULT_MEMORY_ENABLED } from "../shared/memory";
import {
  resolvePineToolGroups,
  type PineToolGroups,
} from "../shared/toolGroups";
import {
  disabledToolsNotice,
  inToolOrder,
  mcpToolsLast,
  toolNamesForToolGroups,
} from "./runtime/tool-groups";
import {
  filterPineManagedSkills,
  offerPiSkills,
  piProjectSkillPaths,
} from "./skills/piDiscovery";
import { withAgentDefaults } from "./agentDefaults";
import { readPineAgentSettings, type PineAgentSettings } from "./pineSettings";
import {
  createDefaultPineUserProfile,
  type PineUserProfile,
} from "../shared/userProfile";
import { intelligentUiSystemPrompt } from "../shared/intelligentUi";
import { WECHAT_SESSION_NOTICE } from "../shared/wechatRemote";
import {
  approximateLocationNotice,
  localNetworkRegionSignals,
  networkRegionSystemPrompt,
} from "./network-region";
import {
  attachedProjectsNotice,
  canonicalFolderGrants,
} from "./runtime/attached-projects";
import {
  announcedContextNotices,
  contextNoticeMessage,
  type PineContextNoticeState,
  workspaceNotice,
} from "./runtime/context-notices";
import {
  createReadLiveTranscriptToolDefinition,
  liveContextCursor,
  liveContextNoticeMessage,
} from "./runtime/live-context";
import {
  SessionUpdatesInbox,
  updatesLeftBehind,
} from "./runtime/session-updates";
import { createLiveContextCaptureToolDefinition } from "./runtime/live-context-capture";
import type {
  LiveContextHostOperation,
  LiveContextHostResult,
} from "../shared/liveContextAgent";
import {
  DEFAULT_APPROXIMATE_LOCATION_ENABLED,
  type ApproximateLocation,
} from "../shared/approximateLocation";
import {
  DEFAULT_AUTO_APPROVAL_SETTINGS,
  DEFAULT_CONTEXT_COMPACTION_ROUTE,
  DEFAULT_CONTEXT_COMPACTION_STRATEGY,
  type PineContextCompactionRoute,
  type PineContextCompactionStrategy,
} from "../shared/preferences";
import { runApprovalReview } from "./runtime/decisions-review";
import { recordUsage } from "./usageLedger";
import {
  effectiveImageModelSelection,
  PineModelService,
} from "./runtime/model-service";
import { PineAgentEventForwarder } from "./runtime/event-forwarder";
import {
  keepOriginalPlaces,
  movedSessionNotice,
  movesOfSession,
} from "./runtime/moved-session";
import { sessionMovesOf } from "../shared/movedSessions";
import {
  PINE_FOLDER_ACCESS_ENTRY,
  REQUEST_FOLDER_ACCESS_TOOL_NAME,
  answeredFolders,
  folderAccessEntryData,
  folderAccessFromEntries,
  type FolderAccessRequest,
  type FolderAccessState,
} from "../shared/folderAccess";
import {
  afterFolderAnswer,
  afterFolderRevoked,
  coversFolder,
  grantedFoldersNotice,
  usableFolderGrants,
} from "./folderAccess";
import type {
  LiveAgentSession,
  PendingQuestionnaire,
  PendingUserApproval,
  PineAgentRuntimeOptions,
} from "./runtime/session-state";

import {
  approvalActionDigest,
  branchModel,
  sessionsWithMissingModel,
  attachedProjectsFromSessionEntries,
  attachedPathsFromSessionEntries,
  attachedSessionsFromSessionEntries,
  authorizationGrantsFromSessionEntries,
  automationAuthoringActiveFromSessionEntries,
  buildGateTurnContext,
  computerUseActiveFromSessionEntries,
  mcpAuthoringActiveFromSessionEntries,
  mediaGenerationActiveFromSessionEntries,
  projectSessionDirectory,
  rewriteTargetEntryId,
  sessionSummary,
  skillAuthoringActiveFromSessionEntries,
  textFromMessageContent,
  announcedApprovalMode,
  PINE_APPROVAL_MODE_NOTICE,
  toolNamesForWebAccess,
  webClientFor,
  toolNamesForCompactionRoute,
  toolNamesForComputerUseState,
  toolNamesForMediaGenerationState,
  toolNamesForNativeMedia,
  toolNamesForSkillAuthoringState,
  toolNamesForInterimAnswers,
  toolNamesForMemory,
  toolNamesForSubSession,
  toolNamesForAutomationAuthoringState,
  toolNamesForAutomationRun,
  toolNamesForMcpAuthoringState,
} from "./runtime/session-state";
import {
  getLatestCacheHitRate,
  getLatestResponse,
  getPromptCache,
} from "./runtime/context-metrics";
import {
  createSessionSummaryCompactionExtension,
  summarizeWithFallback,
  createSubmitSessionSummaryToolDefinition,
} from "./runtime/session-summary";
import {
  describeContextTokens,
  isActivationToolName,
  PINE_ACTIVATION_RESUME_MESSAGE,
  shouldConfirmLongContextActivation,
} from "./runtime/activation-guard";
import { configureContextCompactionSettings } from "./runtime/compaction-settings";
import { createSemanticCompactionExtension } from "./runtime/semantic-compaction";
import {
  assistantResetDue,
  createAssistantContextExtension,
  keepAssistantCompactionOpen,
} from "./assistant/context";
import {
  AUTONOMOUS_JUDGE_SYSTEM_PROMPT,
  JUDGE_SYSTEM_PROMPT,
  approvalExplanationAudience,
  approvalExplanationSystemPrompt,
  awaitApprovalExplanation,
  buildApprovalExplanationContent,
  buildJudgeEvidence,
  buildJudgeSharedContext,
  judgeStreamOptions,
  mayRefuseToolChoice,
  parseApprovalExplanations,
  parseJudgeRulings,
  requiredToolChoice,
  truncateText,
} from "./runtime/review";
import {
  PROMPT_REWRITE_MAX_TOKENS,
  PROMPT_REWRITE_TIMEOUT_MS,
  promptRewriteContext,
  REPLY_SUGGESTION_MAX_TOKENS,
  REPLY_SUGGESTION_TIMEOUT_MS,
  replySuggestionContext,
  collectReplySuggestions,
  rewrittenPromptFromAssistantMessage,
} from "./runtime/prompt-rewrite";
import {
  LIVE_TRANSLATION_MAX_TOKENS,
  LIVE_TRANSLATION_TIMEOUT_MS,
  liveTranslationContext,
  liveTranslationsFromAssistantMessage,
} from "./runtime/live-translation";
import type {
  LiveTranslationRequest,
  LiveTranslationResult,
} from "../shared/liveTranslation";
import {
  MAX_GENERATED_TITLE_LENGTH,
  TITLE_TOOL,
  normalizeGeneratedTitle,
  titleFromAssistantMessage,
} from "./runtime/title";
import type { WebServiceCredential } from "../shared/webService";
import { effectiveDecisionsSettings } from "../shared/decisionsModel";
import type { OctavoAccountAccess, OctavoAccountModel } from "./octavoAccount";
import { PINE_VERSION } from "./clientIdentity";
import { ConnectionReports } from "./connectionReports";
import { OctavoConnection } from "./octavoConnection";
import {
  OctavoPlan,
  SUBSCRIPTION_STRATEGY_ENDED,
  SUBSCRIPTION_STRATEGY_ENDED_MESSAGE,
  SUBSCRIPTION_STRATEGY_MESSAGE,
  subscriptionStrategy,
  subSessionModel,
} from "./octavoPlan";
export {
  attachedPathsFromSessionEntries,
  authorizationGrantsFromSessionEntries,
  buildGateTurnContext,
  computerUseActiveFromSessionEntries,
  mediaGenerationActiveFromSessionEntries,
  projectSessionDirectory,
  skillAuthoringActiveFromSessionEntries,
  announcedApprovalMode,
  toolNamesForWebAccess,
  webClientFor,
  toolNamesForComputerUseState,
  toolNamesForMediaGenerationState,
  toolNamesForSkillAuthoringState,
} from "./runtime/session-state";
export {
  getLatestCacheHitRate,
  recommendedCompactionReserveTokens,
  RECOMMENDED_COMPACTION_CONTEXT_RATIO,
  RECOMMENDED_COMPACTION_HARD_LIMIT,
} from "./runtime/context-metrics";
export {
  AUTONOMOUS_JUDGE_SYSTEM_PROMPT,
  JUDGE_SYSTEM_PROMPT,
  judgeStreamOptions,
  parseJudgeRulings,
} from "./runtime/review";
export {
  normalizeGeneratedTitle,
  titleFromAssistantMessage,
} from "./runtime/title";
export type { PineAgentRuntimeOptions } from "./runtime/session-state";

/** Failures of a reviewer that answered, but not with a usable ruling. */
const UNUSABLE_RULINGS = new Set<string>([
  REVIEW_FAILURE_MESSAGES.noResponse,
  REVIEW_FAILURE_MESSAGES.noRuling,
  REVIEW_FAILURE_MESSAGES.malformedRulings,
  REVIEW_FAILURE_MESSAGES.rulingCountMismatch,
]);

/** Where each authoring target keeps its activation, flag and record. */
const AUTHORING_STATE = {
  skill: {
    flag: "skillAuthoringActive",
    entry: PINE_SKILL_AUTHORING_ACTIVE_ENTRY,
  },
  automation: {
    flag: "automationAuthoringActive",
    entry: PINE_AUTOMATION_AUTHORING_ACTIVE_ENTRY,
  },
  mcp: { flag: "mcpAuthoringActive", entry: PINE_MCP_AUTHORING_ACTIVE_ENTRY },
} as const satisfies Record<
  PineAuthoringTarget,
  {
    flag:
      | "skillAuthoringActive"
      | "automationAuthoringActive"
      | "mcpAuthoringActive";
    entry: string;
  }
>;

const AUTHORING_INSTRUCTIONS: Record<PineAuthoringTarget, () => string> = {
  skill: skillAuthoringInstructions,
  automation: automationAuthoringInstructions,
  mcp: mcpAuthoringInstructions,
};

const AUTHORING_TARGET_LABEL: Record<PineAuthoringTarget, string> = {
  skill: "Skills",
  automation: "Automations",
  mcp: "MCP servers",
};

const JUDGE_TIMEOUT_MS = 60_000;
/**
 * Explanation-only requests for Decisions needs_user cards. The card waits up
 * to APPROVAL_EXPLANATION_WAIT_MS; an account landing later still fills it.
 */
const APPROVAL_EXPLANATION_TIMEOUT_MS = 20_000;
export const APPROVAL_EXPLANATION_WAIT_MS = 10_000;
const BACKGROUND_TASKS_EVENT_MS = 200;
const TITLE_TIMEOUT_MS = 30_000;
const TITLE_MAX_TOKENS = 4_096;
const MAX_TITLE_ATTEMPTS = 3;
function userMessageText(message: unknown): string | undefined {
  const { role, content } = message as { role?: string; content?: unknown };
  if (role !== "user") return undefined;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return undefined;
  return content
    .map((part: { type?: string; text?: string }) =>
      part.type === "text" ? (part.text ?? "") : "",
    )
    .join("");
}

/**
 * pi writes a session file only once it has a message. Write this one now
 * and reopen it, so later entries append to the file instead of creating it.
 */
async function saveEmptySession(manager: SessionManager): Promise<void> {
  const file = manager.getSessionFile();
  const header = manager.getHeader();
  if (!file || !header) return;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(
    file,
    [header, ...manager.getEntries()]
      .map((entry) => `${JSON.stringify(entry)}\n`)
      .join(""),
    { flag: "wx" },
  );
  manager.setSessionFile(file);
}

/** The plan that a model needs, when it is one the account's does not have. */
function planLacking(
  runtime: ModelRuntime,
  { models }: OctavoPlanFacts,
  { providerId, modelId }: { providerId: string; modelId: string },
): string | undefined {
  if (providerId !== OCTAVO_ACCOUNT_PROVIDER_ID) return undefined;
  const held = models?.find(({ id }) => id === modelId);
  // Without the account's list there is no telling what it lacks.
  return held &&
    runtime.getModels(providerId).length > 0 &&
    !runtime.getModel(providerId, modelId)
    ? held.minPlan
    : undefined;
}

/**
 * A conversation may be on a model that Pi could not open, and picked another
 * for. Where the conversation came from another device, or the model is one
 * that the account's plan lacks, which one it goes on with is the user's
 * choice.
 */
function noteMissingModel(
  session: AgentSession,
  runtime: ModelRuntime,
  plans: OctavoPlanFacts,
): void {
  const branch = session.sessionManager.getBranch();
  const model = branchModel(branch);
  if (
    !model ||
    (session.model?.provider === model.providerId &&
      session.model.id === model.modelId)
  )
    return;
  const lastMove = sessionMovesOf(branch).at(-1);
  if (
    (lastMove && model.index < lastMove.index) ||
    planLacking(runtime, plans, model)
  )
    sessionsWithMissingModel.set(session, {
      providerId: model.providerId,
      modelId: model.modelId,
    });
}

function assertModel(session: AgentSession, plans: OctavoPlanFacts): void {
  const model = sessionsWithMissingModel.get(session);
  if (!model) return;
  const plan =
    model.providerId === OCTAVO_ACCOUNT_PROVIDER_ID
      ? plans.models?.find(({ id }) => id === model.modelId)?.minPlan
      : undefined;
  throw new Error(
    plan
      ? octavoFailureMessage({ problem: "model_needs_plan", plan })
      : `${model.modelId} is not available on this device. Choose another model to continue.`,
  );
}

/** Shell tools whose running command can move to the background. */
const SHELL_TOOL_NAMES = new Set([
  "bash",
  "privileged_bash",
  "powershell",
  "privileged_powershell",
]);
/** Main answers from its cache; this only guards against a stuck reply. */
const APPROXIMATE_LOCATION_TIMEOUT_MS = 1_000;
/** A run start waits at most this long for the live transcript. */
const LIVE_CONTEXT_NOTICE_TIMEOUT_MS = 1_000;
const SESSION_UPDATES_TIMEOUT_MS = 1_000;
const SESSION_UPDATES_STORED_TIMEOUT_MS = 30_000;

async function withTimeout<T>(
  work: Promise<T>,
  timeoutMs: number,
  message: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(message)), timeoutMs);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/** `read_live_transcript` waits at most this long. */
const LIVE_CONTEXT_READ_TIMEOUT_MS = 10_000;
/** A start waits up to five seconds in main to report how it went. */
const LIVE_CONTEXT_CAPTURE_TIMEOUT_MS = 15_000;
const usesOctavoAccount = (live: LiveAgentSession) =>
  live.session.model?.provider === OCTAVO_ACCOUNT_PROVIDER_ID;
/** A test model takes nothing from the plan. */
const usesOctavoAllowance = (live: LiveAgentSession) =>
  usesOctavoAccount(live) &&
  !(live.session.model as Partial<OctavoAccountModel>).isTest;

export class PineAgentRuntime {
  private readonly liveSessions = new Map<string, LiveAgentSession>();
  private readonly nativeMediaUploads = new Map<string, NativeMediaUploads>();
  private readonly replySuggestionRequests = new Map<string, AbortController>();
  private readonly pendingApprovals = new Map<string, PendingUserApproval>();
  private readonly pendingQuestionnaires = new Map<
    string,
    PendingQuestionnaire
  >();
  /** Replies main owes to tool calls waiting on a host request. */
  private readonly pendingHostRequests = new Map<
    string,
    {
      sessionId: string;
      resolve: (response: AgentHostResponse) => void;
      reject: (error: Error) => void;
    }
  >();
  /** Set while an Aldine Account is signed in. */
  private octavoAccount: OctavoAccountAccess | undefined;
  /** Undefined while the user has them off. */
  private connectionReports: ConnectionReports | undefined;
  private accountFlags = accountFlagValues();
  private octavoPlans = octavoPlanFacts();
  private readonly titleGenerationAttempts = new Set<string>();
  /**
   * Title generations still running, by session. Closing the session aborts
   * and awaits its generation, so none of it (the request, the default
   * utility model it saves, the title it sets) outlives the session.
   */
  private readonly titleGenerationsInFlight = new Map<
    string,
    { controller: AbortController; done: Promise<void> }
  >();
  private readonly titleGenerationFailures = new Map<string, number>();

  private readonly modelService: PineModelService;
  private readonly eventForwarder: PineAgentEventForwarder;

  /** Sessions whose run has begun and not ended. */
  private readonly runningSessions = new Set<string>();
  /** How a running sub-session gives its place among the plan's back. */
  private readonly subSessionPlaces = new Map<string, () => void>();
  private readonly options: PineAgentRuntimeOptions;

  constructor(runtimeOptions: PineAgentRuntimeOptions) {
    const options: PineAgentRuntimeOptions = {
      ...runtimeOptions,
      emit: (event) => {
        if (event.type === "run-state") {
          if (event.state === "running")
            this.runningSessions.add(event.sessionId);
          else if (event.state !== "aborting") this.noteRunEnd(event.sessionId);
        }
        runtimeOptions.emit(event);
      },
    };
    this.options = options;
    this.modelService = new PineModelService({
      emit: options.emit,
      getLiveSession: (sessionId) => this.liveSessions.get(sessionId),
      getLiveSessions: () => this.liveSessions.values(),
      applyContextCompactionStrategy: (live, strategy) =>
        this.applyContextCompactionStrategy(live, strategy),
    });
    this.eventForwarder = new PineAgentEventForwarder({
      emit: options.emit,
      getLiveSession: (sessionId) => this.liveSessions.get(sessionId),
      getSession: (sessionId) => this.getSession(sessionId),
      emitSteeringQueue: (live) => {
        if (!live.rebuildingSteeringQueue) this.emitSteeringQueue(live);
      },
      recordApprovalDecision: (live, decision) =>
        this.recordApprovalDecision(live, decision),
      recordStoppedToolCall: (live, toolCallId) =>
        live.session.sessionManager.appendCustomEntry(
          PINE_STOPPED_TOOL_CALL_ENTRY,
          { toolCallId },
        ),
      generateInitialTitle: (live) => this.generateInitialTitle(live),
      emitContextUsage: (session) => this.emitContextUsage(session),
    });
  }

  private noteRunEnd(sessionId: string): void {
    this.runningSessions.delete(sessionId);
    this.subSessionPlaces.get(sessionId)?.();
    this.subSessionPlaces.delete(sessionId);
  }

  /**
   * Whether the Octavo plan limits how many sub-sessions like this one run at
   * once: it uses the account's models, and so does the session it works for.
   * What the Assistant dispatched is a conversation of its own.
   */
  private countsAsSubSession(live: LiveAgentSession): boolean {
    if (!live.subSession || live.sideChat || !usesOctavoAccount(live))
      return false;
    const parentId = subSessionParentOf(
      live.session.sessionManager.getEntries(),
    );
    const parent = parentId ? this.liveSessions.get(parentId) : undefined;
    return !parent || (!parent.orchestrator && usesOctavoAccount(parent));
  }

  /** Before its first model request, a run of a sub-session waits its turn. */
  private async awaitSubSessionPlace(
    live: LiveAgentSession,
    signal: AbortSignal | undefined,
  ): Promise<void> {
    const plan = this.octavoAccount?.plan;
    const { sessionId } = live.session;
    if (
      !plan ||
      !this.runningSessions.has(sessionId) ||
      this.subSessionPlaces.has(sessionId) ||
      !this.countsAsSubSession(live)
    )
      return;
    // Unknown limits hold nothing back; they count once the answer is here.
    if (!plan.limits) void plan.refresh();
    // A stopped wait ends the run: its request sees the same signal.
    const leave = await plan
      .enter("sub-sessions", sessionId, signal)
      .catch(() => undefined);
    if (!leave) return;
    if (this.runningSessions.has(sessionId))
      this.subSessionPlaces.set(sessionId, leave);
    else leave();
  }

  /** What the plan says about a sub-session that this session is to start. */
  private async subSessionPlan(live: LiveAgentSession, usable: UsableModels) {
    const plan = this.octavoAccount?.plan;
    if (!plan || !usesOctavoAccount(live)) return undefined;
    const usage = (await plan.refresh()) ?? plan.usage;
    if (!usage) return undefined;
    const model = subSessionModel(this.octavoPlans, usage, usable);
    const limit = plan.limits?.subSessions;
    const running = [...this.runningSessions].filter((sessionId) => {
      const other = this.liveSessions.get(sessionId);
      return other !== undefined && this.countsAsSubSession(other);
    }).length;
    return {
      ...(model ? { model } : {}),
      ...(limit !== undefined && running >= limit ? { queuedAt: limit } : {}),
    };
  }

  /**
   * What the conversation is told about the Octavo plan as a run begins: the
   * strategy once it uses the plan's allowance, and that it has ended once it
   * uses a test model or another service's. Each is appended, so the cached prefix holds.
   */
  private async subscriptionNoticeFor(
    live: LiveAgentSession,
  ): Promise<{ customType: string; content: string } | undefined> {
    if (live.subSession || live.sideChat || live.automation) return undefined;
    const { messages, sessionManager } = live.session;
    const last = sessionManager
      .getBranch()
      .filter(
        (entry) =>
          entry.type === "custom_message" &&
          (entry.customType === SUBSCRIPTION_STRATEGY_MESSAGE ||
            entry.customType === SUBSCRIPTION_STRATEGY_ENDED_MESSAGE),
      )
      .at(-1);
    const inForce =
      last?.type === "custom_message" &&
      last.customType === SUBSCRIPTION_STRATEGY_MESSAGE
        ? last
        : undefined;
    if (!usesOctavoAllowance(live))
      return inForce
        ? {
            customType: SUBSCRIPTION_STRATEGY_ENDED_MESSAGE,
            content: SUBSCRIPTION_STRATEGY_ENDED,
          }
        : undefined;
    if (inForce) {
      const isKnown = messages.some(
        (message) =>
          message.role === "custom" &&
          message.customType === SUBSCRIPTION_STRATEGY_MESSAGE,
      );
      // Compaction dropped it: the same text again.
      return isKnown || typeof inForce.content !== "string"
        ? undefined
        : {
            customType: SUBSCRIPTION_STRATEGY_MESSAGE,
            content: inForce.content,
          };
    }
    const content = await this.subscriptionStrategyFor(live);
    return content === undefined
      ? undefined
      : { customType: SUBSCRIPTION_STRATEGY_MESSAGE, content };
  }

  private async subscriptionStrategyFor(
    live: LiveAgentSession,
  ): Promise<string | undefined> {
    const plan = this.octavoAccount?.plan;
    if (!plan) return undefined;
    // The user's message shows only once this returns, so it never waits for
    // the network. Without recent usage, the next run tells the strategy.
    const usage = plan.recentUsage;
    if (!usage) {
      void plan.refresh();
      return undefined;
    }
    const usable = listUsableModels(
      await this.modelService.getModelCatalog(live.agentDir),
      this.currentModelSelection(live),
    );
    const model = subSessionModel(this.octavoPlans, usage, usable);
    const name = usable.models.find(
      ({ providerId, modelId }) =>
        providerId === model?.providerId && modelId === model.modelId,
    )?.name;
    return subscriptionStrategy(usage, this.octavoPlans, {
      ...(plan.limits ? { limits: plan.limits } : {}),
      ...(name ? { subSessionModel: name } : {}),
      linksWork: live.promptChannel === undefined,
    });
  }

  /**
   * The trial of somebody who was invited begins with their first message to
   * Octavo. It waits a moment for that, so that it goes out under the trial's
   * plan; an automation is no message, and nobody would hear of it.
   */
  private async beginTrialIfDue(live: LiveAgentSession): Promise<void> {
    const { trial } = this.octavoAccount?.plan?.usage ?? {};
    if (
      trial?.state === "available" &&
      !live.automation &&
      usesOctavoAllowance(live)
    )
      await this.options.beginTrial?.();
  }

  async createSession(
    location: AgentSessionLocation,
  ): Promise<AgentWorkerSessionResult> {
    const manager = SessionManager.create(
      location.cwd,
      projectSessionDirectory(location.sessionsRoot, location.cwd),
    );
    if (location.parentSessionId)
      manager.appendCustomEntry(PINE_SUB_SESSION_ENTRY, {
        parentSessionId: location.parentSessionId,
      });
    if (location.orchestrator)
      manager.appendCustomEntry(PINE_ORCHESTRATOR_ENTRY, {});
    if (location.liveContext) {
      manager.appendCustomEntry(PINE_LIVE_CONTEXT_ENTRY, {});
      // Saved now, it must reopen with the mode it was started in.
      if (location.approvalMode)
        manager.appendCustomEntry(PINE_APPROVAL_MODE_ENTRY, {
          approvalMode: location.approvalMode,
        });
      await saveEmptySession(manager);
    }
    const result = await this.registerSession(location, manager);
    // This session started on the model its composer picked; the next one
    // starts on the default model again, when the user set one.
    await this.modelService
      .restoreDefaultSessionModel(location.agentDir)
      .catch(() => undefined);
    return result;
  }

  async openSession(
    location: AgentSessionLocation,
    sessionFile: string,
  ): Promise<AgentWorkerSessionResult> {
    const manager = SessionManager.open(
      sessionFile,
      projectSessionDirectory(location.sessionsRoot, location.cwd),
      location.cwd,
    );
    return this.registerSession(location, manager);
  }

  /**
   * Opens a side chat. A new one forks the parent's current branch, keeping
   * its entries as they are so the model sees the same prefix; a follow-up
   * is saved beside the parent's other side chats, a plain one stays in
   * memory and is gone once disposed.
   */
  async openSideChat(
    request: AgentSideChatOpenRequest,
  ): Promise<AgentWorkerSideChatResult> {
    const { location, parentSessionId } = request;
    const parentLive = this.liveSessions.get(parentSessionId);
    let manager: SessionManager;
    let anchor: unknown = request.anchor;
    if (request.sideChatFile) {
      manager = SessionManager.open(
        request.sideChatFile,
        request.sideChatsDirectory,
        location.cwd,
      );
      const marker = sideChatEntry(manager.getEntries());
      if (marker?.data.parentSessionId !== parentSessionId)
        throw new Error("This side chat belongs to another conversation.");
      anchor = marker.data.anchor;
    } else {
      const parent =
        parentLive?.session.sessionManager ??
        (request.parentSessionFile
          ? SessionManager.open(
              request.parentSessionFile,
              undefined,
              location.cwd,
            )
          : undefined);
      if (!parent) throw new Error("The conversation is not available.");
      const fork = forkEntries(parent, location.cwd);
      anchor = resolveAnchorMessage(anchor, fork.entries, (messageId) =>
        this.eventForwarder.streamedMessage(parentSessionId, messageId),
      );
      manager =
        anchor === undefined
          ? SessionManager.inMemory(location.cwd, undefined, [
              fork.header,
              ...fork.entries,
            ])
          : SessionManager.open(
              writeForkFile(request.sideChatsDirectory, fork),
              request.sideChatsDirectory,
              location.cwd,
            );
      // Not a context entry: the model's prefix stays the parent's.
      manager.appendCustomEntry(PINE_SIDE_CHAT_ENTRY, {
        parentSessionId,
        ...(anchor !== undefined ? { anchor } : {}),
      });
    }
    const result = await this.registerSession(
      {
        ...location,
        // The approval mode is part of the conversation; keep the parent's.
        approvalMode: parentLive?.approvalMode ?? location.approvalMode,
      },
      manager,
      { parentSessionId, persistent: anchor !== undefined },
    );
    return {
      ...result,
      parentSessionId,
      ...(anchor !== undefined ? { anchor: toPineJsonValue(anchor) } : {}),
      messages: sideChatMessages(manager.getBranch()).map(
        ({ id, message }) => ({
          id,
          message: toPineJsonValue(message),
        }),
      ),
    };
  }

  async prompt(
    sessionId: string,
    message: string,
    streamingBehavior?: "followUp" | "steer",
    attachedPaths: readonly string[] = [],
    approvalMode?: PineApprovalMode,
    locale: "en-US" | "zh-CN" = "en-US",
    rewrite?: PineMessageRewriteTarget,
    channel?: PinePromptChannel,
  ): Promise<AgentWorkerPromptResult> {
    const live = this.getSession(sessionId);
    await this.takeUpModel(live);
    assertModel(live.session, this.octavoPlans);
    await this.beginTrialIfDue(live);
    // Once WeChat has used the session it stays a WeChat session.
    live.promptChannel ??= channel;
    approvalMode ??= live.approvalMode;
    if (rewrite) await this.rewindToUserMessage(live, rewrite);
    else await this.resetAssistantContextIfDue(live);
    live.locale = locale;
    this.setApprovalMode(live, live.automation ? "autonomous" : approvalMode);
    await live.attachedPaths.grant(attachedPaths);
    live.latestUserPrompt = message;
    if (live.session.isIdle)
      live.computerUseController?.resetTaskAuthorization();
    live.gate?.resetTurn();
    live.mcpScriptApprovals.clear();
    this.options.emit({ type: "run-state", sessionId, state: "running" });
    return new Promise<AgentWorkerPromptResult>((resolve, reject) => {
      let responseSettled = false;
      const result = (accepted: boolean): AgentWorkerPromptResult => ({
        accepted,
        session: sessionSummary(live.session),
        ...(live.session.sessionFile
          ? { sessionFile: live.session.sessionFile }
          : {}),
      });
      const settleAccepted = (): void => {
        if (responseSettled) return;
        responseSettled = true;
        resolve(result(true));
      };

      // AgentSession.prompt rejects during compaction, so stage steering
      // messages in the runtime and submit them after compaction completes.
      const queueDuringCompaction =
        streamingBehavior === "steer" || streamingBehavior === undefined;
      const prompt =
        queueDuringCompaction &&
        (live.session.isCompacting || live.resumingCompactionPrompts)
          ? Promise.resolve().then(() => {
              this.queueCompactionPrompt(live, message, approvalMode, locale);
            })
          : live.session.prompt(message, {
              ...(streamingBehavior ? { streamingBehavior } : {}),
              // Pi only reports a disposition for accepted prompts.
              preflightResult: () => {
                settleAccepted();
              },
              source: "interactive",
            });
      void prompt
        .then(settleAccepted)
        .catch((error: unknown) => {
          // Compaction can begin inside Pi's asynchronous prompt preflight,
          // after the isCompacting check above.
          if (
            queueDuringCompaction &&
            !responseSettled &&
            error instanceof Error &&
            error.message ===
              "Cannot submit a prompt while compaction is in progress. Wait for compaction to finish and retry."
          ) {
            this.queueCompactionPrompt(live, message, approvalMode, locale);
            settleAccepted();
            return;
          }
          const errorMessage = toErrorMessage(error);
          this.emitSessionError(live.session, errorMessage);
          this.options.emit({
            type: "run-state",
            sessionId,
            state: "failed",
            error: errorMessage,
          });
          if (!responseSettled) {
            responseSettled = true;
            reject(error instanceof Error ? error : new Error(errorMessage));
          }
        })
        .finally(() => {
          if (live.session.isIdle && !live.resumingCompactionPrompts) {
            this.options.emit({ type: "run-state", sessionId, state: "idle" });
          }
        });
    });
  }

  /**
   * Repeat the model request a run failed on. The failed response leaves the
   * model's context and nothing takes its place, so finished tool calls keep
   * their results and the request matches the cached one. A turn that was cut
   * off with Pine's process has no failed response; it continues with a notice.
   */
  retry(
    sessionId: string,
    approvalMode?: PineApprovalMode,
    locale: "en-US" | "zh-CN" = "en-US",
    channel?: PinePromptChannel,
  ): AgentWorkerPromptResult {
    const live = this.getSession(sessionId);
    const { session } = live;
    assertModel(session, this.octavoPlans);
    if (!session.isIdle || live.resumingCompactionPrompts)
      throw new Error("Wait for the current response to finish.");
    const failed = omitFailedResponse(session);
    if (!failed && !isCutOff(session.sessionManager.getBranch()))
      throw new Error("The last response did not fail.");
    live.promptChannel ??= channel;
    live.locale = locale;
    this.setApprovalMode(
      live,
      live.automation ? "autonomous" : (approvalMode ?? live.approvalMode),
    );
    this.startCustomMessageTurn(live, {
      customType: failed ? PINE_RETRY_MESSAGE : PINE_CUT_OFF_MESSAGE,
      content: failed ? "" : CUT_OFF_NOTICE,
      display: false,
    });
    return {
      accepted: true,
      session: sessionSummary(session),
      ...(session.sessionFile ? { sessionFile: session.sessionFile } : {}),
    };
  }

  /** Reports an error to the transcript and whether a retry can follow it. */
  private emitSessionError(session: AgentSession, message: string): void {
    this.options.emit({
      type: "session-error",
      sessionId: session.sessionId,
      errorId: randomUUID(),
      message,
      ...(failedResponseEntry(session.sessionManager.getBranch())
        ? { retryable: true }
        : {}),
    });
  }

  /**
   * Move the session leaf to just before the edited user message. The
   * abandoned tail stays in the append-only file as an inactive branch.
   */
  private async rewindToUserMessage(
    live: LiveAgentSession,
    rewrite: PineMessageRewriteTarget,
  ): Promise<void> {
    if (
      !live.session.isIdle ||
      live.session.isCompacting ||
      live.resumingCompactionPrompts
    ) {
      throw new Error(
        "Wait for the current response to finish before editing.",
      );
    }
    const manager = live.session.sessionManager;
    let targetId = rewriteTargetEntryId(manager.getBranch(), rewrite);
    // A side chat edits only its own questions, never the conversation it
    // forked from.
    if (live.sideChat && !isSideChatEntry(manager.getBranch(), targetId))
      throw new Error("This message cannot be edited here.");
    // Pi treats navigating to the current leaf as a no-op, so a trailing user
    // message rewinds through its parent instead.
    if (targetId === manager.getLeafId()) {
      const parent = manager.getEntry(targetId)?.parentId;
      const parentEntry = parent ? manager.getEntry(parent) : undefined;
      if (
        !parentEntry ||
        (parentEntry.type === "message" && parentEntry.message.role === "user")
      ) {
        throw new Error("This message cannot be edited yet.");
      }
      targetId = parentEntry.id;
    }
    const result = await live.session.navigateTree(targetId);
    if (result.cancelled) throw new Error("Editing the message was cancelled.");
    live.authorizationGrants = authorizationGrantsFromSessionEntries(
      manager.getBranch(),
    );
    // Navigating the tree refreshes Pi's tool registry, which turns every
    // tool active by default back on; keep the set the model saw before, so
    // the request still shares its cached prefix.
    this.syncActiveTools(live);
  }

  /**
   * Delete a user message and what the agent did for it, up to the next user
   * message, from the session and its file. Everything before it stays as it
   * is, so the next request still shares that cached prefix.
   */
  deleteTurn(
    sessionId: string,
    target: PineMessageRewriteTarget,
  ): AgentWorkerSessionResult {
    const live = this.getSession(sessionId);
    const { session } = live;
    if (live.sideChat) throw new Error("This message cannot be deleted here.");
    if (
      !session.isIdle ||
      session.isCompacting ||
      live.resumingCompactionPrompts
    )
      throw new Error(
        "Wait for the current response to finish before deleting.",
      );
    const manager = session.sessionManager;
    const before = manager.getBranch();
    // The renderer knows a message streamed since it opened by another id.
    const streamed = this.eventForwarder.streamedMessage(
      sessionId,
      target.messageId,
    );
    const entryId =
      (streamed === undefined
        ? undefined
        : before.find(
            (entry) => entry.type === "message" && entry.message === streamed,
          )?.id) ?? rewriteTargetEntryId(before, target);
    deleteTurnFromSession(manager, entryId);

    const idByMessage = new Map<unknown, string>(
      before.flatMap((entry) =>
        entry.type === "message" ? [[entry.message, entry.id]] : [],
      ),
    );
    this.eventForwarder.replaceMessages(sessionId, (message) => {
      const id = idByMessage.get(message);
      const entry = id === undefined ? undefined : manager.getEntry(id);
      return entry?.type === "message" ? entry.message : undefined;
    });
    session.refreshContext();
    live.latestUserPrompt = undefined;
    live.authorizationGrants = authorizationGrantsFromSessionEntries(
      manager.getBranch(),
    );
    this.emitContextUsage(session);
    return { session: this.emitSummary(session) };
  }

  private emitSteeringQueue(live: LiveAgentSession): void {
    const waiting = [
      ...live.session.getSteeringMessages(),
      ...(live.sendNow?.held ?? []),
      ...live.queuedCompactionPrompts.map(({ message }) => message),
    ];
    // A message being sent now stays staged until the agent takes it: the
    // turn it interrupts can take a while to stop (a running tool finishes
    // first), and until then the message has not been sent.
    const sending =
      live.sendNow && !live.sendNow.consumed && !live.sendNow.withdrawn
        ? live.sendNow.target
        : undefined;
    // It goes out first, wherever it waits in the meantime.
    if (sending !== undefined) {
      const index = waiting.indexOf(sending);
      if (index >= 0) waiting.splice(index, 1);
      waiting.unshift(sending);
    }
    this.options.emit({
      type: "steering-queue",
      sessionId: live.session.sessionId,
      messages: waiting,
    });
  }

  private queueCompactionPrompt(
    live: LiveAgentSession,
    message: string,
    approvalMode: PineApprovalMode,
    locale: "en-US" | "zh-CN",
  ): void {
    live.queuedCompactionPrompts.push({ message, approvalMode, locale });
    this.emitSteeringQueue(live);
    this.resumeQueuedMessagesWhenIdle(live);
  }

  private resumeQueuedMessagesWhenIdle(live: LiveAgentSession): void {
    if (live.resumingCompactionPrompts) return;
    live.resumingCompactionPrompts = true;
    void (async () => {
      const sessionId = live.session.sessionId;
      try {
        await live.session.waitForIdle();
        while (live.queuedCompactionPrompts.length > 0) {
          const queued = live.queuedCompactionPrompts.shift();
          if (!queued) continue;
          // Sent together while the context was compacted: the agent takes
          // its steering queue right after the prompt, before it answers.
          const together: typeof live.queuedCompactionPrompts = [];
          while (queued.together && live.queuedCompactionPrompts[0]?.together)
            together.push(...live.queuedCompactionPrompts.splice(0, 1));
          await this.queueSteering(
            live,
            together.map(({ message }) => message),
          );

          const latest = together.at(-1) ?? queued;
          live.locale = latest.locale;
          live.latestUserPrompt = latest.message;
          live.computerUseController?.resetTaskAuthorization();
          this.setApprovalMode(live, latest.approvalMode);
          live.gate?.resetTurn();
          live.mcpScriptApprovals.clear();
          this.options.emit({ type: "run-state", sessionId, state: "running" });
          try {
            await live.session.prompt(queued.message, {
              source: "interactive",
            });
          } catch (error) {
            // Not on its way any more: Enter can send what is still staged.
            if (live.sendNow?.all && live.sendNow.armed) {
              live.sendNow = undefined;
              this.emitSteeringQueue(live);
            }
            const errorMessage = toErrorMessage(error);
            this.emitSessionError(live.session, errorMessage);
            this.options.emit({
              type: "run-state",
              sessionId,
              state: "failed",
              error: errorMessage,
            });
          }
        }
      } catch (error) {
        const errorMessage = toErrorMessage(error);
        this.emitSessionError(live.session, errorMessage);
        this.options.emit({
          type: "run-state",
          sessionId,
          state: "failed",
          error: errorMessage,
        });
      } finally {
        live.resumingCompactionPrompts = false;
        if (live.session.isIdle) {
          this.options.emit({ type: "run-state", sessionId, state: "idle" });
        }
        if (live.queuedCompactionPrompts.length > 0) {
          this.resumeQueuedMessagesWhenIdle(live);
        }
      }
    })();
  }

  /** Remove one still-queued steering message without disturbing its siblings. */
  async dequeueSteering(
    sessionId: string,
    message: string,
  ): Promise<{ message?: string; removed: boolean }> {
    const live = this.getSession(sessionId);
    const steering = [...live.session.getSteeringMessages()];
    const index = steering.indexOf(message);
    // A message on its way out, while the turn it interrupts stops, can
    // still be taken back.
    if (
      live.sendNow?.target === message &&
      !live.sendNow.armed &&
      !live.sendNow.withdrawn
    ) {
      live.sendNow.withdrawn = true;
      this.emitSteeringQueue(live);
      return { message, removed: true };
    }
    if (index < 0) {
      const heldIndex = live.sendNow?.held.indexOf(message) ?? -1;
      if (live.sendNow && heldIndex >= 0) {
        live.sendNow.held.splice(heldIndex, 1);
        this.emitSteeringQueue(live);
        return { message, removed: true };
      }
      const stagedIndex = live.queuedCompactionPrompts.findIndex(
        (queued) => queued.message === message,
      );
      if (stagedIndex < 0) return { removed: false };
      live.queuedCompactionPrompts.splice(stagedIndex, 1);
      this.emitSteeringQueue(live);
      return { message, removed: true };
    }

    const followUp = [...live.session.getFollowUpMessages()];
    const [removed] = steering.splice(index, 1);
    // Of messages sent together, the next one leads once the first is gone.
    if (
      live.sendNow?.all &&
      live.sendNow.armed &&
      live.sendNow.target === message
    ) {
      if (steering.length > 0) live.sendNow.target = steering[0];
      else live.sendNow = undefined;
    }
    live.rebuildingSteeringQueue = true;
    try {
      this.clearQueue(live);
      for (const queued of steering) await live.session.steer(queued);
      for (const queued of followUp) await live.session.followUp(queued);
    } finally {
      live.rebuildingSteeringQueue = false;
      this.emitSteeringQueue(live);
    }
    return { message: removed, removed: true };
  }

  /**
   * Deliver one queued steering message, or without `message` all of them,
   * without waiting for the boundary. Shell commands holding the turn move to
   * the background so their tool calls return now and the messages follow;
   * any other work (streaming text, other tools, pending approvals) is
   * interrupted and the messages are sent as a new prompt. With one message,
   * the others stay staged: they leave the agent's queue, which it would
   * deliver whole, and return once the sent message has been taken.
   */
  async sendSteeringNow(
    sessionId: string,
    message?: string,
  ): Promise<{ sent: boolean }> {
    const live = this.getSession(sessionId);
    if (message === undefined) return this.sendAllSteeringNow(live);
    if (live.sendNow?.all && !live.sendNow.consumed)
      return {
        sent:
          live.sendNow.target === message ||
          live.sendNow.held.includes(message) ||
          live.session.getSteeringMessages().includes(message),
      };
    // One message is already on its way while the turn stops: it goes
    // first, and the others follow once that turn has ended.
    if (live.sendNow && !live.sendNow.armed)
      return { sent: live.sendNow.target === message };
    // A previous send-now still holding messages lets them go back first.
    await this.releaseHeldSteering(live);
    const queued = live.session.getSteeringMessages();
    if (!queued.includes(message)) return { sent: false };

    const held = [...queued];
    held.splice(held.indexOf(message), 1);
    return this.deliverSteering(live, {
      target: message,
      held,
      armed: false,
      consumed: false,
    });
  }

  private async sendAllSteeringNow(
    live: LiveAgentSession,
  ): Promise<{ sent: boolean }> {
    // Already on their way; asking again must not interrupt their own turn.
    if (live.sendNow?.all && !live.sendNow.consumed) return { sent: true };
    if (live.sendNow && !live.sendNow.armed) {
      // One message waits for the turn to stop: the others now go with it.
      live.sendNow.all = true;
      live.sendNow.held.push(...this.takeCompactionPrompts(live));
      return { sent: true };
    }
    await this.releaseHeldSteering(live);

    if (live.session.isCompacting) {
      // The compaction finishes first. A run that goes on after it takes its
      // steering queue whole; otherwise the messages start a turn together.
      if (live.session.isStreaming)
        await this.queueSteering(live, this.takeCompactionPrompts(live));
      else
        for (const queued of live.queuedCompactionPrompts)
          queued.together = true;
      return {
        sent:
          live.session.getSteeringMessages().length > 0 ||
          live.queuedCompactionPrompts.length > 0,
      };
    }

    const [target, ...held] = [
      ...live.session.getSteeringMessages(),
      ...this.takeCompactionPrompts(live),
    ];
    if (target === undefined) return { sent: false };
    return this.deliverSteering(live, {
      target,
      held,
      all: true,
      armed: false,
      consumed: false,
    });
  }

  private async deliverSteering(
    live: LiveAgentSession,
    sendNow: NonNullable<LiveAgentSession["sendNow"]>,
  ): Promise<{ sent: boolean }> {
    const { sessionId } = live.session;
    // Set before the queue clears, so the messages never leave the staged
    // list in between.
    live.sendNow = sendNow;
    await this.takeSteering(live);
    this.emitSteeringQueue(live);

    const activeCalls = [...live.activeToolCalls];
    if (
      activeCalls.length > 0 &&
      activeCalls.every(([, toolName]) => SHELL_TOOL_NAMES.has(toolName))
    ) {
      // The messages must be queued before the calls return.
      await this.queueSteering(live, [
        sendNow.target,
        ...(sendNow.all ? sendNow.held.splice(0) : []),
      ]);
      if (sendNow.all)
        sendNow.target =
          live.session.getSteeringMessages()[0] ?? sendNow.target;
      sendNow.armed = true;
      const promoted = activeCalls.filter(([toolCallId]) =>
        live.foregroundPromoter.promote(toolCallId),
      );
      if (promoted.length === activeCalls.length) return { sent: true };
      // Commands already moved stay in the background; interrupt the rest.
      sendNow.armed = false;
      const [, ...others] = await this.takeSteering(live);
      sendNow.held.push(...others);
    }

    await this.abort(sessionId);
    if (sendNow.all) {
      // Messages staged while the turn stopped go along, after the others.
      const [first, ...others] = [
        ...(sendNow.withdrawn ? [] : [sendNow.target]),
        ...sendNow.held.splice(0),
        ...(await this.takeSteering(live)),
        ...this.takeCompactionPrompts(live),
      ];
      if (first === undefined) {
        live.sendNow = undefined;
        this.emitSteeringQueue(live);
        return { sent: false };
      }
      sendNow.target = first;
      sendNow.withdrawn = false;
      // The agent takes its steering queue right after the prompt that starts
      // a run, so one request carries every message in order.
      await this.queueSteering(live, others);
    } else if (sendNow.withdrawn) {
      // Taken back while the turn stopped: the others go back in turn.
      if (live.sendNow === sendNow) await this.releaseHeldSteering(live);
      return { sent: false };
    }
    sendNow.armed = true;
    try {
      await this.prompt(
        sessionId,
        sendNow.target,
        undefined,
        [],
        live.approvalMode,
        live.locale,
      );
    } catch (error) {
      if (sendNow.all) {
        // None of them was sent; they stay staged, in order.
        live.sendNow = undefined;
        await this.queueSteering(live, [
          sendNow.target,
          ...(await this.takeSteering(live)),
        ]);
      } else await this.releaseHeldSteering(live);
      throw error;
    }
    return { sent: true };
  }

  /** Take the messages that wait for a compaction out of their queue. */
  private takeCompactionPrompts(live: LiveAgentSession): string[] {
    return live.queuedCompactionPrompts.splice(0).map(({ message }) => message);
  }

  /**
   * Empty the agent's queue of what the user wrote. Notices of sub-sessions
   * and background tasks wait in the same queue, where pi does not list
   * them; they stay in it, but for those `drop` names.
   */
  private clearQueue(
    live: LiveAgentSession,
    drop: (notice: unknown) => boolean = () => false,
  ): { steering: string[]; followUp: string[] } {
    const { agent } = live.session;
    const notices = agent
      .peekQueuedMessages()
      .filter((message) => message.role === "custom" && !drop(message));
    const cleared = live.session.clearQueue();
    for (const notice of notices) agent.steer(notice);
    return cleared;
  }

  /**
   * Take the reports a stopped turn of the Orchestrator never got to out of
   * its queue. Pine still has them, and sends them again as the turn ends;
   * left here they would wait, unseen, for the user's next message.
   */
  private async dropQueuedReports(live: LiveAgentSession): Promise<void> {
    const reportIdOf = (message: unknown) => sessionNoticeOf(message)?.reportId;
    const reports = live.session.agent
      .peekQueuedMessages()
      .flatMap((message) => reportIdOf(message) ?? []);
    if (reports.length === 0) return;
    for (const reportId of reports) live.takenReports.delete(reportId);
    const { steering, followUp } = this.clearQueue(
      live,
      (notice) => reportIdOf(notice) !== undefined,
    );
    for (const message of followUp) await live.session.followUp(message);
    await this.queueSteering(live, steering);
  }

  /** Whether the conversation has a report, or is about to. */
  private hasReport(live: LiveAgentSession, reportId: string): boolean {
    return (
      live.takenReports.has(reportId) ||
      live.session.sessionManager
        .getEntries()
        .some((entry) => sessionNoticeOf(entry)?.reportId === reportId)
    );
  }

  /**
   * Empty the agent's steering queue, leaving its follow-ups. The caller
   * reports the queue once the messages are where they belong.
   */
  private async takeSteering(live: LiveAgentSession): Promise<string[]> {
    live.rebuildingSteeringQueue = true;
    try {
      const { steering, followUp } = this.clearQueue(live);
      for (const message of followUp) await live.session.followUp(message);
      return steering;
    } finally {
      live.rebuildingSteeringQueue = false;
    }
  }

  /** Add messages to the agent's steering queue and report it once. */
  private async queueSteering(
    live: LiveAgentSession,
    messages: readonly string[],
  ): Promise<void> {
    live.rebuildingSteeringQueue = true;
    for (const message of messages) {
      try {
        await live.session.steer(message);
      } catch {
        live.queuedCompactionPrompts.push({
          message,
          approvalMode: live.approvalMode,
          locale: live.locale,
        });
      }
    }
    live.rebuildingSteeringQueue = false;
    this.emitSteeringQueue(live);
    if (live.queuedCompactionPrompts.length > 0)
      this.resumeQueuedMessagesWhenIdle(live);
  }

  /** Track the sent message; once it is taken, the held ones queue again. */
  private trackSendNow(live: LiveAgentSession, event: AgentSessionEvent): void {
    const sendNow = live.sendNow;
    if (!sendNow?.armed) return;
    if (event.type === "message_start") {
      const role = (event.message as { role?: string }).role;
      if (
        role === "user" &&
        // Sent together, the first message to be taken is the target, even
        // if its text has since expanded into a skill or prompt template.
        (sendNow.all || userMessageText(event.message) === sendNow.target)
      ) {
        sendNow.consumed = true;
        this.emitSteeringQueue(live);
      }
      // The response is under way, well before the next steering boundary.
      else if (role === "assistant" && sendNow.consumed)
        void this.releaseHeldSteering(live);
    } else if (event.type === "agent_end") {
      void this.releaseHeldSteering(live, true);
    }
  }

  private async releaseHeldSteering(
    live: LiveAgentSession,
    runEnded = false,
  ): Promise<void> {
    const sendNow = live.sendNow;
    if (!sendNow) return;
    live.sendNow = undefined;
    // A finished run cannot take steering; submit what is left in turn.
    if (runEnded || live.session.isIdle) {
      for (const message of sendNow.held)
        live.queuedCompactionPrompts.push({
          message,
          approvalMode: live.approvalMode,
          locale: live.locale,
        });
      await this.queueSteering(live, []);
    } else await this.queueSteering(live, sendNow.held);
  }

  async abort(sessionId: string): Promise<{ aborted: boolean }> {
    const live = this.getSession(sessionId);
    live.computerUseController?.resetTaskAuthorization();
    const aborted = !live.session.isIdle;
    if (aborted) {
      this.options.emit({ type: "run-state", sessionId, state: "aborting" });
      await live.session.abort();
      // A message sent now takes the reports along in the turn it starts.
      if (live.orchestrator && !live.sendNow)
        await this.dropQueuedReports(live);
      this.options.emit({ type: "run-state", sessionId, state: "idle" });
    }
    return { aborted };
  }

  /**
   * Before a turn of the Orchestrator's, once the user has been away a while
   * or its context has grown, the older part of its conversation leaves the
   * model's view (assistant/context.ts). A failure leaves the view as it was.
   */
  private async resetAssistantContextIfDue(
    live: LiveAgentSession,
  ): Promise<void> {
    const { session } = live;
    if (!live.orchestrator || !session.isIdle || session.isCompacting) return;
    const due = assistantResetDue(session.sessionManager.getBranch(), {
      now: Date.now(),
      ...(session.model ? { contextWindow: session.model.contextWindow } : {}),
    });
    if (!due) return;
    try {
      await session.compact();
    } catch (error) {
      console.error("Failed to reset the Orchestrator's context.", error);
    }
  }

  /** An Octavo model that a conversation waited for is its again once listed. */
  private async takeUpModel(live: LiveAgentSession): Promise<void> {
    const held = sessionsWithMissingModel.get(live.session);
    if (held?.providerId !== OCTAVO_ACCOUNT_PROVIDER_ID) return;
    const runtime = await this.getModelRuntime(live.agentDir);
    const model = runtime.getModel(held.providerId, held.modelId);
    if (!model) return;
    await live.session.setModel(model, { persist: false });
    sessionsWithMissingModel.delete(live.session);
  }

  async compact(
    sessionId: string,
    focus?: string,
  ): Promise<{ compacted: boolean }> {
    const live = this.getSession(sessionId);
    await this.takeUpModel(live);
    assertModel(live.session, this.octavoPlans);
    await live.session.compact(focus);
    return { compacted: true };
  }

  setSessionApprovalMode(
    sessionId: string,
    approvalMode: PineApprovalMode,
  ): { updated: boolean } {
    this.setApprovalMode(this.getSession(sessionId), approvalMode);
    return { updated: true };
  }

  /**
   * Apply session mutators before the next prompt. Each activates state the
   * conversation could also reach through a tool call, so one already in
   * effect is skipped and applying the same list twice changes nothing.
   */
  async mutateSession(
    sessionId: string,
    mutators: readonly PineSessionMutator[],
  ): Promise<AgentWorkerMutateResult> {
    const live = this.getSession(sessionId);
    if (live.automation)
      throw new Error("An automation run's session cannot be changed.");
    if (!live.session.isIdle)
      throw new Error("Finish the current response before changing it.");
    const applied: PineSessionMutator[] = [];
    for (const mutator of uniqueSessionMutators(mutators)) {
      if (this.authoringActive(live, mutator.target)) continue;
      this.activateAuthoring(live, mutator.target);
      const details: PineSessionMutationDetails = { mutator };
      await live.session.sendCustomMessage({
        customType: PINE_SESSION_MUTATION_MESSAGE,
        content: `<pine_session_setup>\nThe user opened this conversation from Pine's ${AUTHORING_TARGET_LABEL[mutator.target]} settings to create one together with you. Its authoring tools are already active; the instructions follow. Start from what the user asks; do not call ${AUTHORING_ACTIVATION_TOOL_NAME[mutator.target]}.\n</pine_session_setup>\n\n${AUTHORING_INSTRUCTIONS[mutator.target]()}`,
        display: true,
        details,
      });
      applied.push(mutator);
    }
    return { applied };
  }

  /**
   * Extension that leaves out of the model's context what a saved session
   * holds only for Pine: the messages that started a retry, and the removed
   * Human-like replies skill of conversations saved while it existed.
   */
  private hiddenMessagesExtension(): InlineExtension {
    const isHidden = (message: unknown) =>
      isRetryMessage(message) || isRetiredSkillMutation(message);
    return {
      name: "pine-hidden-messages",
      factory: (pi) => {
        pi.on("context", (event) => {
          if (!event.messages.some(isHidden)) return undefined;
          return {
            messages: event.messages.filter((message) => !isHidden(message)),
          };
        });
      },
    };
  }

  private authoringActive(
    live: LiveAgentSession,
    target: PineAuthoringTarget,
  ): boolean {
    return live[AUTHORING_STATE[target].flag];
  }

  /** Turn on one authoring tool set and remember it across resumes. */
  private activateAuthoring(
    live: LiveAgentSession,
    target: PineAuthoringTarget,
  ): void {
    const { flag, entry } = AUTHORING_STATE[target];
    if (live[flag]) return;
    live[flag] = true;
    live.session.sessionManager.appendCustomEntry(entry, { active: true });
    this.syncActiveTools(live);
  }

  /**
   * After the run that paused an activation ends, compress the conversation
   * and hand control back to the model so it repeats the activation it asked
   * for. The call goes through without a second question.
   */
  private compactForActivation(live: LiveAgentSession, toolName: string): void {
    this.compactThenResume(live, {
      compact: async () => {
        try {
          await live.session.compact();
        } catch (error) {
          // The activation was already agreed to, so it still goes ahead.
          this.emitSessionError(live.session, toErrorMessage(error));
        }
      },
      notice:
        live.locale === "zh-CN"
          ? `已按用户要求压缩对话。请继续之前的请求，并重新调用 ${toolName} 完成激活。`
          : `The conversation was compressed at the user's request. Continue the previous request and call ${toolName} again to finish the activation.`,
      failed: () => live.preapprovedActivations.delete(toolName),
    });
  }

  /**
   * Makes room for a recording that no longer fits beside the audio of the
   * conversation. The summary is written while the model still hears it all.
   */
  private async compactForAudio(
    live: LiveAgentSession,
    marker: NativeMediaMarker,
    media: NativeMediaSupport,
  ): Promise<boolean> {
    // Something waits for the end of these runs, so older audio is left out.
    if (live.automation || live.sideChat || live.subSession) return false;
    // Another file of the same turn already asked.
    if (live.audioRoom?.isCompacting) return true;
    // Once for each recording, so that this cannot go in circles.
    if (live.audioRoom?.sha256 === marker.sha256) return false;
    const pushesOut = await audioWouldPushOut(
      mediaMarkersIn(
        live.session.sessionManager.buildSessionProjection().messages,
      ),
      marker,
      media,
      (filePath) => readFile(filePath),
    );
    if (!pushesOut) return false;
    const room = { sha256: marker.sha256, isCompacting: true };
    live.audioRoom = room;
    this.compactThenResume(live, {
      compact: async () => {
        try {
          await live.session.compact(
            "What each recording attached so far contains, as the recordings leave the conversation.",
          );
        } catch {
          // The recording still goes in, and older ones are left out.
        } finally {
          room.isCompacting = false;
        }
      },
      notice:
        live.locale === "zh-CN"
          ? `对话已压缩，为新的录音腾出空间。请继续之前的请求，并重新调用 ${READ_MEDIA_TOOL_NAME} 附上文件。`
          : `The conversation was compacted to make room for more audio. Continue the previous request and call ${READ_MEDIA_TOOL_NAME} again to attach the file.`,
      failed: () => {
        room.isCompacting = false;
      },
    });
    return true;
  }

  private compactThenResume(
    live: LiveAgentSession,
    {
      compact,
      notice,
      failed,
    }: { compact: () => Promise<void>; notice: string; failed: () => void },
  ): void {
    void (async () => {
      try {
        await live.session.waitForIdle();
        await compact();
        await live.session.sendCustomMessage(
          {
            customType: PINE_ACTIVATION_RESUME_MESSAGE,
            content: notice,
            display: false,
          },
          { triggerTurn: true },
        );
      } catch (error) {
        failed();
        this.emitSessionError(live.session, toErrorMessage(error));
      }
    })();
  }

  renameSession(
    sessionId: string,
    name: string,
    by: SessionRenamer = "user",
  ): AgentWorkerSessionResult {
    const session = this.getSession(sessionId).session;
    if (by === "user")
      session.sessionManager.appendCustomEntry(PINE_USER_TITLE_ENTRY, { name });
    session.setSessionName(name);
    return { session: sessionSummary(session) };
  }

  /** The user turns the agent's title suggestion down, once or for good. */
  replyTitleSuggestion(
    sessionId: string,
    reply: TitleSuggestionReply,
  ): AgentWorkerSessionResult {
    const session = this.getSession(sessionId).session;
    session.sessionManager.appendCustomEntry(
      PINE_TITLE_SUGGESTION_REPLY_ENTRY,
      { reply },
    );
    return { session: this.emitSummary(session) };
  }

  /** Keeps the composer's reply suggestion, or drops it once used. */
  setReplySuggestion(
    sessionId: string,
    suggestion: KeptReplySuggestion | null,
  ): AgentWorkerSessionResult {
    const session = this.getSession(sessionId).session;
    const data = replySuggestionEntryData(
      session.sessionManager.getBranch(),
      suggestion,
    );
    if (!data) return { session: sessionSummary(session) };
    session.sessionManager.appendCustomEntry(PINE_REPLY_SUGGESTION_ENTRY, data);
    return { session: this.emitSummary(session) };
  }

  /** Sends a summary change that no session event reports. */
  private emitSummary(session: AgentSession): PineSessionSummary {
    const summary = sessionSummary(session);
    this.options.emit({
      type: "session-updated",
      sessionId: session.sessionId,
      summary,
    });
    return summary;
  }

  async disposeSession(sessionId: string): Promise<{ disposed: boolean }> {
    const live = this.liveSessions.get(sessionId);
    if (!live) return { disposed: false };

    this.liveSessions.delete(sessionId);
    this.noteRunEnd(sessionId);
    const titleGeneration = this.titleGenerationsInFlight.get(sessionId);
    titleGeneration?.controller.abort();
    this.eventForwarder.clearSession(sessionId);
    this.rejectHostRequests(sessionId, "The session was closed.");
    for (const [requestId, pending] of this.pendingApprovals) {
      if (pending.sessionId !== sessionId) continue;
      this.pendingApprovals.delete(requestId);
      pending.resolve({ kind: "deny", reason: "The session was closed." });
    }
    for (const [requestId, pending] of this.pendingQuestionnaires) {
      if (pending.sessionId !== sessionId) continue;
      this.pendingQuestionnaires.delete(requestId);
      if (pending.signal && pending.onAbort) {
        pending.signal.removeEventListener("abort", pending.onAbort);
      }
      pending.resolve({ answers: [], cancelled: true });
      this.options.emit({
        type: "questionnaire-decided",
        sessionId,
        requestId,
        toolCallId: pending.toolCallId,
        cancelled: true,
      });
    }
    if (!live.session.isIdle) await live.session.abort();
    // Tasks stopped by the session closing do not notify the model.
    await live.backgroundTasks?.dispose();
    clearTimeout(live.backgroundTaskEmitTimer);
    await live.computerUseController?.dispose();
    // Title generation is best-effort; it never fails closing the session.
    await titleGeneration?.done.catch(() => undefined);
    live.unsubscribe();
    await live.session.settingsManager.flush();
    live.session.dispose();
    return { disposed: true };
  }

  async dispose(): Promise<{ disposed: boolean }> {
    this.modelService.dispose();
    // Send what is still batched and stop the throttle timers before the
    // sessions go, so no timer fires into a torn-down runtime.
    this.eventForwarder.dispose();
    this.rejectHostRequests(null, "The agent runtime was disposed.");
    for (const [requestId, pending] of this.pendingApprovals) {
      this.pendingApprovals.delete(requestId);
      pending.resolve({
        kind: "deny",
        reason: "The agent runtime was disposed.",
      });
    }
    for (const [requestId, pending] of this.pendingQuestionnaires) {
      this.pendingQuestionnaires.delete(requestId);
      if (pending.signal && pending.onAbort) {
        pending.signal.removeEventListener("abort", pending.onAbort);
      }
      pending.resolve({ answers: [], cancelled: true });
      this.options.emit({
        type: "questionnaire-decided",
        sessionId: pending.sessionId,
        requestId,
        toolCallId: pending.toolCallId,
        cancelled: true,
      });
    }
    await Promise.all(
      [...this.liveSessions.keys()].map((sessionId) =>
        this.disposeSession(sessionId),
      ),
    );
    return { disposed: true };
  }

  getModelCatalog(agentDir: string): Promise<PineModelCatalog> {
    return this.modelService.getModelCatalog(agentDir);
  }

  refreshModelCatalog(agentDir: string): Promise<PineModelCatalog> {
    return this.modelService.refreshModelCatalog(agentDir);
  }

  getPiProvidersStatus(agentDir: string): Promise<PiProvidersStatus> {
    return this.modelService.getPiProvidersStatus(agentDir);
  }

  discoverOctavoModels(agentDir: string): Promise<DiscoverOctavoModelsResult> {
    return this.modelService.discoverOctavoModels(agentDir);
  }

  syncPiProviders(agentDir: string): Promise<PiProvidersStatus> {
    return this.modelService.syncPiProviders(agentDir);
  }

  addCustomModel(
    agentDir: string,
    input: AddCustomModelRequest,
  ): Promise<PineModelCatalog> {
    return this.modelService.addCustomModel(agentDir, input);
  }

  updateCustomModel(
    agentDir: string,
    input: UpdateCustomModelRequest,
  ): Promise<PineModelCatalog> {
    return this.modelService.updateCustomModel(agentDir, input);
  }

  deleteCustomModel(
    agentDir: string,
    input: DeleteCustomModelRequest,
  ): Promise<PineModelCatalog> {
    return this.modelService.deleteCustomModel(agentDir, input);
  }

  updateCustomProvider(
    agentDir: string,
    input: UpdateCustomProviderRequest,
  ): Promise<PineModelCatalog> {
    return this.modelService.updateCustomProvider(agentDir, input);
  }

  deleteCustomProvider(
    agentDir: string,
    input: DeleteCustomProviderRequest,
  ): Promise<PineModelCatalog> {
    return this.modelService.deleteCustomProvider(agentDir, input);
  }

  loginProvider(
    agentDir: string,
    loginId: string,
    providerId: string,
    authType: PineAuthType,
  ): Promise<ProviderLoginResult> {
    return this.modelService.loginProvider(
      agentDir,
      loginId,
      providerId,
      authType,
    );
  }

  respondToProviderAuth(
    loginId: string,
    promptId: string,
    value: string,
  ): { accepted: boolean } {
    return this.modelService.respondToProviderAuth(loginId, promptId, value);
  }

  cancelProviderAuth(loginId: string): { cancelled: boolean } {
    return this.modelService.cancelProviderAuth(loginId);
  }

  logoutProvider(
    agentDir: string,
    providerId: string,
  ): Promise<{ disposed: boolean }> {
    return this.modelService.logoutProvider(agentDir, providerId);
  }

  selectModel(
    agentDir: string,
    providerId: string,
    modelId: string,
    thinkingLevel: PineThinkingLevel,
    sessionId?: string,
    transient = false,
  ): Promise<{ disposed: boolean }> {
    return this.modelService.selectModel(
      agentDir,
      providerId,
      modelId,
      thinkingLevel,
      sessionId,
      transient,
    );
  }

  selectDefaultModel(
    agentDir: string,
    selection: PineDefaultModelSelection | null,
  ): Promise<{ updated: boolean }> {
    return this.modelService.selectDefaultModel(agentDir, selection);
  }

  selectUtilityModel(
    agentDir: string,
    selection: PineUtilityModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.modelService.selectUtilityModel(agentDir, selection);
  }

  selectApprovalModel(
    agentDir: string,
    selection: PineApprovalModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.modelService.selectApprovalModel(agentDir, selection);
  }

  selectImageModel(
    agentDir: string,
    selection: PineImageModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.modelService.selectImageModel(agentDir, selection);
  }

  selectPromptRewriteModel(
    agentDir: string,
    selection: PinePromptRewriteModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.modelService.selectPromptRewriteModel(agentDir, selection);
  }

  selectLiveTranslationModel(
    agentDir: string,
    selection: PineLiveTranslationModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.modelService.selectLiveTranslationModel(agentDir, selection);
  }

  /** Rewrites a composer draft with the prompt rewrite model. */
  async rewritePrompt(
    agentDir: string,
    prompt: string,
    context?: PromptRewriteContext,
  ): Promise<{ prompt: string }> {
    const draft = prompt.trim();
    if (!draft) throw new Error("There is no prompt to rewrite.");
    const modelRuntime = await this.getModelRuntime(agentDir);
    const model = await this.modelService.promptRewriteModel(
      agentDir,
      modelRuntime,
    );
    if (!model) throw new Error("No prompt rewrite model is configured.");
    const signal = AbortSignal.timeout(PROMPT_REWRITE_TIMEOUT_MS);
    let final: AssistantMessage | undefined;
    for await (const event of this.modelService.streamTask(
      agentDir,
      modelRuntime,
      "prompt",
      model,
      promptRewriteContext(draft, context),
      (used) => ({
        ...judgeStreamOptions(used, signal),
        maxTokens: PROMPT_REWRITE_MAX_TOKENS,
      }),
    )) {
      if (event.type === "done") final = event.message;
      else if (event.type === "error")
        throw new Error(
          event.error.errorMessage ?? "The model could not rewrite the prompt.",
        );
    }
    const rewritten = rewrittenPromptFromAssistantMessage(final);
    if (!rewritten) throw new Error("The model returned an empty prompt.");
    return { prompt: rewritten };
  }

  /**
   * Translates Live Context segments with the live translation model (else
   * the title model). Says so instead of throwing when there is no model,
   * so the capture can stop asking.
   */
  async translateLiveContext(
    agentDir: string,
    request: LiveTranslationRequest,
  ): Promise<LiveTranslationResult> {
    if (!request.segments.length) return { translations: [] };
    const modelRuntime = await this.getModelRuntime(agentDir);
    const model = await this.modelService.liveTranslationModel(
      agentDir,
      modelRuntime,
    );
    if (!model) return { error: "no_model" };
    const signal = AbortSignal.timeout(LIVE_TRANSLATION_TIMEOUT_MS);
    let final: AssistantMessage | undefined;
    for await (const event of this.modelService.streamTask(
      agentDir,
      modelRuntime,
      "translation",
      model,
      liveTranslationContext(request),
      (used) => ({
        ...judgeStreamOptions(used, signal),
        maxTokens: Math.min(
          used.maxTokens || Infinity,
          LIVE_TRANSLATION_MAX_TOKENS,
        ),
      }),
    )) {
      if (event.type === "done") final = event.message;
      else if (event.type === "error")
        throw new Error(
          event.error.errorMessage ?? "The model could not translate.",
        );
    }
    return {
      translations: liveTranslationsFromAssistantMessage(
        final,
        request.segments.length,
      ),
    };
  }

  /**
   * Suggests the user's next message with the prompt rewrite model; empty
   * when no model is set up or the model has nothing to suggest.
   */
  /**
   * Asks the prompt rewrite model for the user's likely next message. It is
   * read as soon as its tag closes and, with a stream target, sent to the
   * session at once. A failure or a cancel keeps what is done.
   */
  async suggestReply(
    agentDir: string,
    context: PromptRewriteContext,
    stream?: ReplySuggestionStreamTarget,
    styleSamples?: string[],
  ): Promise<{ suggestions: string[] }> {
    if (!context.conversation?.length) return { suggestions: [] };
    // Registered first, so a cancel during the model lookup still lands.
    const cancel = new AbortController();
    if (stream) {
      this.replySuggestionRequests.get(stream.requestId)?.abort();
      this.replySuggestionRequests.set(stream.requestId, cancel);
    }
    try {
      const modelRuntime = await this.getModelRuntime(agentDir);
      const model = await this.modelService.promptRewriteModel(
        agentDir,
        modelRuntime,
      );
      if (!model || cancel.signal.aborted) return { suggestions: [] };
      const signal = AbortSignal.any([
        cancel.signal,
        AbortSignal.timeout(REPLY_SUGGESTION_TIMEOUT_MS),
      ]);
      const suggestions = await collectReplySuggestions(
        this.modelService.streamTask(
          agentDir,
          modelRuntime,
          "prompt",
          model,
          replySuggestionContext(context, styleSamples),
          (used) => ({
            ...judgeStreamOptions(used, signal),
            maxTokens: REPLY_SUGGESTION_MAX_TOKENS,
          }),
        ),
        {
          maxItems: 1,
          maxLength: MAX_REPLY_SUGGESTION_LENGTH,
          cancelled: () => cancel.signal.aborted,
          onProgress: (suggestions) => {
            if (!stream) return;
            this.options.emit({
              type: "reply-suggestions",
              sessionId: stream.sessionId,
              requestId: stream.requestId,
              suggestions,
            });
          },
        },
      );
      return { suggestions };
    } finally {
      if (
        stream &&
        this.replySuggestionRequests.get(stream.requestId) === cancel
      )
        this.replySuggestionRequests.delete(stream.requestId);
    }
  }

  /** Stops a streaming suggestion; its request returns what is complete. */
  cancelReplySuggestion(requestId: string): { cancelled: boolean } {
    const cancel = this.replySuggestionRequests.get(requestId);
    if (!cancel) return { cancelled: false };
    cancel.abort();
    this.replySuggestionRequests.delete(requestId);
    return { cancelled: true };
  }

  selectVideoModel(
    agentDir: string,
    selection: PineVideoModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.modelService.selectVideoModel(agentDir, selection);
  }

  setContextCompactionStrategy(strategy: PineContextCompactionStrategy): {
    updated: boolean;
  } {
    return this.modelService.setContextCompactionStrategy(strategy);
  }

  setContextCompactionRoute(route: PineContextCompactionRoute): {
    updated: boolean;
  } {
    for (const live of this.liveSessions.values()) {
      live.contextCompactionRoute = route;
      this.syncActiveTools(live);
    }
    return { updated: true };
  }

  private async registerSession(
    location: AgentSessionLocation,
    sessionManager: SessionManager,
    sideChat?: LiveAgentSession["sideChat"],
  ): Promise<AgentWorkerSessionResult> {
    const existing = this.liveSessions.get(sessionManager.getSessionId());
    if (existing) {
      const contextUsage = this.getContextUsage(existing.session);
      return {
        session: sessionSummary(existing.session),
        ...(existing.session.sessionFile
          ? { sessionFile: existing.session.sessionFile }
          : {}),
        ...(contextUsage ? { contextUsage } : {}),
      };
    }

    const settingsManager = SettingsManager.create(
      location.cwd,
      location.agentDir,
      { projectTrusted: false },
    );
    const pineSettings = await this.readSettings(location.agentDir);
    const contextCompactionStrategy =
      pineSettings.contextCompactionStrategy ??
      DEFAULT_CONTEXT_COMPACTION_STRATEGY;
    const contextCompactionRoute =
      pineSettings.contextCompactionRoute ?? DEFAULT_CONTEXT_COMPACTION_ROUTE;
    const attachedPaths = new PineAttachedPathAccess();
    await attachedPaths.grant(
      attachedPathsFromSessionEntries(sessionManager.getEntries()),
    );
    const live: LiveAgentSession = {
      session: undefined as never,
      queuedCompactionPrompts: [],
      takenReports: new Set(),
      resumingCompactionPrompts: false,
      unsubscribe: () => undefined,
      agentDir: location.agentDir,
      cwd: location.cwd,
      approvalMode: location.automation
        ? "autonomous"
        : approvalModeFromEntries(
            sessionManager.getEntries(),
            location.approvalMode,
          ),
      gate: undefined as never,
      mcpScriptApprovals: new McpScriptApprovalCache(),
      preapprovedActivations: new Set<string>(),
      // What was allowed on another computer was not allowed on this one.
      authorizationGrants: authorizationGrantsFromSessionEntries(
        sessionManager
          .getBranch()
          .slice(
            (sessionMovesOf(sessionManager.getBranch()).at(-1)?.index ?? -1) +
              1,
          ),
      ),
      attachedPaths,
      attachedProjectFolders: [],
      folderAccess: folderAccessFromEntries(
        sessionManager.getEntries(),
        sessionManager.getSessionId(),
      ),
      availableToolNames: [],
      subSession: subSessionParentOf(sessionManager.getEntries()) !== undefined,
      sessionUpdates: this.createSessionUpdatesInbox(() => live),
      interimAnswersEnabled:
        pineSettings.userProfile?.interimAnswersEnabled ?? true,
      memoryEnabled: pineSettings.memoryEnabled ?? DEFAULT_MEMORY_ENABLED,
      toolGroups: resolvePineToolGroups(pineSettings.toolGroups),
      toolOrder: [],
      computerUseActive: computerUseActiveFromSessionEntries(
        sessionManager.getEntries(),
      ),
      mediaGenerationActive: mediaGenerationActiveFromSessionEntries(
        sessionManager.getEntries(),
      ),
      skillAuthoringActive: skillAuthoringActiveFromSessionEntries(
        sessionManager.getEntries(),
      ),
      automationAuthoringActive: automationAuthoringActiveFromSessionEntries(
        sessionManager.getEntries(),
      ),
      mcpAuthoringActive: mcpAuthoringActiveFromSessionEntries(
        sessionManager.getEntries(),
      ),
      ...(location.automation ? { automation: location.automation } : {}),
      ...(sideChat ? { sideChat } : {}),
      ...(isOrchestratorSession(sessionManager.getEntries())
        ? { orchestrator: true as const }
        : {}),
      ...(location.webService ? { webService: location.webService } : {}),
      locale: "en-US",
      contextCompactionStrategy,
      contextCompactionRoute,
      foregroundPromoter: new ForegroundPromoter(),
      activeToolCalls: new Map(),
    };
    configureContextCompactionSettings(
      settingsManager,
      () => live.contextCompactionStrategy,
      () =>
        live.audioRoom?.isCompacting
          ? 1
          : tokensAfterRefusedAudio(
              sessionManager.getBranch(),
              sessionManager.buildSessionProjection().messages,
            ),
    );
    // The Orchestrator's own handler picks where its view starts; Pi only
    // has to find something to compact.
    if (live.orchestrator) keepAssistantCompactionOpen(settingsManager);
    const computerUse = createComputerUseExtension({
      getApprovalMode: () => live.approvalMode,
      getGate: () => live.gate,
      activated: () => {
        if (live.computerUseActive) return;
        live.computerUseActive = true;
        live.session.sessionManager.appendCustomEntry(
          PINE_COMPUTER_USE_ACTIVE_ENTRY,
          { active: true },
        );
      },
    });
    live.computerUseController = computerUse.controller;
    const skillRepository = new PineSkillRepository({
      disabledGlobalSkillsPath:
        location.skillsSettingsPath ??
        path.join(path.dirname(location.sessionsRoot), "skills.json"),
      global: path.join(location.agentDir, "skills"),
      project:
        location.skillsRoot ??
        path.join(path.dirname(location.sessionsRoot), "skills"),
    });
    const memoryRepository = new PineMemoryRepository({
      global: path.join(location.agentDir, "memory"),
      project:
        location.memoryRoot ??
        path.join(path.dirname(location.sessionsRoot), "memory"),
    });
    const skillTools = createSkillToolsExtension({
      repository: skillRepository,
      getApprovalMode: () => live.approvalMode,
      getGate: () => live.gate,
      activated: () => this.activateAuthoring(live, "skill"),
    });
    // Fixed for the session's life; differs per project, so it stays out of
    // the tool descriptions and system prompt that sessions share.
    const scratchDirectory = await projectTemporaryDirectory(location);
    // The shell tools and this notice share it, so they always agree. The
    // Orchestrator has no shell tools.
    const powerShell =
      process.platform === "win32" && !live.orchestrator
        ? createSessionPowerShell()
        : undefined;
    // Asked now, so that the first message need not wait for the answer.
    void powerShell?.program();
    const workspace = async () =>
      workspaceNotice({
        place: currentPlace({
          name: location.projectName,
          temporaryWorkspace: location.temporaryWorkspace === true,
        }),
        scratchDirectory,
        powerShell: await powerShell?.program(),
      });
    const resourceLoader = live.orchestrator
      ? this.assistantResourceLoader(
          live,
          location,
          settingsManager,
          memoryRepository,
        )
      : new DefaultResourceLoader({
          cwd: location.cwd,
          agentDir: location.agentDir,
          settingsManager,
          noExtensions: true,
          additionalSkillPaths: piProjectSkillPaths(location.cwd),
          extensionFactories: [
            {
              name: "pine-native-media",
              factory: (pi) => {
                // read_media follows the model, so switching models
                // updates the tool set before the next request.
                pi.on("model_select", () => this.syncActiveTools(live));
                pi.on("context", (event, ctx) => {
                  if (nativeMediaSupport(ctx.model)) return undefined;
                  const messages = withoutNativeMedia(event.messages);
                  return messages ? { messages } : undefined;
                });
                pi.on("before_provider_request", (_event, ctx) =>
                  this.awaitSubSessionPlace(live, ctx.signal),
                );
                pi.on("before_provider_request", async (event, ctx) =>
                  this.transformNativeMedia(
                    live,
                    event.payload,
                    ctx.model,
                    ctx.signal,
                  ),
                );
              },
            },
            {
              name: "pine-approval-mode",
              factory: (pi) => {
                pi.on("before_agent_start", () => {
                  // The mode lives in the conversation, not the system prompt or
                  // tool list, so a mid-session switch keeps the cached prefix.
                  if (
                    announcedApprovalMode(live.session.messages) ===
                    live.approvalMode
                  )
                    return undefined;
                  return {
                    message: {
                      customType: PINE_APPROVAL_MODE_NOTICE,
                      content: approvalModeNotice(live.approvalMode),
                      display: false,
                      details: { approvalMode: live.approvalMode },
                    },
                  };
                });
              },
            },
            {
              name: "pine-activation-guard",
              factory: (pi) => {
                pi.on("tool_call", async (event, ctx) => {
                  if (!isActivationToolName(event.toolName)) return undefined;
                  if (live.preapprovedActivations.delete(event.toolName)) {
                    return undefined;
                  }
                  const tokens = live.session.getContextUsage()?.tokens;
                  if (
                    !shouldConfirmLongContextActivation({
                      toolName: event.toolName,
                      activeToolNames: live.session.getActiveToolNames(),
                      model: live.session.model,
                      contextTokens: tokens,
                      attended:
                        !live.automation &&
                        live.approvalMode !== "autonomous" &&
                        live.approvalMode !== "YOLO",
                    })
                  ) {
                    return undefined;
                  }
                  const decision = await this.requestUserApproval(live, {
                    trigger: "long-context-activation",
                    toolCallId: event.toolCallId,
                    toolName: event.toolName,
                    subject: describeContextTokens(tokens ?? 0),
                    signal: ctx.signal,
                  });
                  // Allowing activates as requested. The card's other two answers
                  // carry a choice; any other denial is an abort or a closed
                  // session, and the call must not run.
                  if (decision.kind === "allow") return undefined;
                  if (decision.choice === "compact") {
                    live.preapprovedActivations.add(event.toolName);
                    this.compactForActivation(live, event.toolName);
                    return {
                      block: true,
                      terminate: true,
                      reason:
                        "The user chose to compress the conversation before this activation. Pine compresses it now and resumes automatically with the activation applied; end this turn without further tool calls.",
                    };
                  }
                  if (decision.choice === "abort") ctx.abort();
                  return {
                    block: true,
                    terminate: true,
                    reason:
                      decision.reason ?? "The user cancelled this activation.",
                  };
                });
              },
            },
            this.hiddenMessagesExtension(),
            {
              name: "pine-context-notices",
              factory: (pi) => {
                // Asked before every request, because a message sent while the
                // agent works can attach a project, and the project's folders
                // can change at any time.
                pi.on("context", async (event, ctx) => {
                  await this.refreshAttachedProjects(
                    live,
                    event.messages.map((message) => ({
                      type: "message",
                      message,
                    })),
                    ctx.signal,
                  );
                });
                pi.on("before_agent_start", async (event) => {
                  const settings = await this.readSettings(live.agentDir);
                  const userProfile =
                    settings.userProfile ?? createDefaultPineUserProfile();
                  // One fixed text per style, set at run start: switching styles
                  // adds a system update at the next run and keeps the prefix. An
                  // automation run has nobody to collaborate with.
                  event.systemPromptOptions.sections.pine_work_style =
                    workStyleSystemPrompt(
                      live.automation ? "takeover" : userProfile.workStyle,
                    );
                  // Applied for this run: pi keeps a tool list set here.
                  this.applyInterimAnswersSetting(
                    live,
                    userProfile.interimAnswersEnabled,
                  );
                  const notices: PineContextNoticeState = {
                    workspace: await workspace(),
                    user_profile: systemPromptWithUserProfile(
                      "",
                      userProfile,
                    ).trim(),
                  };
                  // Fixed text, present or absent, never edited. A
                  // session that was given it as a notice keeps the notice, so
                  // the text never reaches the model twice.
                  if (userProfile.interactiveAnswersEnabled) {
                    if (
                      announcedContextNotices(live.session.messages)
                        .interface_elements !== undefined
                    )
                      notices.interface_elements = intelligentUiSystemPrompt();
                    else
                      event.systemPromptOptions.sections.pine_interface_elements =
                        intelligentUiSystemPrompt();
                  }
                  const attachedProjects = await this.refreshAttachedProjects(
                    live,
                    event.messageType === "user"
                      ? [
                          {
                            type: "message",
                            message: { role: "user", content: event.prompt },
                          },
                        ]
                      : [],
                  );
                  if (attachedProjects)
                    notices.attached_projects = attachedProjects;
                  const grantedFolders = grantedFoldersNotice(
                    usableFolderGrants(live.folderAccess.granted, live),
                  );
                  if (grantedFolders) notices.granted_folders = grantedFolders;
                  const toolGroups = resolvePineToolGroups(settings.toolGroups);
                  this.applyToolGroupsSetting(live, toolGroups);
                  const disabledTools = disabledToolsNotice(
                    toolGroups,
                    live.session.getAllTools().map((tool) => tool.name),
                  );
                  if (disabledTools) notices.disabled_tools = disabledTools;
                  const skillList = toolGroups.skills
                    ? skillRepository.promptList()
                    : undefined;
                  if (skillList) notices.skills = skillList;
                  // An automation run is unattended and keeps no memory.
                  const memoryEnabled =
                    !live.automation &&
                    (settings.memoryEnabled ?? DEFAULT_MEMORY_ENABLED);
                  this.applyMemorySetting(live, memoryEnabled);
                  // The guide is fixed text; only the note list is per project.
                  if (memoryEnabled) {
                    event.systemPromptOptions.sections.pine_memory =
                      MEMORY_SYSTEM_PROMPT;
                    notices.memory = memoryNotice(
                      await memoryRepository.list(),
                    );
                  }
                  const networkRegion = networkRegionSystemPrompt(
                    localNetworkRegionSignals(),
                  );
                  if (networkRegion) notices.network_region = networkRegion;
                  // Fixed for the session's life, like the setting above.
                  if (live.promptChannel === "wechat")
                    notices.wechat = WECHAT_SESSION_NOTICE;
                  if (
                    settings.approximateLocationEnabled ??
                    DEFAULT_APPROXIMATE_LOCATION_ENABLED
                  ) {
                    const location = await this.approximateLocation(live);
                    // A failed lookup keeps the last estimate rather than
                    // withdrawing and re-announcing it.
                    notices.approximate_location = location
                      ? approximateLocationNotice(location)
                      : announcedContextNotices(live.session.messages)
                          .approximate_location;
                  }
                  const moves = movesOfSession(
                    live.session.sessionManager.getBranch(),
                  );
                  const device = movedSessionNotice(moves, live.cwd);
                  if (device) {
                    notices.device = device;
                    keepOriginalPlaces(event.systemPromptOptions, moves);
                  }
                  const message = contextNoticeMessage(
                    live.session.messages,
                    notices,
                  );
                  return message ? { message } : undefined;
                });
              },
            },
            {
              name: "pine-subscription-strategy",
              factory: (pi) => {
                pi.on("before_agent_start", async () => {
                  const notice = await this.subscriptionNoticeFor(live);
                  return notice && { message: { ...notice, display: false } };
                });
              },
            },
            {
              name: "pine-session-updates",
              factory: (pi) => {
                pi.on("before_agent_start", async () => {
                  // Sub-sessions go one level deep, and a side chat or an
                  // automation run has none.
                  if (live.sideChat || live.automation || live.subSession)
                    return undefined;
                  const message = await live.sessionUpdates.forRunStart();
                  return message && { message };
                });
              },
            },
            {
              name: "pine-live-context",
              factory: (pi) => {
                pi.on("before_agent_start", async () => {
                  // A side chat does not inherit its conversation's transcript;
                  // an automation run belongs to no conversation. Switched off
                  // under Tools, the transcript stays out of the model's view.
                  if (
                    live.sideChat ||
                    live.automation ||
                    !live.toolGroups.liveContext
                  )
                    return undefined;
                  const result = await this.liveContextHostCall(
                    live,
                    {
                      op: "increment",
                      after: liveContextCursor(live.session.messages),
                    },
                    LIVE_CONTEXT_NOTICE_TIMEOUT_MS,
                  ).catch(() => undefined);
                  // Pine could not answer: leave the model where it was.
                  if (!result || result.op !== "increment") return undefined;
                  const message = liveContextNoticeMessage(
                    live.session.messages,
                    result.increment,
                  );
                  return message ? { message } : undefined;
                });
              },
            },
            computerUse.extension,
            skillTools.extension,
            ...(location.automation
              ? [
                  createAutomationRunExtension(location.automation, () =>
                    live.session.messages.some(
                      (message) =>
                        message.role === "custom" &&
                        message.customType === PINE_AUTOMATION_PAYLOAD,
                    ),
                  ),
                ]
              : [
                  createAutomationAuthoringExtension({
                    call: (operation) =>
                      this.automationHostCall(live, operation),
                    getApprovalMode: () => live.approvalMode,
                    getGate: () => live.gate,
                    explain: (spec, previous) =>
                      this.explainAutomation(live, spec, previous),
                    afterExternalContent: () =>
                      this.turnReadExternalContent(live),
                    currentModel: () => this.currentModelSelection(live),
                    activated: () => this.activateAuthoring(live, "automation"),
                  }),
                  createMcpAuthoringExtension({
                    call: (operation) => this.mcpHostCall(live, operation),
                    requestApproval: (input) =>
                      this.requestUserApproval(live, {
                        trigger: "privileged-execution",
                        ...input,
                      }),
                    reloadWhenIdle: () => this.reloadMcpWhenIdle(live),
                    activated: () => this.activateAuthoring(live, "mcp"),
                  }),
                ]),
            ...(location.automation
              ? location.automation.mcp
                ? ([
                    this.mcpApprovalExtension(live, (request) =>
                      isGrantedMcpTool(
                        location.automation?.mcp?.grants ?? [],
                        request.serverName,
                        request.originalToolName,
                      ),
                    ),
                    {
                      name: "pi-mcp-adapter",
                      factory: createMcpAdapter({
                        config: automationMcpConfig(
                          path.join(location.agentDir, "mcp.json"),
                          location.automation.mcp.cwd,
                          location.automation.mcp.grants,
                        ),
                      }),
                    },
                  ] satisfies InlineExtension[])
                : []
              : ([
                  this.mcpApprovalExtension(live),
                  createSemanticCompactionExtension({
                    agentDir: location.agentDir,
                    isEnabled: () => live.contextCompactionRoute === "semantic",
                  }),
                  createSessionSummaryCompactionExtension({
                    getSession: () => live.session,
                    isEnabled: () => live.contextCompactionRoute === "model",
                  }),
                  {
                    name: "pi-mcp-adapter",
                    factory: createMcpAdapter({
                      configPath: path.join(location.agentDir, "mcp.json"),
                    }),
                  },
                ] satisfies InlineExtension[])),
            createProgressRemindersExtension(),
            createArtifactRemindersExtension({ cwd: location.cwd }),
            ...(sideChat
              ? [
                  createSideChatExtension({
                    hasNotice: () =>
                      live.session.messages.some(
                        (message) =>
                          message.role === "custom" &&
                          message.customType === PINE_SIDE_CHAT_NOTICE,
                      ),
                    passage: () =>
                      sideChatPassage(live.session.sessionManager.getEntries()),
                  }),
                ]
              : []),
          ],
          noThemes: true,
          skillsOverride: offerPiSkills(
            skillRepository,
            filterPineManagedSkills(
              skillRepository,
              location.cwd,
              location.agentDir,
              loadSkills,
            ),
          ),
          systemPromptOverride: () =>
            systemPromptForPlatform(PINE_SYSTEM_PROMPT),
        });
    await resourceLoader.reload();
    live.gate = this.createGate(
      live,
      live.approvalMode === "let-me-review" ? "user" : "auto",
    );
    const modelRuntime = await this.getModelRuntime(location.agentDir);
    const pineTools = live.orchestrator
      ? []
      : await createPineToolDefinitions(location, live.gate, attachedPaths, {
          getApprovalMode: () => live.approvalMode,
          getGate: () => live.gate,
          ...(powerShell ? { powerShell } : {}),
          getSkillAuthoringFolders: () =>
            live.skillAuthoringActive
              ? skillRepository
                  .authoringDirectories()
                  .map((skillDirectory) => ({
                    access: "read-write" as const,
                    path: skillDirectory,
                  }))
              : [],
          getAttachedProjectFolders: () => live.attachedProjectFolders,
          folderAccess: {
            places: { agentDir: location.agentDir },
            canAddToProject: !location.temporaryWorkspace,
            getState: () => live.folderAccess,
            getLocale: () => live.locale,
            // Straight to the user: the automatic reviewer has no say in
            // access that lasts for the whole conversation.
            request: (input) =>
              this.requestUserApproval(live, {
                trigger: "pre-execution",
                toolName: REQUEST_FOLDER_ACCESS_TOOL_NAME,
                ...input,
              }),
          },
          getWebClient: () => webClientFor(live, this.octavoAccount),
          mediaGeneration: {
            activate: () => {
              if (live.mediaGenerationActive) return;
              live.mediaGenerationActive = true;
              live.session.sessionManager.appendCustomEntry(
                PINE_MEDIA_GENERATION_ACTIVE_ENTRY,
                { active: true },
              );
              this.syncActiveTools(live);
            },
            octavo: () => this.modelService.octavoServices,
            videoModelSelection: async () =>
              (await readPineAgentSettings(live.agentDir)).videoModel,
            imageModelSelection: async () =>
              effectiveImageModelSelection(
                (await readPineAgentSettings(live.agentDir)).imageModel,
                {
                  chatGpt: modelRuntime.hasConfiguredAuth(
                    CHATGPT_AUTH_PROVIDER_ID,
                  ),
                  openRouter: modelRuntime.hasConfiguredAuth(
                    IMAGE_MODEL_PROVIDER_ID,
                  ),
                  octavo: this.modelService.octavoServices !== undefined,
                  octavoDefault:
                    await this.modelService.octavoServices?.defaultModelId(
                      "image",
                    ),
                },
              ),
            resolveOpenRouterApiKey: async () =>
              (await modelRuntime.getAuth(IMAGE_MODEL_PROVIDER_ID))?.auth
                .apiKey,
            resolveChatGptAccessToken: async () =>
              (await modelRuntime.getAuth(CHATGPT_AUTH_PROVIDER_ID))?.auth
                .apiKey,
          },
          requestQuestionnaire: (toolCallId, params, signal) =>
            this.requestQuestionnaire(live, toolCallId, params, signal),
          presentFile: (toolCallId, filePath, reveal, display) =>
            this.presentFile(live, toolCallId, filePath, reveal, display),
          workbench: {
            readState: async () => {
              const response = await this.requestHost(live, {
                kind: "workbench-state",
              });
              if (response.kind !== "workbench-state")
                throw new Error("Pine returned an unexpected workbench state.");
              return response.state;
            },
            sendCommand: (toolCallId, command) =>
              this.options.emit({
                type: "workbench-command",
                sessionId: live.session.sessionId,
                toolCallId,
                command,
              }),
          },
          guide: {
            openGuide: (toolCallId, topic, step) =>
              this.options.emit({
                type: "open-guide",
                sessionId: live.session.sessionId,
                toolCallId,
                topic,
                ...(step === undefined ? {} : { step }),
              }),
          },
          workspace: {
            requestHost: (request) => this.requestHost(live, request),
            getLocale: () => live.locale,
          },
          sessions: {
            requestHost: (request) => this.requestHost(live, request),
            getLocale: () => live.locale,
            renameCurrentSession: (title) => this.retitleByAgent(live, title),
            getParentSessionId: () =>
              subSessionParentOf(live.session.sessionManager.getEntries()),
            attachedSessions: () =>
              attachedSessionsFromSessionEntries(
                live.session.sessionManager.getEntries(),
              ),
            usableModels: async () =>
              listUsableModels(
                await this.modelService.getModelCatalog(live.agentDir),
                this.currentModelSelection(live),
              ),
            subSessionPlan: (usable) => this.subSessionPlan(live, usable),
            reviewOutOfScope: (input) => this.reviewOutOfScope(live, input),
            requestApproval: (input) =>
              this.requestUserApproval(live, {
                trigger: "pre-execution",
                ...input,
              }),
          },
          compactForAudio: (marker, media) =>
            this.compactForAudio(live, marker, media),
          decodeVideo: async (request, signal) => {
            const response = await this.requestHost(
              live,
              { kind: "video", request },
              signal,
            );
            if (response.kind !== "video")
              throw new Error("Pine returned an unexpected video result.");
            return response.result;
          },
          backgroundTasks: {
            onChange: () => this.scheduleBackgroundTasksEvent(live),
            sendCompletionNotification: (message, options) =>
              this.deliverBackgroundTaskNotification(live, message, options),
            attach: (registry) => {
              live.backgroundTasks = registry;
            },
            promoter: live.foregroundPromoter,
          },
        });
    const customTools = live.orchestrator
      ? createAssistantToolDefinitions({
          requestHost: (request) => this.requestHost(live, request),
          getApprovalMode: () => live.approvalMode,
          getLocale: () => live.locale,
          // These cards always go to the user: no reviewer, whatever its mode.
          requestApproval: (input) =>
            this.requestUserApproval(live, {
              trigger: "pre-execution",
              ...input,
            }),
          reviewOutOfScope: (input) => this.reviewOutOfScope(live, input),
          memoryTools: createMemoryToolDefinitions({
            repository: memoryRepository,
            getApprovalMode: () => live.approvalMode,
            getGate: () => live.gate,
            isEnabled: () => live.memoryEnabled,
            afterExternalContent: () => this.turnReadExternalContent(live),
            sessionId: () => live.session.sessionId,
          }),
        })
      : [
          ...pineTools,
          createActivatePineOpsToolDefinition(() => this.accountFlags),
          ...(location.automation
            ? [
                createAutomationReportTool(
                  location.automation.runId,
                  (operation) => this.automationHostCall(live, operation),
                ),
              ]
            : [
                ...createModelToolDefinitions({
                  current: () => this.currentModelSelection(live),
                  catalog: () =>
                    this.modelService.getModelCatalog(live.agentDir),
                }),
                // Always listed so a compaction request never changes the tools.
                createSubmitSessionSummaryToolDefinition(),
                // Listed in every session, whether or not it has a transcript,
                // so live context never changes the tool list.
                createReadLiveTranscriptToolDefinition((operation) =>
                  this.liveContextHostCall(
                    live,
                    operation,
                    LIVE_CONTEXT_READ_TIMEOUT_MS,
                  ),
                ),
                createLiveContextCaptureToolDefinition({
                  call: async (operation) => {
                    const result = await this.liveContextHostCall(
                      live,
                      operation,
                      LIVE_CONTEXT_CAPTURE_TIMEOUT_MS,
                    );
                    if (result.op !== "capture")
                      throw new Error(
                        "Pine returned an unexpected Live Context.",
                      );
                    return result.capture;
                  },
                  // Starting to listen asks the user in every mode but YOLO.
                  requestApproval: (request) =>
                    this.requestUserApproval(live, {
                      trigger: "privileged-execution",
                      ...request,
                    }),
                  sendCommand: (toolCallId, command) =>
                    this.options.emit({
                      type: "workbench-command",
                      sessionId: live.session.sessionId,
                      toolCallId,
                      command,
                    }),
                }),
                ...createMemoryToolDefinitions({
                  repository: memoryRepository,
                  getApprovalMode: () => live.approvalMode,
                  getGate: () => live.gate,
                  isEnabled: () => live.memoryEnabled,
                  afterExternalContent: () =>
                    this.turnReadExternalContent(live),
                  sessionId: () => live.session.sessionId,
                }),
              ]),
        ];
    live.availableToolNames = live.orchestrator
      ? [...ASSISTANT_TOOL_NAMES]
      : [
          ...customTools.map((tool) => tool.name),
          ACTIVATE_COMPUTER_USE_TOOL_NAME,
          ...COMPUTER_USE_DYNAMIC_TOOL_NAMES,
          INVOKE_SKILL_TOOL_NAME,
          LIST_SKILL_RESOURCES_TOOL_NAME,
          READ_SKILL_RESOURCE_TOOL_NAME,
          ACTIVATE_SKILL_AUTHORING_TOOL_NAME,
          ...SKILL_AUTHORING_DYNAMIC_TOOL_NAMES,
          ACTIVATE_AUTOMATION_AUTHORING_TOOL_NAME,
          ...AUTOMATION_AUTHORING_DYNAMIC_TOOL_NAMES,
          ACTIVATE_MCP_AUTHORING_TOOL_NAME,
          ...MCP_AUTHORING_DYNAMIC_TOOL_NAMES,
          RECALL_TOOL_NAME,
        ];

    const { session } = await createAgentSession({
      cwd: location.cwd,
      agentDir: location.agentDir,
      modelRuntime,
      resourceLoader,
      sessionManager,
      settingsManager,
      customTools,
      // The Assistant's registry holds its allowlist and nothing else, for
      // good: no tool to do work with can be activated later.
      ...(live.orchestrator ? { tools: [...ASSISTANT_TOOL_NAMES] } : {}),
    });
    live.session = session;
    summarizeWithFallback(session, async () =>
      this.modelService.promptRewriteModel(
        live.agentDir,
        await this.getModelRuntime(live.agentDir),
      ),
    );
    noteMissingModel(session, modelRuntime, this.octavoPlans);
    // A folder that has since joined the project follows the project now, so
    // removing it there closes it here too.
    const outside = live.folderAccess.granted.filter(
      (grant) => !coversFolder(location.folders, grant),
    );
    if (outside.length < live.folderAccess.granted.length)
      this.setFolderAccess(live, { ...live.folderAccess, granted: outside });
    await session.bindExtensions({ mode: "rpc" });
    this.persistApprovalMode(live);
    this.applyContextCompactionStrategy(live, contextCompactionStrategy);
    // Pine presents every staged steering message together, so inject the
    // whole batch at the next steering boundary instead of serializing turns.
    session.setSteeringMode("all");
    // Do not pass this list as createAgentSession({ tools }): the SDK treats
    // that option as a permanent registry allowlist, which would make lazily
    // activated tools impossible to add later. All definitions are registered
    // above, then the initial model-visible set is narrowed before any prompt.
    // MCP tools depend on the user's servers; listed last, a change to them
    // leaves the cached prefix of every other tool intact.
    live.toolOrder = mcpToolsLast(
      session.getActiveToolNames(),
      this.mcpToolNames(live),
    );
    this.syncActiveTools(live, { canonicalOrder: true });
    live.unsubscribe = session.subscribe((event) => {
      if (event.type === "tool_execution_start")
        live.activeToolCalls.set(event.toolCallId, event.toolName);
      else if (event.type === "tool_execution_end")
        live.activeToolCalls.delete(event.toolCallId);
      else if (event.type === "agent_end") live.activeToolCalls.clear();
      else if (event.type === "message_end")
        live.sessionUpdates.observe(event.message);
      this.trackSendNow(live, event);
      this.forwardEvent(session, event);
    });
    this.liveSessions.set(session.sessionId, live);
    // A resumed session already carries usage history; surface it before the
    // next turn completes.
    const contextUsage = this.getContextUsage(session);
    if (contextUsage) this.emitContextUsage(session, contextUsage);

    return {
      session: sessionSummary(session),
      ...(session.sessionFile ? { sessionFile: session.sessionFile } : {}),
      ...(contextUsage ? { contextUsage } : {}),
    };
  }

  /**
   * The Assistant's resources: its own fixed system prompt, no skills,
   * prompt templates or context files, and only the extensions that never
   * add a tool: the permission mode notice, the user profile, the tool guard,
   * attachments as metadata and compaction. Its tools come from createAssistantToolDefinitions.
   */
  private assistantResourceLoader(
    live: LiveAgentSession,
    location: AgentSessionLocation,
    settingsManager: SettingsManager,
    memoryRepository: PineMemoryRepository,
  ): DefaultResourceLoader {
    return new DefaultResourceLoader({
      cwd: location.cwd,
      agentDir: location.agentDir,
      settingsManager,
      noExtensions: true,
      noSkills: true,
      noPromptTemplates: true,
      noContextFiles: true,
      noThemes: true,
      extensionFactories: [
        createAssistantToolGuardExtension(),
        {
          // The model sees each attachment's id, name, type and size; the
          // stored message keeps its path for the transcript and dispatch.
          name: "pine-assistant-attachments",
          factory: (pi) => {
            pi.on("context", (event) => {
              const messages = assistantContextMessages(event.messages);
              return messages ? { messages } : undefined;
            });
          },
        },
        {
          name: "pine-approval-mode",
          factory: (pi) => {
            pi.on("before_agent_start", () =>
              announcedApprovalMode(live.session.messages) === live.approvalMode
                ? undefined
                : {
                    message: {
                      customType: PINE_APPROVAL_MODE_NOTICE,
                      content: approvalModeNotice(live.approvalMode),
                      display: false,
                      details: { approvalMode: live.approvalMode },
                    },
                  },
            );
          },
        },
        this.hiddenMessagesExtension(),
        {
          name: "pine-context-notices",
          factory: (pi) => {
            pi.on("before_agent_start", async () => {
              const settings = await this.readSettings(live.agentDir);
              const userProfile =
                settings.userProfile ?? createDefaultPineUserProfile();
              const memoryEnabled =
                settings.memoryEnabled ?? DEFAULT_MEMORY_ENABLED;
              // A setting, so the tools stay listed and only refuse.
              live.memoryEnabled = memoryEnabled;
              const message = contextNoticeMessage(live.session.messages, {
                user_profile: systemPromptWithUserProfile(
                  "",
                  userProfile,
                ).trim(),
                ...(memoryEnabled
                  ? {
                      memory: memoryNotice(await memoryRepository.list()),
                    }
                  : {}),
              });
              return message ? { message } : undefined;
            });
          },
        },
        // Its own compaction, whatever the route: a cut at a turn start
        // and a pointer to recall instead of a summary.
        createAssistantContextExtension(),
      ],
      // The ordinary memory guide, as of when the session opened.
      systemPromptOverride: () =>
        live.memoryEnabled
          ? `${ASSISTANT_SYSTEM_PROMPT}\n\n${MEMORY_SYSTEM_PROMPT}`
          : ASSISTANT_SYSTEM_PROMPT,
    });
  }

  private createGate(live: LiveAgentSession, mode: "user" | "auto"): ToolGate {
    const host: GateHost = {
      get sessionId() {
        return live.session.sessionId;
      },
      emit: (event) => this.options.emit(event),
      authorizationGrants: () => live.authorizationGrants,
      turnContext: (subjects) =>
        buildGateTurnContext(
          live.session.sessionManager.getBranch(),
          live.authorizationGrants,
          live.latestUserPrompt,
          subjects,
        ),
      recordGrant: (grant) => this.recordAuthorizationGrant(live, grant),
      recordApprovalDecision: (decision) =>
        this.recordApprovalDecision(live, decision),
      judge: (request) => this.runJudge(live, request),
      requestUserApproval: (request) => this.requestUserApproval(live, request),
    };
    return mode === "user"
      ? new UserApprovalGate(host)
      : new AutoReviewGate(host, live.approvalMode === "autonomous");
  }

  private applyContextCompactionStrategy(
    live: LiveAgentSession,
    strategy: PineContextCompactionStrategy,
  ): void {
    live.contextCompactionStrategy = strategy;
  }

  private setApprovalMode(
    live: LiveAgentSession,
    approvalMode: PineApprovalMode,
  ): void {
    // Automation runs are unattended and always autonomous, even under YOLO.
    if (live.automation) approvalMode = "autonomous";
    if (live.approvalMode !== approvalMode) {
      live.computerUseController?.resetTaskAuthorization();
      live.approvalMode = approvalMode;
      live.gate = this.createGate(
        live,
        approvalMode === "let-me-review" ? "user" : "auto",
      );
    }
    this.persistApprovalMode(live);
  }

  private persistApprovalMode(live: LiveAgentSession): void {
    const entries = live.session.sessionManager.getEntries();
    const previous = [...entries]
      .reverse()
      .find(
        (entry) =>
          entry.type === "custom" &&
          entry.customType === PINE_APPROVAL_MODE_ENTRY,
      );
    const previousMode =
      previous?.type === "custom" &&
      typeof previous.data === "object" &&
      previous.data !== null &&
      !Array.isArray(previous.data)
        ? (previous.data as { approvalMode?: unknown }).approvalMode
        : undefined;
    if (previousMode === live.approvalMode) return;
    live.session.sessionManager.appendCustomEntry(PINE_APPROVAL_MODE_ENTRY, {
      approvalMode: live.approvalMode,
    });
  }

  /**
   * Preferences › Agent › Interim answers, read at each run start. A running
   * turn keeps its tools; the next message picks up the new value.
   */
  private applyInterimAnswersSetting(
    live: LiveAgentSession,
    enabled: boolean,
  ): void {
    if (live.interimAnswersEnabled === enabled) return;
    live.interimAnswersEnabled = enabled;
    this.syncActiveTools(live);
  }

  /**
   * The session's live transcript, sliced by main. Bounded in time: a run
   * start waits on it no longer than on the location lookup.
   */
  private async liveContextHostCall(
    live: LiveAgentSession,
    operation: LiveContextHostOperation,
    timeoutMs: number,
  ): Promise<LiveContextHostResult> {
    const response = await withTimeout(
      this.requestHost(live, { kind: "live-context", operation }),
      timeoutMs,
      "Pine did not return the live transcript in time.",
    );
    if (response.kind !== "live-context")
      throw new Error("Pine returned an unexpected live transcript.");
    return response.result;
  }

  /** Preferences › Agent › Memory, read at each run start. */
  private applyMemorySetting(live: LiveAgentSession, enabled: boolean): void {
    if (live.memoryEnabled === enabled) return;
    live.memoryEnabled = enabled;
    this.syncActiveTools(live);
  }

  /**
   * Settings › Agent › Tools, read at each run start: the one boundary where
   * the tool list may change, so a switch never reshapes a turn in flight.
   */
  private applyToolGroupsSetting(
    live: LiveAgentSession,
    toolGroups: PineToolGroups,
  ): void {
    const changed = Object.keys(toolGroups).some(
      (id) =>
        toolGroups[id as keyof PineToolGroups] !==
        live.toolGroups[id as keyof PineToolGroups],
    );
    if (!changed) return;
    // A grant from before Computer Use was turned off never carries over.
    if (live.toolGroups.computerUse && !toolGroups.computerUse)
      live.computerUseController?.resetTaskAuthorization();
    live.toolGroups = { ...toolGroups };
    this.syncActiveTools(live, { canonicalOrder: true });
  }

  /** The tools pi-mcp-adapter registered for the user's MCP servers. */
  private mcpToolNames(live: LiveAgentSession): string[] {
    return live.session
      .getAllTools()
      .filter((tool) => tool.sourceInfo.path === "<inline:pi-mcp-adapter>")
      .map((tool) => tool.name);
  }

  /**
   * `canonicalOrder` lists the tools in the session's original order instead
   * of pi's, which appends newly active tools: after switching a tool group
   * off and on again, the same switches then yield the same tool list.
   */
  /**
   * Sends `read_media` attachments as the provider's own audio and video
   * input; see {@link transformNativeMediaPayload} and
   * {@link transformChatVideoPayload}.
   */
  private async transformNativeMedia(
    live: LiveAgentSession,
    payload: unknown,
    model: Model<Api> | undefined,
    signal: AbortSignal | undefined,
  ): Promise<unknown> {
    const media = nativeMediaSupport(model);
    if (
      !model ||
      !media ||
      (payload as { model?: unknown } | null)?.model !== model.id
    ) {
      return undefined;
    }
    if (model.api === "openai-completions") {
      return transformChatVideoPayload(
        payload,
        (filePath) => readFile(filePath),
        media,
      );
    }
    const agentDir = live.agentDir;
    const uploads =
      this.nativeMediaUploads.get(agentDir) ??
      new NativeMediaUploads(path.join(agentDir, "native-media-uploads.json"));
    this.nativeMediaUploads.set(agentDir, uploads);
    return transformNativeMediaPayload(payload, {
      media,
      readFile: (filePath) => readFile(filePath),
      uploadFileId: !supportsFilesApi(model)
        ? undefined
        : async (marker, bytes) => {
            const runtime = await this.getModelRuntime(agentDir);
            const auth = (await runtime.getAuth(model))?.auth;
            if (!auth?.apiKey) {
              throw new Error(
                `No API key is configured for ${model.provider}.`,
              );
            }
            return uploads.fileId({
              baseUrl: model.baseUrl,
              apiKey: auth.apiKey,
              marker,
              bytes,
              ...(signal ? { signal } : {}),
            });
          },
    });
  }

  private syncActiveTools(
    live: LiveAgentSession,
    options: { canonicalOrder?: boolean } = {},
  ): void {
    // The Assistant's tools are fixed for its life; no setting changes them.
    if (live.orchestrator) {
      const fixed = [...ASSISTANT_TOOL_NAMES];
      if (live.session.getActiveToolNames().join() !== fixed.join()) {
        live.session.setActiveToolsByName([]);
        live.session.setActiveToolsByName(fixed);
      }
      return;
    }
    const activeToolNames = live.session.getActiveToolNames();
    const mcpToolNames = this.mcpToolNames(live);
    const toolNamesForState = live.automation
      ? toolNamesForWebAccess(
          toolNamesForAutomationRun(
            live.availableToolNames,
            live.automation,
            mcpToolNames,
          ),
          webClientFor(live, this.octavoAccount) !== undefined,
        )
      : toolNamesForWebAccess(
          toolNamesForMediaGenerationState(
            toolNamesForComputerUseState(
              toolNamesForMcpAuthoringState(
                toolNamesForAutomationAuthoringState(
                  toolNamesForSkillAuthoringState(
                    toolNamesForCompactionRoute(
                      toolNamesForInterimAnswers(
                        toolNamesForSubSession(
                          toolNamesForMemory(
                            [...live.availableToolNames, ...mcpToolNames],
                            live.memoryEnabled,
                          ),
                          live.subSession,
                        ),
                        live.interimAnswersEnabled,
                      ),
                      live.contextCompactionRoute,
                    ),
                    live.skillAuthoringActive,
                  ),
                  live.automationAuthoringActive,
                ),
                live.mcpAuthoringActive,
              ),
              live.computerUseActive,
            ),
            live.mediaGenerationActive,
          ),
          webClientFor(live, this.octavoAccount) !== undefined,
        );
    const filtered = toolNamesForToolGroups(
      toolNamesForNativeMedia(
        toolNamesForState,
        nativeMediaSupport(live.session.model) !== undefined,
      ),
      live.toolGroups,
      mcpToolNames,
    );
    const nextToolNames = options.canonicalOrder
      ? inToolOrder(filtered, live.toolOrder)
      : filtered;
    if (
      options.canonicalOrder &&
      nextToolNames.join() !== activeToolNames.join()
    ) {
      // pi keeps the order of tools that stay active; start from none so the
      // list comes out in exactly this order.
      live.session.setActiveToolsByName([]);
      live.session.setActiveToolsByName(nextToolNames);
      return;
    }
    if (
      nextToolNames.length === activeToolNames.length &&
      nextToolNames.every((name, index) => name === activeToolNames[index])
    ) {
      return;
    }
    live.session.setActiveToolsByName(nextToolNames);
  }

  async reloadMcp(sessionId: string): Promise<{ updated: boolean }> {
    const live = this.liveSessions.get(sessionId);
    if (!live) return { updated: false };
    // A running session picks the change up when its run ends.
    if (!live.session.isIdle) {
      this.reloadMcpWhenIdle(live);
      return { updated: false };
    }
    await live.session.reload();
    this.syncActiveTools(live, { canonicalOrder: true });
    return { updated: true };
  }

  listBackgroundTasks(sessionId: string): ListBackgroundTasksResult {
    return { tasks: this.backgroundTasksFor(sessionId).snapshots() };
  }

  async stopBackgroundTask(
    sessionId: string,
    taskId: string,
  ): Promise<BackgroundTaskResult> {
    return {
      task: await this.backgroundTasksFor(sessionId).stop(taskId, "user"),
    };
  }

  readBackgroundTaskOutput(
    sessionId: string,
    taskId: string,
    maxBytes: number,
  ): Promise<ReadBackgroundTaskOutputResult> {
    return this.backgroundTasksFor(sessionId).readOutput(
      taskId,
      Math.max(0, Math.min(maxBytes, BACKGROUND_TASK_OUTPUT_TAIL_BYTES)),
    );
  }

  private backgroundTasksFor(sessionId: string): BackgroundTaskRegistry {
    const registry = this.getSession(sessionId).backgroundTasks;
    if (!registry) throw new Error("This session has no background tasks.");
    return registry;
  }

  private scheduleBackgroundTasksEvent(live: LiveAgentSession): void {
    if (live.backgroundTaskEmitTimer) return;
    live.backgroundTaskEmitTimer = setTimeout(() => {
      live.backgroundTaskEmitTimer = undefined;
      const registry = live.backgroundTasks;
      const sessionId = live.session?.sessionId;
      if (!registry || !sessionId || !this.liveSessions.has(sessionId)) return;
      this.options.emit({
        type: "background-tasks",
        sessionId,
        tasks: registry.snapshots(),
      });
    }, BACKGROUND_TASKS_EVENT_MS);
  }

  /**
   * Hand a finished task's notification to the session. A running turn takes
   * it as steering before its next model call; a wake-up on an idle session
   * starts a turn outside `prompt`, so this reports its run state.
   */
  /**
   * Tells a session about one of its sub-sessions the way a finished
   * background task does: steering while it runs, a new turn when idle.
   */
  async notifySession(
    sessionId: string,
    notice: PineSessionNotice,
    content: string,
    triggerTurn = true,
  ): Promise<{ delivered: boolean }> {
    const live = this.liveSessions.get(sessionId);
    if (!live) return { delivered: false };
    const { reportId } = notice;
    if (reportId) {
      if (this.hasReport(live, reportId)) return { delivered: true };
      live.takenReports.add(reportId);
    }
    try {
      await this.deliverBackgroundTaskNotification(
        live,
        {
          customType: PINE_SESSION_NOTICE_TYPE,
          content,
          display: true,
          details: notice,
        },
        { triggerTurn },
      );
    } catch (error) {
      if (reportId) live.takenReports.delete(reportId);
      throw error;
    }
    return { delivered: true };
  }

  /**
   * Has a running session take what the user did in its sub-sessions before
   * its next step. An idle one is not woken: its next run start asks.
   */
  async deliverSessionUpdates(
    sessionId: string,
  ): Promise<{ delivered: boolean }> {
    const live = this.liveSessions.get(sessionId);
    if (!live || live.orchestrator) return { delivered: false };
    return { delivered: await live.sessionUpdates.deliverWhileRunning() };
  }

  private createSessionUpdatesInbox(
    live: () => LiveAgentSession,
  ): SessionUpdatesInbox {
    const host = (timeoutMs: number) => ({
      requestHost: (request: AgentHostRequest) =>
        withTimeout(
          this.requestHost(live(), request),
          timeoutMs,
          "Pine did not answer about sub-session updates in time.",
        ),
    });
    return new SessionUpdatesInbox({
      pull: async (except) =>
        (
          await callSessionHost(host(SESSION_UPDATES_TIMEOUT_MS), {
            op: "updates",
            except,
          })
        ).updates,
      stored: async (ids) => {
        await callSessionHost(host(SESSION_UPDATES_STORED_TIMEOUT_MS), {
          op: "updates-stored",
          ids,
        });
      },
      leftBehind: () => {
        const { sessionManager } = live().session;
        return updatesLeftBehind(
          sessionManager.getEntries(),
          sessionManager.getBranch(),
        );
      },
      isRunning: () => live().session.isStreaming,
      append: (message) =>
        live().session.sendCustomMessage(message, { triggerTurn: false }),
    });
  }

  private async deliverBackgroundTaskNotification(
    live: LiveAgentSession,
    message:
      | BackgroundTaskNotificationMessage
      | {
          customType: typeof PINE_SESSION_NOTICE_TYPE;
          content: string;
          display: true;
          details: PineSessionNotice;
        },
    options: { triggerTurn: boolean },
  ): Promise<void> {
    const session = live.session;
    const sessionId = session.sessionId;
    if (!this.liveSessions.has(sessionId)) return;
    if (session.isCompacting || live.resumingCompactionPrompts) {
      await session.waitForIdle();
    }
    if (!this.liveSessions.has(sessionId)) return;
    if (sessionsWithMissingModel.has(session))
      options = { ...options, triggerTurn: false };
    if (options.triggerTurn) await this.resetAssistantContextIfDue(live);
    const startsTurn = options.triggerTurn && session.isIdle;
    if (!startsTurn) {
      await session.sendCustomMessage<unknown>(message, {
        deliverAs: "steer",
        triggerTurn: options.triggerTurn,
      });
      return;
    }
    this.startCustomMessageTurn(live, message);
  }

  /** Start a turn outside `prompt` on an idle session, with its run state. */
  private startCustomMessageTurn(
    live: LiveAgentSession,
    message: Parameters<AgentSession["sendCustomMessage"]>[0],
  ): void {
    const { session } = live;
    const { sessionId } = session;
    live.computerUseController?.resetTaskAuthorization();
    live.gate?.resetTurn();
    live.mcpScriptApprovals.clear();
    this.options.emit({ type: "run-state", sessionId, state: "running" });
    void session
      .sendCustomMessage<unknown>(message, {
        deliverAs: "steer",
        triggerTurn: true,
      })
      .catch((error: unknown) => {
        // A turn that never began did not take its report either.
        const reportId = sessionNoticeOf(message)?.reportId;
        if (reportId) live.takenReports.delete(reportId);
        const errorMessage = toErrorMessage(error);
        this.emitSessionError(session, errorMessage);
        this.options.emit({
          type: "run-state",
          sessionId,
          state: "failed",
          error: errorMessage,
        });
      })
      .finally(() => {
        if (session.isIdle) {
          this.options.emit({ type: "run-state", sessionId, state: "idle" });
        }
      });
  }

  getMcpStatus(sessionId: string): McpStatusSnapshot {
    const live = this.liveSessions.get(sessionId);
    const reported = live?.mcpStatus;
    const configured = live
      ? Object.entries(
          loadMcpConfig(path.join(live.agentDir, "mcp.json"), live.cwd)
            .mcpServers,
        ).map(([name, definition]) => ({
          name,
          status:
            definition.disabled === true
              ? ("disabled" as const)
              : ("not-connected" as const),
          listenState: "disconnected" as const,
          toolCount: 0,
          directToolCount: 0,
          disabled: definition.disabled === true,
        }))
      : [];
    const servers = [
      ...(reported?.servers ?? []),
      ...configured.filter(
        (server) =>
          !reported?.servers.some((entry) => entry.name === server.name),
      ),
    ];
    return {
      version: reported?.version ?? 1,
      servers,
      totalTools: reported?.totalTools ?? 0,
      totalResources: reported?.totalResources ?? 0,
      connectedCount: reported?.connectedCount ?? 0,
      disabledCount: servers.filter((server) => server.disabled).length,
    };
  }

  setWebService(service: WebServiceCredential | undefined): {
    updated: boolean;
  } {
    for (const live of this.liveSessions.values()) {
      if (service) live.webService = service;
      else delete live.webService;
      this.syncActiveTools(live);
    }
    return { updated: true };
  }

  /**
   * Connects or disconnects the signed-in Aldine Account: Octavo's models,
   * and its web search where the user has no key of their own.
   */
  async setOctavoAccount(
    account: OctavoAccountConnection | undefined,
  ): Promise<{ updated: boolean }> {
    const { requestAccessToken, onOctavoNotice } = this.options;
    this.octavoAccount?.connection?.close();
    this.octavoAccount =
      account && requestAccessToken
        ? {
            ...account,
            accessToken: requestAccessToken,
            connection: new OctavoConnection(account.octavoUrl, {
              reports: () => this.connectionReports,
            }),
            version: PINE_VERSION,
            ...(onOctavoNotice ? { onNotice: onOctavoNotice } : {}),
          }
        : undefined;
    if (this.octavoAccount) {
      this.octavoAccount.plan = new OctavoPlan(
        this.octavoAccount,
        (sessionId, waitingFor) => {
          if (this.liveSessions.has(sessionId))
            this.options.emit({ type: "run-queue", sessionId, waitingFor });
        },
      );
      void this.octavoAccount.plan.refresh();
    }
    for (const live of this.liveSessions.values()) this.syncActiveTools(live);
    await this.modelService.setOctavoAccount(this.octavoAccount);
    return { updated: true };
  }

  /** With a file, counts how Octavo's addresses do; without one, no more. */
  async setConnectionReports(
    file: string | undefined,
  ): Promise<{ updated: boolean }> {
    const previous = this.connectionReports;
    this.connectionReports = undefined;
    await previous?.stop();
    if (file) this.connectionReports = new ConnectionReports(file);
    return { updated: true };
  }

  /** What the account has, for what Pine's own tools tell. */
  async setAccountFlags(
    flags: AccountFlagValues,
  ): Promise<{ updated: boolean }> {
    const { agentDefaults } = this.accountFlags;
    this.accountFlags = flags;
    if (!isDeepStrictEqual(agentDefaults, flags.agentDefaults))
      // The other settings are read again when a run starts.
      for (const live of this.liveSessions.values()) {
        const settings = await this.readSettings(live.agentDir);
        this.applyContextCompactionStrategy(
          live,
          settings.contextCompactionStrategy ??
            DEFAULT_CONTEXT_COMPACTION_STRATEGY,
        );
        live.contextCompactionRoute =
          settings.contextCompactionRoute ?? DEFAULT_CONTEXT_COMPACTION_ROUTE;
        this.syncActiveTools(live);
      }
    return { updated: true };
  }

  /** Pine's settings, with Aldine's defaults where the person chose nothing. */
  private async readSettings(agentDir: string): Promise<PineAgentSettings> {
    return withAgentDefaults(
      await readPineAgentSettings(agentDir),
      this.accountFlags.agentDefaults,
    );
  }

  /** The usage that one of Pine's windows just read. */
  setOctavoUsage(usage: OctavoPlanUsage): { updated: boolean } {
    const plan = this.octavoAccount?.plan;
    plan?.learn(usage);
    return { updated: plan !== undefined };
  }

  /** The user is writing a message that Octavo will answer. */
  async prepareOctavo(): Promise<{ prepared: boolean }> {
    const { connection, plan } = this.octavoAccount ?? {};
    // Pine's windows read the usage too, but not while they are hidden.
    if (plan && !plan.recentUsage) void plan.refresh();
    await connection?.prepare();
    return { prepared: connection !== undefined };
  }

  /** For what is written from now on; a strategy already told stays as it is. */
  setOctavoPlans(plans: OctavoPlanFacts): { updated: boolean } {
    this.octavoPlans = plans;
    return { updated: true };
  }

  /** Cross-process round trip: renderer answers, worker resumes. */
  /** Decides on acting on an unrelated session, as the approval mode says. */
  private reviewOutOfScope(
    live: LiveAgentSession,
    input: DenialReviewInput,
  ): Promise<GateDecision> {
    return live.approvalMode === "YOLO"
      ? Promise.resolve({ kind: "allow" })
      : live.gate.reviewDenial("authorize", input);
  }

  private requestUserApproval(
    live: LiveAgentSession,
    request: UserApprovalRequest,
  ): Promise<GateDecision> {
    // A side chat shows no approval cards; what needs one is not read-only.
    if (live.sideChat)
      return Promise.resolve({
        kind: "deny",
        reason: SIDE_CHAT_APPROVAL_REASON,
      });
    // The listener below only hears of a stop that is still to come.
    if (request.signal?.aborted)
      return Promise.resolve({ kind: "deny", reason: "aborted" });
    // YOLO asks nothing at all, so no tool can bring a card back by itself.
    if (live.approvalMode === "YOLO") return Promise.resolve({ kind: "allow" });
    const sessionId = live.session.sessionId;
    const requestId = randomUUID();
    return new Promise<GateDecision>((resolve) => {
      const pending: PendingUserApproval = {
        resolve,
        sessionId,
        toolCallId: request.toolCallId,
        live,
        request,
        actionDigest: approvalActionDigest(request),
      };
      this.pendingApprovals.set(requestId, pending);
      const onAbort = () => {
        if (this.pendingApprovals.get(requestId) !== pending) return;
        this.pendingApprovals.delete(requestId);
        resolve({ kind: "deny", reason: "aborted" });
      };
      request.signal?.addEventListener("abort", onAbort, { once: true });
      const reviewInput: Record<string, string> = {};
      if (request.subject !== undefined) reviewInput.subject = request.subject;
      if (request.description !== undefined) {
        reviewInput.description = request.description;
      }
      const emitRequest = (
        explanation: PineApprovalExplanation | undefined,
        explanationPending: boolean,
      ) =>
        this.options.emit({
          type: "approval-request",
          sessionId,
          requestId,
          toolCallId: request.toolCallId,
          toolName: request.toolName,
          trigger: request.trigger,
          input: Object.keys(reviewInput).length > 0 ? reviewInput : undefined,
          evidence: request.evidence,
          autoApprovalFailure: request.autoApprovalFailure,
          ...(request.reasonCode ? { reasonCode: request.reasonCode } : {}),
          ...(request.reasonDetail
            ? { reasonDetail: request.reasonDetail }
            : {}),
          ...(request.reviews?.length ? { reviews: request.reviews } : {}),
          ...(explanation
            ? { explanation }
            : explanationPending
              ? { explanationPending: true }
              : {}),
          ...(request.mcpChange ? { mcpChange: request.mcpChange } : {}),
          ...(request.liveContextCapture
            ? { liveContextCapture: request.liveContextCapture }
            : {}),
          ...(request.folderAccess
            ? { folderAccess: request.folderAccess }
            : {}),
          actionDigest: pending.actionDigest,
        });
      const pendingExplanation = request.pendingExplanation;
      if (request.explanation || !pendingExplanation) {
        emitRequest(request.explanation, false);
        return;
      }
      // Show the card once its account is ready, or after the wait window.
      void awaitApprovalExplanation(
        pendingExplanation,
        request.signal,
        APPROVAL_EXPLANATION_WAIT_MS,
      ).then(({ explanation, timedOut }) => {
        // Aborted, decided elsewhere, or the session closed meanwhile.
        if (this.pendingApprovals.get(requestId) !== pending) return;
        if (!timedOut) {
          emitRequest(explanation, false);
          return;
        }
        emitRequest(undefined, true);
        void pendingExplanation
          .catch(() => undefined)
          .then((late) => {
            // A decided or aborted card no longer shows anything.
            if (this.pendingApprovals.get(requestId) !== pending) return;
            this.options.emit({
              type: "approval-explanation",
              sessionId,
              requestId,
              toolCallId: request.toolCallId,
              ...(late ? { explanation: late } : {}),
            });
          });
      });
    });
  }

  /** Entry point for the worker's inbound `approval:response` messages. */
  resolveApproval(
    requestId: string,
    decision: GateDecision,
  ): { accepted: boolean } {
    const pending = this.pendingApprovals.get(requestId);
    if (!pending) return { accepted: false };
    this.pendingApprovals.delete(requestId);
    const { folderAccess } = pending.request;
    if (folderAccess)
      decision = this.answerFolderAccess(pending.live, folderAccess, decision);
    if (
      decision.kind === "allow" &&
      !folderAccess &&
      pending.request.trigger !== "long-context-activation"
    ) {
      this.recordAuthorizationGrant(pending.live, {
        source: "user",
        scope: "once",
        toolName: pending.request.toolName,
        subject: pending.request.subject ?? "",
        description: pending.request.description,
        actionDigest: pending.actionDigest,
      });
    }
    pending.resolve(decision);
    const persistedDecision: PineApprovalDecision = {
      requestId,
      toolCallId: pending.toolCallId,
      verdict: decision.kind === "allow" ? "approved" : "denied",
      decidedBy: "user",
      ...(pending.request.reviews?.length
        ? { reviews: pending.request.reviews }
        : {}),
      ...(decision.kind === "deny" && decision.reason
        ? { reason: decision.reason }
        : {}),
    };
    this.recordApprovalDecision(pending.live, persistedDecision);
    this.options.emit({
      type: "approval-decided",
      sessionId: pending.sessionId,
      requestId,
      toolCallId: pending.toolCallId,
      verdict: decision.kind === "allow" ? "approved" : "denied",
      decidedBy: "user",
      reason: decision.kind === "deny" ? decision.reason : undefined,
      ...(pending.request.reviews?.length
        ? { reviews: pending.request.reviews }
        : {}),
    });
    return { accepted: true };
  }

  /** Applies the user's answer to a folder access card, and keeps it. */
  private answerFolderAccess(
    live: LiveAgentSession,
    request: FolderAccessRequest,
    decision: GateDecision,
  ): GateDecision {
    const folders =
      decision.kind === "allow"
        ? answeredFolders(request.folders, decision.folderAccess?.folders)
        : [];
    this.setFolderAccess(
      live,
      afterFolderAnswer(live.folderAccess, request.folders, folders),
    );
    if (decision.kind === "deny") return decision;
    if (folders.length === 0)
      return { kind: "deny", reason: "The user left out every folder." };
    return {
      ...decision,
      folderAccess: {
        folders,
        ...(decision.folderAccess?.addToProject ? { addToProject: true } : {}),
      },
    };
  }

  private setFolderAccess(
    live: LiveAgentSession,
    state: FolderAccessState,
  ): void {
    const { session } = live;
    live.folderAccess = state;
    session.sessionManager.appendCustomEntry(
      PINE_FOLDER_ACCESS_ENTRY,
      folderAccessEntryData(
        session.sessionManager.getEntries(),
        session.sessionId,
        state,
      ),
    );
    this.emitSummary(session);
  }

  /** The user takes a folder back; it is closed from the next call on. */
  revokeFolderAccess(
    sessionId: string,
    folder: string,
  ): AgentWorkerSessionResult {
    const live = this.getSession(sessionId);
    if (live.folderAccess.granted.some((grant) => grant.path === folder))
      this.setFolderAccess(live, afterFolderRevoked(live.folderAccess, folder));
    return { session: sessionSummary(live.session) };
  }

  private recordApprovalDecision(
    live: LiveAgentSession,
    decision: PineApprovalDecision,
  ): void {
    live.session.sessionManager.appendCustomEntry(
      PINE_APPROVAL_DECISION_ENTRY,
      decision,
    );
  }

  /**
   * Ask the renderer to show a file the user should look at. Main resolves the
   * absolute path into a preview target, so this stays fire-and-forget: the
   * tool already proved the path readable, and no part of showing it can fail
   * in a way the agent needs to act on.
   */
  private presentFile(
    live: LiveAgentSession,
    toolCallId: string,
    filePath: string,
    reveal?: FileReveal,
    display: FilePresentationDisplay = "sidebar",
  ): void {
    this.options.emit({
      type: "present-file",
      sessionId: live.session.sessionId,
      toolCallId,
      path: filePath,
      display,
      ...(reveal ? { reveal } : {}),
    });
  }

  /**
   * Shares the folders of the projects the conversation's messages attach,
   * and returns the notice about them. `arriving` holds messages that may not
   * be in the session's entries yet. A project leaves with the message that
   * attached it, and shares nothing while main cannot be asked.
   */
  private async refreshAttachedProjects(
    live: LiveAgentSession,
    arriving: readonly unknown[],
    signal?: AbortSignal,
  ): Promise<string | undefined> {
    const attached = attachedProjectsFromSessionEntries([
      ...live.session.sessionManager.getBranch(),
      ...arriving,
    ]);
    let granted: AttachedProjectGrant[] = [];
    if (attached.size > 0) {
      const response = await this.requestHost(
        live,
        { kind: "attached-projects", projectIds: [...attached.keys()] },
        signal,
      ).catch(() => undefined);
      if (response?.kind === "attached-projects") granted = response.projects;
    }
    live.attachedProjectFolders = await canonicalFolderGrants(granted);
    return attachedProjectsNotice(attached, granted);
  }

  /** Null when main has no estimate in time; it never delays a turn long. */
  private async approximateLocation(
    live: LiveAgentSession,
  ): Promise<ApproximateLocation | null> {
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), APPROXIMATE_LOCATION_TIMEOUT_MS);
    });
    try {
      const response = await Promise.race([
        this.requestHost(live, { kind: "approximate-location" }),
        timeout,
      ]);
      return response?.kind === "approximate-location"
        ? response.location
        : null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Answers the MCP adapter's approval requests and guards its own tools.
   * Outside YOLO the approval model reviews each call; a run additionally
   * refuses every server tool its definition does not list.
   */
  private mcpApprovalExtension(
    live: LiveAgentSession,
    granted?: (request: McpToolApprovalRequest) => boolean,
  ): InlineExtension {
    return {
      name: "pine-mcp-approval",
      factory: (pi) => {
        pi.events.on(MCP_STATUS_EVENT, (snapshot) => {
          live.mcpStatus = snapshot as McpStatusSnapshot;
          if (live.session) this.syncActiveTools(live);
        });
        pi.events.on(MCP_TOOL_APPROVAL_REQUEST_EVENT, (value) => {
          const request = value as McpToolApprovalRequest;
          request.claim(async () => {
            if (granted && !granted(request)) return "deny";
            if (live.approvalMode === "YOLO") return "allow_once";
            return live.mcpScriptApprovals.decide(request, live.gate);
          });
        });
        pi.on("tool_call", async (event, ctx) => {
          const reason = await guardMcpTool(
            {
              toolCallId: event.toolCallId,
              toolName: event.toolName,
              input: event.input,
              signal: ctx.signal,
            },
            {
              approvalMode: live.approvalMode,
              gate: live.gate,
              requestUserApproval: (request) =>
                this.requestUserApproval(live, request),
            },
          );
          return reason === undefined ? undefined : { block: true, reason };
        });
      },
    };
  }

  private async mcpHostCall(
    live: LiveAgentSession,
    operation: McpHostOperation,
  ): Promise<PineJsonValue> {
    const response = await this.requestHost(live, { kind: "mcp", operation });
    if (response.kind !== "mcp")
      throw new Error("Pine returned an unexpected MCP response.");
    return response.result;
  }

  /**
   * Reloading replaces the session's extensions, which cannot happen mid-run;
   * a config change made by a tool waits for the run to end.
   */
  private reloadMcpWhenIdle(live: LiveAgentSession): void {
    if (live.mcpReloadPending) return;
    live.mcpReloadPending = true;
    void (async () => {
      try {
        while (!live.session.isIdle) await live.session.waitForIdle();
        if (this.liveSessions.get(live.session.sessionId) !== live) return;
        live.mcpReloadPending = false;
        await live.session.reload();
        this.syncActiveTools(live, { canonicalOrder: true });
      } catch {
        live.mcpReloadPending = false;
      }
    })();
  }

  private async automationHostCall(
    live: LiveAgentSession,
    operation: AutomationHostOperation,
  ): Promise<PineJsonValue> {
    const response = await this.requestHost(live, {
      kind: "automation",
      operation,
    });
    if (response.kind !== "automation")
      throw new Error("Pine returned an unexpected automation response.");
    return response.result;
  }

  private currentModelSelection(
    live: LiveAgentSession,
  ): PineModelSelection | undefined {
    const model = live.session?.model;
    if (!model) return undefined;
    return {
      providerId: model.provider,
      modelId: model.id,
      thinkingLevel: live.session.thinkingLevel,
    };
  }

  /** Whether this turn has read web or MCP content, for the approval card. */
  private turnReadExternalContent(live: LiveAgentSession): boolean {
    const mcpToolNames = new Set(
      live.session
        .getAllTools()
        .filter((tool) => tool.sourceInfo.path === "<inline:pi-mcp-adapter>")
        .map((tool) => tool.name),
    );
    const messages = live.session.messages;
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const message = messages[index];
      if (message.role === "user") return false;
      if (
        message.role === "toolResult" &&
        (message.toolName === "web_fetch" ||
          message.toolName === "web_search" ||
          mcpToolNames.has(message.toolName))
      )
        return true;
    }
    return false;
  }

  /**
   * A plain account of an automation for its approval card, written by the
   * approval model. The card shows the hard facts beside it regardless.
   */
  private async explainAutomation(
    live: LiveAgentSession,
    spec: PineJsonValue,
    previous?: PineJsonValue,
  ): Promise<string | undefined> {
    const modelRuntime = await this.getModelRuntime(live.agentDir);
    const model = await this.modelService.approvalModel(
      live.agentDir,
      modelRuntime,
    );
    if (!model) return undefined;
    const language = live.locale === "zh-CN" ? "Simplified Chinese" : "English";
    const profile =
      (await readPineAgentSettings(live.agentDir)).userProfile ??
      createDefaultPineUserProfile();
    const signal = AbortSignal.timeout(JUDGE_TIMEOUT_MS);
    const context: Context = {
      systemPrompt: `You explain a Pine automation to the person who must approve it. Write in ${language}, at most 120 words, as plain prose without headings. Say when it runs, what it reads, what it changes or creates, which websites it contacts, and which saved secrets it uses. ${previous ? "Start with what changes compared with the previous version. " : ""}Point out anything that could surprise the user: deleting or overwriting files, sending data to websites, running commands with full access to their computer, or running very often. Describe only what the definition allows, and do not reassure or recommend.\n\nReader: ${approvalExplanationAudience(profile, { includeNotes: true })}`,
      messages: [
        {
          role: "user",
          timestamp: Date.now(),
          content: `${previous ? `Previous definition:\n${truncateText(JSON.stringify(previous, null, 2), 12_000)}\n\n` : ""}Definition to approve:\n${truncateText(JSON.stringify(spec, null, 2), 24_000)}`,
        },
      ],
    };
    let final: AssistantMessage | undefined;
    for await (const event of this.modelService.streamTask(
      live.agentDir,
      modelRuntime,
      "approval",
      model,
      context,
      (used) => ({ ...judgeStreamOptions(used, signal), maxTokens: 800 }),
    )) {
      if (event.type === "done") final = event.message;
      else if (event.type === "error") return undefined;
    }
    const text = final?.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("")
      .trim();
    return text || undefined;
  }

  private requestHost(
    live: LiveAgentSession,
    request: AgentHostRequest,
    signal?: AbortSignal,
  ): Promise<AgentHostResponse> {
    const sessionId = live.session.sessionId;
    const requestId = randomUUID();
    if (signal?.aborted) return Promise.reject(new Error("aborted"));
    let onAbort: (() => void) | undefined;
    return new Promise<AgentHostResponse>((resolve, reject) => {
      this.pendingHostRequests.set(requestId, { sessionId, resolve, reject });
      // A stop waits for every running tool to settle, so a long request
      // ends here instead of when main answers.
      onAbort = () => {
        if (!this.pendingHostRequests.delete(requestId)) return;
        reject(new Error("aborted"));
        this.options.emit({
          type: "host-request-cancelled",
          sessionId,
          requestId,
        });
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      this.options.emit({
        type: "host-request",
        sessionId,
        requestId,
        request,
      });
    }).finally(() => {
      if (onAbort) signal?.removeEventListener("abort", onAbort);
    });
  }

  resolveHostRequest(requestId: string, reply: AgentHostReply): void {
    const pending = this.pendingHostRequests.get(requestId);
    if (!pending) return;
    this.pendingHostRequests.delete(requestId);
    if (reply.ok) pending.resolve(reply.response);
    else pending.reject(new Error(reply.error));
  }

  private rejectHostRequests(sessionId: string | null, reason: string): void {
    for (const [requestId, pending] of this.pendingHostRequests) {
      if (sessionId !== null && pending.sessionId !== sessionId) continue;
      this.pendingHostRequests.delete(requestId);
      pending.reject(new Error(reason));
    }
  }

  private requestQuestionnaire(
    live: LiveAgentSession,
    toolCallId: string,
    questionnaire: AskUserQuestionParams,
    signal?: AbortSignal,
  ): Promise<AskUserQuestionSubmission> {
    const sessionId = live.session.sessionId;
    const requestId = randomUUID();
    return new Promise<AskUserQuestionSubmission>((resolve) => {
      const pending: PendingQuestionnaire = {
        resolve,
        sessionId,
        toolCallId,
        signal,
      };
      this.pendingQuestionnaires.set(requestId, pending);
      const onAbort = () => {
        if (this.pendingQuestionnaires.get(requestId) !== pending) return;
        this.pendingQuestionnaires.delete(requestId);
        resolve({ answers: [], cancelled: true });
        this.options.emit({
          type: "questionnaire-decided",
          sessionId,
          requestId,
          toolCallId,
          cancelled: true,
        });
      };
      pending.onAbort = onAbort;
      signal?.addEventListener("abort", onAbort, { once: true });
      if (signal?.aborted) {
        onAbort();
        return;
      }
      this.options.emit({
        type: "questionnaire-request",
        sessionId,
        requestId,
        toolCallId,
        questionnaire,
      });
    });
  }

  resolveQuestionnaire(
    requestId: string,
    submission: AskUserQuestionSubmission,
  ): { accepted: boolean } {
    const pending = this.pendingQuestionnaires.get(requestId);
    if (!pending) return { accepted: false };
    this.pendingQuestionnaires.delete(requestId);
    if (pending.signal && pending.onAbort) {
      pending.signal.removeEventListener("abort", pending.onAbort);
    }
    pending.resolve(structuredClone(submission));
    this.options.emit({
      type: "questionnaire-decided",
      sessionId: pending.sessionId,
      requestId,
      toolCallId: pending.toolCallId,
      cancelled: submission.cancelled,
    });
    return { accepted: true };
  }

  private recordAuthorizationGrant(
    live: LiveAgentSession,
    input: Omit<AuthorizationGrant, "id" | "createdAt">,
  ): AuthorizationGrant {
    const duplicate =
      input.scope === "session"
        ? live.authorizationGrants.find(
            (grant) =>
              grant.scope === input.scope &&
              grant.source === input.source &&
              grant.actionDigest === input.actionDigest,
          )
        : undefined;
    if (duplicate) return duplicate;
    const grant: AuthorizationGrant = {
      ...input,
      id: randomUUID(),
      createdAt: new Date().toISOString(),
    };
    live.authorizationGrants.push(grant);
    live.session.sessionManager.appendCustomEntry(
      PINE_AUTHORIZATION_GRANT_ENTRY,
      grant,
    );
    return grant;
  }

  /**
   * Review each batch through the configured path, using Decisions screening
   * when enabled and the approval model for any calls requiring further review.
   * Never goes through session.prompt (no recursion into the tool pipeline).
   */
  private async runJudge(
    live: LiveAgentSession,
    requests: JudgeRequest[],
  ): Promise<JudgeRuling[]> {
    if (requests.length === 0) return [];
    const timeout = AbortSignal.timeout(JUDGE_TIMEOUT_MS);
    const requestSignals = requests.flatMap((request) =>
      request.signal ? [request.signal] : [],
    );
    const signal = AbortSignal.any([...requestSignals, timeout]);
    const pineSettings = await this.readSettings(live.agentDir);
    const modelRuntime = await this.getModelRuntime(live.agentDir);
    const settings = effectiveDecisionsSettings(
      pineSettings.autoApproval ?? DEFAULT_AUTO_APPROVAL_SETTINGS,
      modelRuntime.hasConfiguredAuth("openrouter"),
      // As known now: an approval does not wait for a list.
      this.modelService.octavoServices?.models.decisions ?? [],
    );
    const profile = pineSettings.userProfile ?? createDefaultPineUserProfile();
    return runApprovalReview({
      requests,
      settings,
      autonomous: live.approvalMode === "autonomous",
      locale: live.locale,
      sessionId: live.session.sessionId,
      signal,
      resolveApiKey: async () =>
        (await modelRuntime.getAuth("openrouter"))?.auth.apiKey,
      octavo: this.modelService.octavoServices,
      onUsage: (used) =>
        void recordUsage(live.agentDir, { kind: "approval", ...used }),
      reviewWithModel: (pending) =>
        this.runModelJudge(live, pending, signal, profile),
      ...(live.approvalMode !== "autonomous"
        ? {
            explainWithModel: (pending: JudgeRequest[]) =>
              this.runModelExplanation(live, pending, profile),
          }
        : {}),
    });
  }

  /**
   * Plain-language account of calls Decisions screening sent to the user,
   * written by the approval model. It fills text only and cannot re-decide.
   */
  private async runModelExplanation(
    live: LiveAgentSession,
    requests: JudgeRequest[],
    profile: PineUserProfile = createDefaultPineUserProfile(),
  ): Promise<Map<string, PineApprovalExplanation>> {
    const none = new Map<string, PineApprovalExplanation>();
    if (requests.length === 0) return none;
    try {
      const modelRuntime = await this.getModelRuntime(live.agentDir);
      const model = await this.modelService.approvalModel(
        live.agentDir,
        modelRuntime,
      );
      if (!model) return none;
      const signal = AbortSignal.any([
        ...requests.flatMap((request) =>
          request.signal ? [request.signal] : [],
        ),
        AbortSignal.timeout(APPROVAL_EXPLANATION_TIMEOUT_MS),
      ]);
      const context: Context = {
        systemPrompt: approvalExplanationSystemPrompt(
          live.locale,
          approvalExplanationAudience(profile, { includeNotes: true }),
        ),
        messages: [
          {
            role: "user",
            timestamp: Date.now(),
            content: `Explain all ${requests.length} tool call${requests.length === 1 ? "" : "s"} below, one entry per exact toolCallId.\n\n${buildApprovalExplanationContent(requests)}`,
          },
        ],
        tools: [EXPLANATION_TOOL],
      };
      let final: AssistantMessage | undefined;
      for await (const event of this.modelService.streamTask(
        live.agentDir,
        modelRuntime,
        "approval",
        model,
        context,
        (used) => ({
          ...judgeStreamOptions(used, signal),
          maxTokens: Math.min(1_500, 250 + 250 * requests.length),
        }),
      )) {
        if (event.type === "done") final = event.message;
        else if (event.type === "error") return none;
      }
      const call = final?.content.find(
        (block) =>
          block.type === "toolCall" && block.name === EXPLANATION_TOOL.name,
      );
      if (!call || call.type !== "toolCall") return none;
      return parseApprovalExplanations(
        call.arguments,
        requests.map((request) => request.toolCallId),
      );
    } catch {
      return none;
    }
  }

  private async runModelJudge(
    live: LiveAgentSession,
    requests: JudgeRequest[],
    signal: AbortSignal,
    profile: PineUserProfile = createDefaultPineUserProfile(),
  ): Promise<JudgeRuling[]> {
    let reviewer: Pick<
      PineApprovalReview,
      "kind" | "providerId" | "modelId" | "modelName"
    > = { kind: "model" };
    try {
      signal.throwIfAborted();
      const modelRuntime = await this.getModelRuntime(live.agentDir);
      const model = await this.modelService.approvalModel(
        live.agentDir,
        modelRuntime,
      );
      if (!model)
        throw new JudgeUnavailableError(
          REVIEW_FAILURE_MESSAGES.noApprovalModel,
        );
      signal.throwIfAborted();
      const autonomous = live.approvalMode === "autonomous";
      const context: Context = {
        systemPrompt: `${autonomous ? AUTONOMOUS_JUDGE_SYSTEM_PROMPT : JUDGE_SYSTEM_PROMPT}${
          requests.every((request) => request.allowSessionScope === false)
            ? '\n\nThese privileged calls must each receive an independent verdict. Set every scope to "once"; session scope is not available.'
            : ""
        }${
          autonomous
            ? ""
            : `\n\nReader of summary and risks (affects only their wording, never the verdict): ${approvalExplanationAudience(profile, { includeNotes: false })}`
        }`,
        messages: [
          {
            role: "user",
            timestamp: Date.now(),
            content: `Review all ${requests.length} tool call${requests.length === 1 ? "" : "s"} below and return one ruling for every exact toolCallId.\n\n## Shared authorization and causal context\n${buildJudgeSharedContext(requests[0].turn) || "No conversation authority was available."}\n\n${requests
              .map(
                (request, index) =>
                  `## Tool call ${index + 1}\n${buildJudgeEvidence(request)}`,
              )
              .join("\n\n")}`,
          },
        ],
        tools: [autonomous ? AUTONOMOUS_RULING_TOOL : RULING_TOOL],
      };
      const toolCallIds = requests.map((request) => request.toolCallId);
      const ask = async (requireTool: boolean): Promise<JudgeRuling[]> => {
        const stream = this.modelService.streamTask(
          live.agentDir,
          modelRuntime,
          "approval",
          model,
          context,
          (used) => {
            // Octavo may have replaced the model: the record names the one asked.
            reviewer = {
              kind: "model",
              providerId: used.provider,
              modelId: used.id,
              modelName: used.name,
            };
            const toolChoice = requireTool
              ? requiredToolChoice(used)
              : undefined;
            return {
              ...judgeStreamOptions(used, signal),
              ...(toolChoice ? { toolChoice } : {}),
            };
          },
        );
        let final: AssistantMessage | undefined;
        for await (const event of stream) {
          if (event.type === "done") final = event.message;
          else if (event.type === "error") {
            if (event.reason === "aborted") throw new Error("aborted");
            throw new Error(
              event.error.errorMessage ?? REVIEW_FAILURE_MESSAGES.streamFailed,
            );
          }
        }
        if (!final) throw new Error(REVIEW_FAILURE_MESSAGES.noResponse);
        const call = final.content.find(
          (block) =>
            block.type === "toolCall" && block.name === RULING_TOOL.name,
        );
        if (!call || call.type !== "toolCall")
          throw new Error(REVIEW_FAILURE_MESSAGES.noRuling);
        return parseJudgeRulings(call.arguments, toolCallIds);
      };
      // One more try when the reply held no usable ruling, or when the
      // provider may not take a required tool. Other failures stand.
      const rulings = await ask(true).catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        if (signal.aborted) throw error;
        if (UNUSABLE_RULINGS.has(message)) return ask(true);
        if (mayRefuseToolChoice(message)) return ask(false);
        throw error;
      });
      for (const request of requests) {
        const ruling = rulings.find(
          (entry) => entry.toolCallId === request.toolCallId,
        )!;
        request.onReview?.({
          ...reviewer,
          outcome: ruling.verdict,
          reason: ruling.reason,
        });
      }
      return rulings;
    } catch (error) {
      for (const request of requests)
        // Stopping the turn is no failure of the reviewer.
        if (!request.signal?.aborted)
          request.onReview?.({
            ...reviewer,
            outcome: "error",
            reason: error instanceof Error ? error.message : String(error),
          });
      throw error;
    }
  }

  /**
   * The agent's own retitle. A title the user chose is never replaced
   * silently: the new one waits as a suggestion the user accepts or turns
   * down, and after "never" the agent proposes none for the session.
   */
  private retitleByAgent(
    live: LiveAgentSession,
    title: string,
  ): RenameCurrentSessionResult {
    const session = live.session;
    const normalized = normalizeGeneratedTitle(title);
    if (!normalized) return { renamed: false, reason: "invalid" };
    if (normalized === session.sessionName)
      return { renamed: false, reason: "unchanged" };
    const entries = session.sessionManager.getEntries();
    if (isUserChosenTitle(entries, session.sessionName)) {
      const { suggestion, declined } = titleSuggestionFromEntries(entries);
      if (declined) return { renamed: false, reason: "declined" };
      if (suggestion !== normalized) {
        session.sessionManager.appendCustomEntry(PINE_TITLE_SUGGESTION_ENTRY, {
          name: normalized,
        });
        this.emitSummary(session);
      }
      return { renamed: false, reason: "suggested", title: normalized };
    }
    session.setSessionName(normalized);
    return { renamed: true, title: normalized };
  }

  private generateInitialTitle(live: LiveAgentSession): Promise<void> {
    const sessionId = live.session.sessionId;
    if (
      this.liveSessions.get(sessionId) !== live ||
      this.titleGenerationsInFlight.has(sessionId)
    ) {
      return Promise.resolve();
    }
    const controller = new AbortController();
    const done = this.runTitleGeneration(live, controller.signal).finally(() =>
      this.titleGenerationsInFlight.delete(sessionId),
    );
    this.titleGenerationsInFlight.set(sessionId, { controller, done });
    return done;
  }

  private async runTitleGeneration(
    live: LiveAgentSession,
    closed: AbortSignal,
  ): Promise<void> {
    const session = live.session;
    if (
      live.sideChat ||
      session.sessionName ||
      this.titleGenerationAttempts.has(session.sessionId) ||
      (this.titleGenerationFailures.get(session.sessionId) ?? 0) >=
        MAX_TITLE_ATTEMPTS
    ) {
      return;
    }

    const messages = session.sessionManager
      .getEntries()
      .filter((entry) => entry.type === "message")
      .filter(
        (entry) =>
          entry.message.role === "user" || entry.message.role === "assistant",
      );
    if (!messages.some((entry) => entry.message.role === "user")) return;
    const transcript = truncateText(
      messages
        .map((entry) => {
          const role = entry.message.role === "user" ? "User" : "Assistant";
          // Pine's routing line on a sub-session's or relayed message is
          // not what the conversation is about.
          const text = withoutRelayPrefix(
            attachmentMessagePreview(
              withChoiceValues(
                textFromMessageContent(
                  "content" in entry.message ? entry.message.content : "",
                ),
              ),
            ),
          );
          return `${role}: ${truncateText(text, 4_000)}`;
        })
        .filter((line) => !line.endsWith(": "))
        .join("\n\n"),
      6_000,
    );
    if (!transcript) return;

    try {
      const modelRuntime = await this.getModelRuntime(live.agentDir);
      const model = await this.modelService.utilityModel(
        live.agentDir,
        modelRuntime,
      );
      if (!model || closed.aborted) return;
      const language =
        live.locale === "zh-CN" ? "Simplified Chinese" : "English";
      const signal = AbortSignal.any([
        closed,
        AbortSignal.timeout(TITLE_TIMEOUT_MS),
      ]);
      const context: Context = {
        systemPrompt: `Write a title for the conversation below in ${language}, so the user can recognize it later in their list of conversations. Name the user's main goal or topic in a short, natural phrase of at most ${MAX_GENERATED_TITLE_LENGTH} characters that keeps its complete meaning; clarity matters more than brevity, so do not cut off key terms. Keep names of models, products and files and technical terms when they are central to the topic. Leave out incidental details, including URLs that are not central to the topic. Do not invent outcomes or use promotional wording. Call submit_title exactly once with { "title": string } instead of answering in plain text.`,
        messages: [
          {
            role: "user",
            timestamp: Date.now(),
            content: transcript,
          },
        ],
        tools: [TITLE_TOOL],
      };
      let final: AssistantMessage | undefined;
      for await (const event of this.modelService.streamTask(
        live.agentDir,
        modelRuntime,
        "title",
        model,
        context,
        (used) => ({
          ...judgeStreamOptions(used, signal),
          maxTokens: TITLE_MAX_TOKENS,
        }),
      )) {
        if (closed.aborted) return;
        if (event.type === "done") final = event.message;
        else if (event.type === "error") {
          this.recordTitleFailure(session.sessionId);
          return;
        }
      }
      if (closed.aborted) return;
      const title = titleFromAssistantMessage(final);
      if (title) {
        this.titleGenerationAttempts.add(session.sessionId);
        if (!session.sessionName) session.setSessionName(title);
      } else {
        this.recordTitleFailure(session.sessionId);
      }
    } catch {
      // Title generation is best-effort and must never fail the user's turn.
      // A failed attempt is retried on a later turn, a few times at most.
      if (!closed.aborted) this.recordTitleFailure(session.sessionId);
    }
  }

  private recordTitleFailure(sessionId: string): void {
    this.titleGenerationFailures.set(
      sessionId,
      (this.titleGenerationFailures.get(sessionId) ?? 0) + 1,
    );
  }

  private getSession(sessionId: string): LiveAgentSession {
    const live = this.liveSessions.get(sessionId);
    if (!live) throw new Error(`Agent session not found: ${sessionId}`);
    return live;
  }

  private forwardEvent(session: AgentSession, event: AgentSessionEvent): void {
    // agent_end may be followed by retry/compaction; only settled ends the run.
    if (event.type === "agent_settled") {
      this.liveSessions
        .get(session.sessionId)
        ?.computerUseController?.resetTaskAuthorization();
    }
    this.eventForwarder.forward(session, event);
  }

  private getModelRuntime(agentDir: string): Promise<ModelRuntime> {
    return this.modelService.getModelRuntime(agentDir);
  }

  /** Pushes the live context usage estimate so the renderer's composer
   * indicator stays current without polling. */
  private getContextUsage(session: AgentSession): PineContextUsage | undefined {
    // The stats already carry the context usage; asking for it separately
    // would project the whole session a second time.
    const stats = session.getSessionStats();
    const usage = stats.contextUsage;
    if (!usage) return undefined;
    const hasCacheUsage =
      stats.tokens.cacheRead > 0 || stats.tokens.cacheWrite > 0;
    const branch = session.sessionManager.getBranch();
    const response = getLatestResponse(branch);
    return {
      tokens: usage.tokens,
      contextWindow: usage.contextWindow,
      percent: usage.percent,
      cost: stats.cost,
      cacheHitRate: hasCacheUsage
        ? getLatestCacheHitRate(session.sessionManager.getEntries())
        : null,
      responseSpeed: response
        ? this.eventForwarder.responseSpeed(response)
        : null,
      promptCache: getPromptCache(branch),
    };
  }

  private emitContextUsage(
    session: AgentSession,
    contextUsage = this.getContextUsage(session),
  ): void {
    if (!contextUsage) return;
    this.options.emit({
      type: "context-usage",
      sessionId: session.sessionId,
      ...contextUsage,
    });
  }
}
