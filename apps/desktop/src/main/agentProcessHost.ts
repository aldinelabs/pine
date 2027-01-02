import { isDeepStrictEqual } from "node:util";
import {
  accountFlagValues,
  type AccountFlagValues,
} from "../shared/accountFlags";
import type { KeptReplySuggestion } from "../shared/sessions";
import type {
  PromptRewriteContext,
  ReplySuggestionStreamTarget,
} from "../shared/promptRewrite";
import type {
  LiveTranslationRequest,
  LiveTranslationResult,
} from "../shared/liveTranslation";
import { randomUUID } from "node:crypto";
import type { SystemProxyResolver } from "../agent/systemProxy";
import type { PineNetworkProxySettings } from "../shared/networkProxy";
import type { PiProvidersStatus } from "../shared/piProviders";
import type { DiscoverOctavoModelsResult } from "../shared/octavo";
import type { OctavoPlanFacts } from "../shared/octavoContent";
import type { McpStatusSnapshot } from "pi-mcp-adapter";
import type {
  BackgroundTaskResult,
  ListBackgroundTasksResult,
  ReadBackgroundTaskOutputResult,
} from "../shared/backgroundTasks";
import type {
  PineApprovalMode,
  PineMessageRewriteTarget,
  PinePromptChannel,
} from "../shared/agent";
import type {
  PineContextCompactionRoute,
  PineContextCompactionStrategy,
} from "../shared/preferences";
import type { AskUserQuestionSubmission } from "@pine/rpiv-ask-user-question";
import { endProcessTree } from "./processTree.mjs";
import { WorkingSessions } from "./workingSessions";
import type {
  AddCustomModelRequest,
  DeleteCustomModelRequest,
  DeleteCustomProviderRequest,
  LoginProviderRequest,
  PineImageModelSelection,
  PineVideoModelSelection,
  PineModelCatalog,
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
import type {
  AccessTokenReply,
  AgentSessionLocation,
  AgentWorkerInbound,
  AgentWorkerMutateResult,
  AgentWorkerMessage,
  AgentWorkerPromptResult,
  AgentWorkerRequest,
  AgentWorkerRequestInput,
  AgentWorkerResult,
  AgentWorkerSessionResult,
  AgentSideChatOpenRequest,
  AgentWorkerSideChatResult,
  AgentHostReply,
  GateDecision,
  OctavoAccountConnection,
  PineRuntimeEvent,
} from "../agent/protocol";
import type { PineSessionMutator } from "../shared/sessionMutators";
import type {
  PineSessionNotice,
  SessionRenamer,
  TitleSuggestionReply,
} from "../shared/sessions";
import type { WebServiceCredential } from "../shared/webService";
import {
  AccountError,
  type AccessTokenSource,
  type OctavoNotice,
  type OctavoPlanUsage,
} from "@pine/tessera-client";

export interface AgentProcess {
  /** Unset until the process runs, and once it has exited. */
  readonly pid?: number;
  readonly stdout?: Pick<NodeJS.ReadableStream, "resume"> | null;
  readonly stderr?: Pick<NodeJS.ReadableStream, "resume"> | null;
  kill(): boolean;
  on(event: "exit", listener: (code: number) => void): this;
  on(event: "message", listener: (message: unknown) => void): this;
  postMessage(message: AgentWorkerInbound): void;
}

export interface AgentHost {
  reloadMcp?(sessionId: string): Promise<{ updated: boolean }>;
  getMcpStatus?(sessionId: string): Promise<McpStatusSnapshot>;
  listBackgroundTasks?(sessionId: string): Promise<ListBackgroundTasksResult>;
  stopBackgroundTask?(
    sessionId: string,
    taskId: string,
  ): Promise<BackgroundTaskResult>;
  readBackgroundTaskOutput?(
    sessionId: string,
    taskId: string,
    maxBytes: number,
  ): Promise<ReadBackgroundTaskOutputResult>;
  abort(sessionId: string): Promise<{ aborted: boolean }>;
  compact(sessionId: string, focus?: string): Promise<{ compacted: boolean }>;
  dequeueSteering(
    sessionId: string,
    message: string,
  ): Promise<{ message?: string; removed: boolean }>;
  sendSteeringNow(
    sessionId: string,
    message?: string,
  ): Promise<{ sent: boolean }>;
  createSession(
    location: AgentSessionLocation,
  ): Promise<AgentWorkerSessionResult>;
  disposeSession(sessionId: string): Promise<{ disposed: boolean }>;
  openSession(
    location: AgentSessionLocation,
    sessionFile: string,
  ): Promise<AgentWorkerSessionResult>;
  openSideChat(
    request: AgentSideChatOpenRequest,
  ): Promise<AgentWorkerSideChatResult>;
  prompt(
    sessionId: string,
    message: string,
    streamingBehavior?: "followUp" | "steer",
    attachedPaths?: readonly string[],
    approvalMode?: PineApprovalMode,
    locale?: "en-US" | "zh-CN",
    rewrite?: PineMessageRewriteTarget,
    channel?: PinePromptChannel,
  ): Promise<AgentWorkerPromptResult>;
  retry(
    sessionId: string,
    approvalMode: PineApprovalMode,
    locale: "en-US" | "zh-CN",
    channel?: PinePromptChannel,
  ): Promise<AgentWorkerPromptResult>;
  deleteTurn(
    sessionId: string,
    target: PineMessageRewriteTarget,
  ): Promise<AgentWorkerSessionResult>;
  renameSession(
    sessionId: string,
    name: string,
    by?: SessionRenamer,
  ): Promise<AgentWorkerSessionResult>;
  replyTitleSuggestion(
    sessionId: string,
    reply: TitleSuggestionReply,
  ): Promise<AgentWorkerSessionResult>;
  setReplySuggestion(
    sessionId: string,
    suggestion: KeptReplySuggestion | null,
  ): Promise<AgentWorkerSessionResult>;
  notifySession(
    sessionId: string,
    notice: PineSessionNotice,
    content: string,
    options?: { triggerTurn?: boolean },
  ): Promise<{ delivered: boolean }>;
  /** Has a running session take its sub-sessions' updates; idle, it waits. */
  deliverSessionUpdates(sessionId: string): Promise<{ delivered: boolean }>;
  mutateSession(
    sessionId: string,
    mutators: PineSessionMutator[],
  ): Promise<AgentWorkerMutateResult>;
  getModelCatalog(agentDir: string): Promise<PineModelCatalog>;
  refreshModelCatalog(agentDir: string): Promise<PineModelCatalog>;
  getPiProvidersStatus(agentDir: string): Promise<PiProvidersStatus>;
  syncPiProviders(agentDir: string): Promise<PiProvidersStatus>;
  discoverOctavoModels(agentDir: string): Promise<DiscoverOctavoModelsResult>;
  addCustomModel(
    agentDir: string,
    request: AddCustomModelRequest,
  ): Promise<PineModelCatalog>;
  updateCustomModel(
    agentDir: string,
    request: UpdateCustomModelRequest,
  ): Promise<PineModelCatalog>;
  deleteCustomModel(
    agentDir: string,
    request: DeleteCustomModelRequest,
  ): Promise<PineModelCatalog>;
  updateCustomProvider(
    agentDir: string,
    request: UpdateCustomProviderRequest,
  ): Promise<PineModelCatalog>;
  deleteCustomProvider(
    agentDir: string,
    request: DeleteCustomProviderRequest,
  ): Promise<PineModelCatalog>;
  loginProvider(
    agentDir: string,
    request: LoginProviderRequest,
  ): Promise<ProviderLoginResult>;
  respondToProviderAuth(
    loginId: string,
    promptId: string,
    value: string,
  ): Promise<{ accepted: boolean }>;
  cancelProviderAuth(loginId: string): Promise<{ cancelled: boolean }>;
  logoutProvider(
    agentDir: string,
    providerId: string,
  ): Promise<{ disposed: boolean }>;
  selectModel(
    agentDir: string,
    providerId: string,
    modelId: string,
    thinkingLevel: PineThinkingLevel,
    sessionId?: string,
    transient?: boolean,
  ): Promise<{ disposed: boolean }>;
  selectDefaultModel(
    agentDir: string,
    selection: PineDefaultModelSelection | null,
  ): Promise<{ updated: boolean }>;
  selectUtilityModel(
    agentDir: string,
    selection: PineUtilityModelSelection,
  ): Promise<{ updated: boolean }>;
  selectApprovalModel(
    agentDir: string,
    selection: PineApprovalModelSelection,
  ): Promise<{ updated: boolean }>;
  selectPromptRewriteModel(
    agentDir: string,
    selection: PinePromptRewriteModelSelection,
  ): Promise<{ updated: boolean }>;
  selectLiveTranslationModel(
    agentDir: string,
    selection: PineLiveTranslationModelSelection,
  ): Promise<{ updated: boolean }>;
  rewritePrompt(
    agentDir: string,
    prompt: string,
    context?: PromptRewriteContext,
  ): Promise<{ prompt: string }>;
  suggestReply(
    agentDir: string,
    context: PromptRewriteContext,
    stream?: ReplySuggestionStreamTarget,
    styleSamples?: string[],
  ): Promise<{ suggestions: string[] }>;
  cancelReplySuggestion(requestId: string): Promise<{ cancelled: boolean }>;
  /** Has a connection to Octavo open for a message being written. */
  prepareOctavo(): Promise<{ prepared: boolean }>;
  translateLiveContext(
    agentDir: string,
    request: LiveTranslationRequest,
  ): Promise<LiveTranslationResult>;
  selectImageModel(
    agentDir: string,
    selection: PineImageModelSelection,
  ): Promise<{ updated: boolean }>;
  selectVideoModel(
    agentDir: string,
    selection: PineVideoModelSelection,
  ): Promise<{ updated: boolean }>;
  setWebService(
    service: WebServiceCredential | undefined,
  ): Promise<{ updated: boolean }>;
  setContextCompactionStrategy(
    strategy: PineContextCompactionStrategy,
  ): Promise<{ updated: boolean }>;
  setContextCompactionRoute(
    route: PineContextCompactionRoute,
  ): Promise<{ updated: boolean }>;
  subscribe(listener: (event: PineRuntimeEvent) => void): () => void;
  /** Resolve a pending user-approval round trip inside the agent worker. */
  respondApproval(requestId: string, decision: GateDecision): void;
  /** Answer a tool's host request inside the worker. */
  respondHostRequest?(requestId: string, reply: AgentHostReply): void;
  /** Resolve a pending structured-question round trip inside the worker. */
  respondQuestionnaire(
    requestId: string,
    submission: AskUserQuestionSubmission,
  ): void;
  revokeFolderAccess(
    sessionId: string,
    path: string,
  ): Promise<AgentWorkerSessionResult>;
  setApprovalMode(
    sessionId: string,
    approvalMode: PineApprovalMode,
  ): Promise<{ updated: boolean }>;
}

/** How long the agent may take to close its sessions and tools. */
const DISPOSE_TIMEOUT_MS = 5_000;

export type AgentProcessFactory = () => AgentProcess;

interface PendingRequest {
  reject: (reason: Error) => void;
  resolve: (result: AgentWorkerResult) => void;
}

export class AgentProcessHost implements AgentHost {
  reloadMcp(sessionId: string): Promise<{ updated: boolean }> {
    return this.request({ type: "mcp:reload", sessionId });
  }

  getMcpStatus(sessionId: string): Promise<McpStatusSnapshot> {
    return this.request({ type: "mcp:status", sessionId });
  }

  listBackgroundTasks(sessionId: string): Promise<ListBackgroundTasksResult> {
    return this.request({ type: "background:list", sessionId });
  }

  stopBackgroundTask(
    sessionId: string,
    taskId: string,
  ): Promise<BackgroundTaskResult> {
    return this.request({ type: "background:stop", sessionId, taskId });
  }

  readBackgroundTaskOutput(
    sessionId: string,
    taskId: string,
    maxBytes: number,
  ): Promise<ReadBackgroundTaskOutputResult> {
    return this.request({
      type: "background:output",
      sessionId,
      taskId,
      maxBytes,
    });
  }
  private process: AgentProcess | null = null;
  /** Set by `dispose`, so a late request does not start another agent. */
  private disposed = false;
  private ready: Promise<void> | null = null;
  private networkProxy: PineNetworkProxySettings | undefined;
  private resolveSystemProxy: SystemProxyResolver | undefined;
  private octavoAccount: OctavoAccountConnection | undefined;
  private connectionReportsFile: string | undefined;
  private accountFlags = accountFlagValues();
  private octavoPlans: OctavoPlanFacts | undefined;
  private accessTokens: AccessTokenSource | undefined;
  private beginTrial: (() => Promise<void>) | undefined;
  private noticeListener: ((notice: OctavoNotice | null) => void) | undefined;
  private resolveReady: (() => void) | null = null;
  private rejectReady: ((reason: Error) => void) | null = null;
  private readonly pending = new Map<string, PendingRequest>();
  private readonly listeners = new Set<(event: PineRuntimeEvent) => void>();
  private workingListener: ((working: boolean) => void) | undefined;
  private readonly workingSessions = new WorkingSessions((working) =>
    this.workingListener?.(working),
  );

  constructor(
    private readonly createProcess: AgentProcessFactory,
    private readonly endTree: (pid: number) => Promise<void> = endProcessTree,
  ) {}

  createSession(
    location: AgentSessionLocation,
  ): Promise<AgentWorkerSessionResult> {
    return this.request({ type: "session:create", location });
  }

  openSession(
    location: AgentSessionLocation,
    sessionFile: string,
  ): Promise<AgentWorkerSessionResult> {
    return this.request({ type: "session:open", location, sessionFile });
  }

  openSideChat(
    request: AgentSideChatOpenRequest,
  ): Promise<AgentWorkerSideChatResult> {
    return this.request({ type: "side-chat:open", ...request });
  }

  prompt(
    sessionId: string,
    message: string,
    streamingBehavior?: "followUp" | "steer",
    attachedPaths?: readonly string[],
    approvalMode?: PineApprovalMode,
    locale: "en-US" | "zh-CN" = "en-US",
    rewrite?: PineMessageRewriteTarget,
    channel?: PinePromptChannel,
  ): Promise<AgentWorkerPromptResult> {
    return this.request({
      type: "session:prompt",
      sessionId,
      message,
      ...(streamingBehavior ? { streamingBehavior } : {}),
      ...(attachedPaths?.length ? { attachedPaths: [...attachedPaths] } : {}),
      ...(approvalMode ? { approvalMode } : {}),
      locale,
      ...(rewrite ? { rewrite } : {}),
      ...(channel ? { channel } : {}),
    });
  }

  retry(
    sessionId: string,
    approvalMode: PineApprovalMode,
    locale: "en-US" | "zh-CN",
    channel?: PinePromptChannel,
  ): Promise<AgentWorkerPromptResult> {
    return this.request({
      type: "session:retry",
      sessionId,
      approvalMode,
      locale,
      ...(channel ? { channel } : {}),
    });
  }

  deleteTurn(
    sessionId: string,
    target: PineMessageRewriteTarget,
  ): Promise<AgentWorkerSessionResult> {
    return this.request({ type: "session:delete-turn", sessionId, target });
  }

  mutateSession(
    sessionId: string,
    mutators: PineSessionMutator[],
  ): Promise<AgentWorkerMutateResult> {
    return this.request({ type: "session:mutate", sessionId, mutators });
  }

  abort(sessionId: string): Promise<{ aborted: boolean }> {
    return this.request({ type: "session:abort", sessionId });
  }

  compact(sessionId: string, focus?: string): Promise<{ compacted: boolean }> {
    return this.request({
      type: "session:compact",
      sessionId,
      ...(focus ? { focus } : {}),
    });
  }

  dequeueSteering(
    sessionId: string,
    message: string,
  ): Promise<{ message?: string; removed: boolean }> {
    return this.request({
      type: "session:dequeue-steering",
      sessionId,
      message,
    });
  }

  sendSteeringNow(
    sessionId: string,
    message?: string,
  ): Promise<{ sent: boolean }> {
    return this.request({
      type: "session:send-steering-now",
      sessionId,
      ...(message === undefined ? {} : { message }),
    });
  }

  revokeFolderAccess(
    sessionId: string,
    path: string,
  ): Promise<AgentWorkerSessionResult> {
    return this.request({
      type: "session:revoke-folder-access",
      sessionId,
      path,
    });
  }

  setApprovalMode(
    sessionId: string,
    approvalMode: PineApprovalMode,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "session:set-approval-mode",
      sessionId,
      approvalMode,
    });
  }

  renameSession(
    sessionId: string,
    name: string,
    by: SessionRenamer = "user",
  ): Promise<AgentWorkerSessionResult> {
    return this.request({ type: "session:rename", sessionId, name, by });
  }

  replyTitleSuggestion(
    sessionId: string,
    reply: TitleSuggestionReply,
  ): Promise<AgentWorkerSessionResult> {
    return this.request({
      type: "session:reply-title-suggestion",
      sessionId,
      reply,
    });
  }

  setReplySuggestion(
    sessionId: string,
    suggestion: KeptReplySuggestion | null,
  ): Promise<AgentWorkerSessionResult> {
    return this.request({
      type: "session:set-reply-suggestion",
      sessionId,
      suggestion,
    });
  }

  notifySession(
    sessionId: string,
    notice: PineSessionNotice,
    content: string,
    options: { triggerTurn?: boolean } = {},
  ): Promise<{ delivered: boolean }> {
    return this.request({
      type: "session:notify",
      sessionId,
      notice,
      content,
      ...(options.triggerTurn === false ? { triggerTurn: false } : {}),
    });
  }

  deliverSessionUpdates(sessionId: string): Promise<{ delivered: boolean }> {
    return this.request({ type: "session:deliver-updates", sessionId });
  }

  getModelCatalog(agentDir: string): Promise<PineModelCatalog> {
    return this.request({ type: "models:catalog", agentDir });
  }

  refreshModelCatalog(agentDir: string): Promise<PineModelCatalog> {
    return this.request({ type: "models:refresh-catalog", agentDir });
  }

  getPiProvidersStatus(agentDir: string): Promise<PiProvidersStatus> {
    return this.request({ type: "pi-providers:status", agentDir });
  }

  discoverOctavoModels(agentDir: string): Promise<DiscoverOctavoModelsResult> {
    return this.request({ type: "octavo:discover-models", agentDir });
  }

  syncPiProviders(agentDir: string): Promise<PiProvidersStatus> {
    return this.request({ type: "pi-providers:sync", agentDir });
  }

  addCustomModel(
    agentDir: string,
    request: AddCustomModelRequest,
  ): Promise<PineModelCatalog> {
    return this.request({ type: "models:add-custom", agentDir, ...request });
  }

  updateCustomModel(
    agentDir: string,
    request: UpdateCustomModelRequest,
  ): Promise<PineModelCatalog> {
    return this.request({ type: "models:update-custom", agentDir, ...request });
  }

  deleteCustomModel(
    agentDir: string,
    request: DeleteCustomModelRequest,
  ): Promise<PineModelCatalog> {
    return this.request({ type: "models:delete-custom", agentDir, ...request });
  }

  updateCustomProvider(
    agentDir: string,
    request: UpdateCustomProviderRequest,
  ): Promise<PineModelCatalog> {
    return this.request({
      type: "providers:update-custom",
      agentDir,
      ...request,
    });
  }

  deleteCustomProvider(
    agentDir: string,
    request: DeleteCustomProviderRequest,
  ): Promise<PineModelCatalog> {
    return this.request({
      type: "providers:delete-custom",
      agentDir,
      ...request,
    });
  }

  loginProvider(
    agentDir: string,
    request: LoginProviderRequest,
  ): Promise<ProviderLoginResult> {
    return this.request({ type: "provider:login", agentDir, ...request });
  }

  respondToProviderAuth(
    loginId: string,
    promptId: string,
    value: string,
  ): Promise<{ accepted: boolean }> {
    return this.request({
      type: "provider:auth-response",
      loginId,
      promptId,
      value,
    });
  }

  cancelProviderAuth(loginId: string): Promise<{ cancelled: boolean }> {
    return this.request({ type: "provider:auth-cancel", loginId });
  }

  logoutProvider(
    agentDir: string,
    providerId: string,
  ): Promise<{ disposed: boolean }> {
    return this.request({ type: "provider:logout", agentDir, providerId });
  }

  selectModel(
    agentDir: string,
    providerId: string,
    modelId: string,
    thinkingLevel: PineThinkingLevel,
    sessionId?: string,
    transient = false,
  ): Promise<{ disposed: boolean }> {
    return this.request({
      type: "models:select",
      agentDir,
      providerId,
      modelId,
      thinkingLevel,
      ...(sessionId ? { sessionId } : {}),
      ...(transient ? { transient: true as const } : {}),
    });
  }

  selectDefaultModel(
    agentDir: string,
    selection: PineDefaultModelSelection | null,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "models:select-default",
      agentDir,
      selection,
    });
  }

  selectUtilityModel(
    agentDir: string,
    selection: PineUtilityModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "models:select-utility",
      agentDir,
      selection,
    });
  }

  selectApprovalModel(
    agentDir: string,
    selection: PineApprovalModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "models:select-approval",
      agentDir,
      selection,
    });
  }

  selectPromptRewriteModel(
    agentDir: string,
    selection: PinePromptRewriteModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "models:select-prompt-rewrite",
      agentDir,
      selection,
    });
  }

  selectLiveTranslationModel(
    agentDir: string,
    selection: PineLiveTranslationModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "models:select-live-translation",
      agentDir,
      selection,
    });
  }

  rewritePrompt(
    agentDir: string,
    prompt: string,
    context?: PromptRewriteContext,
  ): Promise<{ prompt: string }> {
    return this.request({
      type: "prompts:rewrite",
      agentDir,
      prompt,
      ...(context ? { context } : {}),
    });
  }

  suggestReply(
    agentDir: string,
    context: PromptRewriteContext,
    stream?: ReplySuggestionStreamTarget,
    styleSamples: string[] = [],
  ): Promise<{ suggestions: string[] }> {
    return this.request({
      type: "prompts:suggest-reply",
      agentDir,
      context,
      ...(stream ? { stream } : {}),
      ...(styleSamples.length > 0 ? { styleSamples } : {}),
    });
  }

  cancelReplySuggestion(requestId: string): Promise<{ cancelled: boolean }> {
    return this.request({ type: "prompts:cancel-suggest-reply", requestId });
  }

  translateLiveContext(
    agentDir: string,
    request: LiveTranslationRequest,
  ): Promise<LiveTranslationResult> {
    return this.request({ type: "live-context:translate", agentDir, request });
  }

  selectImageModel(
    agentDir: string,
    selection: PineImageModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "models:select-image",
      agentDir,
      selection,
    });
  }
  selectVideoModel(
    agentDir: string,
    selection: PineVideoModelSelection,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "models:select-video",
      agentDir,
      selection,
    });
  }

  setWebService(
    service: WebServiceCredential | undefined,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "runtime:set-web-service",
      ...(service ? { webService: service } : {}),
    });
  }

  setContextCompactionStrategy(
    strategy: PineContextCompactionStrategy,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "runtime:set-context-compaction-strategy",
      strategy,
    });
  }

  setContextCompactionRoute(
    route: PineContextCompactionRoute,
  ): Promise<{ updated: boolean }> {
    return this.request({
      type: "runtime:set-context-compaction-route",
      route,
    });
  }

  /**
   * Routes the agent's requests through the proxy. Every agent process gets
   * it before its first request, so a restart never goes around it.
   */
  async setNetworkProxy(settings: PineNetworkProxySettings): Promise<void> {
    this.networkProxy = settings;
    // A process still starting receives it once it is ready.
    if (!this.process || this.resolveReady) return;
    await this.request({
      type: "runtime:set-network-proxy",
      settings,
      hasSystemProxy: this.resolveSystemProxy !== undefined,
    });
  }

  /** Answers which way the system sends the agent's requests. */
  provideSystemProxy(resolve: SystemProxyResolver): void {
    this.resolveSystemProxy = resolve;
  }

  /** Answers the agent's requests for the signed-in account's token. */
  provideAccessTokens(source: AccessTokenSource): void {
    this.accessTokens = source;
  }

  /** Begins the account's trial, right before the first message to Octavo. */
  provideTrial(begin: () => Promise<void>): void {
    this.beginTrial = begin;
  }

  /** Told what Octavo says about itself in its replies to the agent. */
  onOctavoNotice(listener: (notice: OctavoNotice | null) => void): void {
    this.noticeListener = listener;
  }

  /** Every agent process hears of the account before its first request. */
  async setOctavoAccount(
    account: OctavoAccountConnection | undefined,
  ): Promise<void> {
    this.octavoAccount = account;
    if (!this.process || this.resolveReady) return;
    await this.request({
      type: "runtime:set-octavo-account",
      ...(account ? { account } : {}),
    });
  }

  /**
   * Has the agent report how Octavo's addresses do, keeping results in this
   * file until then. Without one it stops, and has let go of the file.
   */
  async setConnectionReports(file: string | undefined): Promise<void> {
    this.connectionReportsFile = file;
    if (!this.process || this.resolveReady) return;
    await this.request({
      type: "runtime:set-connection-reports",
      ...(file ? { file } : {}),
    });
  }

  /** What the account has, for what the agent tells of Pine. */
  async setAccountFlags(flags: AccountFlagValues): Promise<void> {
    if (isDeepStrictEqual(flags, this.accountFlags)) return;
    this.accountFlags = flags;
    if (!this.process || this.resolveReady) return;
    await this.request({ type: "runtime:set-account-flags", flags });
  }

  /** Nothing worth starting the agent for. */
  async prepareOctavo(): Promise<{ prepared: boolean }> {
    if (!this.process || this.resolveReady) return { prepared: false };
    return this.request({ type: "runtime:prepare-octavo" });
  }

  /** Spares a running agent a request; one that starts reads it itself. */
  async setOctavoUsage(usage: OctavoPlanUsage): Promise<void> {
    if (!this.process || this.resolveReady) return;
    await this.request({ type: "runtime:set-octavo-usage", usage });
  }

  /** The plans as Octavo describes them now; built-in ones until then. */
  async setOctavoPlans(plans: OctavoPlanFacts): Promise<void> {
    this.octavoPlans = plans;
    if (!this.process || this.resolveReady) return;
    await this.request({ type: "runtime:set-octavo-plans", plans });
  }

  private async answerAccessToken(
    process: AgentProcess | null,
    requestId: string,
    rejected: string | undefined,
  ): Promise<void> {
    let reply: AccessTokenReply;
    try {
      if (!this.accessTokens)
        throw new AccountError("signed-out", "There is no account.");
      reply = { ok: true, token: await this.accessTokens(rejected) };
    } catch (error) {
      reply = {
        ok: false,
        code: error instanceof AccountError ? error.code : "unreachable",
        message: "No access token is available.",
      };
    }
    if (this.process === process)
      process?.postMessage({
        type: "access-token:response",
        requestId,
        ...reply,
      });
  }

  private async answerTrial(
    process: AgentProcess | null,
    requestId: string,
  ): Promise<void> {
    await this.beginTrial?.().catch(() => undefined);
    if (this.process === process)
      process?.postMessage({ type: "trial:response", requestId });
  }

  private async answerSystemProxy(
    process: AgentProcess | null,
    requestId: string,
    url: string,
  ): Promise<void> {
    const proxies =
      (await this.resolveSystemProxy?.(url).catch(() => undefined)) ?? "DIRECT";
    if (this.process === process)
      process?.postMessage({
        type: "system-proxy:response",
        requestId,
        proxies,
      });
  }

  async disposeSession(sessionId: string): Promise<{ disposed: boolean }> {
    try {
      return await this.request<{ disposed: boolean }>({
        type: "session:dispose",
        sessionId,
      });
    } finally {
      this.workingSessions.forget(sessionId);
    }
  }

  /** Hears when the first agent starts to work and when the last one stops. */
  onWorkingChange(listener: (working: boolean) => void): void {
    this.workingListener = listener;
  }

  subscribe(listener: (event: PineRuntimeEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  respondApproval(requestId: string, decision: GateDecision): void {
    this.process?.postMessage({
      type: "approval:response",
      requestId,
      decision,
    });
  }

  respondHostRequest(requestId: string, reply: AgentHostReply): void {
    this.process?.postMessage({ type: "host:response", requestId, ...reply });
  }

  respondQuestionnaire(
    requestId: string,
    submission: AskUserQuestionSubmission,
  ): void {
    this.process?.postMessage({
      type: "questionnaire:response",
      requestId,
      submission,
    });
  }

  /**
   * Lets the agent close its sessions and tools, then ends its process with
   * whatever it started and left running, such as commands and MCP servers.
   * One that does not answer in time is ended all the same.
   */
  async dispose(timeoutMs = DISPOSE_TIMEOUT_MS): Promise<void> {
    const process = this.process;
    const disposing = process && this.request({ type: "runtime:dispose" });
    this.disposed = true;
    if (!process) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        disposing,
        new Promise<void>((resolve) => {
          timer = setTimeout(resolve, timeoutMs);
        }),
      ]);
    } catch {
      // It exited on its own, or could not close something. It goes anyway.
    } finally {
      clearTimeout(timer);
      if (process.pid)
        await this.endTree(process.pid).catch((error: unknown) =>
          console.error("Could not end what the agent started.", error),
        );
      process.kill();
      if (this.process === process)
        this.resetProcess(new Error("The Pine agent process was disposed."));
    }
  }

  private async request<TResult extends AgentWorkerResult>(
    request: AgentWorkerRequestInput,
  ): Promise<TResult> {
    if (this.disposed) throw new Error("The Pine agent has stopped.");
    await this.ensureReady();
    const id = randomUUID();
    const message = { ...request, id } as AgentWorkerRequest;
    return new Promise<TResult>((resolve, reject) => {
      this.pending.set(id, {
        resolve: (result) => resolve(result as TResult),
        reject,
      });
      this.process?.postMessage(message);
    });
  }

  private ensureReady(): Promise<void> {
    if (this.ready) return this.ready;

    this.ready = new Promise<void>((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });
    const process = this.createProcess();
    this.process = process;
    // Drain piped output even when no console is attached to a packaged app.
    // Otherwise a full pipe can prevent the agent from making progress.
    process.stdout?.resume();
    process.stderr?.resume();
    process.on("message", (message) => this.handleMessage(message));
    process.on("exit", (code) => {
      if (this.process !== process) return;
      this.resetProcess(
        new Error(`The Pine agent process exited unexpectedly (${code}).`),
      );
    });
    return this.ready;
  }

  private handleMessage(message: unknown): void {
    const workerMessage = message as AgentWorkerMessage;
    if (workerMessage.type === "ready") {
      if (this.networkProxy && this.networkProxy.mode !== "none")
        this.process?.postMessage({
          type: "runtime:set-network-proxy",
          id: randomUUID(),
          settings: this.networkProxy,
          hasSystemProxy: this.resolveSystemProxy !== undefined,
        } satisfies AgentWorkerRequest);
      if (this.octavoPlans)
        this.process?.postMessage({
          type: "runtime:set-octavo-plans",
          id: randomUUID(),
          plans: this.octavoPlans,
        } satisfies AgentWorkerRequest);
      if (!isDeepStrictEqual(this.accountFlags, accountFlagValues()))
        this.process?.postMessage({
          type: "runtime:set-account-flags",
          id: randomUUID(),
          flags: this.accountFlags,
        } satisfies AgentWorkerRequest);
      if (this.connectionReportsFile)
        this.process?.postMessage({
          type: "runtime:set-connection-reports",
          id: randomUUID(),
          file: this.connectionReportsFile,
        } satisfies AgentWorkerRequest);
      if (this.octavoAccount)
        this.process?.postMessage({
          type: "runtime:set-octavo-account",
          id: randomUUID(),
          account: this.octavoAccount,
        } satisfies AgentWorkerRequest);
      this.resolveReady?.();
      this.resolveReady = null;
      this.rejectReady = null;
      return;
    }
    if (workerMessage.type === "event") {
      this.workingSessions.observe(workerMessage.event);
      for (const listener of this.listeners) listener(workerMessage.event);
      return;
    }

    if (workerMessage.type === "octavo-notice") {
      this.noticeListener?.(workerMessage.notice);
      return;
    }

    if (workerMessage.type === "access-token:request") {
      void this.answerAccessToken(
        this.process,
        workerMessage.requestId,
        workerMessage.rejected,
      );
      return;
    }

    if (workerMessage.type === "trial:request") {
      void this.answerTrial(this.process, workerMessage.requestId);
      return;
    }

    if (workerMessage.type === "system-proxy:request") {
      void this.answerSystemProxy(
        this.process,
        workerMessage.requestId,
        workerMessage.url,
      );
      return;
    }

    const pending = this.pending.get(workerMessage.id);
    if (!pending) return;
    this.pending.delete(workerMessage.id);
    if (workerMessage.ok) pending.resolve(workerMessage.result);
    else pending.reject(new Error(workerMessage.error.message));
  }

  private resetProcess(error: Error): void {
    this.rejectReady?.(error);
    this.process = null;
    this.ready = null;
    this.resolveReady = null;
    this.rejectReady = null;
    for (const pending of this.pending.values()) pending.reject(error);
    this.pending.clear();
    this.workingSessions.clear();
  }
}
