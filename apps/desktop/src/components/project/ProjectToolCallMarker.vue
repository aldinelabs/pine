<script setup lang="ts">
import {
  AlertCircleIcon,
  CheckIcon,
  CircleHelpIcon,
  CircleStopIcon,
  EyeIcon,
  ShieldBanIcon,
} from "@lucide/vue";
import { getActivePinia } from "pinia";
import { createReusableTemplate } from "@vueuse/core";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import {
  isTaskDetails,
  sanitizeTaskText,
  TASK_STATUSES,
  type TaskStatus,
} from "@pine/rpiv-todo";
import {
  BG_KILL_TOOL_NAME,
  BG_LOGS_TOOL_NAME,
  BG_STATUS_TOOL_NAME,
} from "@pine/pi-background-tasks";
import { useProjectDisplayName } from "@/composables/useProjectDisplayName";
import { countLines, countNonEmptyLines } from "@/lib/lineCount";
import {
  ACTIVATE_PINE_OPS_TOOL_NAME,
  UI_PROJECT_LIST_TOOL_NAME,
  UI_PROJECT_CREATE_TOOL_NAME,
  UI_PROJECT_DELETE_TOOL_NAME,
  UI_PROJECT_UPDATE_TOOL_NAME,
  UI_SESSION_DELETE_TOOL_NAME,
  UI_SESSION_ORGANIZE_TOOL_NAME,
  UI_SESSION_READ_TOOL_NAME,
  UI_SESSION_RELATIVES_TOOL_NAME,
  UI_SESSION_RENAME_TOOL_NAME,
  UI_SESSION_SEARCH_TOOL_NAME,
  UI_SESSION_SEND_TOOL_NAME,
  UI_SESSION_STOP_TOOL_NAME,
  UI_SESSION_TREE_TOOL_NAME,
  currentToolName,
  UI_OPEN_GUIDE_TOOL_NAME,
  UI_PRESENT_FILE_TOOL_NAME,
} from "@/shared/agent";
import type { AppLocale } from "@/app/i18n";
import { isHelpTopicId, resolveHelpTopic } from "@/app/help";
import {
  REQUEST_FOLDER_ACCESS_TOOL_NAME,
  isFolderGrant,
} from "@/shared/folderAccess";
import { LIVE_CONTEXT_CAPTURE_TOOL_NAME } from "@/shared/liveContextAgent";
import { sessionSearchQuery } from "@/shared/sessions";
import { useProjectStore } from "@/stores/project";
import { formatTimeSpan, formatTimestamp } from "@/lib/annotationLocation";
import { webDataJson } from "@/shared/webData";
import { formatKeyCombo } from "@/lib/keyComboLabel";
import { useSessionStore } from "@/stores/session";
import type { PineToolCall } from "@/shared/sessions";
import {
  UI_WORKBENCH_ARRANGE_TOOL_NAME,
  UI_WORKBENCH_CLOSE_TOOL_NAME,
  UI_WORKBENCH_STATE_TOOL_NAME,
  isWorkbenchPanel,
} from "@/shared/workbench";
import ProjectToolCallDialog from "./ProjectToolCallDialog.vue";
import {
  automationOperation,
  fileSearchOperation,
  mcpConfigOperation,
  memoryOperation,
  isDeniedTool,
  isRunningTool,
  mediaOperationKey,
  readMediaSubject,
  skillOperationKey,
  toolIconForName,
  orchestratorOperation,
  toolKind,
} from "./toolKinds";

const props = defineProps<{
  toolCall: PineToolCall;
  /** Nearby calls let Computer Use markers resolve element ids against the
   * latest accessibility-tree snapshot (for example, e133 → Button
   * "Show Detail"). */
  contextToolCalls?: readonly PineToolCall[];
  /** Nested rows repeat the folded header's kind icons, so they fall back
   * to a plain check once the call succeeds. */
  nested?: boolean;
  /** A nested row that keeps its kind icon once the call succeeds, where no
   * header above it shows the icons. */
  kindIcon?: boolean;
  /** The call is being held by the auto-reviewer (auto-approve). */
  reviewing?: boolean;
  /** The call is waiting for the user's decision (Let Me Review mode). */
  awaitingApproval?: boolean;
  /** Only the label's text, for the Orchestrator's typing bubble. */
  labelOnly?: boolean;
  /** With labelOnly: the label's parts styled as the marker shows them
   * (operation, monospace target, favicon, edit counts), for one line. A
   * failure is not tinted: the line around it marks it. */
  styled?: boolean;
  /** Open a project file in Pine when the tool view resolves to a file action. */
  openFile?: (
    path: string,
    toolCall: PineToolCall,
  ) => boolean | Promise<boolean>;
}>();
const { t, locale } = useI18n();
const [DefineLabel, ReuseLabel] = createReusableTemplate();
// Markers also render outside the app shell (dialogs, previews) without Pinia.
const projectStore = getActivePinia() ? useProjectStore() : null;
const sessionStore = getActivePinia() ? useSessionStore() : null;
const projectDisplayName = useProjectDisplayName();

function normalizedToolName(name: string): string {
  return currentToolName(name.toLowerCase().split(/[.:/]/).at(-1) ?? name);
}

function isAskUserQuestionTool(name: string): boolean {
  return ["ask_user_question", "ask_user_questions"].includes(
    normalizedToolName(name),
  );
}

function isPresentFileTool(name: string): boolean {
  return normalizedToolName(name) === UI_PRESENT_FILE_TOOL_NAME;
}

/**
 * A submission's label and the file names it lists: the accepted files once
 * it completed (with how many of the requested ones), the requested files
 * while it runs or after it failed.
 */
function submitArtifactSummary(
  input: Record<string, unknown>,
  output: unknown,
  status: "running" | "complete" | "error",
): {
  key: string;
  count: number;
  total: number;
  names: string[];
  /** Every name is a title the agent gave, not a file name. */
  titled: boolean;
} {
  const requested = Array.isArray(input.files)
    ? input.files.flatMap((file) => {
        const path = firstString(inputRecord(file), ["path"]);
        return path ? [path] : [];
      })
    : [];
  const requestedNames = requested.map(filename);
  if (status !== "complete")
    return {
      key: status === "error" ? "error" : "running",
      count: requested.length,
      total: requested.length,
      names: requestedNames,
      titled: false,
    };
  const details = inputRecord(inputRecord(output).details);
  const accepted = Array.isArray(details.files)
    ? details.files.map((file) => inputRecord(file))
    : [];
  const rejected = Array.isArray(details.rejected)
    ? details.rejected.length
    : 0;
  return {
    key: rejected > 0 ? "partial" : "complete",
    count: accepted.length,
    total: accepted.length + rejected,
    names: accepted.flatMap((file) => {
      const path = firstString(file, ["path"]);
      const name = firstString(file, ["title"]) ?? (path && filename(path));
      return name ? [name] : [];
    }),
    titled:
      accepted.length > 0 &&
      accepted.every((file) => firstString(file, ["title"])),
  };
}

/** Reads a workbench call as a sentence, distinguishing inspection from edits. */
function workbenchLabel(
  name: string,
  input: Record<string, unknown>,
  state: "complete" | "error" | "running",
  t: (key: string, values?: Record<string, unknown>) => string,
  locale: string,
): string {
  const panelName = (value: unknown) =>
    isWorkbenchPanel(value) ? t(`project.workbench.panels.${value}`) : "";
  const base = "project.transcript.tools.workbench";
  const tool = normalizedToolName(name);
  if (tool === UI_WORKBENCH_STATE_TOOL_NAME) return t(`${base}.state.${state}`);
  if (tool === UI_OPEN_GUIDE_TOOL_NAME)
    return isHelpTopicId(input.topic)
      ? t(`${base}.guide.${state}`, {
          guide: resolveHelpTopic(input.topic, locale as AppLocale).title,
        })
      : t(`${base}.guideUnknown.${state}`);
  if (tool === UI_WORKBENCH_ARRANGE_TOOL_NAME) {
    const panels = [input.top, input.bottom].filter(isWorkbenchPanel);
    const [top, bottom] = panels;
    if (state !== "complete" || !top) return t(`${base}.arrange.${state}`);
    return bottom && bottom !== top
      ? t(`${base}.arrange.complete`, {
          top: panelName(top),
          bottom: panelName(bottom),
        })
      : t(`${base}.arrange.completeSingle`, { panel: panelName(top) });
  }
  if (tool === UI_WORKBENCH_CLOSE_TOOL_NAME)
    return isWorkbenchPanel(input.panel)
      ? t(`${base}.closeCard.${state}`, { panel: panelName(input.panel) })
      : t(`${base}.close.${state}`);
  return t(`${base}.open.${state}`, { panel: panelName(input.panel) });
}

/** Activation tools read as one sentence, keyed by their i18n group. */
function activationKey(
  name: string,
): "activateComputerUse" | "activatePineOps" | undefined {
  const normalized = normalizedToolName(name);
  if (normalized === "activate_computer_use") return "activateComputerUse";
  if (normalized === ACTIVATE_PINE_OPS_TOOL_NAME) return "activatePineOps";
  return undefined;
}

function mcpOperation(name: string, input: Record<string, unknown>): string {
  if (normalizedToolName(name) === "mcpscript") return "script";
  if (
    typeof input.tool === "string" ||
    normalizedToolName(name).startsWith("mcp__")
  )
    return "call";
  if (typeof input.search === "string") return "search";
  if (typeof input.connect === "string") return "connect";
  if (typeof input.describe === "string") return "describe";
  if (typeof input.instructions === "string") return "instructions";
  if (typeof input.action === "string") return "action";
  return "status";
}

function mcpTarget(name: string, input: Record<string, unknown>): string {
  const normalizedName = normalizedToolName(name);
  const server =
    firstString(input, ["server"]) ??
    (normalizedName.startsWith("mcp__")
      ? normalizedName.slice("mcp__".length)
      : undefined);
  const tool = firstString(input, ["tool"]);
  if (tool) return server ? `${server}.${tool}` : tool;
  const target = firstString(input, [
    "search",
    "connect",
    "describe",
    "instructions",
    "action",
  ]);
  if (target) return target;
  return server ?? "";
}

/** First generated media path reported by image/video tools, as a file name. */
function generatedMediaFileName(output: unknown): string | undefined {
  const details = inputRecord(inputRecord(output).details);
  const files = Array.isArray(details.files) ? details.files : [];
  const first = files[0];
  if (typeof first !== "object" || first === null || Array.isArray(first)) {
    return undefined;
  }
  const filePath = (first as Record<string, unknown>).path;
  return typeof filePath === "string" ? filename(filePath) : undefined;
}

/** The prompt that produced a media generation call, compacted for the row. */
function mediaPrompt(input: Record<string, unknown>): string | undefined {
  const prompt = firstString(input, ["prompt"]);
  return prompt ? compactInline(prompt) : undefined;
}

const COMPUTER_USE_OPERATION_KEYS: Record<string, string> = {
  request_computer_use_permissions: "requestPermissions",
  install_pine_browser_extension: "installExtension",
  list_apps: "listApps",
  get_app_state: "getAppState",
  click: "click",
  type_text: "typeText",
  press_key: "pressKey",
  scroll: "scroll",
  activate_app: "activateApp",
  screenshot: "screenshot",
  list_displays: "listDisplays",
  right_click: "rightClick",
  drag: "drag",
  set_value: "setValue",
  browser_open_tab: "browserOpenTab",
  browser_list_tabs: "browserListTabs",
  browser_use_tab: "browserUseTab",
  browser_release_tab: "browserReleaseTab",
  browser_select_tab: "browserSelectTab",
  browser_close_tab: "browserCloseTab",
  browser_snapshot: "browserSnapshot",
  browser_click: "browserClick",
  browser_type: "browserType",
  browser_press_key: "browserPressKey",
  browser_close_all_tabs: "browserCloseAllTabs",
  browser_navigate: "browserNavigate",
  zoom: "zoom",
  hover: "hover",
  wait: "wait",
  select_text: "selectText",
};

function computerUseOperationKey(name: string): string | undefined {
  return COMPUTER_USE_OPERATION_KEYS[normalizedToolName(name)];
}

type ComputerUseTargetPlacement =
  | "app"
  | "display"
  | "direction"
  | "drag"
  | "element"
  | "key"
  | "tab"
  | "url"
  | "coordinates"
  | "none";

const COMPUTER_USE_TARGET_PLACEMENTS: Record<
  string,
  ComputerUseTargetPlacement
> = {
  getAppState: "app",
  click: "element",
  activateApp: "app",
  screenshot: "app",
  browserSnapshot: "tab",
};

const COMPUTER_USE_OPERATION_PARAMETER_KEYS: Partial<
  Record<string, "app" | "target">
> = {
  getAppState: "app",
  click: "target",
  activateApp: "app",
  screenshot: "app",
  browserSnapshot: "target",
};

function computerUseOperationVariant(
  operationKey: string,
  input: Record<string, unknown>,
  target: string | undefined,
): "NoApp" | "NoTarget" | undefined {
  const parameterKey = COMPUTER_USE_OPERATION_PARAMETER_KEYS[operationKey];
  if (parameterKey === "app" && !appDisplayName(input)) return "NoApp";
  if (parameterKey === "target" && !target) return "NoTarget";
  return undefined;
}

type TodoOperation =
  | "create"
  | "start"
  | "complete"
  | "reopen"
  | "update"
  | "delete"
  | "get"
  | "list"
  | "clear";

type BackgroundOperation = "run" | "status" | "logs" | "kill";

function backgroundOperation(name: string): BackgroundOperation {
  const normalized = name.toLowerCase().split(/[.:/]/).at(-1) ?? name;
  if (normalized === BG_STATUS_TOOL_NAME) return "status";
  if (normalized === BG_LOGS_TOOL_NAME) return "logs";
  if (normalized === BG_KILL_TOOL_NAME) return "kill";
  return "run";
}

/** The task a background call is about: its name, else the id it named. */
function backgroundTarget(
  operation: BackgroundOperation,
  input: Record<string, unknown>,
  output: unknown,
): string {
  if (operation === "status") return "";
  const task = inputRecord(inputRecord(inputRecord(output).details).task);
  return (
    firstString(task, ["name"]) ??
    firstString(
      input,
      operation === "run" ? ["name", "description"] : ["taskId"],
    ) ??
    ""
  );
}

/** A status change reads as its own verb ("Completed todo …"). */
function todoOperation(input: Record<string, unknown>): TodoOperation {
  const action = firstString(input, ["action"]);
  if (action === "update") {
    const status = firstString(input, ["status"]);
    if (status === "in_progress") return "start";
    if (status === "completed") return "complete";
    if (status === "pending") return "reopen";
    if (status === "deleted") return "delete";
    return "update";
  }
  return action === "create" ||
    action === "delete" ||
    action === "get" ||
    action === "list" ||
    action === "clear"
    ? action
    : "update";
}

/**
 * The subject a todo call is about. Updates name a task by id, so the subject
 * comes from the result's snapshot, falling back to `#id` like upstream.
 */
function todoTarget(input: Record<string, unknown>, output: unknown): string {
  const action = firstString(input, ["action"]);
  if (action === "create") {
    // A batch create names its steps in order.
    const subjects = Array.isArray(input.tasks)
      ? input.tasks.flatMap(
          (item) => firstString(inputRecord(item), ["subject"]) ?? [],
        )
      : [firstString(input, ["subject"]) ?? ""];
    return compactInline(sanitizeTaskText(subjects.join(" · ")));
  }
  if (action === "list") {
    const status = firstString(input, ["status"]);
    return status && TASK_STATUSES.includes(status as TaskStatus)
      ? t(`project.todos.statuses.${status}`)
      : "";
  }
  if (typeof input.id !== "number") return "";
  const details = inputRecord(output).details;
  const subject = isTaskDetails(details)
    ? details.tasks.find((task) => task.id === input.id)?.subject
    : undefined;
  return subject ? compactInline(sanitizeTaskText(subject)) : `#${input.id}`;
}

/** Tools whose meaning is more specific than their generic kind. */
function toolIcon({ name, input }: PineToolCall) {
  if (isAskUserQuestionTool(name)) return CircleHelpIcon;
  if (isPresentFileTool(name)) return EyeIcon;
  return toolIconForName(name, input);
}

const kindIcon = computed(() => toolIcon(props.toolCall));

const isRunning = computed(() => isRunningTool(props.toolCall));
const isDenied = computed(() => isDeniedTool(props.toolCall));
/** Cut off by the user's stop: shown apart from a failure, not as one. */
const isStopped = computed(
  () => props.toolCall.stopped === true && !isDenied.value,
);

function inputRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "string") {
    try {
      const parsed: unknown = JSON.parse(value);
      return inputRecord(parsed);
    } catch {
      return {};
    }
  }
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function firstString(
  record: Record<string, unknown>,
  keys: readonly string[],
): string | undefined {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

/** The session a call acts on, by title. Empty while Pine does not know the
 * session, such as when the lookup failed: "untitled" would be wrong there. */
function sessionTarget(
  known: { name?: string } | undefined,
  details: Record<string, unknown>,
): string {
  const title = known?.name || firstString(details, ["title"]);
  if (title) return title;
  return known || firstString(details, ["sessionId"])
    ? t("project.transcript.sessionNotice.untitled")
    : "";
}

/** The automation a call acts on, by name: from the definition it sends, or
 * the one the host returned. Ids alone are not worth showing. */
function automationTarget(
  input: Record<string, unknown>,
  output: unknown,
): string {
  const details = inputRecord(inputRecord(output).details);
  const automation = inputRecord(details.automation);
  return (
    firstString(inputRecord(input.spec), ["name"]) ??
    firstString(automation, ["name"]) ??
    firstString(inputRecord(automation.spec), ["name"]) ??
    firstString(details, ["name"]) ??
    ""
  );
}

function compactInline(value: string, maxLength = 80): string {
  const normalized = value.replaceAll(/\s+/g, " ").trim();
  const characters = Array.from(normalized);
  return characters.length > maxLength
    ? `${characters.slice(0, maxLength - 1).join("")}…`
    : normalized;
}

/** One line, whole: a page title is cut only where the marker runs out. */
function singleLine(value: string): string {
  return value.replaceAll(/\s+/g, " ").trim();
}

function filename(value: string): string {
  return value.split(/[\\/]/).filter(Boolean).at(-1) ?? value;
}

function nonEmptyLineCount(value: unknown): number {
  return typeof value === "string" ? countNonEmptyLines(value) : 0;
}

function firstKey(record: Record<string, unknown>, keys: readonly string[]) {
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== null) return value;
  }
  return undefined;
}

function stringArray(record: Record<string, unknown>, key: string): string[] {
  const value = record[key];
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function webUrlLabel(value: string): string {
  try {
    const url = new URL(value);
    const path = url.pathname === "/" ? "" : url.pathname;
    return compactInline(`${url.protocol}//${url.host}${path}`, 72);
  } catch {
    return t("project.transcript.toolParams.invalidUrl");
  }
}

function toolOutputText(value: unknown): string | undefined {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (parsed !== value) return toolOutputText(parsed);
      } catch {
        // Treat non-JSON strings as ordinary tool output below.
      }
    }
    return value;
  }
  if (Array.isArray(value)) {
    const text = value
      .map((part) => toolOutputText(part))
      .filter((part): part is string => part !== undefined)
      .join("\n");
    return text || undefined;
  }
  const record = inputRecord(value);
  if (typeof record.text === "string") return record.text;
  if (record.content !== undefined) return toolOutputText(record.content);
  return undefined;
}

function questionnaireAnswerCount(output: unknown): number {
  const answers = inputRecord(inputRecord(output).details).answers;
  return Array.isArray(answers) ? answers.length : 0;
}

function webResponseFromOutput(output: unknown): Record<string, unknown> {
  const direct = inputRecord(output);
  if (Array.isArray(direct.results)) return direct;

  const text = toolOutputText(output);
  if (!text) return {};
  try {
    return inputRecord(JSON.parse(webDataJson(text)?.json ?? text));
  } catch {
    return {};
  }
}

function pageTitleFromText(output: unknown): string | undefined {
  const text = toolOutputText(output);
  if (!text) return undefined;
  const titleMatch = text.match(/"title"\s*:\s*"((?:\\.|[^"\\])*)"/u);
  if (!titleMatch) return undefined;
  try {
    const title = JSON.parse(`"${titleMatch[1]}"`) as unknown;
    return typeof title === "string" && title.trim()
      ? singleLine(title)
      : undefined;
  } catch {
    return undefined;
  }
}

function webFetchPageTitle(output: unknown): string | undefined {
  const details = inputRecord(inputRecord(output).details);
  const detailTitle = firstString(details, ["pageTitle"]);
  if (detailTitle) {
    return singleLine(detailTitle);
  }

  const response = webResponseFromOutput(output);
  const firstResult = Array.isArray(response.results)
    ? response.results.find(
        (result): result is Record<string, unknown> =>
          typeof result === "object" &&
          result !== null &&
          !Array.isArray(result),
      )
    : undefined;
  const title = firstResult && firstString(firstResult, ["title"]);
  return title ? singleLine(title) : pageTitleFromText(output);
}

function webFetchFaviconDataUrl(output: unknown): string | undefined {
  const details = inputRecord(inputRecord(output).details);
  const faviconDataUrl = firstString(details, ["faviconDataUrl"]);
  return faviconDataUrl &&
    faviconDataUrl.length <= 64 * 1024 &&
    /^data:image\/(?:gif|jpeg|png|webp|x-icon|vnd\.microsoft\.icon);base64,[\w+/]*={0,2}$/u.test(
      faviconDataUrl,
    )
    ? faviconDataUrl
    : undefined;
}

function formatRecency(minutes: number): string {
  const totalMinutes = Number.isFinite(minutes)
    ? Math.max(0, Math.round(minutes))
    : 0;
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const remainingMinutes = totalMinutes % 60;
  const parts: string[] = [];

  if (days > 0) {
    parts.push(
      t("project.transcript.toolParams.searchRecencyUnits.days", {
        count: days,
      }),
    );
  }
  if (hours > 0) {
    parts.push(
      t("project.transcript.toolParams.searchRecencyUnits.hours", {
        count: hours,
      }),
    );
  }
  if (remainingMinutes > 0 || parts.length === 0) {
    parts.push(
      t("project.transcript.toolParams.searchRecencyUnits.minutes", {
        count: remainingMinutes,
      }),
    );
  }

  return t("project.transcript.toolParams.searchRecency", {
    value: parts.join(" "),
  });
}

function searchDomainTypeLabel(value: string): string {
  const key = {
    web: "web",
    news: "news",
    research_paper: "researchPaper",
  }[value];
  return key ? t(`project.transcript.toolParams.searchTypes.${key}`) : value;
}

function webSearchTarget(input: Record<string, unknown>): string | undefined {
  // Conversations saved up to Pine 0.30 have one `query`.
  const query =
    stringArray(input, "search_queries").join(" / ") ||
    firstString(input, ["query"]);
  if (!query) return undefined;

  const mainParts: string[] = [];
  if (typeof input.recency_minutes === "number") {
    mainParts.push(formatRecency(input.recency_minutes));
  }
  mainParts.push(query);

  const qualifiers: string[] = [];
  const domainType = firstString(input, ["domain_type"]);
  if (domainType) {
    mainParts.push(
      t("project.transcript.toolParams.searchDomainTypeSuffix", {
        value: searchDomainTypeLabel(domainType),
      }),
    );
  }
  const includedDomains = stringArray(input, "include_domains");
  if (includedDomains.length > 0) {
    qualifiers.push(
      t("project.transcript.toolParams.searchIncludedDomain", {
        value: includedDomains[0],
      }),
    );
    if (includedDomains.length > 1) {
      qualifiers.push(
        t("project.transcript.toolParams.searchMoreSites", {
          count: includedDomains.length - 1,
        }),
      );
    }
  }
  if (typeof input.page === "number" && input.page > 0) {
    qualifiers.push(
      t("project.transcript.toolParams.searchPage", {
        value: Math.round(input.page),
      }),
    );
  }
  return compactInline([mainParts.join(" "), ...qualifiers].join(" · "), 120);
}

function webFetchTarget(
  input: Record<string, unknown>,
  output: unknown,
): string | undefined {
  const urls = stringArray(input, "urls");
  if (urls.length === 0) return undefined;

  const firstUrl = webFetchPageTitle(output) ?? webUrlLabel(urls[0]);
  const target =
    urls.length > 1
      ? `${firstUrl} ${t("project.transcript.toolParams.fetchMoreUrls", {
          count: urls.length - 1,
        })}`
      : firstUrl;
  const qualifiers: string[] = [];
  const highlights = input.highlights;
  if (typeof highlights === "object" && highlights !== null) {
    const highlightQuery = firstString(highlights as Record<string, unknown>, [
      "query",
    ]);
    if (highlightQuery) {
      qualifiers.push(
        t("project.transcript.toolParams.fetchHighlights", {
          value: compactInline(highlightQuery, 48),
        }),
      );
    }
  }
  return compactInline(
    qualifiers.length > 0 ? `${target} · ${qualifiers.join(" · ")}` : target,
    120,
  );
}

function escapeRegExp(value: string): string {
  return value.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function accessibilityElementLabel(
  elementId: string,
  contextToolCalls: readonly PineToolCall[],
  currentToolCallId?: string,
): string | undefined {
  const pattern = new RegExp(
    `\\[${escapeRegExp(elementId)}\\]\\s+([^\\n]+)`,
    "u",
  );
  const currentIndex = currentToolCallId
    ? contextToolCalls.findIndex((call) => call.id === currentToolCallId)
    : -1;
  const endIndex =
    currentIndex >= 0 ? currentIndex - 1 : contextToolCalls.length - 1;
  for (let index = endIndex; index >= 0; index--) {
    const call = contextToolCalls[index];
    if (normalizedToolName(call.name) !== "get_app_state") continue;
    const tree = toolOutputText(call.output);
    const match = tree?.match(pattern);
    if (match?.[1]?.trim()) return compactInline(match[1]);
  }
  return undefined;
}

function elementIdFromInput(
  input: Record<string, unknown>,
): string | undefined {
  return firstString(input, ["element_id", "from_element_id", "to_element_id"]);
}

function appDisplayName(input: Record<string, unknown>): string | undefined {
  const app = firstString(input, ["app"]);
  if (!app) return undefined;
  return app.match(/^(.+?)\s+\[[^\]]+\](?:\s+pid=\d+)?/u)?.[1] ?? app;
}

function computerUseTarget(
  name: string,
  input: Record<string, unknown>,
  contextToolCalls: readonly PineToolCall[],
  currentToolCallId?: string,
): string {
  const parts: string[] = [];
  const normalized = normalizedToolName(name);
  // A key press shows the whole combo the agent asked for ("⌘ + F"), not
  // just the key or the tab it went to.
  if (
    (normalized === "press_key" || normalized === "browser_press_key") &&
    typeof input.key === "string" &&
    input.key.trim()
  ) {
    return formatKeyCombo(
      input.key,
      Array.isArray(input.modifiers) ? input.modifiers : [],
      window.pine?.platform ?? "darwin",
    );
  }
  const app = appDisplayName(input);
  const url = firstString(input, ["url"]);
  const element = firstString(input, [
    "element_id",
    "from_element_id",
    "to_element_id",
  ]);
  if (app) parts.push(app);
  else if (url) parts.push(webUrlLabel(url));
  else if (
    ["browser_select_tab", "browser_close_tab"].includes(normalized) &&
    typeof input.index === "number"
  ) {
    parts.push(`tab ${Math.round(input.index)}`);
  } else if (typeof input.index === "number") {
    parts.push(`element ${Math.round(input.index)}`);
  } else if (typeof input.tab_id === "number") {
    parts.push(`tab ${input.tab_id}`);
  } else if (element) {
    parts.push(
      accessibilityElementLabel(element, contextToolCalls, currentToolCallId) ??
        element,
    );
  } else if (typeof input.display === "number") {
    parts.push(`display ${input.display}`);
  } else if (typeof input.key === "string") parts.push(input.key);
  else if (typeof input.direction === "string") parts.push(input.direction);
  else if (typeof input.x === "number" && typeof input.y === "number") {
    parts.push(`${Math.round(input.x)}, ${Math.round(input.y)}`);
  }
  return compactInline(parts.join(" · "), 120);
}

function computerUseTargetMono(
  input: Record<string, unknown>,
  contextToolCalls: readonly PineToolCall[],
  currentToolCallId?: string,
): boolean {
  const element = elementIdFromInput(input);
  if (
    element &&
    accessibilityElementLabel(element, contextToolCalls, currentToolCallId)
  )
    return false;
  return (
    typeof input.element_id === "string" ||
    typeof input.from_element_id === "string" ||
    typeof input.to_element_id === "string" ||
    typeof input.key === "string" ||
    (typeof input.x === "number" && typeof input.y === "number")
  );
}

function computerUseEmbeddedTarget(
  operationKey: string,
  input: Record<string, unknown>,
  target: string,
): string | undefined {
  switch (COMPUTER_USE_TARGET_PLACEMENTS[operationKey]) {
    case "app":
      return (
        appDisplayName(input) ||
        (target
          ? target
          : t("project.transcript.tools.computerOperations.screen"))
      );
    case "display":
      return typeof input.display === "number"
        ? `display ${Math.round(input.display)}`
        : undefined;
    case "direction":
      return firstString(input, ["direction"]);
    case "drag": {
      const from = firstString(input, ["from_element_id"]);
      const to = firstString(input, ["to_element_id"]);
      return from && to ? `${from} → ${to}` : target || undefined;
    }
    case "element":
    case "key":
    case "tab":
    case "url":
    case "coordinates":
      return target || undefined;
    case "none":
    default:
      return undefined;
  }
}

/**
 * Mirrors read's line-window semantics: offset-only means "from this line
 * onward", while a supplied limit makes the inclusive end line knowable.
 */
function readRangeSuffix(input: Record<string, unknown>): string {
  const offset = input.offset;
  const limit = input.limit;
  if (typeof offset !== "number" && typeof limit !== "number") return "";
  const start =
    typeof offset === "number" ? Math.max(1, Math.round(offset)) : 1;
  const end =
    typeof limit === "number" && limit > 0
      ? start + Math.round(limit) - 1
      : undefined;
  return end === undefined ? `:${start}` : `:${start}-${end}`;
}

/** The stretch of a video a `read_media` call asked for, if not all of it. */
function readMediaRange(
  input: Record<string, unknown>,
  details: Record<string, unknown>,
): string {
  const from = input.start_seconds;
  const to = input.end_seconds;
  if (typeof from !== "number" && typeof to !== "number") return "";
  const start = typeof from === "number" ? from : 0;
  // The result says where the range really ended.
  const end = typeof details.endSeconds === "number" ? details.endSeconds : to;
  return typeof end === "number"
    ? ` ${formatTimeSpan(start, end)}`
    : ` ${formatTimestamp(start)}–`;
}

/** What a `recall` call looked up: its query, touched files, or entries. */
function recallTarget(input: Record<string, unknown>): string {
  const query = firstString(input, ["query"]);
  if (query) return compactInline(query);
  if (input.mode === "touched") {
    return t("project.transcript.tools.recallTargets.touched");
  }
  const expand = Array.isArray(input.expand)
    ? input.expand.filter((value) => typeof value === "number")
    : [];
  if (expand.length) return expand.map((index) => `#${index}`).join(", ");
  return t("project.transcript.tools.recallTargets.recent");
}

/** Per-hunk tally of touched lines (streaming-safe). */
function editDiff(
  input: Record<string, unknown>,
): { added: number; removed: number } | undefined {
  const edits = input.edits;
  if (!Array.isArray(edits)) return undefined;
  let added = 0;
  let removed = 0;
  for (const edit of edits) {
    if (typeof edit !== "object" || edit === null) continue;
    const record = edit as Record<string, unknown>;
    added += nonEmptyLineCount(
      firstKey(record, ["newText", "newStr", "new_string"]),
    );
    removed += nonEmptyLineCount(
      firstKey(record, ["oldText", "oldStr", "old_string"]),
    );
  }
  return added || removed ? { added, removed } : undefined;
}

const editDiffCount = computed(() =>
  toolKind(props.toolCall.name) === "edit"
    ? editDiff(inputRecord(props.toolCall.input))
    : undefined,
);

// The write tool streams its `content` argument as the model generates it, so
// counting the newlines already in the argument shows a live "lines written"
// progress count that climbs as the file is composed.
const writeLineCount = computed(() => {
  if (toolKind(props.toolCall.name) !== "write") return undefined;
  const content = inputRecord(props.toolCall.input).content;
  return typeof content === "string" && content
    ? countLines(content)
    : undefined;
});

const presentation = computed(() => {
  const kind = toolKind(props.toolCall.name);
  const input = inputRecord(props.toolCall.input);
  const description = firstString(input, ["description", "summary"]);
  const path = firstString(input, ["path", "filePath", "file_path"]);
  const command = firstString(input, ["command", "cmd"]);
  const query = firstString(input, ["pattern", "query", "search"]);
  const purpose =
    kind === "search" || kind === "fetch"
      ? firstString(input, ["objective", "purpose"])
      : undefined;
  const compactPurpose = purpose ? compactInline(purpose, 96) : undefined;
  const faviconDataUrl =
    kind === "fetch"
      ? webFetchFaviconDataUrl(props.toolCall.output)
      : undefined;
  const suffix = kind === "read" ? readRangeSuffix(input) : "";
  const skillName = kind === "skill" ? firstString(input, ["name"]) : undefined;
  const skillScope =
    kind === "skill" ? firstString(input, ["scope"]) : undefined;
  const skillScopeLabel =
    skillScope === "global"
      ? t("project.transcript.tools.skillScopes.global")
      : skillScope === "project"
        ? t("project.transcript.tools.skillScopes.project")
        : "";
  const skillOperation =
    kind === "skill" ? skillOperationKey(props.toolCall.name) : undefined;
  const searchTarget = kind === "search" ? webSearchTarget(input) : undefined;
  const target =
    kind === "mcp"
      ? mcpTarget(props.toolCall.name, input)
      : kind === "bash" && command
        ? compactInline(command)
        : kind === "search" && (searchTarget || query)
          ? (searchTarget ?? compactInline(query ?? ""))
          : kind === "fetch"
            ? (webFetchTarget(input, props.toolCall.output) ??
              props.toolCall.name)
            : kind === "computer" || kind === "browser"
              ? computerUseTarget(
                  props.toolCall.name,
                  input,
                  props.contextToolCalls ?? [],
                  props.toolCall.id,
                )
              : kind === "skill"
                ? skillOperation === "readResource" && path
                  ? skillName
                    ? `${skillName}/${path}`
                    : path
                  : skillName
                : kind === "media"
                  ? (generatedMediaFileName(props.toolCall.output) ??
                    mediaPrompt(input) ??
                    firstString(input, ["job_id"]) ??
                    firstString(
                      inputRecord(inputRecord(props.toolCall.output).details),
                      ["id"],
                    ) ??
                    "")
                  : path
                    ? `${filename(path)}${suffix}`
                    : kind === "recall"
                      ? recallTarget(input)
                      : kind === "memory"
                        ? (firstString(input, ["name"]) ?? "")
                        : props.toolCall.name;
  const targetMono =
    kind === "bash" ||
    kind === "read" ||
    kind === "readMedia" ||
    kind === "edit" ||
    kind === "write" ||
    kind === "skill" ||
    kind === "fileSearch" ||
    kind === "datetime" ||
    kind === "mcpConfig" ||
    kind === "memory" ||
    kind === "mcp" ||
    isPresentFileTool(props.toolCall.name) ||
    kind === "submitArtifact" ||
    ((kind === "computer" || kind === "browser") &&
      computerUseTargetMono(
        input,
        props.contextToolCalls ?? [],
        props.toolCall.id,
      ));
  const computerOperationKey =
    kind === "computer" || kind === "browser"
      ? computerUseOperationKey(props.toolCall.name)
      : undefined;
  const mediaSubject = readMediaSubject(input);
  const mediaOperation =
    kind === "media" ? mediaOperationKey(props.toolCall.name) : undefined;
  const operationPath = computerOperationKey
    ? `project.transcript.tools.computerOperations.${computerOperationKey}`
    : skillOperation
      ? `project.transcript.tools.skillOperations.${skillOperation}`
      : mediaOperation
        ? `project.transcript.tools.mediaOperations.${mediaOperation}`
        : undefined;
  // Review holds replace the tense label entirely: the reader must see that
  // the call is gated, not that it is running.
  const state = isDenied.value
    ? "denied"
    : props.reviewing
      ? "reviewing"
      : props.awaitingApproval
        ? "awaiting"
        : // A stopped call reads as what it was doing when the stop came.
          isRunning.value || isStopped.value
          ? "running"
          : props.toolCall.status === "error"
            ? "error"
            : "complete";
  if (isAskUserQuestionTool(props.toolCall.name)) {
    const summary =
      state === "complete"
        ? t("project.transcript.tools.questionnaire.complete", {
            count: questionnaireAnswerCount(props.toolCall.output),
          })
        : state === "error" || state === "denied"
          ? t("project.transcript.tools.questionnaire.error")
          : t("project.transcript.tools.questionnaire.running");
    return {
      before: summary,
      operation: undefined,
      separator: "",
      target: "",
      targetMono: false,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  const activation = activationKey(props.toolCall.name);
  if (activation) {
    return {
      before: t(
        `project.transcript.tools.${activation}.${state === "reviewing" ? "awaiting" : state}`,
      ),
      operation: undefined,
      separator: "",
      target: "",
      targetMono: false,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (state === "reviewing" || state === "awaiting" || state === "denied") {
    // The state name differs from its i18n key ("awaiting" →
    // "awaitingApproval"), so map it explicitly.
    const stateKey = state === "awaiting" ? "awaitingApproval" : state;
    return {
      // The gate label carries its own trailing separator so the target
      // reads as one sentence, e.g. "正在审核 读取文档目录：ls ~/Documents".
      before: t(`project.transcript.tools.${stateKey}`, {
        tool: operationPath
          ? t(`${operationPath}.label`)
          : kind === "readMedia"
            ? t(`project.transcript.tools.readMedia.${mediaSubject}.label`)
            : kind === "bash" && description
              ? compactInline(description)
              : t(`project.transcript.toolKinds.${kind}`),
      }),
      operation: undefined,
      separator: "",
      target: kind === "fileSearch" ? compactInline(query ?? "") : target,
      targetMono,
      purpose: compactPurpose,
      faviconDataUrl,
      after: "",
    };
  }
  if (kind === "background") {
    const operation = backgroundOperation(props.toolCall.name);
    return {
      before: t(
        `project.transcript.tools.background.${operation}.${state === "running" || state === "error" ? state : "complete"}`,
      ),
      operation: undefined,
      separator: "",
      target: backgroundTarget(operation, input, props.toolCall.output),
      targetMono: false,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "todo") {
    // The tool rejects bad calls in-band, so a completed call can still fail.
    const rejection = firstString(
      inputRecord(inputRecord(props.toolCall.output).details),
      ["error"],
    );
    if (state === "error" || rejection) {
      return {
        before: t("project.transcript.tools.todo.error"),
        operation: undefined,
        separator: "",
        target: rejection ?? "",
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    return {
      before: t(
        `project.transcript.tools.todo.${todoOperation(input)}.${state === "running" ? "running" : "complete"}`,
      ),
      operation: undefined,
      separator: "",
      target: todoTarget(input, props.toolCall.output),
      targetMono: false,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "fileSearch") {
    const operation = fileSearchOperation(props.toolCall.name);
    const tense = state === "running" || state === "error" ? state : "complete";
    const details = inputRecord(inputRecord(props.toolCall.output).details);
    const patterns = Array.isArray(input.patterns)
      ? input.patterns.filter((p): p is string => typeof p === "string")
      : [];
    const subject =
      firstString(input, ["pattern", "query"]) ?? patterns.join(" | ");
    const found =
      tense === "complete" && typeof details.total === "number"
        ? details.total > 0
          ? t("project.transcript.tools.fileSearch.found", {
              count: details.total,
            })
          : t("project.transcript.tools.fileSearch.none")
        : "";
    return {
      before: t(
        `project.transcript.tools.fileSearch.${operation}.${tense}.before`,
      ),
      operation: undefined,
      separator: "",
      target: compactInline(subject),
      targetMono,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: `${t(`project.transcript.tools.fileSearch.${operation}.${tense}.after`)}${found}`,
    };
  }
  if (kind === "liveContext") {
    const tense = state === "running" || state === "error" ? state : "complete";
    if (props.toolCall.name === LIVE_CONTEXT_CAPTURE_TOOL_NAME) {
      const action = firstString(input, ["action"]);
      return {
        before: t(
          `project.transcript.tools.liveContext.${
            action === "pause" || action === "resume" || action === "stop"
              ? action
              : "start"
          }.${tense}`,
        ),
        operation: undefined,
        separator: "",
        target: "",
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    const from = firstString(input, ["from"]);
    const to = firstString(input, ["to"]);
    const target = [
      from || to ? `${from ?? ""}–${to ?? ""}` : undefined,
      firstString(input, ["speaker"]),
      firstString(input, ["query"]),
    ]
      .filter(Boolean)
      .join(" · ");
    return {
      before: t(`project.transcript.tools.liveContext.read.${tense}`),
      operation: undefined,
      separator: target ? " " : "",
      target,
      targetMono: false,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "orchestrator") {
    const tense = state === "running" || state === "error" ? state : "complete";
    const operation = orchestratorOperation(props.toolCall.name) ?? "overview";
    // A dispatch names the task it hands over.
    const title =
      operation === "dispatch" ? (firstString(input, ["title"]) ?? "") : "";
    return {
      before: t(`project.transcript.tools.orchestrator.${operation}.${tense}`),
      operation: undefined,
      separator: title ? " " : "",
      target: title,
      targetMono: false,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "readMedia") {
    const details = inputRecord(inputRecord(props.toolCall.output).details);
    const key = `project.transcript.tools.readMedia.${mediaSubject}.${state}`;
    const frames =
      state === "complete" && typeof details.frames === "number"
        ? ` · ${t("project.transcript.tools.readMedia.frames", {
            count: details.frames,
          })}`
        : "";
    return {
      before: t(`${key}.before`),
      operation: undefined,
      separator: "",
      target: path
        ? `${filename(path)}${mediaSubject === "video" ? readMediaRange(input, details) : ""}`
        : "",
      targetMono,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: `${t(`${key}.after`)}${frames}`,
    };
  }
  if (kind === "datetime") {
    const tense = state === "running" || state === "error" ? state : "complete";
    const localIso = inputRecord(
      inputRecord(props.toolCall.output).details,
    ).localIso;
    const target =
      tense === "complete" && typeof localIso === "string" ? localIso : "";
    return {
      before: t(`project.transcript.tools.datetime.${tense}`),
      operation: undefined,
      separator: target ? " " : "",
      target,
      targetMono,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "automation" || kind === "model") {
    const tense = state === "running" || state === "error" ? state : "complete";
    if (kind === "model") {
      return {
        before: t(`project.transcript.tools.model.list.${tense}`),
        operation: undefined,
        separator: "",
        target: "",
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    const operation = automationOperation(props.toolCall.name, input);
    // A report that found nothing reads differently from one with findings.
    // A save the host refused (validation errors) did not create anything.
    const refused =
      inputRecord(inputRecord(props.toolCall.output).details).saved === false;
    const outcome =
      tense === "complete" && refused
        ? "error"
        : operation === "report" &&
            tense === "complete" &&
            input.status === "nothing"
          ? "nothing"
          : tense;
    return {
      before: t(`project.transcript.tools.automation.${operation}.${outcome}`),
      operation: undefined,
      separator: "",
      target:
        operation === "report"
          ? compactInline(firstString(input, ["summary"]) ?? "", 96)
          : operation === "activate" || operation === "list"
            ? ""
            : automationTarget(input, props.toolCall.output),
      targetMono: false,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "mcpConfig") {
    const tense = state === "running" || state === "error" ? state : "complete";
    const operation = mcpConfigOperation(
      props.toolCall.name,
      input,
      props.toolCall.output,
    );
    // A definition the tool refused (validation errors) saved nothing.
    const refused =
      inputRecord(inputRecord(props.toolCall.output).details).saved === false;
    return {
      before: t(
        `project.transcript.tools.mcpConfig.${operation}.${tense === "complete" && refused ? "error" : tense}`,
      ),
      operation: undefined,
      separator: "",
      target:
        operation === "activate" || operation === "list"
          ? ""
          : (firstString(input, ["name"]) ?? ""),
      targetMono,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "memory") {
    const tense = state === "running" || state === "error" ? state : "complete";
    return {
      before: t(
        `project.transcript.tools.memory.${memoryOperation(props.toolCall.name, input)}.${tense}`,
      ),
      operation: undefined,
      separator: "",
      target,
      targetMono,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "project") {
    const tense = state === "running" || state === "error" ? state : "complete";
    if (normalizedToolName(props.toolCall.name) === UI_PROJECT_LIST_TOOL_NAME) {
      return {
        before: t(`project.transcript.tools.project.list.${tense}`),
        operation: undefined,
        separator: "",
        target: "",
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    const details = inputRecord(inputRecord(props.toolCall.output).details);
    if (
      normalizedToolName(props.toolCall.name) ===
      REQUEST_FOLDER_ACCESS_TOOL_NAME
    ) {
      const granted = Array.isArray(details.granted)
        ? details.granted.filter(isFolderGrant)
        : [];
      const asked: unknown[] = Array.isArray(input.folders)
        ? input.folders
        : [];
      // No request was needed, or this approval mode shows none.
      const outcome =
        tense === "complete" && granted.length === 0 ? "unchanged" : tense;
      return {
        before: t(`project.transcript.tools.project.folderAccess.${outcome}`),
        operation: undefined,
        separator: "",
        target: (granted.length > 0 ? granted : asked)
          .flatMap((folder) => firstString(inputRecord(folder), ["path"]) ?? [])
          .join(", "),
        targetMono: true,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    const projectId =
      firstString(details, ["projectId"]) ??
      firstString(input, ["projectId"]) ??
      "";
    const project = projectStore?.projectById(projectId);
    const toolName = normalizedToolName(props.toolCall.name);
    const action =
      toolName === UI_PROJECT_CREATE_TOOL_NAME
        ? "create"
        : toolName === UI_PROJECT_UPDATE_TOOL_NAME
          ? "update"
          : toolName === UI_PROJECT_DELETE_TOOL_NAME
            ? "delete"
            : "teleport";
    // A finished call the user turned down reads as declined, not done.
    const done = action === "teleport" ? details.moved : details.done;
    const outcome = tense === "complete" && done !== true ? "declined" : tense;
    if (action === "create")
      return {
        before: t(`project.transcript.tools.project.create.${outcome}`),
        operation: undefined,
        separator: "",
        target:
          firstString(details, ["projectName"]) ??
          firstString(input, ["name"]) ??
          "",
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    return {
      before: t(`project.transcript.tools.project.${action}.${outcome}`),
      operation: undefined,
      separator: "",
      target: project
        ? projectDisplayName(project)
        : (firstString(details, ["projectName"]) ?? projectId),
      targetMono: false,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "session") {
    const tense = state === "running" || state === "error" ? state : "complete";
    const details = inputRecord(inputRecord(props.toolCall.output).details);
    if (
      normalizedToolName(props.toolCall.name) === UI_SESSION_SEARCH_TOOL_NAME
    ) {
      const query = sessionSearchQuery(firstString(input, ["query"]) ?? "");
      return {
        before: t(
          `project.transcript.tools.session.${query ? "search" : "recent"}.${tense}`,
        ),
        operation: undefined,
        separator: "",
        target: query,
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    const sessionTool = normalizedToolName(props.toolCall.name);
    if (
      sessionTool === UI_SESSION_TREE_TOOL_NAME ||
      sessionTool === UI_SESSION_ORGANIZE_TOOL_NAME
    ) {
      const action =
        sessionTool === UI_SESSION_TREE_TOOL_NAME ? "tree" : "organize";
      const tree = inputRecord(details.tree);
      const treeProjectId =
        firstString(tree, ["projectId"]) ??
        firstString(input, ["projectId"]) ??
        "";
      const treeProject = projectStore?.projectById(treeProjectId);
      const outcome =
        action === "organize" && tense === "complete" && details.done !== true
          ? "declined"
          : tense;
      return {
        before: t(`project.transcript.tools.session.${action}.${outcome}`),
        operation: undefined,
        separator: "",
        target: treeProject
          ? projectDisplayName(treeProject)
          : (firstString(tree, ["projectName"]) ?? ""),
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    if (
      sessionTool === UI_SESSION_RELATIVES_TOOL_NAME ||
      sessionTool === UI_SESSION_READ_TOOL_NAME ||
      sessionTool === UI_SESSION_SEND_TOOL_NAME
    ) {
      const action =
        sessionTool === UI_SESSION_RELATIVES_TOOL_NAME
          ? "relatives"
          : sessionTool === UI_SESSION_READ_TOOL_NAME
            ? "read"
            : "send";
      const sessionId =
        firstString(details, ["sessionId"]) ??
        firstString(input, ["sessionId"]) ??
        "";
      const known = sessionStore?.allRecentSessions.find(
        (candidate) => candidate.id === sessionId,
      );
      return {
        before: t(`project.transcript.tools.session.${action}.${tense}`),
        operation: undefined,
        separator: "",
        target: action === "relatives" ? "" : sessionTarget(known, details),
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    if (sessionTool === UI_SESSION_STOP_TOOL_NAME) {
      // A finished call that stopped nothing found the session idle, or the
      // review turned it down.
      const outcome =
        tense === "complete" && details.stopped !== true
          ? details.idle === true
            ? "idle"
            : "declined"
          : tense;
      const sessionId =
        firstString(details, ["sessionId"]) ??
        firstString(input, ["sessionId"]) ??
        "";
      const known = sessionStore?.allRecentSessions.find(
        (candidate) => candidate.id === sessionId,
      );
      return {
        before: t(`project.transcript.tools.session.stop.${outcome}`),
        operation: undefined,
        separator: "",
        target: sessionTarget(known, details),
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    if (sessionTool === UI_SESSION_RENAME_TOOL_NAME) {
      // A title the user chose stays, which reads as kept, not renamed.
      const outcome =
        tense === "complete" && details.renamed !== true ? "kept" : tense;
      return {
        before: t(`project.transcript.tools.session.rename.${outcome}`),
        operation: undefined,
        separator: "",
        target:
          outcome === "kept"
            ? ""
            : (firstString(details, ["title"]) ??
              firstString(input, ["title"]) ??
              ""),
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    if (sessionTool === UI_SESSION_DELETE_TOOL_NAME) {
      const outcome =
        tense === "complete" && details.done !== true ? "declined" : tense;
      return {
        before: t(`project.transcript.tools.session.delete.${outcome}`),
        operation: undefined,
        separator: "",
        target:
          outcome === "complete" ? (firstString(details, ["title"]) ?? "") : "",
        targetMono: false,
        purpose: undefined,
        faviconDataUrl: undefined,
        after: "",
      };
    }
    // A finished call the user turned down started nothing.
    const outcome =
      tense === "complete" && details.started !== true ? "declined" : tense;
    const projectId = firstString(details, ["projectId"]) ?? "";
    const project = projectStore?.projectById(projectId);
    // The model the agent chose for it; none means the user's default.
    const chosenModel = inputRecord(details.model);
    const modelName =
      outcome === "complete" || outcome === "running"
        ? (firstString(chosenModel, ["name", "modelId"]) ??
          firstString(input, ["model"]))
        : undefined;
    return {
      before: t(`project.transcript.tools.session.new.${outcome}`),
      operation: undefined,
      separator: "",
      target:
        outcome === "complete"
          ? project
            ? projectDisplayName(project)
            : (firstString(details, ["projectName"]) ?? "")
          : "",
      targetMono: false,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: modelName
        ? t("project.transcript.tools.session.new.model", {
            model: modelName,
          })
        : "",
    };
  }
  if (isPresentFileTool(props.toolCall.name)) {
    // The filename is rendered separately as the target, so the label only
    // carries the tense: "Presented report.pdf".
    return {
      before: t(`project.transcript.tools.presentFile.${state}`),
      operation: undefined,
      separator: "",
      target,
      targetMono,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "submitArtifact") {
    const summary = submitArtifactSummary(
      input,
      props.toolCall.output,
      state === "error"
        ? "error"
        : state === "complete"
          ? "complete"
          : "running",
    );
    return {
      // One file reads without a count ("Submitted report.md").
      before: t(
        `project.transcript.tools.submitArtifact.${
          summary.count === 1 && summary.key !== "error"
            ? `${summary.key}One`
            : summary.key
        }`,
        {
          count: summary.count,
          total: summary.total,
        },
      ),
      operation: undefined,
      separator: "",
      target: compactInline(summary.names.join(", "), 96),
      // Titles read as prose; file names keep the code face.
      targetMono: !summary.titled,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "workbench" || kind === "workbenchState") {
    return {
      before: workbenchLabel(
        props.toolCall.name,
        input,
        state === "running" || state === "error" || state === "complete"
          ? state
          : state === "denied"
            ? "error"
            : "running",
        t,
        locale.value,
      ),
      operation: undefined,
      separator: "",
      target: undefined,
      targetMono: false,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (kind === "mcp") {
    return {
      before: t(`project.transcript.tools.mcp.${state}`, {
        operation: t(
          `project.transcript.tools.mcp.operations.${mcpOperation(props.toolCall.name, input)}`,
        ),
      }),
      operation: undefined,
      separator: target ? " " : "",
      target,
      targetMono,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  if (operationPath) {
    const mediaDetails = inputRecord(
      inputRecord(props.toolCall.output).details,
    );
    const mediaState =
      state === "complete" &&
      (mediaOperation === "generateVideo" ||
        mediaOperation === "getVideoGeneration")
        ? generatedMediaFileName(props.toolCall.output)
          ? "saved"
          : mediaDetails.status === "pending"
            ? "pending"
            : mediaDetails.status === "in_progress"
              ? "inProgress"
              : state
        : state;
    let embeddedTarget: string | undefined;
    let operationVariant: "NoApp" | "NoTarget" | undefined;
    if (computerOperationKey) {
      embeddedTarget = computerUseEmbeddedTarget(
        computerOperationKey,
        input,
        target ?? "",
      );
      operationVariant = computerUseOperationVariant(
        computerOperationKey,
        input,
        embeddedTarget,
      );
    }
    const operationState = `${state}${operationVariant ?? ""}`;
    return {
      before: operationVariant
        ? t(`${operationPath}.${operationState}`)
        : t(`${operationPath}.${mediaState}`, {
            app: appDisplayName(input) ?? "",
            target: embeddedTarget ?? "",
            url: firstString(input, ["url"]) ?? "",
            key: firstString(input, ["key"]) ?? "",
            direction: firstString(input, ["direction"]) ?? "",
            tab: typeof input.tab_id === "number" ? `tab ${input.tab_id}` : "",
            scope: skillScopeLabel,
          }),
      operation: undefined,
      separator: embeddedTarget ? "" : target ? " " : "",
      target: embeddedTarget ? "" : target,
      targetMono: embeddedTarget ? false : targetMono,
      purpose: undefined,
      faviconDataUrl: undefined,
      after: "",
    };
  }
  const key = `project.transcript.tools.${kind}.${state}`;
  return {
    before: t(`${key}.before`),
    // A bash call shows an imperative operation summary before the command
    // when the agent supplied one, e.g. "Ran {description}: {command}".
    operation:
      kind === "bash" && description && command ? `${description}` : undefined,
    separator: t("project.transcript.tools.operationSeparator"),
    target,
    targetMono,
    purpose: compactPurpose,
    faviconDataUrl,
    after: t(`${key}.after`),
  };
});

const faviconError = ref(false);
watch(
  () => presentation.value.faviconDataUrl,
  () => {
    faviconError.value = false;
  },
);

const isActive = computed(
  () =>
    !isDenied.value &&
    (props.reviewing || props.awaitingApproval || isRunning.value),
);

// Gate calls get distinct shimmer tones: amber while waiting on the user
// ("needs your attention"), blue while the auto-reviewer deliberates — both
// distinct from the neutral running shimmer.
const shimmerClass = computed(() =>
  props.awaitingApproval
    ? "shimmer shimmer-color-warning"
    : props.reviewing
      ? "shimmer shimmer-color-info"
      : "shimmer",
);

const fullText = computed(() => {
  const before = presentation.value.before;
  const operation = presentation.value.operation;
  const separator = presentation.value.separator;
  const target = presentation.value.target;
  const purpose = presentation.value.purpose;
  const after = presentation.value.after;
  const targetSeparator =
    !operation && separator === " " && target ? separator : "";
  const stopped = isStopped.value
    ? ` · ${t("project.transcript.toolDetails.statuses.stopped")}`
    : "";
  return `${before}${operation ?? ""}${operation ? separator : targetSeparator}${target}${purpose ? ` ${purpose}` : ""}${after}${stopped}`;
});
</script>

<template>
  <!-- The label's parts, styled: the marker's content and the styled
       label-only line share them. -->
  <DefineLabel>
    <span v-if="presentation.before">{{ presentation.before }}</span>
    <span v-if="presentation.operation" class="font-medium"
      >{{ presentation.operation }}{{ presentation.separator }}</span
    >
    <img
      v-if="presentation.faviconDataUrl && !faviconError"
      data-tool-favicon
      aria-hidden="true"
      alt=""
      :src="presentation.faviconDataUrl"
      class="ml-0.5 mr-1.5 inline-block size-4 shrink-0 rounded-sm object-contain align-[-0.2em]"
      @error="faviconError = true"
    />
    <span
      v-if="
        !presentation.operation &&
        presentation.separator === ' ' &&
        presentation.target
      "
      aria-hidden="true"
      data-tool-target-separator
      >{{ presentation.separator }}</span
    >
    <code
      v-if="presentation.target && presentation.targetMono"
      class="font-mono text-sm font-normal"
      >{{ presentation.target }}</code
    ><span v-else-if="presentation.target" class="text-sm font-normal">{{
      presentation.target
    }}</span
    ><span
      v-if="presentation.purpose"
      data-tool-purpose
      class="ml-1 font-semibold"
      >{{ presentation.purpose }}</span
    ><span
      v-if="editDiffCount && !isDenied"
      data-edit-diff
      class="ml-1 inline-flex gap-1"
      ><span
        class="font-mono text-xs font-normal text-emerald-600 dark:text-emerald-400"
        >+{{ editDiffCount.added }}</span
      >
      <span class="font-mono text-xs font-normal text-destructive"
        >-{{ editDiffCount.removed }}</span
      ></span
    ><span
      v-if="writeLineCount && !isDenied"
      data-write-lines
      class="ml-1 font-mono text-sm font-normal text-emerald-600 dark:text-emerald-400"
      >{{
        t("project.transcript.tools.writeLines", { count: writeLineCount })
      }}</span
    ><span v-if="presentation.after">{{ presentation.after }}</span
    ><span
      v-if="isStopped"
      data-tool-stopped
      class="text-sm font-normal text-muted-foreground"
      >{{ " · "
      }}{{ t("project.transcript.toolDetails.statuses.stopped") }}</span
    >
  </DefineLabel>
  <span
    v-if="labelOnly && styled"
    data-slot="tool-call-label"
    :class="isDenied ? 'text-warning' : isActive ? shimmerClass : undefined"
    ><ReuseLabel
  /></span>
  <span
    v-else-if="labelOnly"
    data-slot="tool-call-label"
    :class="isActive ? shimmerClass : undefined"
    >{{ fullText }}</span
  >
  <ProjectToolCallDialog
    v-else
    v-slot="{ open }"
    :tool-call="toolCall"
    :reviewing="reviewing"
    :awaiting-approval="awaitingApproval"
    :open-file="openFile"
  >
    <!-- Offset standalone hit-area padding so the transcript's 12px gap is
         measured between content rows. Nested rows already use 4px + 8px. -->
    <Marker
      as="button"
      type="button"
      class="-mx-1.5 w-[calc(100%+0.75rem)] cursor-pointer rounded-md px-1.5 py-1 transition-colors hover:bg-muted/60 active:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      :class="!nested && '-my-1'"
      :aria-live="isActive ? 'polite' : undefined"
      @click="open"
    >
      <!-- While running (or held by a gate) the label shimmers instead of
         showing a spinner; on success the kind icon matches the folded group
         header, and failures stay recognizable through the destructive alert
         tint. -->
      <MarkerIcon>
        <ShieldBanIcon v-if="isDenied" class="text-warning" />
        <CircleStopIcon v-else-if="isStopped" />
        <AlertCircleIcon
          v-else-if="toolCall.status === 'error'"
          class="text-destructive"
        />
        <CheckIcon v-else-if="props.nested && !props.kindIcon" />
        <component :is="kindIcon" v-else />
      </MarkerIcon>
      <MarkerContent
        class="truncate tabular-nums"
        :class="
          isDenied
            ? 'text-warning'
            : isActive
              ? shimmerClass
              : toolCall.status === 'error' && !isStopped && 'text-destructive'
        "
        :title="fullText"
      >
        <ReuseLabel />
      </MarkerContent>
    </Marker>
  </ProjectToolCallDialog>
</template>
