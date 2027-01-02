import {
  REVOKE_FOLDER_ACCESS_CHANNEL,
  type RevokeFolderAccessRequest,
} from "../shared/folderAccess";
import {
  ALDINE_ACCOUNT_CHANGED_CHANNEL,
  BUY_ALDINE_ACCOUNT_CREDITS_CHANNEL,
  CANCEL_ALDINE_ACCOUNT_SIGN_IN_CHANNEL,
  CHANGE_ALDINE_ACCOUNT_PLAN_CHANNEL,
  CHECKOUT_ALDINE_ACCOUNT_PLAN_CHANNEL,
  PREVIEW_ALDINE_ACCOUNT_PLAN_CHANNEL,
  GET_ALDINE_ACCOUNT_CHANNEL,
  GET_ALDINE_ACCOUNT_CREDIT_PACKS_CHANNEL,
  CREATE_ALDINE_ACCOUNT_REFERRAL_LINK_CHANNEL,
  GET_ALDINE_ACCOUNT_PLAN_DISCOUNTS_CHANNEL,
  GET_ALDINE_ACCOUNT_REFERRALS_CHANNEL,
  GET_ALDINE_ACCOUNT_USAGE_CHANNEL,
  GET_ALDINE_ACCOUNT_USAGE_HISTORY_CHANNEL,
  OPEN_ALDINE_ACCOUNT_PAGE_CHANNEL,
  SIGN_IN_ALDINE_ACCOUNT_CHANNEL,
  SIGN_OUT_ALDINE_ACCOUNT_CHANNEL,
  type AldineAccountStatus,
} from "../shared/aldineAccount";
import {
  ACCOUNT_FLAGS_CHANGED_CHANNEL,
  GET_ACCOUNT_FLAGS_CHANNEL,
  type AccountFlagValues,
} from "../shared/accountFlags";
import {
  ANSWER_AGENT_DEFAULTS_CHANNEL,
  GET_AGENT_DEFAULT_OFFERS_CHANNEL,
  GET_FOLLOWED_AGENT_DEFAULTS_CHANNEL,
} from "../shared/agentDefaults";
import {
  ANSWER_DEVICE_LINK_REQUEST_CHANNEL,
  DEVICE_LINK_REQUESTS_CHANGED_CHANNEL,
  GET_ACCOUNT_DEVICES_CHANNEL,
  GET_DEVICE_LINK_REQUESTS_CHANNEL,
  OPEN_ACCOUNT_DEVICE_CHANNEL,
  REMOVE_ACCOUNT_DEVICE_CHANNEL,
  type DeviceLinkRequest,
} from "../shared/deviceLinks";
import {
  DEVICE_CONVERSATIONS_CHANGED_CHANNEL,
  GET_DEVICE_CONVERSATIONS_CHANNEL,
  HOLD_DEVICE_CHANNEL,
  RELEASE_DEVICE_CHANNEL,
  RETRY_DEVICE_CHANNEL,
  SEND_FILES_TO_DEVICE_CHANNEL,
  UNLOCK_CLOUD_CHANNEL,
  USE_DEVICE_CHANNEL,
  type DeviceConversations,
} from "../shared/deviceConversations";
import type { AccountSyncStatus } from "../shared/accountSync";
import {
  GET_ACCOUNT_SYNC_CHANNEL,
  REFRESH_ACCOUNT_SYNC_CHANNEL,
  SET_SETTINGS_SYNC_CHANNEL,
  LIST_CLOUD_WORKSPACES_CHANNEL,
  PREVIEW_WORKSPACE_SYNC_CHANNEL,
  START_WORKSPACE_SYNC_CHANNEL,
  STOP_WORKSPACE_SYNC_CHANNEL,
  ADD_CLOUD_WORKSPACE_CHANNEL,
  DELETE_CLOUD_WORKSPACE_CHANNEL,
  GET_WORKSPACE_SYNC_FILES_CHANNEL,
  CHOOSE_WORKSPACE_SYNC_CHANNEL,
  RESOLVE_SYNC_CONFLICT_CHANNEL,
  MERGE_SYNC_CONFLICT_CHANNEL,
  CONFIRM_SYNC_DELETIONS_CHANNEL,
  GET_SYNC_PRIVACY_CHANNEL,
  NEW_RECOVERY_CODE_CHANNEL,
  MAKE_SYNC_PRIVATE_CHANNEL,
  REMOVE_SYNC_DEVICE_CHANNEL,
  TRUST_SYNC_KEY_CHANNEL,
  UNLOCK_SYNC_CHANNEL,
  REQUEST_SYNC_UNLOCK_CHANNEL,
  ANSWER_SYNC_UNLOCK_CHANNEL,
  OPEN_SYNC_PASSKEY_CHANNEL,
  REMOVE_SYNC_LOCK_CHANNEL,
  ACCOUNT_SYNC_CHANGED_CHANNEL,
  SYNCED_SETTINGS_APPLIED_CHANNEL,
} from "../shared/accountSyncApi";
import { GET_OCTAVO_CONTENT_CHANNEL } from "../shared/octavoContent";
import {
  GET_NETWORK_PROXY_CHANNEL,
  SET_NETWORK_PROXY_CHANNEL,
  type PineNetworkProxySettings,
} from "../shared/networkProxy";
import {
  GET_CONNECTION_REPORTS_CHANNEL,
  SET_CONNECTION_REPORTS_CHANNEL,
  type SetConnectionReportsRequest,
  type SetConnectionReportsResult,
} from "../shared/connectionReports";
import {
  DISCOVER_OCTAVO_MODELS_CHANNEL,
  PREPARE_OCTAVO_CHANNEL,
  type DiscoverOctavoModelsResult,
} from "../shared/octavo";
import type { PineAgentEvent } from "../shared/agent";
import { createSessionMovesApi } from "./sessionMovesApi";
import {
  GET_ASSISTANT_CHANNEL,
  type AssistantState,
} from "../shared/assistant";
import {
  ABORT_SIDE_CHAT_CHANNEL,
  CLOSE_SIDE_CHAT_CHANNEL,
  DELETE_SIDE_CHAT_CHANNEL,
  LIST_SIDE_CHATS_CHANNEL,
  OPEN_SIDE_CHAT_CHANNEL,
  PROMPT_SIDE_CHAT_CHANNEL,
  SIDE_CHAT_EVENT_CHANNEL,
} from "../shared/sideChats";
import {
  AUTOMATIONS_CHANGED_CHANNEL,
  AUTOMATIONS_REVEAL_CHANNEL,
  CHECK_AUTOMATION_CHANNEL,
  DELETE_AUTOMATION_CHANNEL,
  SAVE_AUTOMATION_CHANNEL,
  DELETE_AUTOMATION_SECRET_CHANNEL,
  GET_AUTOMATION_CHANNEL,
  GET_AUTOMATION_RUN_CHANNEL,
  KEEP_AUTOMATION_RUN_CHANNEL,
  LIST_AUTOMATION_APPROVALS_CHANNEL,
  LIST_AUTOMATION_RUNS_CHANNEL,
  LIST_AUTOMATION_SECRETS_CHANNEL,
  LIST_AUTOMATIONS_CHANNEL,
  MARK_AUTOMATION_RUNS_READ_CHANNEL,
  RESPOND_AUTOMATION_APPROVAL_CHANNEL,
  RUN_AUTOMATION_NOW_CHANNEL,
  SET_AUTOMATION_ENABLED_CHANNEL,
  SET_AUTOMATION_ORCHESTRATOR_CHANNEL,
  SET_AUTOMATION_SECRET_CHANNEL,
  type AutomationRevealEvent,
  type AutomationsChangedEvent,
  type PineAutomationsApi,
} from "../shared/automation";
// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts
import {
  LIST_BACKGROUND_TASKS_CHANNEL,
  READ_BACKGROUND_TASK_OUTPUT_CHANNEL,
  STOP_BACKGROUND_TASK_CHANNEL,
  type BackgroundTaskRequest,
  type BackgroundTaskResult,
  type ListBackgroundTasksResult,
  type ReadBackgroundTaskOutputResult,
} from "../shared/backgroundTasks";
import { GET_EXCHANGE_RATES_CHANNEL } from "../shared/currency";
import { GET_USAGE_REPORT_CHANNEL } from "../shared/usage";
import { WORKBENCH_STATE_RESPONSE_CHANNEL } from "../shared/workbench";
import {
  LIST_MCP_SERVERS_CHANNEL,
  SAVE_MCP_SERVER_CHANNEL,
  REMOVE_MCP_SERVER_CHANNEL,
} from "../shared/mcp";
import {
  ABORT_SESSION_CHANNEL,
  RETRY_SESSION_CHANNEL,
  COMPACT_SESSION_CHANNEL,
  APPROVAL_RESPONSE_CHANNEL,
  QUESTIONNAIRE_RESPONSE_CHANNEL,
  DEQUEUE_STEERING_CHANNEL,
  SEND_STEERING_NOW_CHANNEL,
  PROMPT_SESSION_CHANNEL,
  SET_APPROVAL_MODE_CHANNEL,
  SESSION_EVENT_CHANNEL,
  type AbortSessionResult,
  type RetrySessionRequest,
  type SessionControlRequest,
  type CompactSessionRequest,
  type CompactSessionResult,
  type DequeueSteeringRequest,
  type DequeueSteeringResult,
  type SendSteeringNowRequest,
  type SendSteeringNowResult,
  type PineSessionEvent,
  type PromptSessionRequest,
  type PromptSessionResult,
  type RespondApprovalRequest,
  type RespondQuestionnaireRequest,
  type SetApprovalModeRequest,
  type SetApprovalModeResult,
  type SessionEventListener,
} from "../shared/agent";
import {
  GET_CONTEXT_COMPACTION_ROUTE_CHANNEL,
  SET_CONTEXT_COMPACTION_ROUTE_CHANNEL,
  GET_CONTEXT_COMPACTION_STRATEGY_CHANNEL,
  SET_CONTEXT_COMPACTION_STRATEGY_CHANNEL,
  GET_DIAGNOSTIC_LOGGING_CHANNEL,
  SET_DIAGNOSTIC_LOGGING_CHANNEL,
  GET_ATTENTION_NOTIFICATIONS_CHANNEL,
  GET_COMPLETION_SIGNAL_CHANNEL,
  SET_ATTENTION_NOTIFICATIONS_CHANNEL,
  SET_COMPLETION_SIGNAL_CHANNEL,
  COMPLETION_SOUND_EVENT_CHANNEL,
  GET_AUTO_APPROVAL_SETTINGS_CHANNEL,
  SET_AUTO_APPROVAL_SETTINGS_CHANNEL,
  type PineAutoApprovalSettings,
  type PineCompletionSignalMode,
  type PineContextCompactionRoute,
  type PineContextCompactionStrategy,
  type SetAttentionNotificationsRequest,
  type SetAttentionNotificationsResult,
  type SetCompletionSignalRequest,
  type SetCompletionSignalResult,
  type SetContextCompactionRouteRequest,
  type SetContextCompactionRouteResult,
  type SetContextCompactionStrategyRequest,
  type SetContextCompactionStrategyResult,
  type SetDiagnosticLoggingRequest,
  type SetDiagnosticLoggingResult,
} from "../shared/preferences";
import {
  GET_APPROXIMATE_LOCATION_CHANNEL,
  SET_APPROXIMATE_LOCATION_CHANNEL,
  type SetApproximateLocationRequest,
  type SetApproximateLocationResult,
} from "../shared/approximateLocation";
import {
  GET_TOOL_GROUPS_CHANNEL,
  SET_TOOL_GROUP_ENABLED_CHANNEL,
  type PineToolGroups,
  type SetToolGroupEnabledRequest,
} from "../shared/toolGroups";
import {
  INSPECT_ATTACHMENTS_CHANNEL,
  OPEN_ATTACHMENT_CHANNEL,
  PICK_ATTACHMENT_FOLDERS_CHANNEL,
  PICK_ATTACHMENTS_CHANNEL,
  SAVE_PASTED_ATTACHMENT_CHANNEL,
  type InspectAttachmentsRequest,
  type OpenAttachmentRequest,
  type OpenAttachmentResult,
  type PickAttachmentsResult,
  type SavePastedAttachmentRequest,
  type SavePastedAttachmentResult,
} from "../shared/attachments";
import {
  ADD_CUSTOM_MODEL_CHANNEL,
  CANCEL_PROVIDER_AUTH_CHANNEL,
  DELETE_CUSTOM_MODEL_CHANNEL,
  DELETE_CUSTOM_PROVIDER_CHANNEL,
  GET_MODEL_CATALOG_CHANNEL,
  REFRESH_MODEL_CATALOG_CHANNEL,
  LOGIN_PROVIDER_CHANNEL,
  LOOKUP_MODEL_METADATA_CHANNEL,
  LOGOUT_PROVIDER_CHANNEL,
  OPEN_PROVIDER_AUTH_URL_CHANNEL,
  PROVIDER_AUTH_EVENT_CHANNEL,
  RESPOND_PROVIDER_AUTH_CHANNEL,
  SELECT_MODEL_CHANNEL,
  SELECT_IMAGE_MODEL_CHANNEL,
  SELECT_VIDEO_MODEL_CHANNEL,
  SELECT_APPROVAL_MODEL_CHANNEL,
  SELECT_PROMPT_REWRITE_MODEL_CHANNEL,
  GET_MODEL_PICKS_CHANNEL,
  RESTORE_MODEL_PICKS_CHANNEL,
  SELECT_LIVE_TRANSLATION_MODEL_CHANNEL,
  SELECT_UTILITY_MODEL_CHANNEL,
  SELECT_DEFAULT_MODEL_CHANNEL,
  UPDATE_CUSTOM_MODEL_CHANNEL,
  UPDATE_CUSTOM_PROVIDER_CHANNEL,
  type DeleteCustomModelRequest,
  type DeleteCustomProviderRequest,
  type AddCustomModelRequest,
  type LoginProviderRequest,
  type LogoutProviderRequest,
  type LookupModelMetadataRequest,
  type PineModelCatalog,
  type PineModelMetadata,
  type PineProviderAuthEvent,
  type ProviderAuthEventListener,
  type ProviderAuthResponseRequest,
  type ProviderLoginResult,
  type UpdateCustomModelRequest,
  type UpdateCustomProviderRequest,
  type SelectModelRequest,
  type SelectImageModelRequest,
  type SelectVideoModelRequest,
  type SelectApprovalModelRequest,
  type SelectPromptRewriteModelRequest,
  type PineModelPicks,
  type SelectLiveTranslationModelRequest,
  type SelectUtilityModelRequest,
  type SelectDefaultModelRequest,
} from "../shared/models";
import {
  REWRITE_PROMPT_CHANNEL,
  SUGGEST_REPLY_CHANNEL,
  CANCEL_REPLY_SUGGESTION_CHANNEL,
  type RewritePromptRequest,
  type RewritePromptResult,
  type SuggestReplyRequest,
  type SuggestReplyResult,
  type CancelReplySuggestionRequest,
} from "../shared/promptRewrite";
import {
  CREATE_SKILL_CHANNEL,
  EDIT_SKILL_CHANNEL,
  LIST_SKILLS_CHANNEL,
  READ_SKILL_CHANNEL,
  REMOVE_SKILL_CHANNEL,
  SET_GLOBAL_SKILL_ENABLED_CHANNEL,
} from "../shared/skills";
import {
  GET_MEMORY_ENABLED_CHANNEL,
  LIST_MEMORIES_CHANNEL,
  READ_MEMORY_CHANNEL,
  REMOVE_MEMORY_CHANNEL,
  SAVE_MEMORY_CHANNEL,
  SET_MEMORY_ENABLED_CHANNEL,
} from "../shared/memory";
import {
  CREATE_PROJECT_CHANNEL,
  CLOSE_PROJECT_CHANNEL,
  DELETE_PROJECT_CHANNEL,
  LIBRARY_CHANGED_CHANNEL,
  SESSIONS_DELETED_CHANNEL,
  LIST_PROJECTS_CHANNEL,
  OPEN_PROJECT_CHANNEL,
  PICK_PROJECT_FOLDERS_CHANNEL,
  UPDATE_PROJECT_CHANNEL,
  SET_SESSION_PINNED_CHANNEL,
  UPDATE_PROJECT_SESSION_GROUPS_CHANNEL,
  CLEAR_PROJECT_STORAGE_CHANNEL,
  PROJECT_STORAGE_CHANNEL,
  type ClearProjectStorageRequest,
  type ProjectStorageResult,
  type ProjectStorageUsage,
  type CreateProjectRequest,
  type DeleteProjectResult,
  type ListProjectsResult,
  type PineDesktopApi,
  type PineLibraryChange,
  type PickProjectFoldersRequest,
  type PickProjectFoldersResult,
  type ProjectIdRequest,
  type ProjectResult,
  type UpdateProjectRequest,
  type SetSessionPinnedRequest,
  type UpdateProjectSessionGroupsRequest,
} from "../shared/projects";
import {
  ATTACH_SESSION_CHANNEL,
  DELETE_SESSION_CHANNEL,
  EXPORT_SESSION_CHANNEL,
  LOAD_SESSION_MESSAGES_CHANNEL,
  RENAME_SESSION_CHANNEL,
  FORK_SESSION_CHANNEL,
  REPLY_TITLE_SUGGESTION_CHANNEL,
  DELETE_SESSION_TURN_CHANNEL,
  SET_REPLY_SUGGESTION_CHANNEL,
  READ_SESSION_CHANNEL,
  RESUME_SESSION_CHANNEL,
  SEARCH_SESSIONS_CHANNEL,
  LIST_ALL_RECENT_SESSIONS_CHANNEL,
  SEARCH_ALL_SESSIONS_CHANNEL,
  type AttachSessionRequest,
  type AttachSessionResult,
  type DeleteSessionRequest,
  type DeleteSessionResult,
  type ExportSessionRequest,
  type ExportSessionResult,
  type LoadSessionMessagesRequest,
  type LoadSessionMessagesResult,
  type RenameSessionRequest,
  type RenameSessionResult,
  type ForkSessionRequest,
  type ForkSessionResult,
  type ReplyTitleSuggestionRequest,
  type ReplyTitleSuggestionResult,
  type DeleteSessionTurnRequest,
  type DeleteSessionTurnResult,
  type SetReplySuggestionRequest,
  type SetReplySuggestionResult,
  type ResumeSessionRequest,
  type ResumeSessionResult,
  type SearchSessionsRequest,
  type SearchSessionsResult,
  type ListAllRecentSessionsResult,
  type SearchAllSessionsRequest,
  type SearchAllSessionsResult,
  type PineSessionSummary,
} from "../shared/sessions";
import {
  PROJECT_FILE_OPERATION_CHANNEL,
  PRESENTED_FILE_OPERATION_CHANNEL,
  PROJECT_FILE_ATTACHMENTS_CHANNEL,
  LIST_PROJECT_DIRECTORY_CHANNEL,
  START_PROJECT_FILE_DRAG_CHANNEL,
  START_PRESENTED_FILE_DRAG_CHANNEL,
  READ_PROJECT_FILE_PREVIEW_CHANNEL,
  READ_PRESENTED_FILE_PREVIEW_CHANNEL,
  REOPEN_PRESENTED_TOOL_FILE_CHANNEL,
  ARTIFACT_VERSIONS_CHANNEL,
  OPEN_ARTIFACT_VERSION_CHANNEL,
  SAVE_ARTIFACT_VERSION_CHANNEL,
  SAVE_EXPORTED_FILE_CHANNEL,
  DIFF_ARTIFACT_VERSION_CHANNEL,
  RESTORE_ARTIFACT_VERSION_CHANNEL,
  PROJECT_FILES_CHANGED_CHANNEL,
  SET_WATCHED_PROJECT_DIRECTORIES_CHANNEL,
  SET_WATCHED_FILE_PREVIEW_CHANNEL,
  FILE_PREVIEW_CHANGED_CHANNEL,
  type SetWatchedFilePreviewRequest,
  type FilePreviewChangedEvent,
  type ListProjectDirectoryRequest,
  type ListProjectDirectoryResult,
  type ReopenPresentedToolFileRequest,
  type ProjectFilesChangedEvent,
  type SetWatchedProjectDirectoriesRequest,
} from "../shared/projectFiles";
import {
  SET_SIDEBAR_GLASS_WIDTH_CHANNEL,
  SET_APP_LOCALE_CHANNEL,
  SET_SIDEBAR_VIBRANCY_CHANNEL,
  SET_THEME_SOURCE_CHANNEL,
  CLOSE_TAB_REQUESTED_CHANNEL,
  NEW_TAB_REQUESTED_CHANNEL,
  OPEN_PREFERENCES_SECTION_CHANNEL,
  TAKE_PENDING_PREFERENCES_SECTION_CHANNEL,
  CLOSE_WINDOW_CHANNEL,
  SET_WINDOW_BACKGROUND_CHANNEL,
  SET_WINDOW_LAYOUT_CHANNEL,
  PLAN_WINDOW_RESIZE_CHANNEL,
  COMMIT_WINDOW_RESIZE_CHANNEL,
  WINDOW_RESIZE_STARTED_CHANNEL,
  GET_APP_VERSION_CHANNEL,
  OPEN_EXTERNAL_URL_CHANNEL,
  type PineThemeSource,
  type PineWindowLayout,
  type PineWindowResizeRequest,
  type SetSidebarVibrancyRequest,
  type SetSidebarVibrancyResult,
} from "../shared/window";
import {
  GET_QUICK_COMPOSER_CHANNEL,
  HIDE_QUICK_COMPOSER_CHANNEL,
  PRESENT_QUICK_COMPOSER_HANDOFF_CHANNEL,
  DELIVER_QUICK_COMPOSER_CHANNEL,
  DISMISS_QUICK_COMPOSER_CONTEXT_CHANNEL,
  QUICK_COMPOSER_CONTEXT_CHANNEL,
  QUICK_COMPOSER_HIDDEN_CHANNEL,
  QUICK_COMPOSER_SHOWN_CHANNEL,
  REQUEST_QUICK_COMPOSER_PERMISSION_CHANNEL,
  SET_QUICK_COMPOSER_CHANNEL,
  SET_QUICK_COMPOSER_GLASS_CHANNEL,
  SET_QUICK_COMPOSER_PASS_THROUGH_CHANNEL,
  SUBMIT_QUICK_COMPOSER_CHANNEL,
  TAKE_QUICK_COMPOSER_HANDOFF_CHANNEL,
  REVEAL_QUICK_COMPOSER_SESSION_CHANNEL,
  WATCH_QUICK_COMPOSER_REPLY_CHANNEL,
  type QuickComposerContext,
  type QuickComposerHandoff,
  type QuickComposerPermission,
  type QuickComposerRect,
  type QuickComposerRevealSession,
  type QuickComposerShown,
  type SetQuickComposerRequest,
  type SetQuickComposerResult,
  type SubmitQuickComposerRequest,
} from "../shared/quickComposer";
import {
  CHECK_FOR_UPDATE_CHANNEL,
  DISMISS_UPDATE_NOTES_CHANNEL,
  DOWNLOAD_UPDATE_CHANNEL,
  GET_UPDATE_STATE_CHANNEL,
  INSTALL_UPDATE_CHANNEL,
  SET_AUTOMATIC_UPDATES_CHANNEL,
  UPDATE_EVENT_CHANNEL,
  UPDATE_ONLINE_CHANNEL,
  type PineUpdateEvent,
  type PineUpdateState,
  type UpdateEventListener,
} from "../shared/updates";
import {
  GET_WEB_SERVICE_STATUS_CHANNEL,
  SET_WEB_SERVICE_CHANNEL,
  type SetWebServiceRequest,
  type WebServiceStatus,
} from "../shared/webService";
import {
  GET_USER_PROFILE_CHANNEL,
  SET_USER_PROFILE_CHANNEL,
  type PineUserProfile,
  type SetUserProfileResult,
} from "../shared/userProfile";

export interface PineTransport {
  platform: NodeJS.Platform;
  isQuickComposerHandoff: boolean;
  getPathForFile(file: File): string;
  invoke<T>(channel: string, ...args: unknown[]): Promise<T>;
  send(channel: string, ...args: unknown[]): void;
  on<T>(channel: string, listener: (event: unknown, value: T) => void): void;
  removeListener<T>(
    channel: string,
    listener: (event: unknown, value: T) => void,
  ): void;
}

/** The same typed application API over Electron IPC or HTTP. */
function createAutomationsApi(transport: PineTransport): PineAutomationsApi {
  const listen =
    <T>(channel: string) =>
    (listener: (event: T) => void): (() => void) => {
      const handler = (_event: unknown, value: T) => listener(value);
      transport.on(channel, handler);
      return () => transport.removeListener(channel, handler);
    };
  return {
    list: (request) =>
      transport.invoke(LIST_AUTOMATIONS_CHANNEL, request ?? {}),
    get: (request) => transport.invoke(GET_AUTOMATION_CHANNEL, request),
    check: (request) => transport.invoke(CHECK_AUTOMATION_CHANNEL, request),
    save: (request) => transport.invoke(SAVE_AUTOMATION_CHANNEL, request),
    runs: (request) =>
      transport.invoke(LIST_AUTOMATION_RUNS_CHANNEL, request ?? {}),
    run: (request) => transport.invoke(GET_AUTOMATION_RUN_CHANNEL, request),
    setEnabled: (request) =>
      transport.invoke(SET_AUTOMATION_ENABLED_CHANNEL, request),
    setOrchestrator: (request) =>
      transport.invoke(SET_AUTOMATION_ORCHESTRATOR_CHANNEL, request),
    runNow: (request) => transport.invoke(RUN_AUTOMATION_NOW_CHANNEL, request),
    delete: (request) => transport.invoke(DELETE_AUTOMATION_CHANNEL, request),
    markRunsRead: (request) =>
      transport.invoke(MARK_AUTOMATION_RUNS_READ_CHANNEL, request),
    keepRun: (request) =>
      transport.invoke(KEEP_AUTOMATION_RUN_CHANNEL, request),
    approvals: () => transport.invoke(LIST_AUTOMATION_APPROVALS_CHANNEL),
    respondApproval: (request) =>
      transport.invoke(RESPOND_AUTOMATION_APPROVAL_CHANNEL, request),
    secrets: (request) =>
      transport.invoke(LIST_AUTOMATION_SECRETS_CHANNEL, request),
    setSecret: (request) =>
      transport.invoke(SET_AUTOMATION_SECRET_CHANNEL, request),
    deleteSecret: (request) =>
      transport.invoke(DELETE_AUTOMATION_SECRET_CHANNEL, request),
    onChanged: listen<AutomationsChangedEvent>(AUTOMATIONS_CHANGED_CHANNEL),
    onReveal: listen<AutomationRevealEvent>(AUTOMATIONS_REVEAL_CHANNEL),
  };
}

export function createPineApi(transport: PineTransport): PineDesktopApi {
  return {
    checkForUpdate: (): Promise<void> =>
      transport.invoke(CHECK_FOR_UPDATE_CHANNEL),
    readProjectFilePreview: (request) =>
      transport.invoke(READ_PROJECT_FILE_PREVIEW_CHANNEL, request),
    readPresentedFilePreview: (request) =>
      transport.invoke(READ_PRESENTED_FILE_PREVIEW_CHANNEL, request),
    reopenPresentedToolFile: (request: ReopenPresentedToolFileRequest) =>
      transport.invoke(REOPEN_PRESENTED_TOOL_FILE_CHANNEL, request),
    artifactVersions: (request) =>
      transport.invoke(ARTIFACT_VERSIONS_CHANNEL, request),
    openArtifactVersion: (request) =>
      transport.invoke(OPEN_ARTIFACT_VERSION_CHANNEL, request),
    diffArtifactVersion: (request) =>
      transport.invoke(DIFF_ARTIFACT_VERSION_CHANNEL, request),
    restoreArtifactVersion: (request) =>
      transport.invoke(RESTORE_ARTIFACT_VERSION_CHANNEL, request),
    saveArtifactVersion: (request) =>
      transport.invoke(SAVE_ARTIFACT_VERSION_CHANNEL, request),
    saveExportedFile: (request) =>
      transport.invoke(SAVE_EXPORTED_FILE_CHANNEL, request),
    closeWindow: () => transport.invoke(CLOSE_WINDOW_CHANNEL),
    setWindowBackground: (color: string) =>
      transport.invoke(SET_WINDOW_BACKGROUND_CHANNEL, color),
    setWindowLayout: (layout: PineWindowLayout) =>
      transport.invoke(SET_WINDOW_LAYOUT_CHANNEL, layout),
    planWindowResize: (request: PineWindowResizeRequest) =>
      transport.invoke(PLAN_WINDOW_RESIZE_CHANNEL, request),
    commitWindowResize: () => transport.invoke(COMMIT_WINDOW_RESIZE_CHANNEL),
    onWindowResizeStarted: (listener: (startedAt: number) => void) => {
      const handler = (_event: unknown, startedAt: number) =>
        listener(startedAt);
      transport.on(WINDOW_RESIZE_STARTED_CHANNEL, handler);
      return () =>
        transport.removeListener(WINDOW_RESIZE_STARTED_CHANNEL, handler);
    },
    getAppVersion: (): Promise<string> =>
      transport.invoke(GET_APP_VERSION_CHANNEL),
    getExchangeRates: () => transport.invoke(GET_EXCHANGE_RATES_CHANNEL),
    getUsageReport: (request) =>
      transport.invoke(GET_USAGE_REPORT_CHANNEL, request),
    downloadUpdate: (): Promise<void> =>
      transport.invoke(DOWNLOAD_UPDATE_CHANNEL),
    installUpdate: (): Promise<void> =>
      transport.invoke(INSTALL_UPDATE_CHANNEL),
    openExternalUrl: (url: string): Promise<void> =>
      transport.invoke(OPEN_EXTERNAL_URL_CHANNEL, url),
    onCloseTabRequested: (listener) => {
      const handler = () => listener();
      transport.on(CLOSE_TAB_REQUESTED_CHANNEL, handler);
      return () =>
        transport.removeListener(CLOSE_TAB_REQUESTED_CHANNEL, handler);
    },
    onNewTabRequested: (listener) => {
      const handler = () => listener();
      transport.on(NEW_TAB_REQUESTED_CHANNEL, handler);
      return () => transport.removeListener(NEW_TAB_REQUESTED_CHANNEL, handler);
    },
    onOpenPreferencesSection: (listener) => {
      const handler = (_event: unknown, section: string) => listener(section);
      transport.on(OPEN_PREFERENCES_SECTION_CHANNEL, handler);
      return () =>
        transport.removeListener(OPEN_PREFERENCES_SECTION_CHANNEL, handler);
    },
    takePendingPreferencesSection: (): Promise<string | null> =>
      transport.invoke(TAKE_PENDING_PREFERENCES_SECTION_CHANNEL),
    getUpdateState: (): Promise<PineUpdateState> =>
      transport.invoke(GET_UPDATE_STATE_CHANNEL),
    setAutomaticUpdates: (automatic: boolean): Promise<void> =>
      transport.invoke(SET_AUTOMATIC_UPDATES_CHANNEL, automatic),
    checkForUpdateOnline: (): Promise<void> =>
      transport.invoke(UPDATE_ONLINE_CHANNEL),
    dismissUpdateNotes: (): Promise<void> =>
      transport.invoke(DISMISS_UPDATE_NOTES_CHANNEL),
    onUpdateEvent: (listener: UpdateEventListener) => {
      const handler = (_event: unknown, event: PineUpdateEvent) =>
        listener(event);
      transport.on(UPDATE_EVENT_CHANNEL, handler);
      return () => transport.removeListener(UPDATE_EVENT_CHANNEL, handler);
    },
    platform: transport.platform,
    setThemeSource: (source: PineThemeSource): Promise<void> =>
      transport.invoke(SET_THEME_SOURCE_CHANNEL, source),
    setAppLocale: (locale: string): void =>
      transport.send(SET_APP_LOCALE_CHANNEL, locale),
    setSidebarVibrancy: (
      request: SetSidebarVibrancyRequest,
    ): Promise<SetSidebarVibrancyResult> =>
      transport.invoke(SET_SIDEBAR_VIBRANCY_CHANNEL, request),
    setSidebarGlassWidth: (width: number): void =>
      transport.send(SET_SIDEBAR_GLASS_WIDTH_CHANNEL, width),
    abortSession: (
      request: SessionControlRequest,
    ): Promise<AbortSessionResult> =>
      transport.invoke(ABORT_SESSION_CHANNEL, request),
    listBackgroundTasks: (
      request: SessionControlRequest,
    ): Promise<ListBackgroundTasksResult> =>
      transport.invoke(LIST_BACKGROUND_TASKS_CHANNEL, request),
    stopBackgroundTask: (
      request: BackgroundTaskRequest,
    ): Promise<BackgroundTaskResult> =>
      transport.invoke(STOP_BACKGROUND_TASK_CHANNEL, request),
    readBackgroundTaskOutput: (
      request: BackgroundTaskRequest,
    ): Promise<ReadBackgroundTaskOutputResult> =>
      transport.invoke(READ_BACKGROUND_TASK_OUTPUT_CHANNEL, request),
    attachSession: (
      request: AttachSessionRequest,
    ): Promise<AttachSessionResult> =>
      transport.invoke(ATTACH_SESSION_CHANNEL, request),
    compactSession: (
      request: CompactSessionRequest,
    ): Promise<CompactSessionResult> =>
      transport.invoke(COMPACT_SESSION_CHANNEL, request),
    dequeueSteering: (
      request: DequeueSteeringRequest,
    ): Promise<DequeueSteeringResult> =>
      transport.invoke(DEQUEUE_STEERING_CHANNEL, request),
    sendSteeringNow: (
      request: SendSteeringNowRequest,
    ): Promise<SendSteeringNowResult> =>
      transport.invoke(SEND_STEERING_NOW_CHANNEL, request),
    closeProject: (request: ProjectIdRequest): Promise<void> =>
      transport.invoke(CLOSE_PROJECT_CHANNEL, request),
    getProjectStorage: (): Promise<ProjectStorageResult> =>
      transport.invoke(PROJECT_STORAGE_CHANNEL),
    clearProjectStorage: (
      request: ClearProjectStorageRequest,
    ): Promise<ProjectStorageUsage> =>
      transport.invoke(CLEAR_PROJECT_STORAGE_CHANNEL, request),
    createProject: (request: CreateProjectRequest): Promise<ProjectResult> =>
      transport.invoke(CREATE_PROJECT_CHANNEL, request),
    deleteProject: (request: ProjectIdRequest): Promise<DeleteProjectResult> =>
      transport.invoke(DELETE_PROJECT_CHANNEL, request),
    deleteSession: (
      request: DeleteSessionRequest,
    ): Promise<DeleteSessionResult> =>
      transport.invoke(DELETE_SESSION_CHANNEL, request),
    exportSession: (
      request: ExportSessionRequest,
    ): Promise<ExportSessionResult> =>
      transport.invoke(EXPORT_SESSION_CHANNEL, request),
    listProjectDirectory: (
      request: ListProjectDirectoryRequest,
    ): Promise<ListProjectDirectoryResult> =>
      transport.invoke(LIST_PROJECT_DIRECTORY_CHANNEL, request),
    setWatchedProjectDirectories: (
      request: SetWatchedProjectDirectoriesRequest,
    ): Promise<void> =>
      transport.invoke(SET_WATCHED_PROJECT_DIRECTORIES_CHANNEL, request),
    onProjectFilesChanged: (
      listener: (event: ProjectFilesChangedEvent) => void,
    ): (() => void) => {
      const handler = (_: unknown, event: ProjectFilesChangedEvent) =>
        listener(event);
      transport.on(PROJECT_FILES_CHANGED_CHANNEL, handler);
      return () =>
        transport.removeListener(PROJECT_FILES_CHANGED_CHANNEL, handler);
    },
    operateProjectFile: (request) =>
      transport.invoke(PROJECT_FILE_OPERATION_CHANNEL, request),
    operatePresentedFile: (request) =>
      transport.invoke(PRESENTED_FILE_OPERATION_CHANNEL, request),
    setWatchedFilePreview: (
      request: SetWatchedFilePreviewRequest,
    ): Promise<void> =>
      transport.invoke(SET_WATCHED_FILE_PREVIEW_CHANNEL, request),
    onFilePreviewChanged: (
      listener: (event: FilePreviewChangedEvent) => void,
    ): (() => void) => {
      const handler = (_: unknown, event: FilePreviewChangedEvent) =>
        listener(event);
      transport.on(FILE_PREVIEW_CHANGED_CHANNEL, handler);
      return () =>
        transport.removeListener(FILE_PREVIEW_CHANGED_CHANNEL, handler);
    },
    startProjectFileDrag: (request) =>
      transport.send(START_PROJECT_FILE_DRAG_CHANNEL, request),
    startPresentedFileDrag: (request) =>
      transport.send(START_PRESENTED_FILE_DRAG_CHANNEL, request),
    inspectProjectAttachments: (entries) =>
      transport.invoke(PROJECT_FILE_ATTACHMENTS_CHANNEL, entries),
    listProjects: (): Promise<ListProjectsResult> =>
      transport.invoke(LIST_PROJECTS_CHANNEL),
    listSkills: (request) => transport.invoke(LIST_SKILLS_CHANNEL, request),
    automations: createAutomationsApi(transport),
    listMcpServers: (request) =>
      transport.invoke(LIST_MCP_SERVERS_CHANNEL, request),
    saveMcpServer: (request) =>
      transport.invoke(SAVE_MCP_SERVER_CHANNEL, request),
    removeMcpServer: (request) =>
      transport.invoke(REMOVE_MCP_SERVER_CHANNEL, request),
    readSkill: (request) => transport.invoke(READ_SKILL_CHANNEL, request),
    createSkill: (request) => transport.invoke(CREATE_SKILL_CHANNEL, request),
    editSkill: (request) => transport.invoke(EDIT_SKILL_CHANNEL, request),
    removeSkill: (request) => transport.invoke(REMOVE_SKILL_CHANNEL, request),
    setGlobalSkillEnabled: (request) =>
      transport.invoke(SET_GLOBAL_SKILL_ENABLED_CHANNEL, request),
    listMemories: (request) => transport.invoke(LIST_MEMORIES_CHANNEL, request),
    readMemory: (request) => transport.invoke(READ_MEMORY_CHANNEL, request),
    saveMemory: (request) => transport.invoke(SAVE_MEMORY_CHANNEL, request),
    removeMemory: (request) => transport.invoke(REMOVE_MEMORY_CHANNEL, request),
    getMemoryEnabled: (): Promise<boolean> =>
      transport.invoke(GET_MEMORY_ENABLED_CHANNEL),
    setMemoryEnabled: (request) =>
      transport.invoke(SET_MEMORY_ENABLED_CHANNEL, request),
    getModelCatalog: (): Promise<PineModelCatalog> =>
      transport.invoke(GET_MODEL_CATALOG_CHANNEL),
    refreshModelCatalog: (): Promise<PineModelCatalog> =>
      transport.invoke(REFRESH_MODEL_CATALOG_CHANNEL),
    prepareOctavo: (): Promise<{ prepared: boolean }> =>
      transport.invoke(PREPARE_OCTAVO_CHANNEL),
    discoverOctavoModels: (): Promise<DiscoverOctavoModelsResult> =>
      transport.invoke(DISCOVER_OCTAVO_MODELS_CHANNEL),
    aldineAccount: {
      status: () => transport.invoke(GET_ALDINE_ACCOUNT_CHANNEL),
      usage: () => transport.invoke(GET_ALDINE_ACCOUNT_USAGE_CHANNEL),
      usageHistory: (request) =>
        transport.invoke(GET_ALDINE_ACCOUNT_USAGE_HISTORY_CHANNEL, request),
      signIn: (request) =>
        transport.invoke(SIGN_IN_ALDINE_ACCOUNT_CHANNEL, request),
      cancelSignIn: () =>
        transport.invoke(CANCEL_ALDINE_ACCOUNT_SIGN_IN_CHANNEL),
      signOut: () => transport.invoke(SIGN_OUT_ALDINE_ACCOUNT_CHANNEL),
      openPage: (page) =>
        transport.invoke(OPEN_ALDINE_ACCOUNT_PAGE_CHANNEL, page),
      content: (request) =>
        transport.invoke(GET_OCTAVO_CONTENT_CHANNEL, request),
      checkout: (plan) =>
        transport.invoke(CHECKOUT_ALDINE_ACCOUNT_PLAN_CHANNEL, plan),
      previewPlan: (plan) =>
        transport.invoke(PREVIEW_ALDINE_ACCOUNT_PLAN_CHANNEL, plan),
      changePlan: (plan) =>
        transport.invoke(CHANGE_ALDINE_ACCOUNT_PLAN_CHANNEL, plan),
      planDiscounts: () =>
        transport.invoke(GET_ALDINE_ACCOUNT_PLAN_DISCOUNTS_CHANNEL),
      creditPacks: () =>
        transport.invoke(GET_ALDINE_ACCOUNT_CREDIT_PACKS_CHANNEL),
      buyCredits: (credits) =>
        transport.invoke(BUY_ALDINE_ACCOUNT_CREDITS_CHANNEL, credits),
      referrals: () => transport.invoke(GET_ALDINE_ACCOUNT_REFERRALS_CHANNEL),
      createReferralLink: () =>
        transport.invoke(CREATE_ALDINE_ACCOUNT_REFERRAL_LINK_CHANNEL),
      onChanged: (listener) => {
        const handler = (_event: unknown, status: AldineAccountStatus) =>
          listener(status);
        transport.on(ALDINE_ACCOUNT_CHANGED_CHANNEL, handler);
        return () =>
          transport.removeListener(ALDINE_ACCOUNT_CHANGED_CHANNEL, handler);
      },
    },
    accountFlags: {
      get: () => transport.invoke(GET_ACCOUNT_FLAGS_CHANNEL),
      onChanged: (listener) => {
        const handler = (_event: unknown, flags: AccountFlagValues) =>
          listener(flags);
        transport.on(ACCOUNT_FLAGS_CHANGED_CHANNEL, handler);
        return () =>
          transport.removeListener(ACCOUNT_FLAGS_CHANGED_CHANNEL, handler);
      },
    },
    agentDefaults: {
      offers: () => transport.invoke(GET_AGENT_DEFAULT_OFFERS_CHANNEL),
      followed: () => transport.invoke(GET_FOLLOWED_AGENT_DEFAULTS_CHANNEL),
      answer: (answer) =>
        transport.invoke(ANSWER_AGENT_DEFAULTS_CHANNEL, answer),
    },
    deviceLinks: {
      requests: () => transport.invoke(GET_DEVICE_LINK_REQUESTS_CHANNEL),
      answer: (answer) =>
        transport.invoke(ANSWER_DEVICE_LINK_REQUEST_CHANNEL, answer),
      onRequestsChanged: (listener) => {
        const handler = (_event: unknown, requests: DeviceLinkRequest[]) =>
          listener(requests);
        transport.on(DEVICE_LINK_REQUESTS_CHANGED_CHANNEL, handler);
        return () =>
          transport.removeListener(
            DEVICE_LINK_REQUESTS_CHANGED_CHANNEL,
            handler,
          );
      },
      devices: () => transport.invoke(GET_ACCOUNT_DEVICES_CHANNEL),
      remove: (id) => transport.invoke(REMOVE_ACCOUNT_DEVICE_CHANNEL, id),
      open: (request) => transport.invoke(OPEN_ACCOUNT_DEVICE_CHANNEL, request),
    },
    deviceConversations: {
      list: () => transport.invoke(GET_DEVICE_CONVERSATIONS_CHANNEL),
      onChanged: (listener) => {
        const handler = (_event: unknown, devices: DeviceConversations[]) =>
          listener(devices);
        transport.on(DEVICE_CONVERSATIONS_CHANGED_CHANNEL, handler);
        return () =>
          transport.removeListener(
            DEVICE_CONVERSATIONS_CHANGED_CHANNEL,
            handler,
          );
      },
      hold: (request) => transport.invoke(HOLD_DEVICE_CHANNEL, request),
      release: (holder) => transport.invoke(RELEASE_DEVICE_CHANNEL, holder),
      retry: (deviceId) => transport.invoke(RETRY_DEVICE_CHANNEL, deviceId),
      use: (deviceId) => transport.invoke(USE_DEVICE_CHANNEL, deviceId),
      unlockCloud: () => transport.invoke(UNLOCK_CLOUD_CHANNEL),
      sendFiles: (request) =>
        transport.invoke(SEND_FILES_TO_DEVICE_CHANNEL, request),
    },
    accountSync: {
      status: () => transport.invoke(GET_ACCOUNT_SYNC_CHANNEL),
      refresh: () => transport.invoke(REFRESH_ACCOUNT_SYNC_CHANNEL),
      onChanged: (listener) => {
        const handler = (_event: unknown, status: AccountSyncStatus) =>
          listener(status);
        transport.on(ACCOUNT_SYNC_CHANGED_CHANNEL, handler);
        return () =>
          transport.removeListener(ACCOUNT_SYNC_CHANGED_CHANNEL, handler);
      },
      onSettingsApplied: (listener) => {
        const handler = (_event: unknown, ids: string[]) => listener(ids);
        transport.on(SYNCED_SETTINGS_APPLIED_CHANNEL, handler);
        return () =>
          transport.removeListener(SYNCED_SETTINGS_APPLIED_CHANNEL, handler);
      },
      setSettings: (request) =>
        transport.invoke(SET_SETTINGS_SYNC_CHANNEL, request),
      cloudWorkspaces: () => transport.invoke(LIST_CLOUD_WORKSPACES_CHANNEL),
      preview: (projectId) =>
        transport.invoke(PREVIEW_WORKSPACE_SYNC_CHANNEL, projectId),
      start: (request) =>
        transport.invoke(START_WORKSPACE_SYNC_CHANNEL, request),
      stop: (request) => transport.invoke(STOP_WORKSPACE_SYNC_CHANNEL, request),
      addWorkspace: (request) =>
        transport.invoke(ADD_CLOUD_WORKSPACE_CHANNEL, request),
      deleteWorkspace: (workspaceId) =>
        transport.invoke(DELETE_CLOUD_WORKSPACE_CHANNEL, workspaceId),
      files: (projectId) =>
        transport.invoke(GET_WORKSPACE_SYNC_FILES_CHANNEL, projectId),
      choose: (request) =>
        transport.invoke(CHOOSE_WORKSPACE_SYNC_CHANNEL, request),
      resolve: (request) =>
        transport.invoke(RESOLVE_SYNC_CONFLICT_CHANNEL, request),
      mergeWithAgent: (request) =>
        transport.invoke(MERGE_SYNC_CONFLICT_CHANNEL, request),
      confirmDeletions: (request) =>
        transport.invoke(CONFIRM_SYNC_DELETIONS_CHANNEL, request),
      privacy: () => transport.invoke(GET_SYNC_PRIVACY_CHANNEL),
      newRecoveryCode: () => transport.invoke(NEW_RECOVERY_CODE_CHANNEL),
      removeDevice: (request) =>
        transport.invoke(REMOVE_SYNC_DEVICE_CHANNEL, request),
      trustKey: (reason) => transport.invoke(TRUST_SYNC_KEY_CHANNEL, reason),
      makePrivate: (typed) =>
        transport.invoke(MAKE_SYNC_PRIVATE_CHANNEL, typed),
      unlock: (recoveryCode) =>
        transport.invoke(UNLOCK_SYNC_CHANNEL, recoveryCode),
      requestUnlock: () => transport.invoke(REQUEST_SYNC_UNLOCK_CHANNEL),
      answerUnlock: (request) =>
        transport.invoke(ANSWER_SYNC_UNLOCK_CHANNEL, request),
      openPasskeyPage: (purpose) =>
        transport.invoke(OPEN_SYNC_PASSKEY_CHANNEL, purpose),
      removeLock: (id) => transport.invoke(REMOVE_SYNC_LOCK_CHANNEL, id),
    },
    lookupModelMetadata: (
      request: LookupModelMetadataRequest,
    ): Promise<PineModelMetadata> =>
      transport.invoke(LOOKUP_MODEL_METADATA_CHANNEL, request),
    addCustomModel: (
      request: AddCustomModelRequest,
    ): Promise<PineModelCatalog> =>
      transport.invoke(ADD_CUSTOM_MODEL_CHANNEL, request),
    updateCustomModel: (
      request: UpdateCustomModelRequest,
    ): Promise<PineModelCatalog> =>
      transport.invoke(UPDATE_CUSTOM_MODEL_CHANNEL, request),
    deleteCustomModel: (
      request: DeleteCustomModelRequest,
    ): Promise<PineModelCatalog> =>
      transport.invoke(DELETE_CUSTOM_MODEL_CHANNEL, request),
    updateCustomProvider: (
      request: UpdateCustomProviderRequest,
    ): Promise<PineModelCatalog> =>
      transport.invoke(UPDATE_CUSTOM_PROVIDER_CHANNEL, request),
    deleteCustomProvider: (
      request: DeleteCustomProviderRequest,
    ): Promise<PineModelCatalog> =>
      transport.invoke(DELETE_CUSTOM_PROVIDER_CHANNEL, request),
    sessionMoves: createSessionMovesApi(transport),
    getAssistant: (): Promise<AssistantState> =>
      transport.invoke(GET_ASSISTANT_CHANNEL),
    getAutoApprovalSettings: (): Promise<PineAutoApprovalSettings> =>
      transport.invoke(GET_AUTO_APPROVAL_SETTINGS_CHANNEL),
    setAutoApprovalSettings: (
      settings: PineAutoApprovalSettings,
    ): Promise<PineAutoApprovalSettings> =>
      transport.invoke(SET_AUTO_APPROVAL_SETTINGS_CHANNEL, settings),
    getContextCompactionStrategy: (): Promise<PineContextCompactionStrategy> =>
      transport.invoke(GET_CONTEXT_COMPACTION_STRATEGY_CHANNEL),
    getContextCompactionRoute: (): Promise<PineContextCompactionRoute> =>
      transport.invoke(GET_CONTEXT_COMPACTION_ROUTE_CHANNEL),
    getDiagnosticLogging: (): Promise<boolean> =>
      transport.invoke(GET_DIAGNOSTIC_LOGGING_CHANNEL),
    setDiagnosticLogging: (
      request: SetDiagnosticLoggingRequest,
    ): Promise<SetDiagnosticLoggingResult> =>
      transport.invoke(SET_DIAGNOSTIC_LOGGING_CHANNEL, request),
    getApproximateLocation: (): Promise<boolean> =>
      transport.invoke(GET_APPROXIMATE_LOCATION_CHANNEL),
    setApproximateLocation: (
      request: SetApproximateLocationRequest,
    ): Promise<SetApproximateLocationResult> =>
      transport.invoke(SET_APPROXIMATE_LOCATION_CHANNEL, request),
    getToolGroups: (): Promise<PineToolGroups> =>
      transport.invoke(GET_TOOL_GROUPS_CHANNEL),
    setToolGroupEnabled: (
      request: SetToolGroupEnabledRequest,
    ): Promise<PineToolGroups> =>
      transport.invoke(SET_TOOL_GROUP_ENABLED_CHANNEL, request),
    getNetworkProxy: (): Promise<PineNetworkProxySettings> =>
      transport.invoke(GET_NETWORK_PROXY_CHANNEL),
    setNetworkProxy: (
      request: PineNetworkProxySettings,
    ): Promise<PineNetworkProxySettings> =>
      transport.invoke(SET_NETWORK_PROXY_CHANNEL, request),
    getConnectionReports: (): Promise<boolean> =>
      transport.invoke(GET_CONNECTION_REPORTS_CHANNEL),
    setConnectionReports: (
      request: SetConnectionReportsRequest,
    ): Promise<SetConnectionReportsResult> =>
      transport.invoke(SET_CONNECTION_REPORTS_CHANNEL, request),
    getAttentionNotifications: (): Promise<boolean> =>
      transport.invoke(GET_ATTENTION_NOTIFICATIONS_CHANNEL),
    setAttentionNotifications: (
      request: SetAttentionNotificationsRequest,
    ): Promise<SetAttentionNotificationsResult> =>
      transport.invoke(SET_ATTENTION_NOTIFICATIONS_CHANNEL, request),
    getCompletionSignal: (): Promise<PineCompletionSignalMode> =>
      transport.invoke(GET_COMPLETION_SIGNAL_CHANNEL),
    setCompletionSignal: (
      request: SetCompletionSignalRequest,
    ): Promise<SetCompletionSignalResult> =>
      transport.invoke(SET_COMPLETION_SIGNAL_CHANNEL, request),
    onCompletionSound: (listener: () => void) => {
      const handler = () => listener();
      transport.on(COMPLETION_SOUND_EVENT_CHANNEL, handler);
      return () =>
        transport.removeListener(COMPLETION_SOUND_EVENT_CHANNEL, handler);
    },
    getQuickComposer: (): Promise<boolean> =>
      transport.invoke(GET_QUICK_COMPOSER_CHANNEL),
    setQuickComposer: (
      request: SetQuickComposerRequest,
    ): Promise<SetQuickComposerResult> =>
      transport.invoke(SET_QUICK_COMPOSER_CHANNEL, request),
    hideQuickComposer: (): Promise<void> =>
      transport.invoke(HIDE_QUICK_COMPOSER_CHANNEL),
    setQuickComposerPassThrough: (passThrough: boolean): Promise<void> =>
      transport.invoke(SET_QUICK_COMPOSER_PASS_THROUGH_CHANNEL, passThrough),
    setQuickComposerGlass: (rect: QuickComposerRect): Promise<boolean> =>
      transport.invoke(SET_QUICK_COMPOSER_GLASS_CHANNEL, rect),
    submitQuickComposer: (
      request: SubmitQuickComposerRequest,
    ): Promise<number | null | undefined> =>
      transport.invoke(SUBMIT_QUICK_COMPOSER_CHANNEL, request),
    onQuickComposerContext: (
      listener: (context: QuickComposerContext) => void,
    ) => {
      const handler = (_event: unknown, context: QuickComposerContext) =>
        listener(context);
      transport.on(QUICK_COMPOSER_CONTEXT_CHANNEL, handler);
      return () =>
        transport.removeListener(QUICK_COMPOSER_CONTEXT_CHANNEL, handler);
    },
    dismissQuickComposerContext: (): Promise<void> =>
      transport.invoke(DISMISS_QUICK_COMPOSER_CONTEXT_CHANNEL),
    requestQuickComposerPermission: (permission: QuickComposerPermission) =>
      transport.invoke(REQUEST_QUICK_COMPOSER_PERMISSION_CHANNEL, permission),
    onQuickComposerHidden: (listener: () => void) => {
      const handler = () => listener();
      transport.on(QUICK_COMPOSER_HIDDEN_CHANNEL, handler);
      return () =>
        transport.removeListener(QUICK_COMPOSER_HIDDEN_CHANNEL, handler);
    },
    onQuickComposerShown: (listener: (shown: QuickComposerShown) => void) => {
      const handler = (_event: unknown, shown: QuickComposerShown) =>
        listener(shown);
      transport.on(QUICK_COMPOSER_SHOWN_CHANNEL, handler);
      return () =>
        transport.removeListener(QUICK_COMPOSER_SHOWN_CHANNEL, handler);
    },
    isQuickComposerHandoff: transport.isQuickComposerHandoff,
    takeQuickComposerHandoff: (): Promise<QuickComposerHandoff | null> =>
      transport.invoke(TAKE_QUICK_COMPOSER_HANDOFF_CHANNEL),
    presentQuickComposerHandoff: (
      composerRect: QuickComposerRect,
    ): Promise<void> =>
      transport.invoke(PRESENT_QUICK_COMPOSER_HANDOFF_CHANNEL, composerRect),
    onQuickComposerDelivered: (
      listener: (handoff: QuickComposerHandoff) => void,
    ) => {
      const handler = (_event: unknown, handoff: QuickComposerHandoff) =>
        listener(handoff);
      transport.on(DELIVER_QUICK_COMPOSER_CHANNEL, handler);
      return () =>
        transport.removeListener(DELIVER_QUICK_COMPOSER_CHANNEL, handler);
    },
    watchQuickComposerReply: (sessionId: string): Promise<void> =>
      transport.invoke(WATCH_QUICK_COMPOSER_REPLY_CHANNEL, sessionId),
    onQuickComposerRevealSession: (
      listener: (reveal: QuickComposerRevealSession) => void,
    ) => {
      const handler = (_event: unknown, reveal: QuickComposerRevealSession) =>
        listener(reveal);
      transport.on(REVEAL_QUICK_COMPOSER_SESSION_CHANNEL, handler);
      return () =>
        transport.removeListener(
          REVEAL_QUICK_COMPOSER_SESSION_CHANNEL,
          handler,
        );
    },
    getUserProfile: (): Promise<PineUserProfile> =>
      transport.invoke(GET_USER_PROFILE_CHANNEL),
    getWebServiceStatus: (): Promise<WebServiceStatus> =>
      transport.invoke(GET_WEB_SERVICE_STATUS_CHANNEL),
    getPathForFile: (file: File): string => transport.getPathForFile(file),
    inspectAttachments: (
      request: InspectAttachmentsRequest,
    ): Promise<PickAttachmentsResult> =>
      transport.invoke(INSPECT_ATTACHMENTS_CHANNEL, request),
    openAttachment: (
      request: OpenAttachmentRequest,
    ): Promise<OpenAttachmentResult> =>
      transport.invoke(OPEN_ATTACHMENT_CHANNEL, request),
    savePastedAttachment: (
      request: SavePastedAttachmentRequest,
    ): Promise<SavePastedAttachmentResult> =>
      transport.invoke(SAVE_PASTED_ATTACHMENT_CHANNEL, request),
    loginProvider: (
      request: LoginProviderRequest,
    ): Promise<ProviderLoginResult> =>
      transport.invoke(LOGIN_PROVIDER_CHANNEL, request),
    respondToProviderAuth: (
      request: ProviderAuthResponseRequest,
    ): Promise<{ accepted: boolean }> =>
      transport.invoke(RESPOND_PROVIDER_AUTH_CHANNEL, request),
    cancelProviderAuth: (request: {
      loginId: string;
    }): Promise<{ cancelled: boolean }> =>
      transport.invoke(CANCEL_PROVIDER_AUTH_CHANNEL, request),
    logoutProvider: (
      request: LogoutProviderRequest,
    ): Promise<{ disposed: boolean }> =>
      transport.invoke(LOGOUT_PROVIDER_CHANNEL, request),
    selectModel: (
      request: SelectModelRequest,
    ): Promise<{ disposed: boolean }> =>
      transport.invoke(SELECT_MODEL_CHANNEL, request),
    selectDefaultModel: (
      request: SelectDefaultModelRequest,
    ): Promise<{ updated: boolean }> =>
      transport.invoke(SELECT_DEFAULT_MODEL_CHANNEL, request),
    selectUtilityModel: (
      request: SelectUtilityModelRequest,
    ): Promise<{ updated: boolean }> =>
      transport.invoke(SELECT_UTILITY_MODEL_CHANNEL, request),
    selectApprovalModel: (
      request: SelectApprovalModelRequest,
    ): Promise<{ updated: boolean }> =>
      transport.invoke(SELECT_APPROVAL_MODEL_CHANNEL, request),
    selectPromptRewriteModel: (
      request: SelectPromptRewriteModelRequest,
    ): Promise<{ updated: boolean }> =>
      transport.invoke(SELECT_PROMPT_REWRITE_MODEL_CHANNEL, request),
    getModelPicks: (): Promise<PineModelPicks> =>
      transport.invoke(GET_MODEL_PICKS_CHANNEL),
    restoreModelPicks: (picks: PineModelPicks): Promise<{ updated: boolean }> =>
      transport.invoke(RESTORE_MODEL_PICKS_CHANNEL, picks),
    selectLiveTranslationModel: (
      request: SelectLiveTranslationModelRequest,
    ): Promise<{ updated: boolean }> =>
      transport.invoke(SELECT_LIVE_TRANSLATION_MODEL_CHANNEL, request),
    rewritePrompt: (
      request: RewritePromptRequest,
    ): Promise<RewritePromptResult> =>
      transport.invoke(REWRITE_PROMPT_CHANNEL, request),
    suggestReply: (request: SuggestReplyRequest): Promise<SuggestReplyResult> =>
      transport.invoke(SUGGEST_REPLY_CHANNEL, request),
    cancelReplySuggestion: (
      request: CancelReplySuggestionRequest,
    ): Promise<{ cancelled: boolean }> =>
      transport.invoke(CANCEL_REPLY_SUGGESTION_CHANNEL, request),
    selectImageModel: (
      request: SelectImageModelRequest,
    ): Promise<{ updated: boolean }> =>
      transport.invoke(SELECT_IMAGE_MODEL_CHANNEL, request),
    selectVideoModel: (
      request: SelectVideoModelRequest,
    ): Promise<{ updated: boolean }> =>
      transport.invoke(SELECT_VIDEO_MODEL_CHANNEL, request),
    openProviderAuthUrl: (url: string): Promise<void> =>
      transport.invoke(OPEN_PROVIDER_AUTH_URL_CHANNEL, url),
    setWebService: (request: SetWebServiceRequest): Promise<WebServiceStatus> =>
      transport.invoke(SET_WEB_SERVICE_CHANNEL, request),
    setContextCompactionStrategy: (
      request: SetContextCompactionStrategyRequest,
    ): Promise<SetContextCompactionStrategyResult> =>
      transport.invoke(SET_CONTEXT_COMPACTION_STRATEGY_CHANNEL, request),
    setContextCompactionRoute: (
      request: SetContextCompactionRouteRequest,
    ): Promise<SetContextCompactionRouteResult> =>
      transport.invoke(SET_CONTEXT_COMPACTION_ROUTE_CHANNEL, request),
    setUserProfile: (profile: PineUserProfile): Promise<SetUserProfileResult> =>
      transport.invoke(SET_USER_PROFILE_CHANNEL, profile),
    onProviderAuthEvent: (
      listener: ProviderAuthEventListener,
    ): (() => void) => {
      const handler = (_event: unknown, event: PineProviderAuthEvent) =>
        listener(event);
      transport.on(PROVIDER_AUTH_EVENT_CHANNEL, handler);
      return () =>
        transport.removeListener(PROVIDER_AUTH_EVENT_CHANNEL, handler);
    },
    loadSessionMessages: (
      request: LoadSessionMessagesRequest,
    ): Promise<LoadSessionMessagesResult> =>
      transport.invoke(LOAD_SESSION_MESSAGES_CHANNEL, request),
    openProject: (request: ProjectIdRequest): Promise<ProjectResult> =>
      transport.invoke(OPEN_PROJECT_CHANNEL, request),
    pickAttachments: (): Promise<PickAttachmentsResult> =>
      transport.invoke(PICK_ATTACHMENTS_CHANNEL),
    pickAttachmentFolders: (): Promise<PickAttachmentsResult> =>
      transport.invoke(PICK_ATTACHMENT_FOLDERS_CHANNEL),
    pickProjectFolders: (
      request: PickProjectFoldersRequest,
    ): Promise<PickProjectFoldersResult> =>
      transport.invoke(PICK_PROJECT_FOLDERS_CHANNEL, request),
    promptSession: (
      request: PromptSessionRequest,
    ): Promise<PromptSessionResult> =>
      transport.invoke(PROMPT_SESSION_CHANNEL, request),
    retrySession: (
      request: RetrySessionRequest,
    ): Promise<PromptSessionResult> =>
      transport.invoke(RETRY_SESSION_CHANNEL, request),
    resumeSession: (
      request: ResumeSessionRequest,
    ): Promise<ResumeSessionResult> =>
      transport.invoke(RESUME_SESSION_CHANNEL, request),
    readSession: (sessionId: string): Promise<void> =>
      transport.invoke(READ_SESSION_CHANNEL, { sessionId }),
    renameSession: (
      request: RenameSessionRequest,
    ): Promise<RenameSessionResult> =>
      transport.invoke(RENAME_SESSION_CHANNEL, request),
    forkSession: (request: ForkSessionRequest): Promise<ForkSessionResult> =>
      transport.invoke(FORK_SESSION_CHANNEL, request),
    replyTitleSuggestion: (
      request: ReplyTitleSuggestionRequest,
    ): Promise<ReplyTitleSuggestionResult> =>
      transport.invoke(REPLY_TITLE_SUGGESTION_CHANNEL, request),
    setReplySuggestion: (
      request: SetReplySuggestionRequest,
    ): Promise<SetReplySuggestionResult> =>
      transport.invoke(SET_REPLY_SUGGESTION_CHANNEL, request),
    deleteSessionTurn: (
      request: DeleteSessionTurnRequest,
    ): Promise<DeleteSessionTurnResult> =>
      transport.invoke(DELETE_SESSION_TURN_CHANNEL, request),
    searchSessions: (
      request: SearchSessionsRequest,
    ): Promise<SearchSessionsResult> =>
      transport.invoke(SEARCH_SESSIONS_CHANNEL, request),
    listAllRecentSessions: (): Promise<ListAllRecentSessionsResult> =>
      transport.invoke(LIST_ALL_RECENT_SESSIONS_CHANNEL),
    searchAllSessions: (
      request: SearchAllSessionsRequest,
    ): Promise<SearchAllSessionsResult> =>
      transport.invoke(SEARCH_ALL_SESSIONS_CHANNEL, request),
    listSideChats: (request) =>
      transport.invoke(LIST_SIDE_CHATS_CHANNEL, request),
    openSideChat: (request) =>
      transport.invoke(OPEN_SIDE_CHAT_CHANNEL, request),
    promptSideChat: (request) =>
      transport.invoke(PROMPT_SIDE_CHAT_CHANNEL, request),
    abortSideChat: (request) =>
      transport.invoke(ABORT_SIDE_CHAT_CHANNEL, request),
    closeSideChat: (request) =>
      transport.invoke(CLOSE_SIDE_CHAT_CHANNEL, request),
    deleteSideChat: (request) =>
      transport.invoke(DELETE_SIDE_CHAT_CHANNEL, request),
    onSideChatEvent: (listener) => {
      const handler = (_event: unknown, event: PineAgentEvent) =>
        listener(event);
      transport.on(SIDE_CHAT_EVENT_CHANNEL, handler);
      return () => transport.removeListener(SIDE_CHAT_EVENT_CHANNEL, handler);
    },
    respondWorkbenchState: (response): void =>
      transport.send(WORKBENCH_STATE_RESPONSE_CHANNEL, response),
    onLibraryChanged: (listener: (change: PineLibraryChange) => void) => {
      const handler = (_event: unknown, change: PineLibraryChange) =>
        listener(change);
      transport.on(LIBRARY_CHANGED_CHANNEL, handler);
      return () => transport.removeListener(LIBRARY_CHANGED_CHANNEL, handler);
    },
    onSessionsDeleted: (listener: (sessionIds: string[]) => void) => {
      const handler = (_event: unknown, sessionIds: string[]) =>
        listener(sessionIds);
      transport.on(SESSIONS_DELETED_CHANNEL, handler);
      return () => transport.removeListener(SESSIONS_DELETED_CHANNEL, handler);
    },
    onSessionEvent: (listener: SessionEventListener): (() => void) => {
      const handler = (
        _event: unknown,
        // Main enriches present-file events with the resolved tab target before
        // forwarding, so the renderer never sees an unresolved request.
        event: PineSessionEvent,
      ) => listener(event);
      transport.on(SESSION_EVENT_CHANNEL, handler);
      return () => transport.removeListener(SESSION_EVENT_CHANNEL, handler);
    },
    respondApproval: (
      request: RespondApprovalRequest,
    ): Promise<{ accepted: boolean }> =>
      transport.invoke(APPROVAL_RESPONSE_CHANNEL, request),
    respondQuestionnaire: (
      request: RespondQuestionnaireRequest,
    ): Promise<{ accepted: boolean }> =>
      transport.invoke(QUESTIONNAIRE_RESPONSE_CHANNEL, request),
    revokeFolderAccess: (
      request: RevokeFolderAccessRequest,
    ): Promise<{ session: PineSessionSummary }> =>
      transport.invoke(REVOKE_FOLDER_ACCESS_CHANNEL, request),
    setApprovalMode: (
      request: SetApprovalModeRequest,
    ): Promise<SetApprovalModeResult> =>
      transport.invoke(SET_APPROVAL_MODE_CHANNEL, request),
    updateProject: (request: UpdateProjectRequest): Promise<ProjectResult> =>
      transport.invoke(UPDATE_PROJECT_CHANNEL, request),
    updateProjectSessionGroups: (
      request: UpdateProjectSessionGroupsRequest,
    ): Promise<ProjectResult> =>
      transport.invoke(UPDATE_PROJECT_SESSION_GROUPS_CHANNEL, request),
    setSessionPinned: (
      request: SetSessionPinnedRequest,
    ): Promise<ProjectResult> =>
      transport.invoke(SET_SESSION_PINNED_CHANNEL, request),
  };
}
