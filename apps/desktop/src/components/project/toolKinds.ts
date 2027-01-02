import { REQUEST_FOLDER_ACCESS_TOOL_NAME } from "@/shared/folderAccess";
import {
  BellOffIcon,
  FileUpIcon,
  AppWindowIcon,
  AudioLinesIcon,
  BookOpenIcon,
  BrainIcon,
  CalendarClockIcon,
  ClockIcon,
  ClapperboardIcon,
  CpuIcon,
  EyeIcon,
  FileHeadphoneIcon,
  FilePlayIcon,
  FilePlusIcon,
  FileSearchIcon,
  FileVideoCameraIcon,
  FolderInputIcon,
  FolderSearchIcon,
  FileTextIcon,
  FolderTreeIcon,
  GlobeIcon,
  HistoryIcon,
  LayoutDashboardIcon,
  ListTodoIcon,
  MessagesSquareIcon,
  MonitorCogIcon,
  PackageCheckIcon,
  PanelRightIcon,
  PanelTopIcon,
  PlugIcon,
  PlusIcon,
  ScrollTextIcon,
  SearchIcon,
  SendIcon,
  ServerCogIcon,
  SettingsIcon,
  ShieldBanIcon,
  SquarePenIcon,
  SquareTerminal,
  TextSearchIcon,
  Trash2Icon,
  WandSparklesIcon,
  WorkflowIcon,
  WrenchIcon,
} from "@lucide/vue";
import type { Component } from "vue";
import {
  UI_WORKBENCH_STATE_TOOL_NAME,
  UI_WORKBENCH_TOOL_NAMES,
} from "@/shared/workbench";
import { TODO_TOOL_NAME } from "@pine/rpiv-todo";
import { BACKGROUND_TASK_TOOL_NAMES } from "@pine/pi-background-tasks";
import {
  ACTIVATE_PINE_OPS_TOOL_NAME,
  DATETIME_TOOL_NAME,
  RECALL_TOOL_NAME,
  UI_PROJECT_LIST_TOOL_NAME,
  currentToolName,
  UI_PRESENT_FILE_TOOL_NAME,
  UI_SUBMIT_ARTIFACT_TOOL_NAME,
  UI_OPEN_GUIDE_TOOL_NAME,
  UI_LIST_MODELS_TOOL_NAME,
  UI_PROJECT_CREATE_TOOL_NAME,
  UI_PROJECT_DELETE_TOOL_NAME,
  UI_PROJECT_UPDATE_TOOL_NAME,
  UI_SESSION_DELETE_TOOL_NAME,
  UI_SESSION_NEW_TOOL_NAME,
  UI_SESSION_ORGANIZE_TOOL_NAME,
  UI_SESSION_READ_TOOL_NAME,
  UI_SESSION_RELATIVES_TOOL_NAME,
  UI_SESSION_RENAME_TOOL_NAME,
  UI_SESSION_SEARCH_TOOL_NAME,
  UI_SESSION_SEND_TOOL_NAME,
  UI_SESSION_STOP_TOOL_NAME,
  UI_SESSION_TELEPORT_TOOL_NAME,
  UI_SESSION_TREE_TOOL_NAME,
} from "@/shared/agent";
import { ACTIVATE_AUTOMATION_AUTHORING_TOOL_NAME } from "@/shared/automation";
import {
  DISPATCH_TASK_TOOL_NAME,
  PINE_OVERVIEW_TOOL_NAME,
  SESSION_DIGEST_TOOL_NAME,
  SETTINGS_READ_TOOL_NAME,
  STAY_QUIET_TOOL_NAME,
  SEND_SESSION_FILE_TOOL_NAME,
  WATCH_SESSION_TOOL_NAME,
} from "@/shared/assistant";
import {
  MCP_CONFIG_LIST_TOOL_NAME,
  MCP_CONFIG_REMOVE_TOOL_NAME,
  MCP_CONFIG_SAVE_TOOL_NAME,
  MCP_CONFIG_SET_ENABLED_TOOL_NAME,
} from "@/shared/mcp";
import { ACTIVATE_MCP_AUTHORING_TOOL_NAME } from "@/shared/sessionMutators";
import { FFF_GREP_TOOL_NAME } from "@/shared/fffSearch";
import {
  MEMORY_READ_TOOL_NAME,
  MEMORY_REMOVE_TOOL_NAME,
  MEMORY_SAVE_TOOL_NAME,
  MEMORY_TOOL_NAMES,
} from "@/shared/memory";
import {
  LIVE_CONTEXT_CAPTURE_TOOL_NAME,
  READ_LIVE_TRANSCRIPT_TOOL_NAME,
} from "@/shared/liveContextAgent";
import { nativeMediaKind, READ_MEDIA_TOOL_NAME } from "@/shared/nativeMedia";
import type { PineToolCall } from "@/shared/sessions";

export type ToolKind =
  | "automation"
  | "background"
  | "bash"
  | "browser"
  | "computer"
  | "datetime"
  | "edit"
  | "fetch"
  | "fileSearch"
  | "generic"
  | "liveContext"
  | "media"
  | "mcp"
  | "mcpConfig"
  | "memory"
  | "model"
  | "orchestrator"
  | "presentFile"
  | "project"
  | "read"
  | "readMedia"
  | "recall"
  | "search"
  | "session"
  | "skill"
  | "submitArtifact"
  | "todo"
  | "workbench"
  | "workbenchState"
  | "write";

/** Icon shown for each tool call, keyed by its kind. */
export const TOOL_KIND_ICON: Record<ToolKind, Component> = {
  automation: CalendarClockIcon,
  background: WorkflowIcon,
  bash: SquareTerminal,
  browser: PanelTopIcon,
  computer: MonitorCogIcon,
  datetime: ClockIcon,
  edit: SquarePenIcon,
  fetch: GlobeIcon,
  fileSearch: FileSearchIcon,
  generic: WrenchIcon,
  liveContext: AudioLinesIcon,
  media: ClapperboardIcon,
  mcp: PlugIcon,
  mcpConfig: ServerCogIcon,
  memory: BrainIcon,
  model: CpuIcon,
  orchestrator: LayoutDashboardIcon,
  presentFile: EyeIcon,
  project: FolderInputIcon,
  read: FileTextIcon,
  readMedia: FilePlayIcon,
  recall: HistoryIcon,
  search: SearchIcon,
  session: MessagesSquareIcon,
  skill: WandSparklesIcon,
  submitArtifact: PackageCheckIcon,
  todo: ListTodoIcon,
  workbench: PanelRightIcon,
  workbenchState: PanelRightIcon,
  write: FilePlusIcon,
};

export type SkillOperation =
  | "activateAuthoring"
  | "create"
  | "edit"
  | "invoke"
  | "listResources"
  | "readResource"
  | "remove";

/** Icons shown for the individual dynamically activated Skill operations. */
export const SKILL_OPERATION_ICON: Record<SkillOperation, Component> = {
  activateAuthoring: WandSparklesIcon,
  create: PlusIcon,
  edit: SquarePenIcon,
  invoke: BookOpenIcon,
  listResources: FolderTreeIcon,
  readResource: FileTextIcon,
  remove: Trash2Icon,
};

export type MediaOperation =
  | "activateMediaGeneration"
  | "generateImage"
  | "generateVideo"
  | "getVideoGeneration"
  | "listVideoModels";

/** Icons shown for the dynamically activated media generation tools. */
export const MEDIA_OPERATION_ICON: Record<MediaOperation, Component> = {
  activateMediaGeneration: ClapperboardIcon,
  generateImage: WandSparklesIcon,
  generateVideo: ClapperboardIcon,
  getVideoGeneration: HistoryIcon,
  listVideoModels: ClapperboardIcon,
};

/** Order used to render a tool run's summary, matching the user's example
 * ("read 3 files, edited 2, ran 5 commands"). */
export const TOOL_KIND_ORDER: readonly ToolKind[] = [
  "read",
  "readMedia",
  "edit",
  "write",
  "fileSearch",
  "search",
  "recall",
  "memory",
  "fetch",
  "presentFile",
  "submitArtifact",
  "workbench",
  "workbenchState",
  "todo",
  "datetime",
  "liveContext",
  "media",
  "mcp",
  "mcpConfig",
  "computer",
  "browser",
  "bash",
  "background",
  "skill",
  "automation",
  "model",
  "orchestrator",
  "project",
  "session",
  "generic",
];

const SKILL_OPERATION_KEYS: Record<string, SkillOperation> = {
  activate_skill_authoring: "activateAuthoring",
  create_skill: "create",
  edit_skill: "edit",
  invoke_skill: "invoke",
  list_skill_resources: "listResources",
  read_skill_resource: "readResource",
  remove_skill: "remove",
};

const MEDIA_OPERATION_KEYS: Record<string, MediaOperation> = {
  activate_media_generation: "activateMediaGeneration",
  generate_image: "generateImage",
  generate_video: "generateVideo",
  get_video_generation: "getVideoGeneration",
  list_video_models: "listVideoModels",
};

export function skillOperationKey(name: string): SkillOperation | undefined {
  return SKILL_OPERATION_KEYS[name.toLowerCase().split(/[.:/]/).at(-1) ?? name];
}

export function mediaOperationKey(name: string): MediaOperation | undefined {
  return MEDIA_OPERATION_KEYS[name.toLowerCase().split(/[.:/]/).at(-1) ?? name];
}

export type OrchestratorOperation =
  "digest" | "dispatch" | "file" | "overview" | "quiet" | "settings" | "watch";

/** Icons shown for each of the Orchestrator's own tools. */
export const ORCHESTRATOR_OPERATION_ICON: Record<
  OrchestratorOperation,
  Component
> = {
  digest: ScrollTextIcon,
  dispatch: SendIcon,
  file: FileUpIcon,
  overview: LayoutDashboardIcon,
  quiet: BellOffIcon,
  settings: SettingsIcon,
  watch: EyeIcon,
};

const ORCHESTRATOR_OPERATION_KEYS: Record<string, OrchestratorOperation> = {
  [PINE_OVERVIEW_TOOL_NAME]: "overview",
  [DISPATCH_TASK_TOOL_NAME]: "dispatch",
  [SESSION_DIGEST_TOOL_NAME]: "digest",
  [SETTINGS_READ_TOOL_NAME]: "settings",
  [STAY_QUIET_TOOL_NAME]: "quiet",
  [SEND_SESSION_FILE_TOOL_NAME]: "file",
  [WATCH_SESSION_TOOL_NAME]: "watch",
};

/** Which of the Orchestrator's own tools a call is, if it is one. */
export function orchestratorOperation(
  name: string,
): OrchestratorOperation | undefined {
  return ORCHESTRATOR_OPERATION_KEYS[normalizedName(name)];
}

/** What a `read_media` call reads; "file" until its path is known. */
export function readMediaSubject(input: unknown): "audio" | "file" | "video" {
  const path =
    typeof input === "object" && input !== null && "path" in input
      ? input.path
      : undefined;
  return (
    (typeof path === "string" && nativeMediaKind(path.trim())?.kind) || "file"
  );
}

const READ_MEDIA_ICON = {
  audio: FileHeadphoneIcon,
  file: FilePlayIcon,
  video: FileVideoCameraIcon,
};

/**
 * Resolve the most specific icon for a tool call, including Skill operations.
 * With the call's input, reading audio and reading video look different.
 */
export function toolIconForName(name: string, input?: unknown): Component {
  if (normalizedName(name) === READ_MEDIA_TOOL_NAME)
    return READ_MEDIA_ICON[readMediaSubject(input)];
  if (normalizedName(name) === FFF_GREP_TOOL_NAME) return TextSearchIcon;
  if (normalizedName(name) === UI_PROJECT_LIST_TOOL_NAME)
    return FolderSearchIcon;
  if (normalizedName(name) === ACTIVATE_PINE_OPS_TOOL_NAME)
    return AppWindowIcon;
  const orchestrator = orchestratorOperation(name);
  if (orchestrator) return ORCHESTRATOR_OPERATION_ICON[orchestrator];
  const skillOperation = skillOperationKey(name);
  if (skillOperation) return SKILL_OPERATION_ICON[skillOperation];
  const mediaOperation = mediaOperationKey(name);
  if (mediaOperation) return MEDIA_OPERATION_ICON[mediaOperation];
  return TOOL_KIND_ICON[toolKind(name)];
}

export interface ToolIcon {
  key: string;
  component: Component;
  denied: boolean;
}

/**
 * The icons that sum up a run of tool calls, in the order the calls first
 * used them: a tool used several times shows its icon once.
 */
export function toolIcons(
  tools: readonly { name: string; denied?: boolean }[],
): ToolIcon[] {
  const icons: ToolIcon[] = [];
  const seen = new Set<Component>();
  for (const { name, denied = false } of tools) {
    const component = denied ? ShieldBanIcon : toolIconForName(name);
    if (seen.has(component)) continue;
    seen.add(component);
    icons.push({ key: denied ? "denied" : name, component, denied });
  }
  return icons;
}

const PROJECT_TOOL_NAMES = [
  UI_PROJECT_LIST_TOOL_NAME,
  UI_SESSION_TELEPORT_TOOL_NAME,
  UI_PROJECT_CREATE_TOOL_NAME,
  UI_PROJECT_UPDATE_TOOL_NAME,
  UI_PROJECT_DELETE_TOOL_NAME,
  REQUEST_FOLDER_ACCESS_TOOL_NAME,
] as const;

const SESSION_TOOL_NAMES = [
  UI_SESSION_SEARCH_TOOL_NAME,
  UI_SESSION_NEW_TOOL_NAME,
  UI_SESSION_TREE_TOOL_NAME,
  UI_SESSION_ORGANIZE_TOOL_NAME,
  UI_SESSION_RENAME_TOOL_NAME,
  UI_SESSION_DELETE_TOOL_NAME,
  UI_SESSION_RELATIVES_TOOL_NAME,
  UI_SESSION_READ_TOOL_NAME,
  UI_SESSION_SEND_TOOL_NAME,
  UI_SESSION_STOP_TOOL_NAME,
] as const;

function normalizedName(name: string): string {
  return currentToolName(name.toLowerCase().split(/[.:/]/).at(-1) ?? name);
}

export function toolKind(name: string): ToolKind {
  const normalized = normalizedName(name);
  if (
    normalized === "mcp" ||
    normalized === "mcpscript" ||
    normalized.startsWith("mcp__")
  )
    return "mcp";
  if (orchestratorOperation(normalized)) return "orchestrator";
  if (normalized === UI_PRESENT_FILE_TOOL_NAME) return "presentFile";
  if (normalized === UI_SUBMIT_ARTIFACT_TOOL_NAME) return "submitArtifact";
  if (normalized === UI_WORKBENCH_STATE_TOOL_NAME) return "workbenchState";
  if (
    normalized === UI_OPEN_GUIDE_TOOL_NAME ||
    (UI_WORKBENCH_TOOL_NAMES as readonly string[]).includes(normalized)
  )
    return "workbench";
  if ((PROJECT_TOOL_NAMES as readonly string[]).includes(normalized))
    return "project";
  if ((SESSION_TOOL_NAMES as readonly string[]).includes(normalized))
    return "session";
  if (
    normalized === ACTIVATE_AUTOMATION_AUTHORING_TOOL_NAME ||
    normalized.startsWith("automation_")
  )
    return "automation";
  if (
    normalized === ACTIVATE_MCP_AUTHORING_TOOL_NAME ||
    normalized.startsWith("mcp_config_")
  )
    return "mcpConfig";
  if (normalized === UI_LIST_MODELS_TOOL_NAME) return "model";
  if (normalized === TODO_TOOL_NAME) return "todo";
  if (normalized === DATETIME_TOOL_NAME) return "datetime";
  if (
    normalized === READ_LIVE_TRANSCRIPT_TOOL_NAME ||
    normalized === LIVE_CONTEXT_CAPTURE_TOOL_NAME
  )
    return "liveContext";
  if (normalized === RECALL_TOOL_NAME) return "recall";
  if ((MEMORY_TOOL_NAMES as readonly string[]).includes(normalized))
    return "memory";
  if ((BACKGROUND_TASK_TOOL_NAMES as readonly string[]).includes(normalized))
    return "background";
  if (normalized.startsWith("browser_")) return "browser";
  if (
    [
      "activate_computer_use",
      "request_computer_use_permissions",
      "install_pine_browser_extension",
      "list_apps",
      "get_app_state",
      "click",
      "right_click",
      "hover",
      "drag",
      "scroll",
      "type_text",
      "set_value",
      "select_text",
      "press_key",
      "activate_app",
      "screenshot",
      "zoom",
      "list_displays",
      "wait",
      "launch_app",
      "run_steps",
      "clipboard_read",
      "clipboard_write",
    ].includes(normalized)
  ) {
    return "computer";
  }
  if (
    [
      "bash",
      "powershell",
      "privileged_bash",
      "privileged_powershell",
      "exec",
      "execute",
      "shell",
    ].includes(normalized)
  ) {
    return "bash";
  }
  if (["edit", "apply_patch", "patch"].includes(normalized)) return "edit";
  if (["web_fetch", "fetch"].includes(normalized)) return "fetch";
  if (["read", "read_file", "view"].includes(normalized)) return "read";
  if (normalized === READ_MEDIA_TOOL_NAME) return "readMedia";
  if (["find", "grep"].includes(normalized)) return "fileSearch";
  if (["search", "web_search"].includes(normalized)) return "search";
  if (["write", "write_file", "create_file"].includes(normalized)) {
    return "write";
  }
  if (skillOperationKey(normalized)) return "skill";
  if (mediaOperationKey(normalized)) return "media";
  return "generic";
}

/** Whether a file search call looks for file names or for text in files. */
export function fileSearchOperation(name: string): "find" | "grep" {
  return normalizedName(name) === FFF_GREP_TOOL_NAME ? "grep" : "find";
}

export type AutomationOperation =
  | "activate"
  | "check"
  | "create"
  | "delete"
  | "get"
  | "list"
  | "pause"
  | "report"
  | "resume"
  | "runNow"
  | "update";

/** Which automation tool a call is, telling a create from an update and a
 * pause from a resume by the call's arguments. */
export function automationOperation(
  name: string,
  input: Record<string, unknown>,
): AutomationOperation {
  switch (normalizedName(name)) {
    case ACTIVATE_AUTOMATION_AUTHORING_TOOL_NAME:
      return "activate";
    case "automation_check":
      return "check";
    case "automation_save":
      return typeof input.id === "string" ? "update" : "create";
    case "automation_delete":
      return "delete";
    case "automation_get":
      return "get";
    case "automation_set_enabled":
      return input.enabled === false ? "pause" : "resume";
    case "automation_run_now":
      return "runNow";
    case "automation_report":
      return "report";
    default:
      return "list";
  }
}

export type McpConfigOperation =
  "activate" | "create" | "disable" | "enable" | "list" | "remove" | "update";

/** Which MCP configuration tool a call is. A save that replaced a server, or
 * renames one, is an update; the host says which once it has saved. */
export function mcpConfigOperation(
  name: string,
  input: Record<string, unknown>,
  output?: unknown,
): McpConfigOperation {
  switch (normalizedName(name)) {
    case ACTIVATE_MCP_AUTHORING_TOOL_NAME:
      return "activate";
    case MCP_CONFIG_SAVE_TOOL_NAME: {
      const details =
        typeof output === "object" && output !== null
          ? (output as { details?: { created?: unknown } }).details
          : undefined;
      return typeof input.previousName === "string" ||
        details?.created === false
        ? "update"
        : "create";
    }
    case MCP_CONFIG_SET_ENABLED_TOOL_NAME:
      return input.enabled === false ? "disable" : "enable";
    case MCP_CONFIG_REMOVE_TOOL_NAME:
      return "remove";
    case MCP_CONFIG_LIST_TOOL_NAME:
    default:
      return "list";
  }
}

export type MemoryOperation = "list" | "read" | "remove" | "save";

/** Which memory tool a call is. A read that names no note lists them all. */
export function memoryOperation(
  name: string,
  input: Record<string, unknown>,
): MemoryOperation {
  switch (normalizedName(name)) {
    case MEMORY_SAVE_TOOL_NAME:
      return "save";
    case MEMORY_REMOVE_TOOL_NAME:
      return "remove";
    case MEMORY_READ_TOOL_NAME:
    default:
      return typeof input.name === "string" && input.name ? "read" : "list";
  }
}

export function isRunningTool(toolCall: PineToolCall): boolean {
  return (
    !isDeniedTool(toolCall) &&
    (toolCall.status === "pending" || toolCall.status === "running")
  );
}

export function isDeniedTool(toolCall: PineToolCall): boolean {
  return toolCall.approval?.state === "denied";
}

/** Count tool calls grouped by kind, preserving only kinds that appear. */
export function countToolKinds(
  toolCalls: readonly PineToolCall[],
): Map<ToolKind, number> {
  const counts = new Map<ToolKind, number>();
  for (const toolCall of toolCalls) {
    const kind = toolKind(toolCall.name);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  return counts;
}
