import type { AccountFlagValues } from "../shared/accountFlags";
import type { OctavoNotice, OctavoPlanUsage } from "@pine/tessera-client";
import type { PineNetworkProxySettings } from "../shared/networkProxy";
import type {
  AssistantHostOperation,
  AssistantHostResult,
} from "../shared/assistant";
import type { KeptReplySuggestion } from "../shared/sessions";
import type {
  PromptRewriteContext,
  ReplySuggestionStreamTarget,
} from "../shared/promptRewrite";
import type {
  LiveTranslationRequest,
  LiveTranslationResult,
} from "../shared/liveTranslation";
import type {
  PineAgentEvent,
  PineApprovalMode,
  PineMessageRewriteTarget,
  PinePromptChannel,
  PineApprovalTrigger,
  PineJsonValue,
} from "../shared/agent";
import type {
  AddCustomModelRequest,
  DeleteCustomModelRequest,
  DeleteCustomProviderRequest,
  LoginProviderRequest,
  PineImageModelSelection,
  PineVideoModelSelection,
  PineModelCatalog,
  PineProviderAuthEvent,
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
  PineContextUsage,
  PineSessionNotice,
  PineSessionSummary,
  SessionRenamer,
  TitleSuggestionReply,
  SessionHostOperation,
  SessionHostResult,
} from "../shared/sessions";

export type {
  AgentHostMessage,
  AgentHostRelative,
  AgentHostSession,
  AgentHostSessionTree,
  AgentHostTreeSession,
  SessionHostOperation,
  SessionHostResult,
  SessionTreeOperation,
} from "../shared/sessions";
import type {
  ProjectColorThemeSetting,
  ProjectHostOperation,
  ProjectHostResult,
  ProjectIcon,
} from "../shared/projects";
export type {
  AgentProjectFolder,
  ProjectHostOperation,
  ProjectHostResult,
} from "../shared/projects";
import type {
  PineContextCompactionRoute,
  PineContextCompactionStrategy,
} from "../shared/preferences";
import type { AskUserQuestionSubmission } from "@pine/rpiv-ask-user-question";
import type { McpStatusSnapshot } from "pi-mcp-adapter";
import type {
  AutomationHostOperation,
  AutomationMcpGrant,
} from "../shared/automation";
import type { ApproximateLocation } from "../shared/approximateLocation";
import type {
  LiveContextHostOperation,
  LiveContextHostResult,
} from "../shared/liveContextAgent";
import type { McpHostOperation } from "../shared/mcp";
import type { PiProvidersStatus } from "../shared/piProviders";
import type { FolderAccessAnswer } from "../shared/folderAccess";
import type { DiscoverOctavoModelsResult } from "../shared/octavo";
import type { OctavoPlanFacts } from "../shared/octavoContent";
import type { PineSessionMutator } from "../shared/sessionMutators";
import type {
  VideoDecodeRequest,
  VideoDecodeResult,
} from "../shared/videoDecode";
import type { WorkbenchState } from "../shared/workbench";
import type {
  BackgroundTaskResult,
  ListBackgroundTasksResult,
  ReadBackgroundTaskOutputResult,
} from "../shared/backgroundTasks";
import type { WebServiceCredential } from "../shared/webService";
import type { AccountErrorCode } from "@pine/tessera-client";

export interface AgentFolderGrant {
  access: "read-only" | "read-write";
  path: string;
}

export interface AgentSessionLocation {
  agentDir: string;
  cwd: string;
  folders: AgentFolderGrant[];
  /** Pine-managed project skill directory, outside the user's shared folders. */
  skillsRoot?: string;
  /** Project-specific global Skill enablement settings. */
  skillsSettingsPath?: string;
  /** The project's long-term memory notes, outside the user's shared folders. */
  memoryRoot?: string;
  sessionsRoot: string;
  /** The project's store of submitted artifact versions. */
  artifactStoreRoot?: string;
  /** In-memory web service and its key; never written to a session file. */
  webService?: WebServiceCredential;
  /** Pine's built-in temporary workspace ("No Project"). */
  temporaryWorkspace?: boolean;
  /**
   * A new session started as a conversation of the Assistant
   * (shared/assistant.ts). The worker records it in the session file, which
   * is what gives a reopened session its own prompt and fixed tool list.
   */
  orchestrator?: boolean;
  /** The user-facing name of the session's project, for the agent's context. */
  projectName?: string;
  /** Initial permission mode for the session. YOLO bypasses all Pine sandbox,
   * folder, and approval controls; omitted defaults to `auto-approve`. */
  approvalMode?: PineApprovalMode;
  /**
   * A new session started as a sub-session of this one. The worker records
   * it in the session file, which is what a reopened session reads.
   */
  parentSessionId?: string;
  /** Set only for an unattended automation run; see docs/automation.md. */
  automation?: AgentAutomationRun;
  /**
   * A new session started for Live Context. The worker marks it and saves it
   * right away, before any message, so it outlives Pine like any other.
   */
  liveContext?: boolean;
}

export interface AgentAutomationRun {
  automationId: string;
  runId: string;
  name: string;
  /** Hosts the run's sandbox may reach; the network is closed otherwise. */
  network: string[];
  /** Passed to shell commands only, and redacted from every tool result. */
  secrets: { name: string; env: string; value: string }[];
  /** Pine tools the run may use besides `automation_report`. */
  toolNames: string[];
  /** MCP tools the run may call, and the folder whose MCP config applies. */
  mcp?: { cwd: string; grants: AutomationMcpGrant[] };
  /** Structured data from the detectors, delivered apart from instructions. */
  payload: PineJsonValue;
}

/** A user project as the agent sees it when choosing where to move. */
export interface AgentHostProject {
  id: string;
  name: string;
  /** The project the asking session currently runs in. */
  current?: boolean;
  defaultFolderPath: string;
  folders: { access: "read-only" | "read-write"; name: string; path: string }[];
  icon: ProjectIcon;
  /** `default` follows Pine's default colour theme from Appearance. */
  accentColor: ProjectColorThemeSetting;
}

/** What an attached project shares with the conversation it is attached to. */
export interface AttachedProjectGrant {
  id: string;
  name: string;
  /** Only the folders that are available. */
  folders: AgentFolderGrant[];
}

/** Questions only the main process can answer, asked from inside a tool. */
export type AgentHostRequest =
  | { kind: "list-projects" }
  | { kind: "teleport"; projectId: string }
  /** The folders of the projects the user attached, as they are now. */
  | { kind: "attached-projects"; projectIds: string[] }
  | { kind: "session"; operation: SessionHostOperation }
  | { kind: "project"; operation: ProjectHostOperation }
  | { kind: "workbench-state" }
  | { kind: "approximate-location" }
  /** The session's own Live Context transcript; see docs/live-context.md §7. */
  | { kind: "live-context"; operation: LiveContextHostOperation }
  | { kind: "automation"; operation: AutomationHostOperation }
  | { kind: "mcp"; operation: McpHostOperation }
  /** Only the Assistant's own tools ask this; see shared/assistant.ts. */
  | { kind: "assistant"; operation: AssistantHostOperation }
  /** Frames and soundtrack of a video for `read_media`; desktop only. */
  | { kind: "video"; request: VideoDecodeRequest };

export type AgentHostResponse =
  | { kind: "list-projects"; projects: AgentHostProject[] }
  | { kind: "workbench-state"; state: WorkbenchState }
  | { kind: "approximate-location"; location: ApproximateLocation | null }
  | { kind: "live-context"; result: LiveContextHostResult }
  | { kind: "teleport"; projectName: string; cwd: string }
  /** Projects that are not on this device are left out. */
  | { kind: "attached-projects"; projects: AttachedProjectGrant[] }
  | { kind: "session"; result: SessionHostResult }
  | { kind: "project"; result: ProjectHostResult }
  | { kind: "automation"; result: PineJsonValue }
  | { kind: "mcp"; result: PineJsonValue }
  | { kind: "assistant"; result: AssistantHostResult }
  | { kind: "video"; result: VideoDecodeResult };

export type AgentHostReply =
  { ok: true; response: AgentHostResponse } | { ok: false; error: string };

/** How a gate resolved an escalated tool call. */
export type GateDecision =
  | {
      kind: "allow";
      scope?: "once" | "session";
      /** Set when the auto-approval reviewer allowed it, not the user. */
      reviewer?: "judge";
      /** What the user opened on a folder access card. */
      folderAccess?: FolderAccessAnswer;
    }
  | {
      kind: "deny";
      reason?: string;
      /** Set by the long-context activation card, whose rejections are choices. */
      choice?: "compact" | "abort";
    };

export type AgentWorkerInbound =
  | AgentWorkerRequest
  | { type: "approval:response"; requestId: string; decision: GateDecision }
  | ({ type: "host:response"; requestId: string } & AgentHostReply)
  | {
      type: "questionnaire:response";
      requestId: string;
      submission: AskUserQuestionSubmission;
    }
  | ({ type: "access-token:response"; requestId: string } & AccessTokenReply)
  /** Octavo was asked; whatever it said, the message can go out. */
  | { type: "trial:response"; requestId: string }
  /** Chromium's list, such as `PROXY 127.0.0.1:7890; DIRECT`. */
  | { type: "system-proxy:response"; requestId: string; proxies: string };

/** Octavo through the signed-in Aldine Account; tokens are asked for apart. */
export interface OctavoAccountConnection {
  octavoUrl: string;
  /** Someone was signed in already when Pine started. */
  isRestored?: boolean;
}

/**
 * Tokens travel in messages of their own, never as events or results, which
 * reach the interface and the diagnostics log.
 */
export type AccessTokenReply =
  | { ok: true; token: string }
  | { ok: false; code: AccountErrorCode; message: string };

export type PineRuntimeEvent = PineAgentEvent | PineProviderAuthEvent;

export type AgentWorkerRequest =
  | {
      id: string;
      type: "session:create";
      location: AgentSessionLocation;
    }
  | {
      id: string;
      type: "session:open";
      location: AgentSessionLocation;
      sessionFile: string;
    }
  | ({
      id: string;
      type: "side-chat:open";
    } & AgentSideChatOpenRequest)
  | {
      id: string;
      type: "session:prompt";
      sessionId: string;
      message: string;
      locale: "en-US" | "zh-CN";
      /** User-selected attachment paths granted read-only access. */
      attachedPaths?: string[];
      approvalMode?: PineApprovalMode;
      streamingBehavior?: "followUp" | "steer";
      rewrite?: PineMessageRewriteTarget;
      /** The session belongs to a channel other than a Pine window. */
      channel?: PinePromptChannel;
    }
  | {
      id: string;
      /** Repeats the model request the session's last run failed on. */
      type: "session:retry";
      sessionId: string;
      locale: "en-US" | "zh-CN";
      approvalMode?: PineApprovalMode;
      channel?: PinePromptChannel;
    }
  | {
      id: string;
      /** Removes a user message and the work it started from the session. */
      type: "session:delete-turn";
      sessionId: string;
      target: PineMessageRewriteTarget;
    }
  | {
      id: string;
      type: "session:mutate";
      sessionId: string;
      mutators: PineSessionMutator[];
    }
  | {
      id: string;
      type: "session:abort";
      sessionId: string;
    }
  | {
      id: string;
      type: "session:compact";
      sessionId: string;
      focus?: string;
    }
  | {
      id: string;
      type: "session:dequeue-steering";
      sessionId: string;
      message: string;
    }
  | {
      id: string;
      type: "session:send-steering-now";
      sessionId: string;
      /** Every staged message when left out. */
      message?: string;
    }
  | {
      id: string;
      type: "session:set-approval-mode";
      sessionId: string;
      approvalMode: PineApprovalMode;
    }
  | {
      id: string;
      type: "session:revoke-folder-access";
      sessionId: string;
      path: string;
    }
  | {
      id: string;
      type: "session:rename";
      sessionId: string;
      name: string;
      by: SessionRenamer;
    }
  | {
      id: string;
      type: "session:reply-title-suggestion";
      sessionId: string;
      reply: TitleSuggestionReply;
    }
  | {
      id: string;
      type: "session:set-reply-suggestion";
      sessionId: string;
      suggestion: KeptReplySuggestion | null;
    }
  | {
      id: string;
      /** Tells a session about one of its sub-sessions, waking it if idle. */
      type: "session:notify";
      sessionId: string;
      notice: PineSessionNotice;
      /** What the model reads: the sub-session's state and last reply. */
      content: string;
      /** False: add the notice without waking an idle session. */
      triggerTurn?: boolean;
    }
  | {
      id: string;
      /** The user did something in a sub-session of this running session. */
      type: "session:deliver-updates";
      sessionId: string;
    }
  | {
      id: string;
      type: "session:dispose";
      sessionId: string;
    }
  | {
      id: string;
      type: "mcp:reload";
      sessionId: string;
    }
  | {
      id: string;
      type: "mcp:status";
      sessionId: string;
    }
  | {
      id: string;
      type: "background:list";
      sessionId: string;
    }
  | {
      id: string;
      type: "background:stop";
      sessionId: string;
      taskId: string;
    }
  | {
      id: string;
      type: "background:output";
      sessionId: string;
      taskId: string;
      maxBytes: number;
    }
  | {
      id: string;
      type: "models:catalog";
      agentDir: string;
    }
  | {
      id: string;
      type: "models:refresh-catalog";
      agentDir: string;
    }
  | {
      id: string;
      type:
        "pi-providers:status" | "pi-providers:sync" | "octavo:discover-models";
      agentDir: string;
    }
  | ({
      id: string;
      type: "models:add-custom";
      agentDir: string;
    } & AddCustomModelRequest)
  | ({
      id: string;
      type: "models:update-custom";
      agentDir: string;
    } & UpdateCustomModelRequest)
  | ({
      id: string;
      type: "models:delete-custom";
      agentDir: string;
    } & DeleteCustomModelRequest)
  | ({
      id: string;
      type: "providers:update-custom";
      agentDir: string;
    } & UpdateCustomProviderRequest)
  | ({
      id: string;
      type: "providers:delete-custom";
      agentDir: string;
    } & DeleteCustomProviderRequest)
  | ({
      id: string;
      type: "provider:login";
      agentDir: string;
    } & LoginProviderRequest)
  | {
      id: string;
      type: "provider:auth-response";
      loginId: string;
      promptId: string;
      value: string;
    }
  | {
      id: string;
      type: "provider:auth-cancel";
      loginId: string;
    }
  | {
      id: string;
      type: "provider:logout";
      agentDir: string;
      providerId: string;
    }
  | {
      id: string;
      type: "models:select";
      agentDir: string;
      modelId: string;
      providerId: string;
      sessionId?: string;
      thinkingLevel: PineThinkingLevel;
      /** Not the user's pick, so new sessions do not start on it. */
      transient?: true;
    }
  | {
      id: string;
      type: "models:select-default";
      agentDir: string;
      selection: PineDefaultModelSelection | null;
    }
  | {
      id: string;
      type: "models:select-utility";
      agentDir: string;
      selection: PineUtilityModelSelection;
    }
  | {
      id: string;
      type: "models:select-approval";
      agentDir: string;
      selection: PineApprovalModelSelection;
    }
  | {
      id: string;
      type: "models:select-prompt-rewrite";
      agentDir: string;
      selection: PinePromptRewriteModelSelection;
    }
  | {
      id: string;
      type: "models:select-live-translation";
      agentDir: string;
      selection: PineLiveTranslationModelSelection;
    }
  | {
      id: string;
      type: "prompts:rewrite";
      agentDir: string;
      prompt: string;
      context?: PromptRewriteContext;
    }
  | {
      id: string;
      type: "prompts:suggest-reply";
      agentDir: string;
      context: PromptRewriteContext;
      stream?: ReplySuggestionStreamTarget;
      /** The user's own recent prompts, to write the suggestion like them. */
      styleSamples?: string[];
    }
  | {
      id: string;
      type: "prompts:cancel-suggest-reply";
      requestId: string;
    }
  | {
      id: string;
      type: "live-context:translate";
      agentDir: string;
      request: LiveTranslationRequest;
    }
  | {
      id: string;
      type: "models:select-image";
      agentDir: string;
      selection: PineImageModelSelection;
    }
  | {
      id: string;
      type: "models:select-video";
      agentDir: string;
      selection: PineVideoModelSelection;
    }
  | {
      id: string;
      type: "runtime:dispose";
    }
  | {
      id: string;
      type: "runtime:set-web-service";
      /** Undefined clears the in-memory key and hides network tools. */
      webService?: WebServiceCredential;
    }
  | {
      id: string;
      type: "runtime:set-octavo-account";
      /** Undefined without a signed-in account. */
      account?: OctavoAccountConnection;
    }
  | {
      id: string;
      type: "runtime:set-octavo-plans";
      plans: OctavoPlanFacts;
    }
  | {
      id: string;
      type: "runtime:set-octavo-usage";
      /** As one of Pine's windows just read it. */
      usage: OctavoPlanUsage;
    }
  | { id: string; type: "runtime:prepare-octavo" }
  | {
      id: string;
      type: "runtime:set-account-flags";
      flags: AccountFlagValues;
    }
  | {
      id: string;
      type: "runtime:set-connection-reports";
      /** Where results are kept until they are sent; undefined turns them off. */
      file?: string;
    }
  | {
      id: string;
      type: "runtime:set-context-compaction-strategy";
      strategy: PineContextCompactionStrategy;
    }
  | {
      id: string;
      type: "runtime:set-context-compaction-route";
      route: PineContextCompactionRoute;
    }
  | {
      id: string;
      type: "runtime:set-network-proxy";
      settings: PineNetworkProxySettings;
      /** Whether `system-proxy:request` is answered; else the environment counts. */
      hasSystemProxy: boolean;
    };

export type AgentWorkerRequestInput = AgentWorkerRequest extends infer TRequest
  ? TRequest extends { id: string }
    ? Omit<TRequest, "id">
    : never
  : never;

export interface AgentWorkerSessionResult {
  session: PineSessionSummary;
  sessionFile?: string;
  contextUsage?: PineContextUsage;
}

/** Opens a side chat: a fork of a conversation, or one saved earlier. */
export interface AgentSideChatOpenRequest {
  location: AgentSessionLocation;
  parentSessionId: string;
  /** The parent's file, read when the parent is not live. */
  parentSessionFile?: string;
  /** Where the parent's saved side chats are kept. */
  sideChatsDirectory: string;
  /** Reopens this saved side chat instead of forking a new one. */
  sideChatFile?: string;
  /**
   * The passage a new side chat follows up. A side chat with one is saved;
   * one without lives only in memory.
   */
  anchor?: PineJsonValue;
}

export interface AgentWorkerSideChatResult extends AgentWorkerSessionResult {
  parentSessionId: string;
  anchor?: PineJsonValue;
  /** The side chat's own messages, after the conversation it forked. */
  messages: { id: string; message: PineJsonValue }[];
}

export interface AgentWorkerPromptResult extends AgentWorkerSessionResult {
  accepted: boolean;
}

export type AgentWorkerResult =
  | McpStatusSnapshot
  | ListBackgroundTasksResult
  | BackgroundTaskResult
  | ReadBackgroundTaskOutputResult
  | AgentWorkerSessionResult
  | AgentWorkerSideChatResult
  | AgentWorkerPromptResult
  | PineModelCatalog
  | PiProvidersStatus
  | DiscoverOctavoModelsResult
  | ProviderLoginResult
  | { accepted: boolean }
  | { aborted: boolean }
  | { compacted: boolean }
  | { message?: string; removed: boolean }
  | { sent: boolean }
  | { cancelled: boolean }
  | { prepared: boolean }
  | { disposed: boolean }
  | { delivered: boolean }
  | { updated: boolean }
  | { prompt: string }
  | { suggestions: string[] }
  | LiveTranslationResult
  | AgentWorkerMutateResult;

/** The mutators that changed the session; already-applied ones are skipped. */
export interface AgentWorkerMutateResult {
  applied: PineSessionMutator[];
}

export type AgentWorkerMessage =
  | { type: "ready" }
  | {
      type: "response";
      id: string;
      ok: true;
      result: AgentWorkerResult;
    }
  | {
      type: "response";
      id: string;
      ok: false;
      error: { message: string; code?: string };
    }
  | { type: "event"; event: PineRuntimeEvent }
  /** What a reply from Octavo said about the service; null for nothing. */
  | { type: "octavo-notice"; notice: OctavoNotice | null }
  /** `rejected` is the token a server just refused. */
  | { type: "access-token:request"; requestId: string; rejected?: string }
  /** A message is about to go to Octavo, and the account's trial with it. */
  | { type: "trial:request"; requestId: string }
  | { type: "system-proxy:request"; requestId: string; url: string };

export type GateReviewInput = {
  sessionId: string;
  toolCallId: string;
  toolName: string;
  trigger: PineApprovalTrigger;
  input?: PineJsonValue;
  evidence?: string;
  signal?: AbortSignal;
};

export function toPineJsonValue(value: unknown): PineJsonValue {
  if (value === undefined) return null;
  if (typeof value === "string") return value;
  try {
    return JSON.parse(JSON.stringify(value)) as PineJsonValue;
  } catch {
    return null;
  }
}

export function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
