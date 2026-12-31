import { REVOKE_FOLDER_ACCESS_CHANNEL } from "../shared/folderAccess";
import { GET_ACCOUNT_FLAGS_CHANNEL } from "../shared/accountFlags";
import {
  ANSWER_AGENT_DEFAULTS_CHANNEL,
  GET_AGENT_DEFAULT_OFFERS_CHANNEL,
  GET_FOLLOWED_AGENT_DEFAULTS_CHANNEL,
} from "../shared/agentDefaults";
import {
  GET_NETWORK_PROXY_CHANNEL,
  SET_NETWORK_PROXY_CHANNEL,
} from "../shared/networkProxy";
import {
  GET_CONNECTION_REPORTS_CHANNEL,
  SET_CONNECTION_REPORTS_CHANNEL,
} from "../shared/connectionReports";
import { realpath } from "node:fs/promises";
import { z } from "zod";
import * as agent from "../shared/agent";
import * as sessions from "../shared/sessions";
import * as projects from "../shared/projects";
import * as files from "../shared/projectFiles";
import * as models from "../shared/models";
import * as preferences from "../shared/preferences";
import * as skills from "../shared/skills";
import * as mcp from "../shared/mcp";
import * as memory from "../shared/memory";
import * as background from "../shared/backgroundTasks";
import * as attachments from "../shared/attachments";
import * as sideChats from "../shared/sideChats";
import * as moves from "../shared/sessionMoves";
import * as assistant from "../shared/assistant";
import * as sync from "../shared/accountSyncApi";
import { GET_EXCHANGE_RATES_CHANNEL } from "../shared/currency";
import { GET_USAGE_REPORT_CHANNEL } from "../shared/usage";
import {
  REWRITE_PROMPT_CHANNEL,
  SUGGEST_REPLY_CHANNEL,
  CANCEL_REPLY_SUGGESTION_CHANNEL,
} from "../shared/promptRewrite";
import {
  DISCOVER_OCTAVO_MODELS_CHANNEL,
  PREPARE_OCTAVO_CHANNEL,
} from "../shared/octavo";
import {
  GET_ALDINE_ACCOUNT_CHANNEL,
  GET_ALDINE_ACCOUNT_USAGE_CHANNEL,
  GET_ALDINE_ACCOUNT_USAGE_HISTORY_CHANNEL,
} from "../shared/aldineAccount";
import {
  ANSWER_DEVICE_LINK_REQUEST_CHANNEL,
  GET_DEVICE_LINK_REQUESTS_CHANNEL,
} from "../shared/deviceLinks";
import { GET_OCTAVO_CONTENT_CHANNEL } from "../shared/octavoContent";
import { GET_APP_VERSION_CHANNEL } from "../shared/window";
import {
  GET_USER_PROFILE_CHANNEL,
  SET_USER_PROFILE_CHANNEL,
} from "../shared/userProfile";
import {
  GET_APPROXIMATE_LOCATION_CHANNEL,
  SET_APPROXIMATE_LOCATION_CHANNEL,
} from "../shared/approximateLocation";
import {
  GET_TOOL_GROUPS_CHANNEL,
  SET_TOOL_GROUP_ENABLED_CHANNEL,
} from "../shared/toolGroups";
import {
  GET_WEB_SERVICE_STATUS_CHANNEL,
  SET_WEB_SERVICE_CHANNEL,
} from "../shared/webService";
import { WORKBENCH_STATE_RESPONSE_CHANNEL } from "../shared/workbench";
import {
  SetWatchedFilePreviewRequestSchema,
  SetWatchedProjectDirectoriesRequestSchema,
} from "./fileSubscriptionSchemas";

/** Which projects a request touches, so the browser holds them before it runs. */
type Scope =
  | "none"
  | "project"
  | "optional-project"
  | "project-id"
  | "session"
  | "optional-session"
  | "interaction"
  | "target"
  | "entries"
  | "directories"
  | "preview";

export interface WebChannel {
  scope: Scope;
  /** Safe to run again after a lost response, so it needs no receipt. */
  repeatable: boolean;
  /** Checks or rewrites a request before the shared handler runs. */
  prepare?(request: unknown): Promise<unknown>;
  /** Replaces the shared handler where the browser's semantics differ. */
  handle?(request: unknown, clientId: string): Promise<unknown>;
}

/** Host capabilities the browser adapters need; supplied by WebApplication. */
export interface WebChannelServices {
  allowAttachment(path: string): boolean | Promise<boolean>;
  /** Grants a presented file outside the project, or throws. */
  authorizePresented(request: unknown): Promise<unknown>;
  watchDirectories(
    clientId: string,
    request: z.infer<typeof SetWatchedProjectDirectoriesRequestSchema>,
  ): Promise<unknown>;
  watchPreview(
    clientId: string,
    request: z.infer<typeof SetWatchedFilePreviewRequestSchema>,
  ): Promise<unknown>;
  respondWorkbench(request: unknown): void;
  exportSession(projectId: string, sessionId: string): Promise<unknown>;
  /** Only on the account's machine in the cloud. */
  filesReady?(projectId: string): Promise<void>;
  isCloud?: boolean;
}

export interface ResourceLookup {
  sessionProject(sessionId: string): string | undefined;
  interactionProject(requestId: string): string | undefined;
}

const query = (scope: Scope): WebChannel => ({ scope, repeatable: true });
const command = (
  scope: Scope,
  adapter: Pick<WebChannel, "prepare" | "handle"> = {},
): WebChannel => ({ scope, repeatable: false, ...adapter });

/** How a device of the account gets its key, for one without a screen. */
const UNLOCK_CHANNELS: Array<[string, WebChannel]> = [
  [sync.GET_SYNC_PRIVACY_CHANNEL, query("none")],
  [sync.UNLOCK_SYNC_CHANNEL, command("none")],
  [sync.REQUEST_SYNC_UNLOCK_CHANNEL, command("none")],
  [sync.TRUST_SYNC_KEY_CHANNEL, command("none")],
];

/** Operations the browser performs itself, such as downloads and clipboard. */
const BROWSER_FILE_ACTIONS = new Set([
  "open",
  "reveal",
  "copy-path",
  "move-external",
]);

/**
 * Every channel the browser may call, and how. New IPC handlers stay private
 * until listed here; UI visibility is not an authorization boundary.
 */
export function createWebChannels(
  services: WebChannelServices,
): ReadonlyMap<string, WebChannel> {
  async function requireSharedAttachments(paths: string[]): Promise<void> {
    for (const file of paths)
      if (!(await services.allowAttachment(await realpath(file))))
        throw new Error("This attachment has not been shared with Pine.");
  }

  return new Map<string, WebChannel>([
    [GET_APP_VERSION_CHANNEL, query("none")],
    [GET_EXCHANGE_RATES_CHANNEL, query("none")],
    // The account key and who may open it are for the computer itself.
    [sync.GET_ACCOUNT_SYNC_CHANNEL, query("none")],
    [sync.REFRESH_ACCOUNT_SYNC_CHANNEL, query("none")],
    [sync.LIST_CLOUD_WORKSPACES_CHANNEL, query("none")],
    [sync.PREVIEW_WORKSPACE_SYNC_CHANNEL, query("none")],
    [sync.GET_WORKSPACE_SYNC_FILES_CHANNEL, query("none")],
    [sync.SET_SETTINGS_SYNC_CHANNEL, command("none")],
    [sync.START_WORKSPACE_SYNC_CHANNEL, command("none")],
    [sync.STOP_WORKSPACE_SYNC_CHANNEL, command("none")],
    [sync.ADD_CLOUD_WORKSPACE_CHANNEL, command("none")],
    [sync.DELETE_CLOUD_WORKSPACE_CHANNEL, command("none")],
    [sync.CHOOSE_WORKSPACE_SYNC_CHANNEL, command("none")],
    [sync.RESOLVE_SYNC_CONFLICT_CHANNEL, command("none")],
    [sync.CONFIRM_SYNC_DELETIONS_CHANNEL, command("none")],
    [sync.MERGE_SYNC_CONFLICT_CHANNEL, command("project")],
    ...(services.isCloud ? UNLOCK_CHANNELS : []),
    [GET_USAGE_REPORT_CHANNEL, query("none")],
    [GET_USER_PROFILE_CHANNEL, query("none")],
    [SET_USER_PROFILE_CHANNEL, command("none")],
    [GET_APPROXIMATE_LOCATION_CHANNEL, query("none")],
    [SET_APPROXIMATE_LOCATION_CHANNEL, command("none")],
    [GET_TOOL_GROUPS_CHANNEL, query("none")],
    [SET_TOOL_GROUP_ENABLED_CHANNEL, command("none")],
    [GET_WEB_SERVICE_STATUS_CHANNEL, query("none")],
    [SET_WEB_SERVICE_CHANNEL, command("none")],

    [projects.LIST_PROJECTS_CHANNEL, query("none")],
    [projects.CREATE_PROJECT_CHANNEL, command("none")],
    [projects.PROJECT_STORAGE_CHANNEL, query("none")],
    [projects.OPEN_PROJECT_CHANNEL, command("project-id")],
    [
      projects.CLOSE_PROJECT_CHANNEL,
      // Closing a browser tab detaches its UI; execution lives until stopped.
      command("project-id", { handle: () => Promise.resolve(undefined) }),
    ],
    [projects.UPDATE_PROJECT_CHANNEL, command("project-id")],
    [projects.UPDATE_PROJECT_SESSION_GROUPS_CHANNEL, command("project-id")],
    [projects.SET_SESSION_PINNED_CHANNEL, command("project-id")],
    [projects.DELETE_PROJECT_CHANNEL, command("project-id")],
    [projects.CLEAR_PROJECT_STORAGE_CHANNEL, command("project-id")],

    [sessions.LIST_ALL_RECENT_SESSIONS_CHANNEL, query("none")],
    [sessions.SEARCH_ALL_SESSIONS_CHANNEL, query("none")],
    [sessions.SEARCH_SESSIONS_CHANNEL, query("project")],
    [sessions.LOAD_SESSION_MESSAGES_CHANNEL, query("project")],
    [sessions.ATTACH_SESSION_CHANNEL, command("project")],
    [sessions.RESUME_SESSION_CHANNEL, command("project")],
    [sessions.READ_SESSION_CHANNEL, query("none")],
    [sessions.DELETE_SESSION_CHANNEL, command("project")],
    [sessions.RENAME_SESSION_CHANNEL, command("project")],
    [sessions.FORK_SESSION_CHANNEL, command("project")],
    [sessions.REPLY_TITLE_SUGGESTION_CHANNEL, command("project")],
    [sessions.SET_REPLY_SUGGESTION_CHANNEL, command("project")],
    [sessions.DELETE_SESSION_TURN_CHANNEL, command("project")],
    [
      sessions.EXPORT_SESSION_CHANNEL,
      {
        ...query("project"),
        // The browser downloads the document instead of a native save dialog.
        handle: (request) => {
          const input = z
            .object({ projectId: z.uuid(), sessionId: z.uuid() })
            .parse(request);
          return services.exportSession(input.projectId, input.sessionId);
        },
      },
    ],

    [
      agent.PROMPT_SESSION_CHANNEL,
      command("target", {
        // A browser cannot turn a hand-written host path into a read grant.
        prepare: async (request) => {
          const { message, target } = z
            .object({ message: z.string(), target: project })
            .parse(request);
          const attached = attachments.attachmentFilePaths(
            attachments.parseAttachmentMessage(message).attachments,
          );
          // They may be among the files that are still on their way.
          if (attached.length > 0)
            await services.filesReady?.(target.projectId);
          await requireSharedAttachments(attached);
          return request;
        },
      }),
    ],
    [agent.RETRY_SESSION_CHANNEL, command("project")],
    [agent.ABORT_SESSION_CHANNEL, command("session")],
    [sideChats.LIST_SIDE_CHATS_CHANNEL, query("project")],
    [sideChats.OPEN_SIDE_CHAT_CHANNEL, command("project")],
    [sideChats.PROMPT_SIDE_CHAT_CHANNEL, command("project")],
    [sideChats.ABORT_SIDE_CHAT_CHANNEL, command("project")],
    [sideChats.CLOSE_SIDE_CHAT_CHANNEL, command("project")],
    [sideChats.DELETE_SIDE_CHAT_CHANNEL, command("project")],
    [agent.COMPACT_SESSION_CHANNEL, command("session")],
    [agent.DEQUEUE_STEERING_CHANNEL, command("session")],
    [agent.SEND_STEERING_NOW_CHANNEL, command("session")],
    [agent.SET_APPROVAL_MODE_CHANNEL, command("session")],
    [REVOKE_FOLDER_ACCESS_CHANNEL, command("session")],
    [agent.APPROVAL_RESPONSE_CHANNEL, command("interaction")],
    [agent.QUESTIONNAIRE_RESPONSE_CHANNEL, command("interaction")],
    [
      WORKBENCH_STATE_RESPONSE_CHANNEL,
      {
        ...query("none"),
        handle: (request) => {
          services.respondWorkbench(request);
          return Promise.resolve(undefined);
        },
      },
    ],

    [background.LIST_BACKGROUND_TASKS_CHANNEL, query("session")],
    [background.READ_BACKGROUND_TASK_OUTPUT_CHANNEL, query("session")],
    [background.STOP_BACKGROUND_TASK_CHANNEL, command("session")],

    [models.GET_MODEL_CATALOG_CHANNEL, query("none")],
    [models.REFRESH_MODEL_CATALOG_CHANNEL, query("none")],
    [DISCOVER_OCTAVO_MODELS_CHANNEL, query("none")],
    [PREPARE_OCTAVO_CHANNEL, query("none")],
    // Signing in and out, and payment, belong to the computer itself.
    [GET_ALDINE_ACCOUNT_CHANNEL, query("none")],
    [GET_ALDINE_ACCOUNT_USAGE_CHANNEL, query("none")],
    [GET_ALDINE_ACCOUNT_USAGE_HISTORY_CHANNEL, query("none")],
    [GET_OCTAVO_CONTENT_CHANNEL, query("none")],
    [GET_ACCOUNT_FLAGS_CHANNEL, query("none")],
    [GET_AGENT_DEFAULT_OFFERS_CHANNEL, query("none")],
    [GET_FOLLOWED_AGENT_DEFAULTS_CHANNEL, query("none")],
    [ANSWER_AGENT_DEFAULTS_CHANNEL, command("none")],
    // Agreeing to a device of the same account, nothing else about devices.
    [GET_DEVICE_LINK_REQUESTS_CHANNEL, query("none")],
    [ANSWER_DEVICE_LINK_REQUEST_CHANNEL, command("none")],
    [models.LOOKUP_MODEL_METADATA_CHANNEL, query("none")],
    [models.SELECT_MODEL_CHANNEL, command("optional-session")],
    [models.GET_MODEL_PICKS_CHANNEL, query("none")],
    [models.RESTORE_MODEL_PICKS_CHANNEL, command("none")],
    [models.SELECT_IMAGE_MODEL_CHANNEL, command("none")],
    [models.SELECT_VIDEO_MODEL_CHANNEL, command("none")],
    [models.SELECT_DEFAULT_MODEL_CHANNEL, command("none")],
    [models.SELECT_UTILITY_MODEL_CHANNEL, command("none")],
    [models.SELECT_APPROVAL_MODEL_CHANNEL, command("none")],
    [models.SELECT_PROMPT_REWRITE_MODEL_CHANNEL, command("none")],
    [models.SELECT_LIVE_TRANSLATION_MODEL_CHANNEL, command("none")],
    [REWRITE_PROMPT_CHANNEL, command("none")],
    [SUGGEST_REPLY_CHANNEL, command("none")],
    [CANCEL_REPLY_SUGGESTION_CHANNEL, command("none")],
    [models.ADD_CUSTOM_MODEL_CHANNEL, command("none")],
    [models.UPDATE_CUSTOM_MODEL_CHANNEL, command("none")],
    [models.DELETE_CUSTOM_MODEL_CHANNEL, command("none")],
    [models.UPDATE_CUSTOM_PROVIDER_CHANNEL, command("none")],
    [models.DELETE_CUSTOM_PROVIDER_CHANNEL, command("none")],
    [models.LOGIN_PROVIDER_CHANNEL, command("none")],
    [models.RESPOND_PROVIDER_AUTH_CHANNEL, command("none")],
    [models.CANCEL_PROVIDER_AUTH_CHANNEL, command("none")],
    [models.LOGOUT_PROVIDER_CHANNEL, command("none")],

    [assistant.GET_ASSISTANT_CHANNEL, query("none")],

    [moves.LIST_ENVIRONMENTS_CHANNEL, query("project")],
    [moves.LIST_SESSION_MOVES_CHANNEL, query("project")],
    [moves.MOVE_SESSION_CHANNEL, command("project")],
    [moves.CANCEL_SESSION_MOVE_CHANNEL, command("project")],
    [moves.CONTINUE_HERE_CHANNEL, command("project")],
    [moves.SYNC_FOR_MOVE_CHANNEL, query("project")],
    [moves.TAKE_OPENING_CHANNEL, command("none")],
    // What the account's other devices ask, over the same connection.
    [moves.HAS_WORKSPACE_CHANNEL, query("none")],
    [moves.BRING_SESSION_CHANNEL, command("none")],
    [moves.CHECK_MOVES_CHANNEL, query("none")],
    [moves.LOCATE_WORKSPACE_CHANNEL, query("none")],
    [moves.RECEIVE_DRAFT_FILE_CHANNEL, query("none")],
    [moves.RECEIVE_DRAFT_CHANNEL, command("none")],

    [preferences.GET_AUTO_APPROVAL_SETTINGS_CHANNEL, query("none")],
    [preferences.SET_AUTO_APPROVAL_SETTINGS_CHANNEL, command("none")],
    [preferences.GET_CONTEXT_COMPACTION_STRATEGY_CHANNEL, query("none")],
    [preferences.SET_CONTEXT_COMPACTION_STRATEGY_CHANNEL, command("none")],
    [preferences.GET_CONTEXT_COMPACTION_ROUTE_CHANNEL, query("none")],
    [preferences.SET_CONTEXT_COMPACTION_ROUTE_CHANNEL, command("none")],
    [preferences.GET_COMPLETION_SIGNAL_CHANNEL, query("none")],
    [preferences.SET_COMPLETION_SIGNAL_CHANNEL, command("none")],
    [preferences.GET_ATTENTION_NOTIFICATIONS_CHANNEL, query("none")],
    [preferences.SET_ATTENTION_NOTIFICATIONS_CHANNEL, command("none")],
    [GET_NETWORK_PROXY_CHANNEL, query("none")],
    [SET_NETWORK_PROXY_CHANNEL, command("none")],
    [GET_CONNECTION_REPORTS_CHANNEL, query("none")],
    [SET_CONNECTION_REPORTS_CHANNEL, command("none")],
    [preferences.GET_DIAGNOSTIC_LOGGING_CHANNEL, query("none")],
    [preferences.SET_DIAGNOSTIC_LOGGING_CHANNEL, command("none")],

    [skills.LIST_SKILLS_CHANNEL, query("optional-project")],
    [skills.READ_SKILL_CHANNEL, query("optional-project")],
    [skills.CREATE_SKILL_CHANNEL, command("optional-project")],
    [skills.EDIT_SKILL_CHANNEL, command("optional-project")],
    [skills.REMOVE_SKILL_CHANNEL, command("optional-project")],
    [skills.SET_GLOBAL_SKILL_ENABLED_CHANNEL, command("project")],

    [memory.LIST_MEMORIES_CHANNEL, query("optional-project")],
    [memory.READ_MEMORY_CHANNEL, query("optional-project")],
    [memory.SAVE_MEMORY_CHANNEL, command("optional-project")],
    [memory.REMOVE_MEMORY_CHANNEL, command("optional-project")],
    [memory.GET_MEMORY_ENABLED_CHANNEL, query("none")],
    [memory.SET_MEMORY_ENABLED_CHANNEL, command("none")],

    [mcp.LIST_MCP_SERVERS_CHANNEL, query("project")],
    [mcp.SAVE_MCP_SERVER_CHANNEL, command("project")],
    [mcp.REMOVE_MCP_SERVER_CHANNEL, command("project")],

    [
      attachments.INSPECT_ATTACHMENTS_CHANNEL,
      command("none", {
        prepare: async (request) => {
          const { paths } = z
            .object({ paths: z.array(z.string()).max(100) })
            .parse(request);
          await requireSharedAttachments(paths);
          return request;
        },
      }),
    ],
    [attachments.SAVE_PASTED_ATTACHMENT_CHANNEL, command("project")],

    [files.LIST_PROJECT_DIRECTORY_CHANNEL, query("project")],
    [files.READ_PROJECT_FILE_PREVIEW_CHANNEL, query("project")],
    [
      files.READ_PRESENTED_FILE_PREVIEW_CHANNEL,
      {
        ...query("none"),
        prepare: async (request) => {
          await services.authorizePresented(request);
          return request;
        },
      },
    ],
    [files.REOPEN_PRESENTED_TOOL_FILE_CHANNEL, command("project")],
    [files.ARTIFACT_VERSIONS_CHANNEL, query("project")],
    [files.OPEN_ARTIFACT_VERSION_CHANNEL, command("project")],
    [files.DIFF_ARTIFACT_VERSION_CHANNEL, query("project")],
    [files.RESTORE_ARTIFACT_VERSION_CHANNEL, command("project")],
    [files.PROJECT_FILE_ATTACHMENTS_CHANNEL, command("entries")],
    [
      files.PROJECT_FILE_OPERATION_CHANNEL,
      command("target", {
        prepare: (request) => {
          const { action } = z.object({ action: z.string() }).parse(request);
          return BROWSER_FILE_ACTIONS.has(action)
            ? Promise.reject(new Error("This action belongs to the browser."))
            : Promise.resolve(request);
        },
      }),
    ],
    [
      files.SET_WATCHED_PROJECT_DIRECTORIES_CHANNEL,
      {
        ...query("directories"),
        // Each browser tab keeps its own watch set over one shared watcher.
        handle: (request, clientId) =>
          services.watchDirectories(
            clientId,
            SetWatchedProjectDirectoriesRequestSchema.parse(request),
          ),
      },
    ],
    [
      files.SET_WATCHED_FILE_PREVIEW_CHANNEL,
      {
        ...query("preview"),
        handle: async (request, clientId) => {
          const parsed = SetWatchedFilePreviewRequestSchema.parse(request);
          if (parsed.target?.source === "presented")
            await services.authorizePresented(parsed.target);
          return services.watchPreview(clientId, parsed);
        },
      },
    ],
  ]);
}

export function webChannel(
  channels: ReadonlyMap<string, WebChannel>,
  name: string,
): WebChannel {
  const channel = channels.get(name);
  if (!channel)
    throw new Error("This operation is unavailable in the browser.");
  return channel;
}

const project = z.object({ projectId: z.uuid() });

export function webRequestProjects(
  channel: WebChannel,
  request: unknown,
  lookup: ResourceLookup,
): string[] {
  switch (channel.scope) {
    case "none":
      return [];
    case "project":
      return [project.parse(request).projectId];
    case "optional-project": {
      const input = z.object({ projectId: z.uuid().optional() }).parse(request);
      return input.projectId ? [input.projectId] : [];
    }
    case "project-id":
      return [z.object({ id: z.uuid() }).parse(request).id];
    case "target":
      return [z.object({ target: project }).parse(request).target.projectId];
    case "entries":
      return [
        ...new Set(
          z
            .array(project)
            .max(100)
            .parse(request)
            .map((entry) => entry.projectId),
        ),
      ];
    case "directories":
      return [
        ...new Set(
          z
            .object({ folders: z.array(project).max(64) })
            .parse(request)
            .folders.map((entry) => entry.projectId),
        ),
      ];
    case "preview": {
      const input = z
        .object({
          target: z
            .union([project, z.object({ source: z.literal("presented") })])
            .nullable(),
        })
        .parse(request);
      return input.target && "projectId" in input.target
        ? [input.target.projectId]
        : [];
    }
    case "session":
    case "optional-session": {
      const input = z.object({ sessionId: z.uuid().optional() }).parse(request);
      if (!input.sessionId && channel.scope === "optional-session") return [];
      const projectId =
        input.sessionId && lookup.sessionProject(input.sessionId);
      if (!projectId) throw new Error("The session is no longer running.");
      return [projectId];
    }
    case "interaction": {
      const projectId = lookup.interactionProject(
        z.object({ requestId: z.uuid() }).parse(request).requestId,
      );
      if (!projectId) throw new Error("This request is no longer pending.");
      return [projectId];
    }
  }
}
