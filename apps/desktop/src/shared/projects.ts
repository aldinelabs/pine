import type { RevokeFolderAccessRequest } from "./folderAccess";
import type { PineNetworkProxySettings } from "./networkProxy";
import type {
  SetConnectionReportsRequest,
  SetConnectionReportsResult,
} from "./connectionReports";
import type { DiscoverOctavoModelsResult } from "./octavo";
import type { AssistantState } from "./assistant";
import type { PineSideChatApi } from "./sideChats";
import type { PineAutomationsApi } from "./automation";
import type {
  BackgroundTaskRequest,
  BackgroundTaskResult,
  ListBackgroundTasksResult,
  ReadBackgroundTaskOutputResult,
} from "./backgroundTasks";
import type {
  AbortSessionResult,
  RetrySessionRequest,
  SessionControlRequest,
  CompactSessionRequest,
  CompactSessionResult,
  DequeueSteeringRequest,
  DequeueSteeringResult,
  SendSteeringNowRequest,
  SendSteeringNowResult,
  PromptSessionRequest,
  PromptSessionResult,
  RespondApprovalRequest,
  RespondQuestionnaireRequest,
  SetApprovalModeRequest,
  SetApprovalModeResult,
  SessionEventListener,
} from "./agent";
import type {
  PineAutoApprovalSettings,
  PineCompletionSignalMode,
  PineContextCompactionRoute,
  PineContextCompactionStrategy,
  SetAttentionNotificationsRequest,
  SetAttentionNotificationsResult,
  SetCompletionSignalRequest,
  SetCompletionSignalResult,
  SetContextCompactionRouteRequest,
  SetContextCompactionRouteResult,
  SetContextCompactionStrategyRequest,
  SetContextCompactionStrategyResult,
  SetDiagnosticLoggingRequest,
  SetDiagnosticLoggingResult,
} from "./preferences";
import type {
  InspectAttachmentsRequest,
  OpenAttachmentRequest,
  OpenAttachmentResult,
  PickAttachmentsResult,
  SavePastedAttachmentRequest,
  SavePastedAttachmentResult,
} from "./attachments";
import type {
  AddCustomModelRequest,
  DeleteCustomModelRequest,
  DeleteCustomProviderRequest,
  LoginProviderRequest,
  LogoutProviderRequest,
  LookupModelMetadataRequest,
  PineModelCatalog,
  PineModelMetadata,
  ProviderAuthEventListener,
  ProviderAuthResponseRequest,
  ProviderLoginResult,
  SelectModelRequest,
  SelectImageModelRequest,
  SelectVideoModelRequest,
  SelectApprovalModelRequest,
  SelectPromptRewriteModelRequest,
  PineModelPicks,
  SelectLiveTranslationModelRequest,
  SelectUtilityModelRequest,
  SelectDefaultModelRequest,
  UpdateCustomModelRequest,
  UpdateCustomProviderRequest,
} from "./models";
import type { ArtifactVersionDiff, ArtifactVersionHistory } from "./artifacts";
import type {
  ProjectEntryReference,
  ProjectFilePreview,
  ProjectFilePreviewRequest,
  PresentedFileOperation,
  PresentedFilePreviewRequest,
  ReopenPresentedToolFileRequest,
  ArtifactVersionRequest,
  ArtifactVersionsRequest,
  SaveArtifactVersionResult,
  SaveExportedFileRequest,
  SaveExportedFileResult,
  FilePreviewTarget,
  ProjectFileOperation,
  StartProjectFileDragRequest,
  StartPresentedFileDragRequest,
  ListProjectDirectoryRequest,
  ListProjectDirectoryResult,
  ProjectFilesChangedEvent,
  SetWatchedProjectDirectoriesRequest,
  SetWatchedFilePreviewRequest,
  FilePreviewChangedEvent,
} from "./projectFiles";
import type {
  AttachSessionRequest,
  AttachSessionResult,
  DeleteSessionRequest,
  DeleteSessionResult,
  ExportSessionRequest,
  ExportSessionResult,
  LoadSessionMessagesRequest,
  LoadSessionMessagesResult,
  RenameSessionRequest,
  RenameSessionResult,
  ForkSessionRequest,
  ForkSessionResult,
  ReplyTitleSuggestionRequest,
  ReplyTitleSuggestionResult,
  DeleteSessionTurnRequest,
  DeleteSessionTurnResult,
  SetReplySuggestionRequest,
  SetReplySuggestionResult,
  ResumeSessionRequest,
  ResumeSessionResult,
  SearchSessionsRequest,
  SearchSessionsResult,
  ListAllRecentSessionsResult,
  SearchAllSessionsRequest,
  SearchAllSessionsResult,
  PineSessionSummary,
} from "./sessions";
import type { WorkbenchStateResponse } from "./workbench";
import type {
  RewritePromptRequest,
  RewritePromptResult,
  SuggestReplyRequest,
  SuggestReplyResult,
  CancelReplySuggestionRequest,
} from "./promptRewrite";
import type { PineWindowApi } from "./window";
import type { PineBackgroundApi } from "./background";
import type { PinePreferenceStorageApi } from "./preferenceStorage";
import type { PineQuickComposerApi } from "./quickComposer";
import type { PineDesktopSwitchesApi } from "./desktopSwitches";
import type { PineRemoteKeepAwakeApi } from "./remoteKeepAwake";
import type { PinePiProvidersApi } from "./piProviders";
import type { PineWeChatApi } from "./wechatRemote";
import type {
  SetApproximateLocationRequest,
  SetApproximateLocationResult,
} from "./approximateLocation";
import type { PineToolGroups, SetToolGroupEnabledRequest } from "./toolGroups";
import type { PineUserProfile, SetUserProfileResult } from "./userProfile";
import type {
  ListSkillsResult,
  ReadSkillResult,
  RemoveSkillResult,
  SkillIdentityRequest,
  SkillScopeRequest,
  WriteSkillRequest,
  SetGlobalSkillEnabledRequest,
  SetGlobalSkillEnabledResult,
} from "./skills";
import type {
  ListMemoriesResult,
  MemoryEnabledResult,
  MemoryIdentityRequest,
  MemoryScopeRequest,
  PineMemoryNote,
  PineMemorySummary,
  RemoveMemoryResult,
  SaveMemoryRequest,
} from "./memory";
import type { SetWebServiceRequest, WebServiceStatus } from "./webService";
import type { AccountFlagsApi } from "./accountFlags";
import type { AgentDefaultsApi } from "./agentDefaults";
import type { AccountSyncApi } from "./accountSyncApi";
import type { AldineAccountApi } from "./aldineAccount";
import type { PineDeviceConversationsApi } from "./deviceConversations";
import type { PineDeviceLinksApi } from "./deviceLinks";
import type {
  PineMcpCatalog,
  PineMcpMutation,
  PineMcpRequest,
  PineMcpSaveRequest,
} from "./mcp";

export const PROJECTS_DIRECTORY = "projects" as const;
export const PROJECT_METADATA_FILE = "project.json" as const;
export const PROJECT_SESSIONS_DIRECTORY = "sessions" as const;
export const PROJECT_CACHE_DIRECTORY = "cache" as const;
/** Pine-managed storage for attachments pasted without a filesystem path. */
export const PROJECT_ATTACHMENTS_DIRECTORY = "attachments" as const;
export const PROJECT_SKILLS_DIRECTORY = "skills" as const;
/** The agent's long-term memory notes for the project. */
export const PROJECT_MEMORY_DIRECTORY = "memory" as const;
/** The agent's temporary storage: scratch files and background task output. */
export const PROJECT_TEMPORARY_DIRECTORY = "tmp" as const;
export const PROJECT_SKILLS_SETTINGS_FILE = "skills.json" as const;

/**
 * The built-in project for work that belongs to no project. It lives inside
 * Pine's data directory, always exists, and cannot be renamed, edited or
 * deleted. Fixed UUIDs keep it addressable through the ordinary project IPC.
 */
export const TEMPORARY_WORKSPACE_PROJECT_ID =
  "00000000-0000-4000-8000-000000000001" as const;
export const TEMPORARY_WORKSPACE_FOLDER_ID =
  "00000000-0000-4000-8000-000000000002" as const;
/** Working directory of the temporary workspace inside its project root. */
export const TEMPORARY_WORKSPACE_DIRECTORY = "workspace" as const;

export function isTemporaryWorkspace(projectId: string | undefined): boolean {
  return projectId === TEMPORARY_WORKSPACE_PROJECT_ID;
}

export const LIST_PROJECTS_CHANNEL = "project:list" as const;
/** Main tells every other window their lists are stale. */
export const LIBRARY_CHANGED_CHANNEL = "library:changed" as const;
export const SESSIONS_DELETED_CHANNEL = "library:sessions-deleted" as const;
/** What changed in another window: its sessions, or its projects too. */
export type PineLibraryChange = "sessions" | "projects";
export const CREATE_PROJECT_CHANNEL = "project:create" as const;
export const CLOSE_PROJECT_CHANNEL = "project:close" as const;
export const OPEN_PROJECT_CHANNEL = "project:open" as const;
export const UPDATE_PROJECT_CHANNEL = "project:update" as const;
export const UPDATE_PROJECT_SESSION_GROUPS_CHANNEL =
  "project:update-session-groups" as const;
export const SET_SESSION_PINNED_CHANNEL = "project:set-session-pinned" as const;
export const DELETE_PROJECT_CHANNEL = "project:delete" as const;
export const PICK_PROJECT_FOLDERS_CHANNEL = "project:pick-folders" as const;
export const PROJECT_STORAGE_CHANNEL = "project:storage" as const;
export const CLEAR_PROJECT_STORAGE_CHANNEL = "project:clear-storage" as const;

/** Bytes Pine keeps for a project outside the project's own folders. */
export interface ProjectStorageUsage {
  projectId: string;
  attachments: number;
  cache: number;
  sessions: number;
  temporary: number;
  total: number;
}

/** Data a user may clear; history and settings are never cleared here. */
export type ClearableProjectStorage = "attachments" | "temporary";

export interface ClearProjectStorageRequest {
  id: string;
  kind: ClearableProjectStorage;
}

export interface ProjectStorageResult {
  usage: ProjectStorageUsage[];
}

export type ProjectFolderAccess = "read-only" | "read-write";

/** Color palettes Pine can draw; neutral is Pine's default. */
export const PROJECT_COLOR_THEMES = [
  "neutral",
  "olive",
  "red",
  "rose",
  "orange",
  "green",
  "blue",
  "yellow",
  "violet",
] as const;

export type ProjectColorTheme = (typeof PROJECT_COLOR_THEMES)[number];

export const DEFAULT_PINE_COLOR_THEME: ProjectColorTheme = "neutral";

/** A project's choice: follow Pine's default theme, or a palette of its own. */
export const PROJECT_COLOR_THEME_SETTINGS = [
  "default",
  ...PROJECT_COLOR_THEMES,
] as const;

export type ProjectColorThemeSetting =
  (typeof PROJECT_COLOR_THEME_SETTINGS)[number];

/** Lucide icon names a project can show; the first is the default. */
export const PROJECT_ICONS = [
  "inbox",
  "folder",
  "code",
  "terminal",
  "database",
  "server",
  "globe",
  "smartphone",
  "rocket",
  "bot",
  "brain",
  "flask-conical",
  "book-open",
  "notebook-pen",
  "graduation-cap",
  "briefcase",
  "chart-line",
  "calculator",
  "palette",
  "pen-tool",
  "camera",
  "film",
  "music",
  "gamepad-2",
  "house",
  "heart",
  "leaf",
  "plane",
  "shopping-bag",
  "wrench",
  "star",
  "sparkles",
] as const;

export type ProjectIcon = (typeof PROJECT_ICONS)[number];

export interface ProjectFolderInput {
  access: ProjectFolderAccess;
  id: string;
  name: string;
  path: string;
}

export interface PineProjectFolder extends ProjectFolderInput {
  isAvailable: boolean;
}

export interface PineSessionGroup {
  id: string;
  name: string;
  sessionIds: string[];
}

export interface PineProject {
  createdAt: string;
  defaultFolderId: string;
  folders: PineProjectFolder[];
  id: string;
  lastOpenedAt?: string;
  name: string;
  projectColorTheme?: ProjectColorThemeSetting;
  projectIcon?: ProjectIcon;
  schemaVersion: 1;
  sessionGroups?: PineSessionGroup[];
  /** Sub-session id → the session that started it; one level deep. */
  sessionParents?: Record<string, string>;
  /**
   * Sub-session id → its parent's project, for a parent in another project:
   * the Orchestrator, in No Project, dispatching work here.
   */
  sessionParentProjects?: Record<string, string>;
  /** Session id → when the user pinned it to the top of the sidebar. */
  pinnedSessions?: Record<string, string>;
  updatedAt: string;
}

export interface ProjectMutationInput {
  defaultFolderId: string;
  folders: ProjectFolderInput[];
  name: string;
  projectColorTheme?: ProjectColorThemeSetting;
  projectIcon?: ProjectIcon;
}

export type CreateProjectRequest = ProjectMutationInput;

/**
 * Whether saving `input` changes what the project's runtime reads: its name,
 * folders or default folder. The icon and accent colour restart nothing, so
 * a save that changes only those leaves open sessions running.
 */
export function changesProjectRuntime(
  current: Pick<PineProject, "defaultFolderId" | "folders" | "name">,
  input: Pick<ProjectMutationInput, "defaultFolderId" | "folders" | "name">,
): boolean {
  if (
    current.name !== input.name ||
    current.defaultFolderId !== input.defaultFolderId ||
    current.folders.length !== input.folders.length
  )
    return true;
  return input.folders.some((folder, index) => {
    const existing = current.folders[index];
    return (
      existing.id !== folder.id ||
      existing.path !== folder.path ||
      existing.name !== folder.name ||
      existing.access !== folder.access
    );
  });
}

export interface UpdateProjectRequest extends ProjectMutationInput {
  id: string;
}

export interface UpdateProjectSessionGroupsRequest {
  id: string;
  sessionGroups: PineSessionGroup[];
}

export interface SetSessionPinnedRequest {
  /** The session's project. */
  id: string;
  sessionId: string;
  pinned: boolean;
}

export interface ProjectIdRequest {
  id: string;
}

export interface ListProjectsResult {
  projects: PineProject[];
}

export interface ProjectResult {
  project: PineProject;
}

export interface DeleteProjectResult {
  deleted: boolean;
}

export interface PickProjectFoldersResult {
  folders: ProjectFolderInput[];
}

export interface PickProjectFoldersRequest {
  mode: "context" | "default";
}

export interface PineDesktopApi
  extends
    PineWindowApi,
    PineQuickComposerApi,
    PineBackgroundApi,
    PinePreferenceStorageApi,
    PineSideChatApi,
    PineWeChatApi,
    PineRemoteKeepAwakeApi,
    PineDesktopSwitchesApi,
    PinePiProvidersApi {
  runtime?: "desktop" | "web";
  /** Desktop only; see docs/live-context.md. */
  liveContext?: import("./liveContext").PineLiveContextApi;
  /** Desktop only; see docs/live-context.md §13. */
  dictation?: import("./dictation").PineDictationApi;
  /** Desktop only; see docs/multi-profile.md. */
  users?: import("./users").PineUsersApi;
  /** Conversations and drafts on the account's other devices. */
  sessionMoves?: import("./sessionMoves").PineSessionMovesApi;
  getWebServer?: () => Promise<import("./webControl").WebServerStatus>;
  setWebServer?: (
    request: import("./webControl").WebServerSettings,
  ) => Promise<import("./webControl").WebServerStatus>;
  setWebPassword?: (
    password: string,
  ) => Promise<import("./webControl").WebServerStatus>;
  signOutWebBrowsers?: () => Promise<import("./webControl").WebServerStatus>;
  /** Devices paired for Remote Control; the desktop app only. */
  getRemoteControl?: () => Promise<import("./remoteControl").RemoteStatus>;
  setRemoteControlEnabled?: (
    enabled: boolean,
  ) => Promise<import("./remoteControl").RemoteStatus>;
  startRemotePairing?: () => Promise<import("./remoteControl").RemoteStatus>;
  cancelRemotePairing?: () => Promise<import("./remoteControl").RemoteStatus>;
  renameRemoteDevice?: (
    request: import("./remoteControl").RenameRemoteDeviceRequest,
  ) => Promise<import("./remoteControl").RemoteStatus>;
  removeRemoteDevice?: (
    id: string,
  ) => Promise<import("./remoteControl").RemoteStatus>;
  onRemoteControlChanged?: (
    listener: (status: import("./remoteControl").RemoteStatus) => void,
  ) => () => void;
  uploadAttachments?: (
    files: File[],
    projectId: string,
  ) => Promise<PickAttachmentsResult>;
  onSessionSnapshot?: (
    listener: (snapshots: import("./webControl").WebSessionSnapshot[]) => void,
  ) => () => void;
  /**
   * Fires when another window changed sessions or projects, so this one can
   * reload the lists it shows.
   */
  onLibraryChanged: (
    listener: (change: PineLibraryChange) => void,
  ) => () => void;
  /** Reports that the user has seen a session's latest output here. */
  readSession?: (sessionId: string) => Promise<void>;
  /** Fires with the ids of deleted sessions, so their tabs can close. */
  onSessionsDeleted?: (listener: (sessionIds: string[]) => void) => () => void;
  respondWorkbenchState: (response: WorkbenchStateResponse) => void;
  listMcpServers: (request: PineMcpRequest) => Promise<PineMcpCatalog>;
  saveMcpServer: (request: PineMcpSaveRequest) => Promise<PineMcpCatalog>;
  removeMcpServer: (request: PineMcpMutation) => Promise<PineMcpCatalog>;
  readProjectFilePreview: (
    request: ProjectFilePreviewRequest,
  ) => Promise<ProjectFilePreview>;
  readPresentedFilePreview: (
    request: PresentedFilePreviewRequest,
  ) => Promise<ProjectFilePreview>;
  reopenPresentedToolFile: (
    request: ReopenPresentedToolFileRequest,
  ) => Promise<FilePreviewTarget | null>;
  artifactVersions: (
    request: ArtifactVersionsRequest,
  ) => Promise<ArtifactVersionHistory>;
  /** Writes a stored version out and returns it as a presented file. */
  openArtifactVersion: (
    request: ArtifactVersionRequest,
  ) => Promise<FilePreviewTarget>;
  diffArtifactVersion: (
    request: ArtifactVersionRequest,
  ) => Promise<ArtifactVersionDiff>;
  restoreArtifactVersion: (request: ArtifactVersionRequest) => Promise<void>;
  /** Saves a copy of a version where the user picks: a save dialog, or a download. */
  saveArtifactVersion: (
    request: ArtifactVersionRequest,
  ) => Promise<SaveArtifactVersionResult>;
  /** Saves a file the renderer generated: a save dialog, or a download. */
  saveExportedFile: (
    request: SaveExportedFileRequest,
  ) => Promise<SaveExportedFileResult>;
  abortSession: (request: SessionControlRequest) => Promise<AbortSessionResult>;
  listBackgroundTasks: (
    request: SessionControlRequest,
  ) => Promise<ListBackgroundTasksResult>;
  stopBackgroundTask: (
    request: BackgroundTaskRequest,
  ) => Promise<BackgroundTaskResult>;
  readBackgroundTaskOutput: (
    request: BackgroundTaskRequest,
  ) => Promise<ReadBackgroundTaskOutputResult>;
  attachSession: (
    request: AttachSessionRequest,
  ) => Promise<AttachSessionResult>;
  compactSession: (
    request: CompactSessionRequest,
  ) => Promise<CompactSessionResult>;
  dequeueSteering: (
    request: DequeueSteeringRequest,
  ) => Promise<DequeueSteeringResult>;
  sendSteeringNow: (
    request: SendSteeringNowRequest,
  ) => Promise<SendSteeringNowResult>;
  closeProject: (request: ProjectIdRequest) => Promise<void>;
  getProjectStorage: () => Promise<ProjectStorageResult>;
  clearProjectStorage: (
    request: ClearProjectStorageRequest,
  ) => Promise<ProjectStorageUsage>;
  createProject: (request: CreateProjectRequest) => Promise<ProjectResult>;
  deleteProject: (request: ProjectIdRequest) => Promise<DeleteProjectResult>;
  deleteSession: (
    request: DeleteSessionRequest,
  ) => Promise<DeleteSessionResult>;
  exportSession: (
    request: ExportSessionRequest,
  ) => Promise<ExportSessionResult>;
  listProjectDirectory: (
    request: ListProjectDirectoryRequest,
  ) => Promise<ListProjectDirectoryResult>;
  setWatchedProjectDirectories: (
    request: SetWatchedProjectDirectoriesRequest,
  ) => Promise<void>;
  onProjectFilesChanged: (
    listener: (event: ProjectFilesChangedEvent) => void,
  ) => () => void;
  setWatchedFilePreview: (
    request: SetWatchedFilePreviewRequest,
  ) => Promise<void>;
  onFilePreviewChanged: (
    listener: (event: FilePreviewChangedEvent) => void,
  ) => () => void;
  operateProjectFile: (request: ProjectFileOperation) => Promise<void>;
  operatePresentedFile: (request: PresentedFileOperation) => Promise<void>;
  startProjectFileDrag: (request: StartProjectFileDragRequest) => void;
  startPresentedFileDrag: (request: StartPresentedFileDragRequest) => void;
  inspectProjectAttachments: (
    entries: ProjectEntryReference[],
  ) => Promise<PickAttachmentsResult>;
  listProjects: () => Promise<ListProjectsResult>;
  listSkills: (request: SkillScopeRequest) => Promise<ListSkillsResult>;
  automations: PineAutomationsApi;
  readSkill: (request: SkillIdentityRequest) => Promise<ReadSkillResult>;
  createSkill: (request: WriteSkillRequest) => Promise<ReadSkillResult>;
  editSkill: (request: WriteSkillRequest) => Promise<ReadSkillResult>;
  removeSkill: (request: SkillIdentityRequest) => Promise<RemoveSkillResult>;
  setGlobalSkillEnabled: (
    request: SetGlobalSkillEnabledRequest,
  ) => Promise<SetGlobalSkillEnabledResult>;
  listMemories: (request: MemoryScopeRequest) => Promise<ListMemoriesResult>;
  readMemory: (request: MemoryIdentityRequest) => Promise<PineMemoryNote>;
  saveMemory: (request: SaveMemoryRequest) => Promise<PineMemorySummary>;
  removeMemory: (request: MemoryIdentityRequest) => Promise<RemoveMemoryResult>;
  getMemoryEnabled: () => Promise<boolean>;
  setMemoryEnabled: (request: {
    enabled: boolean;
  }) => Promise<MemoryEnabledResult>;
  getModelCatalog: () => Promise<PineModelCatalog>;
  refreshModelCatalog: () => Promise<PineModelCatalog>;
  /** Opens a connection to Octavo ahead of the message being written. */
  prepareOctavo: () => Promise<{ prepared: boolean }>;
  discoverOctavoModels: () => Promise<DiscoverOctavoModelsResult>;
  /** Missing where Pine has no accounts, like an older Pine's browser page. */
  aldineAccount?: AldineAccountApi;
  /** Missing in an older Pine's browser page. */
  accountFlags?: AccountFlagsApi;
  agentDefaults?: AgentDefaultsApi;
  deviceLinks?: PineDeviceLinksApi;
  /** Left out in a browser, also for one connected to this computer. */
  deviceConversations?: PineDeviceConversationsApi;
  accountSync?: AccountSyncApi;
  lookupModelMetadata: (
    request: LookupModelMetadataRequest,
  ) => Promise<PineModelMetadata>;
  addCustomModel: (request: AddCustomModelRequest) => Promise<PineModelCatalog>;
  updateCustomModel: (
    request: UpdateCustomModelRequest,
  ) => Promise<PineModelCatalog>;
  deleteCustomModel: (
    request: DeleteCustomModelRequest,
  ) => Promise<PineModelCatalog>;
  updateCustomProvider: (
    request: UpdateCustomProviderRequest,
  ) => Promise<PineModelCatalog>;
  deleteCustomProvider: (
    request: DeleteCustomProviderRequest,
  ) => Promise<PineModelCatalog>;
  getAssistant: () => Promise<AssistantState>;
  getAutoApprovalSettings: () => Promise<PineAutoApprovalSettings>;
  setAutoApprovalSettings: (
    settings: PineAutoApprovalSettings,
  ) => Promise<PineAutoApprovalSettings>;
  getContextCompactionStrategy: () => Promise<PineContextCompactionStrategy>;
  getContextCompactionRoute: () => Promise<PineContextCompactionRoute>;
  getDiagnosticLogging: () => Promise<boolean>;
  setDiagnosticLogging: (
    request: SetDiagnosticLoggingRequest,
  ) => Promise<SetDiagnosticLoggingResult>;
  getApproximateLocation: () => Promise<boolean>;
  setApproximateLocation: (
    request: SetApproximateLocationRequest,
  ) => Promise<SetApproximateLocationResult>;
  /** Settings › Agent › Tools; every group, on by default. */
  getToolGroups: () => Promise<PineToolGroups>;
  setToolGroupEnabled: (
    request: SetToolGroupEnabledRequest,
  ) => Promise<PineToolGroups>;
  /** Settings › General › System › Proxy. */
  getNetworkProxy: () => Promise<PineNetworkProxySettings>;
  setNetworkProxy: (
    request: PineNetworkProxySettings,
  ) => Promise<PineNetworkProxySettings>;
  /** Settings › Octavo › Share anonymous analytics data. */
  getConnectionReports: () => Promise<boolean>;
  setConnectionReports: (
    request: SetConnectionReportsRequest,
  ) => Promise<SetConnectionReportsResult>;
  getAttentionNotifications: () => Promise<boolean>;
  setAttentionNotifications: (
    request: SetAttentionNotificationsRequest,
  ) => Promise<SetAttentionNotificationsResult>;
  getCompletionSignal: () => Promise<PineCompletionSignalMode>;
  setCompletionSignal: (
    request: SetCompletionSignalRequest,
  ) => Promise<SetCompletionSignalResult>;
  onCompletionSound: (listener: () => void) => () => void;
  getUserProfile: () => Promise<PineUserProfile>;
  getWebServiceStatus: () => Promise<WebServiceStatus>;
  setWebService: (request: SetWebServiceRequest) => Promise<WebServiceStatus>;
  setContextCompactionStrategy: (
    request: SetContextCompactionStrategyRequest,
  ) => Promise<SetContextCompactionStrategyResult>;
  setContextCompactionRoute: (
    request: SetContextCompactionRouteRequest,
  ) => Promise<SetContextCompactionRouteResult>;
  setUserProfile: (profile: PineUserProfile) => Promise<SetUserProfileResult>;
  getPathForFile: (file: File) => string;
  inspectAttachments: (
    request: InspectAttachmentsRequest,
  ) => Promise<PickAttachmentsResult>;
  openAttachment: (
    request: OpenAttachmentRequest,
  ) => Promise<OpenAttachmentResult>;
  savePastedAttachment: (
    request: SavePastedAttachmentRequest,
  ) => Promise<SavePastedAttachmentResult>;
  loginProvider: (
    request: LoginProviderRequest,
  ) => Promise<ProviderLoginResult>;
  respondToProviderAuth: (
    request: ProviderAuthResponseRequest,
  ) => Promise<{ accepted: boolean }>;
  cancelProviderAuth: (request: {
    loginId: string;
  }) => Promise<{ cancelled: boolean }>;
  logoutProvider: (
    request: LogoutProviderRequest,
  ) => Promise<{ disposed: boolean }>;
  selectModel: (request: SelectModelRequest) => Promise<{ disposed: boolean }>;
  selectDefaultModel: (
    request: SelectDefaultModelRequest,
  ) => Promise<{ updated: boolean }>;
  getModelPicks: () => Promise<PineModelPicks>;
  restoreModelPicks: (picks: PineModelPicks) => Promise<{ updated: boolean }>;
  selectUtilityModel: (
    request: SelectUtilityModelRequest,
  ) => Promise<{ updated: boolean }>;
  selectApprovalModel: (
    request: SelectApprovalModelRequest,
  ) => Promise<{ updated: boolean }>;
  selectPromptRewriteModel: (
    request: SelectPromptRewriteModelRequest,
  ) => Promise<{ updated: boolean }>;
  selectLiveTranslationModel: (
    request: SelectLiveTranslationModelRequest,
  ) => Promise<{ updated: boolean }>;
  /** Rewrites a composer draft into a clearer prompt. */
  rewritePrompt: (
    request: RewritePromptRequest,
  ) => Promise<RewritePromptResult>;
  /** The user's likely next message, for the composer to suggest. */
  suggestReply: (request: SuggestReplyRequest) => Promise<SuggestReplyResult>;
  /** Stops a streaming reply suggestion early. */
  cancelReplySuggestion: (
    request: CancelReplySuggestionRequest,
  ) => Promise<{ cancelled: boolean }>;
  selectImageModel: (
    request: SelectImageModelRequest,
  ) => Promise<{ updated: boolean }>;
  selectVideoModel: (
    request: SelectVideoModelRequest,
  ) => Promise<{ updated: boolean }>;
  openProviderAuthUrl: (url: string) => Promise<void>;
  onProviderAuthEvent: (listener: ProviderAuthEventListener) => () => void;
  loadSessionMessages: (
    request: LoadSessionMessagesRequest,
  ) => Promise<LoadSessionMessagesResult>;
  openProject: (request: ProjectIdRequest) => Promise<ProjectResult>;
  pickAttachments: (projectId?: string) => Promise<PickAttachmentsResult>;
  pickAttachmentFolders: () => Promise<PickAttachmentsResult>;
  pickProjectFolders: (
    request: PickProjectFoldersRequest,
  ) => Promise<PickProjectFoldersResult>;
  promptSession: (
    request: PromptSessionRequest,
  ) => Promise<PromptSessionResult>;
  retrySession: (request: RetrySessionRequest) => Promise<PromptSessionResult>;
  resumeSession: (
    request: ResumeSessionRequest,
  ) => Promise<ResumeSessionResult>;
  renameSession: (
    request: RenameSessionRequest,
  ) => Promise<RenameSessionResult>;
  /** Copies a conversation as it stands into a new one beside it. */
  forkSession: (request: ForkSessionRequest) => Promise<ForkSessionResult>;
  /** Turns the agent's title suggestion down, once or for good. */
  replyTitleSuggestion: (
    request: ReplyTitleSuggestionRequest,
  ) => Promise<ReplyTitleSuggestionResult>;
  /** Keeps the composer's unused reply suggestion with the session. */
  setReplySuggestion: (
    request: SetReplySuggestionRequest,
  ) => Promise<SetReplySuggestionResult>;
  /** Deletes a user message and the agent's work up to the next one. */
  deleteSessionTurn: (
    request: DeleteSessionTurnRequest,
  ) => Promise<DeleteSessionTurnResult>;
  searchSessions: (
    request: SearchSessionsRequest,
  ) => Promise<SearchSessionsResult>;
  /** The newest sessions of every project, each tagged with its project. */
  listAllRecentSessions: () => Promise<ListAllRecentSessionsResult>;
  /** Title and content matches across every project, each tagged with it. */
  searchAllSessions: (
    request: SearchAllSessionsRequest,
  ) => Promise<SearchAllSessionsResult>;
  onSessionEvent: (listener: SessionEventListener) => () => void;
  respondApproval: (
    request: RespondApprovalRequest,
  ) => Promise<{ accepted: boolean }>;
  respondQuestionnaire: (
    request: RespondQuestionnaireRequest,
  ) => Promise<{ accepted: boolean }>;
  /** Closes a folder the user had opened for the conversation. */
  revokeFolderAccess: (
    request: RevokeFolderAccessRequest,
  ) => Promise<{ session: PineSessionSummary }>;
  setApprovalMode: (
    request: SetApprovalModeRequest,
  ) => Promise<SetApprovalModeResult>;
  updateProject: (request: UpdateProjectRequest) => Promise<ProjectResult>;
  updateProjectSessionGroups: (
    request: UpdateProjectSessionGroupsRequest,
  ) => Promise<ProjectResult>;
  setSessionPinned: (
    request: SetSessionPinnedRequest,
  ) => Promise<ProjectResult>;
}

/** A folder the agent names for a project, by absolute path. */
export interface AgentProjectFolder {
  path: string;
  access: ProjectFolderAccess;
}

/**
 * What the project tools ask of the main process, after the user approved.
 * Icon and colour use the Edit Project dialog's values; leaving them out
 * keeps the current ones (or Pine's defaults on create).
 */
export type ProjectHostOperation =
  | {
      op: "create";
      name: string;
      folders: AgentProjectFolder[];
      projectIcon?: ProjectIcon;
      projectColorTheme?: ProjectColorThemeSetting;
    }
  | {
      op: "update";
      projectId: string;
      name?: string;
      addFolders?: AgentProjectFolder[];
      removeFolderPaths?: string[];
      defaultFolderPath?: string;
      projectIcon?: ProjectIcon;
      projectColorTheme?: ProjectColorThemeSetting;
    }
  | { op: "delete"; projectId: string };

export type ProjectHostResult =
  | { op: "create"; projectId: string; projectName: string }
  | {
      op: "update";
      projectId: string;
      projectName: string;
      /** The asking session's own project changes once its reply ends. */
      applied: "now" | "after-reply";
    }
  | { op: "delete"; projectName: string };
