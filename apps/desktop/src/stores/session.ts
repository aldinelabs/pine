import type { KeptReplySuggestion } from "@/shared/sessions";
import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, reactive, ref, shallowRef, toRefs } from "vue";
import { toast } from "vue-sonner";
import {
  REPORT_PROGRESS_TOOL_NAME,
  isSandboxDeniedPayload,
  type PineAgentEvent,
  type PineSessionEvent,
  type PineAssistantMessageUpdate,
  type PineApprovalAction,
  type PineApprovalMode,
  type PineApprovalTrigger,
  type PineAutoApprovalFailure,
  type PineJsonValue,
  type PineRunQueue,
  type PineRunRetry,
} from "@/shared/agent";
import type {
  ForkSessionResult,
  PineApprovalExplanation,
  PineApprovalReasonCode,
  PineContentBlock,
  PineCompactionStatus,
  PineContextUsage,
  PineSessionSummary,
  PineTextMessage,
  PineToolCall,
  ProjectSessionSearchResult,
  SessionSearchResult,
  TitleSuggestionReply,
} from "@/shared/sessions";
import type { PineTurnOutline } from "@/shared/turnOutline";
import type { MessageArtifacts } from "@/shared/artifacts";
import { attachmentMessagePreview } from "@/shared/attachments";
import { reviewFailureCode } from "@/shared/approvalReasons";
import type { PineMcpChangeSummary } from "@/shared/mcp";
import {
  LIVE_CONTEXT_SOURCES,
  type LiveContextSource,
} from "@/shared/liveContext";
import type { LiveContextCaptureSettings } from "@/shared/liveContextAgent";
import {
  parseMessageBlocks,
  progressReportText,
  transcriptRole,
} from "@/shared/sessions";
import {
  uniqueSessionMutators,
  type PineSessionMutator,
} from "@/shared/sessionMutators";
import { preferenceStorage } from "@/lib/preferenceStorage";
import {
  summarizeThinking,
  updateThinkingBlocks,
  type ThinkingBlockState,
} from "@/lib/transcriptThinking";
import { agentLocale, isAppLocale, localeMessages } from "@/app/i18n";
import { useAppearanceStore } from "@/stores/appearance";
import { useHelpStore } from "@/stores/help";
import { useModelsStore } from "@/stores/models";
import { useSessionUnreadStore } from "@/stores/sessionUnread";
import { onSessionEvent } from "@/client/sessionEvents";
import {
  isFolderGrant,
  type FolderAccessAnswer,
  type FolderAccessRequest,
} from "@/shared/folderAccess";
import type { WebSessionSnapshot } from "@/shared/webControl";
import type {
  AskUserQuestionParams,
  AskUserQuestionSubmission,
} from "@pine/rpiv-ask-user-question";
import {
  isTaskDetails,
  taskStateFromDetails,
  TODO_TOOL_NAME,
  type TaskState,
} from "@pine/rpiv-todo";

const NO_SESSIONS: SessionSearchResult[] = [];

/** The store has no i18n instance; read the failure text from the messages. */
function autoApprovalFailureText(
  messages: (typeof localeMessages)[keyof typeof localeMessages],
  message: string,
): string {
  const code = reviewFailureCode(message);
  return code ? messages.project.approvalReasons.failures[code] : message;
}

function currentAppLocale() {
  const locale = document.documentElement.lang;
  return isAppLocale(locale) ? locale : "en-US";
}

export interface PineTranscriptMessage extends PineTextMessage {
  status: "complete" | "streaming";
  thinkingStatus?: "complete" | "streaming";
  thinkingStartedAt?: number;
  /** Per-content-index state; SDK blocks themselves retain their wire shape. */
  thinkingBlocks?: Readonly<Record<number, ThinkingBlockState>>;
}

/** A tool call awaiting the user's approve/reject/guide decision. */
export interface PinePendingApproval {
  requestId: string;
  toolCallId: string;
  toolName: string;
  trigger: PineApprovalTrigger;
  subject?: string;
  /** The tool call's imperative summary, shown above the raw arguments. */
  description?: string;
  evidence?: string;
  autoApprovalFailure?: PineAutoApprovalFailure;
  reasonCode?: PineApprovalReasonCode;
  reasonDetail?: string;
  /** Reviewer-written account of what the call does and its risks. */
  explanation?: PineApprovalExplanation;
  /** The approval model is still writing the explanation. */
  explanationPending?: boolean;
  /** An MCP server change, which the card describes in plain terms. */
  mcpChange?: PineMcpChangeSummary;
  /** Live Context the agent wants to start, shown as its settings. */
  liveContextCapture?: LiveContextCaptureSettings;
  /** Folders the agent asks to open for the conversation. */
  folderAccess?: FolderAccessRequest;
}

/** Wire data can come from a replayed snapshot; keep only the expected shape. */
function liveContextCaptureSettings(
  value: unknown,
): LiveContextCaptureSettings | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { sources, locale, engine } = value as Record<string, unknown>;
  if (!Array.isArray(sources) || typeof locale !== "string") return undefined;
  const known = sources.filter((source): source is LiveContextSource =>
    (LIVE_CONTEXT_SOURCES as readonly unknown[]).includes(source),
  );
  if (known.length === 0) return undefined;
  return {
    sources: known,
    locale,
    engine: engine === "octavo" ? "octavo" : "device",
  };
}

function folderAccessRequest(value: unknown): FolderAccessRequest | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { canAddToProject, folders } = value as Record<string, unknown>;
  if (!Array.isArray(folders)) return undefined;
  const known = folders.filter(isFolderGrant);
  if (known.length === 0) return undefined;
  return { folders: known, canAddToProject: canAddToProject === true };
}

const MCP_CHANGE_ACTIONS: ReadonlySet<unknown> = new Set([
  "add",
  "update",
  "rename",
  "enable",
]);

/** Wire data can come from a replayed snapshot; keep only the expected shape. */
function mcpChangeSummary(value: unknown): PineMcpChangeSummary | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const change = value as Record<string, unknown>;
  if (
    !MCP_CHANGE_ACTIONS.has(change.action) ||
    (change.scope !== "global" && change.scope !== "project") ||
    typeof change.name !== "string"
  )
    return undefined;
  const text = (key: string) =>
    typeof change[key] === "string" ? { [key]: change[key] } : {};
  return {
    action: change.action as PineMcpChangeSummary["action"],
    scope: change.scope,
    name: change.name,
    ...text("previousName"),
    ...text("command"),
    ...text("address"),
    ...text("definition"),
    credentials: Array.isArray(change.credentials)
      ? change.credentials.filter((entry) => typeof entry === "string")
      : [],
  };
}

/** Wire data can come from a replayed snapshot; keep only the expected shape. */
function approvalExplanation(
  value: unknown,
): PineApprovalExplanation | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { summary, risks } = value as { summary?: unknown; risks?: unknown };
  if (typeof summary !== "string" || !Array.isArray(risks)) return undefined;
  return {
    summary,
    risks: risks.filter((risk): risk is string => typeof risk === "string"),
  };
}

export interface PinePendingQuestionnaire {
  requestId: string;
  toolCallId: string;
  questionnaire: AskUserQuestionParams;
}

function messageRole(value: PineJsonValue): "assistant" | "user" | null {
  return transcriptRole(value);
}

function blocksHasThinking(blocks: readonly PineContentBlock[]): boolean {
  return blocks.some((block) => block.type === "thinking");
}

/** The message events that build a transcript message. */
export type TranscriptMessageEvent = Extract<
  PineAgentEvent,
  { type: "message-start" | "message-update" | "message-end" }
>;

/**
 * The transcript message a message event leaves, given the message it had
 * built so far: its blocks, and how long its thinking ran.
 */
export function transcriptMessageFromEvent(
  event: TranscriptMessageEvent,
  previous: PineTranscriptMessage | undefined,
  now = Date.now(),
): PineTranscriptMessage | undefined {
  if (event.type === "message-update") {
    // Same content: keep the record so nothing downstream sees a change.
    if (previous && isNoOpMessageUpdate(event.updates, previous))
      return previous;
    const blocks = applyAssistantMessageUpdates(
      previous?.blocks ?? [],
      event.updates,
    );
    const thinkingBlocks = updateThinkingBlocks(
      blocks,
      previous?.thinkingBlocks,
      event.updates,
      now,
      false,
    );
    return {
      createdAt: previous?.createdAt ?? new Date(now).toISOString(),
      id: event.messageId,
      role: "assistant",
      status: "streaming",
      blocks,
      thinkingBlocks,
      ...summarizeThinking(Object.values(thinkingBlocks)),
    };
  }

  const role = messageRole(event.message);
  if (!role) return undefined;
  const blocks = mergeBlockStatuses(
    parseMessageBlocks(event.message),
    previous?.blocks,
  );
  const thinkingBlocks = updateThinkingBlocks(
    blocks,
    previous?.thinkingBlocks,
    [],
    now,
    event.type === "message-end",
  );
  return {
    createdAt: messageCreatedAt(event.message),
    id: event.messageId,
    role,
    status: event.type === "message-end" ? "complete" : "streaming",
    blocks,
    thinkingBlocks,
    ...summarizeThinking(Object.values(thinkingBlocks)),
  };
}

function toTranscriptMessages(
  source: readonly PineTextMessage[],
): PineTranscriptMessage[] {
  return source.map((message) => ({
    ...message,
    status: "complete" as const,
    ...(blocksHasThinking(message.blocks)
      ? { thinkingStatus: "complete" as const }
      : {}),
  }));
}

export function mergeToolCallBlocks(
  blocks: PineContentBlock[],
  toolCallId: string,
  patch: Partial<PineToolCall>,
): PineContentBlock[] {
  return blocks.map((block) => {
    if (block.type !== "toolCall" || block.toolCall.id !== toolCallId) {
      return block;
    }
    return { ...block, toolCall: { ...block.toolCall, ...patch } };
  });
}

/**
 * Blocks with every call that has not finished marked as stopped, or the
 * same array when there is none. Once a run is idle no call can still be
 * running, so a call left pending or running was cut off by the stop: it was
 * never started (the stop came while the model streamed it, or before its
 * turn in a batch) or its end never arrived.
 */
export function stopUnfinishedToolCalls(
  blocks: PineContentBlock[],
): PineContentBlock[] {
  if (
    !blocks.some(
      (block) =>
        block.type === "toolCall" &&
        (block.toolCall.status === "pending" ||
          block.toolCall.status === "running"),
    )
  )
    return blocks;
  return blocks.map((block) =>
    block.type === "toolCall" &&
    (block.toolCall.status === "pending" || block.toolCall.status === "running")
      ? {
          ...block,
          toolCall: { ...block.toolCall, status: "error", stopped: true },
        }
      : block,
  );
}

function mergeBlockStatuses(
  blocks: PineContentBlock[],
  previous: readonly PineContentBlock[] | undefined,
): PineContentBlock[] {
  if (!previous || previous.length === 0) return blocks;
  const previousToolCalls = new Map(
    previous.flatMap((block) =>
      block.type === "toolCall" ? [[block.toolCall.id, block.toolCall]] : [],
    ),
  );
  return blocks.map((block) => {
    if (block.type !== "toolCall") return block;
    const prior = previousToolCalls.get(block.toolCall.id);
    if (!prior) return block;
    // Execution runtime fields (status/startedAt/durationMs/output) come from
    // the prior snapshot, but streaming input grows on every update — a stale
    // snapshot (e.g. an empty arguments object from toolcall_start) must not
    // shadow the freshly parsed progressive arguments.
    const toolCall = {
      ...prior,
      id: block.toolCall.id,
      name: block.toolCall.name,
    };
    if (block.toolCall.input !== undefined) {
      toolCall.input = block.toolCall.input;
    }
    return { ...block, toolCall };
  });
}

export function messageCreatedAt(value: PineJsonValue): string {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return new Date().toISOString();
  }
  return typeof value.timestamp === "number"
    ? new Date(value.timestamp).toISOString()
    : new Date().toISOString();
}

/**
 * The text block a streaming progress report shows. Arguments that have no
 * usable content yet keep the text already shown, so it never shrinks.
 */
function progressReportBlock(
  report: string,
  current: PineContentBlock | undefined,
): PineContentBlock {
  return {
    type: "text",
    text: report || (current?.type === "text" ? current.text : ""),
    report: true,
  };
}

function applyAssistantMessageUpdates(
  previous: readonly PineContentBlock[],
  updates: readonly PineAssistantMessageUpdate[],
): PineContentBlock[] {
  const blocks = [...previous];
  for (const update of updates) {
    const current = blocks[update.contentIndex];
    switch (update.type) {
      case "text-start":
        blocks[update.contentIndex] = { type: "text", text: update.text };
        break;
      case "text-delta":
        blocks[update.contentIndex] = {
          type: "text",
          text:
            current?.type === "text"
              ? current.text + update.delta
              : update.delta,
        };
        break;
      case "text-end":
        blocks[update.contentIndex] = { type: "text", text: update.text };
        break;
      case "thinking-start":
        blocks[update.contentIndex] = {
          type: "thinking",
          thinking: update.thinking,
        };
        break;
      case "thinking-delta":
        blocks[update.contentIndex] = {
          type: "thinking",
          thinking:
            current?.type === "thinking"
              ? current.thinking + update.delta
              : update.delta,
        };
        break;
      case "thinking-end":
        blocks[update.contentIndex] = {
          type: "thinking",
          thinking: update.thinking,
        };
        break;
      case "tool-call-start": {
        const report = progressReportText(update.name, update.input);
        if (report !== undefined) {
          blocks[update.contentIndex] = progressReportBlock(report, current);
          break;
        }
        blocks[update.contentIndex] = {
          type: "toolCall",
          toolCall: {
            id: update.id,
            name: update.name,
            status: "pending",
            ...(update.input === undefined ? {} : { input: update.input }),
          },
        };
        break;
      }
      case "tool-call-delta":
        if (current?.type === "toolCall" && update.input !== undefined) {
          blocks[update.contentIndex] = {
            ...current,
            toolCall: { ...current.toolCall, input: update.input },
          };
        } else if (current?.type === "text" && update.input !== undefined) {
          // Content indexes are unique within a message, so a text block can
          // only receive a tool-call delta when it is a converted progress
          // report (the delta itself carries no tool name).
          const report = progressReportText(
            REPORT_PROGRESS_TOOL_NAME,
            update.input,
          );
          if (report) {
            blocks[update.contentIndex] = {
              type: "text",
              text: report,
              report: true,
            };
          }
        }
        break;
      case "tool-call-end": {
        const report = progressReportText(update.name, update.input);
        if (report !== undefined) {
          blocks[update.contentIndex] = progressReportBlock(report, current);
          break;
        }
        blocks[update.contentIndex] = {
          type: "toolCall",
          toolCall: {
            ...(current?.type === "toolCall" ? current.toolCall : {}),
            id: update.id,
            name: update.name,
            status:
              current?.type === "toolCall"
                ? current.toolCall.status
                : "pending",
            ...(update.input === undefined ? {} : { input: update.input }),
          },
        };
        break;
      }
    }
  }
  return blocks;
}

/** Below this many loaded messages, a deletion loads the earlier ones. */
const SHORT_HISTORY = 20;

const COST_LIMITS_STORAGE_KEY = "pine.session-cost-limits";
/** Sessions already stopped for hitting their limit, so a trailing usage
 * event does not abort or notify twice. */
const costLimitStopped = new Set<string>();

function readCostLimits(): Record<string, number> {
  try {
    const raw = preferenceStorage.getItem(COST_LIMITS_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!parsed || typeof parsed !== "object") return {};
    return Object.fromEntries(
      Object.entries(parsed).filter(
        (entry): entry is [string, number] =>
          typeof entry[1] === "number" && entry[1] > 0,
      ),
    );
  } catch {
    return {};
  }
}

function writeCostLimits(limits: Record<string, number>): void {
  try {
    preferenceStorage.setItem(COST_LIMITS_STORAGE_KEY, JSON.stringify(limits));
  } catch {
    // Storage unavailable: the limit still applies for this window.
  }
}

function compactionMessage(
  compactionId: string,
  status: PineCompactionStatus,
): PineTranscriptMessage {
  return {
    createdAt: new Date().toISOString(),
    id: `compaction-${compactionId}`,
    role: "assistant",
    status: status === "running" ? "streaming" : "complete",
    blocks: [
      {
        type: "compaction",
        compaction: { id: compactionId, status },
      },
    ],
  };
}

/**
 * Structure versions come from one sequence shared by every session state,
 * so a state that replaces another (snapshot restore, session reset) never
 * repeats a version a watcher has already seen.
 */
let structureSequence = 0;

function nextStructureVersion(): number {
  structureSequence += 1;
  return structureSequence;
}

/** Structural equality of JSON-like values; an `undefined` field counts as absent. */
function jsonEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (
    typeof left !== "object" ||
    typeof right !== "object" ||
    left === null ||
    right === null
  )
    return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length &&
      left.every((item, index) => jsonEqual(item, right[index]))
    );
  }
  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const keys = new Set([
    ...Object.keys(leftRecord),
    ...Object.keys(rightRecord),
  ]);
  for (const key of keys) {
    if (!jsonEqual(leftRecord[key], rightRecord[key])) return false;
  }
  return true;
}

function sameMessageIds(
  left: readonly PineTranscriptMessage[],
  right: readonly PineTranscriptMessage[],
): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index++) {
    if (left[index]?.id !== right[index]?.id) return false;
  }
  return true;
}

function sameMessages(
  left: readonly PineTranscriptMessage[],
  right: readonly PineTranscriptMessage[],
): boolean {
  return (
    left.length === right.length &&
    left.every((message, index) => message === right[index])
  );
}

/**
 * A `message-update` that changes nothing: only tool-call argument deltas
 * without a parsed `input` (the argument preview is capped), applied to a
 * message that is already streaming with timing for every thinking block.
 */
function isNoOpMessageUpdate(
  updates: readonly PineAssistantMessageUpdate[],
  previous: PineTranscriptMessage,
): boolean {
  if (updates.length === 0) return false;
  if (previous.role !== "assistant" || previous.status !== "streaming") {
    return false;
  }
  if (
    !updates.every(
      (update) =>
        update.type === "tool-call-delta" && update.input === undefined,
    )
  ) {
    return false;
  }
  const thinkingBlocks = previous.thinkingBlocks;
  return previous.blocks.every(
    (block, index) =>
      block.type !== "thinking" || thinkingBlocks?.[index] !== undefined,
  );
}

function createSessionState() {
  const activeSession = shallowRef<PineSessionSummary | null>(null);
  // Transcript messages are immutable records replaced on every change, so
  // only the arrays are reactive. Deep refs proxied and tracked every block
  // and tool payload, which made rendering cost grow with the session.
  // Every write goes through `setMessages` or `putMessage`, which keep the
  // id index, `structureVersion` and `userMessages` in step with the array.
  const messageList = shallowRef<PineTranscriptMessage[]>([]);
  const messages = computed<PineTranscriptMessage[]>({
    get: () => messageList.value,
    set: (next) => setMessages(next),
  });
  /** Changes only when the set or order of message ids changes. */
  const structureVersionRef = ref(nextStructureVersion());
  const structureVersion = computed(() => structureVersionRef.value);
  /** The user messages in order; replaced only when one of them changes. */
  const userMessageList = shallowRef<readonly PineTranscriptMessage[]>([]);
  const userMessages = computed(() => userMessageList.value);
  const outlineMessages = shallowRef<PineTranscriptMessage[]>([]);
  /** What the saved session said of each turn when its history was loaded. */
  const outlineTurns = shallowRef<Readonly<Record<string, PineTurnOutline>>>(
    {},
  );
  /** The artifacts of the messages before the loaded ones, oldest first. */
  const earlierArtifacts = shallowRef<readonly MessageArtifacts[]>([]);
  const isLoadingMessages = ref(false);
  const isRunning = ref(false);
  /** What the run waits its turn for, under the Octavo plan's limits. */
  const runQueue = ref<PineRunQueue | null>(null);
  /** The repetition of a failed model request the run is on. */
  const runRetry = ref<PineRunRetry | null>(null);
  const contextUsage = ref<PineContextUsage | null>(null);
  const pendingApprovals = ref<PinePendingApproval[]>([]);
  const pendingQuestionnaires = ref<PinePendingQuestionnaire[]>([]);
  const steeringMessages = ref<string[]>([]);
  const respondingRequestIds = ref<ReadonlySet<string>>(new Set());
  /** Tool calls currently held by the auto-reviewer (auto-approve). */
  const reviewingToolCallIds = ref<ReadonlySet<string>>(new Set());
  const hasEarlierMessages = ref(false);
  const nextBefore = ref<string | undefined>();
  /** The model's task list, replaced whole by every `todo` result. */
  const todos = ref<TaskState | null>(null);
  /**
   * Completed tasks already shown for a full turn. They leave the panel when
   * the next run starts, so finished work gets out of the way.
   */
  const hiddenCompletedTodoIds = ref<ReadonlySet<number>>(new Set());
  const messageIndexes = new Map<string, number>();
  const toolCallMessageIndexes = new Map<string, number>();
  const activeMcpToolCalls = new Map<string, string>();
  const mcpApprovalToolCalls = new Map<string, string>();

  /**
   * The index of a message, or -1. O(1): the id index always covers the
   * whole array, because every write goes through `setMessages` or
   * `putMessage`.
   */
  function indexOfMessage(messageId: string): number {
    const cached = messageIndexes.get(messageId);
    if (cached === undefined) return -1;
    if (messageList.value[cached]?.id === messageId) return cached;
    // Unreachable while the write paths keep the index; rebuild rather than
    // answer from a stale entry.
    reindexMessages();
    return messageIndexes.get(messageId) ?? -1;
  }

  /** Rebuild the id index from the array; the tool-call index refills lazily. */
  function reindexMessages(): void {
    messageIndexes.clear();
    toolCallMessageIndexes.clear();
    messageList.value.forEach((message, index) => {
      // The first occurrence wins, as a scan would find it.
      if (!messageIndexes.has(message.id))
        messageIndexes.set(message.id, index);
    });
  }

  function refreshUserMessages(): void {
    const next = messageList.value.filter((message) => message.role === "user");
    if (!sameMessages(next, userMessageList.value))
      userMessageList.value = next;
  }

  /** Replace the whole transcript (history, rewrite, rollback). */
  function setMessages(next: PineTranscriptMessage[]): void {
    const previous = messageList.value;
    if (next === previous) return;
    const structural = !sameMessageIds(previous, next);
    messageList.value = next;
    reindexMessages();
    if (structural) structureVersionRef.value = nextStructureVersion();
    refreshUserMessages();
  }

  /** Keep `userMessages` in step with one replaced or appended message. */
  function updateUserMessages(
    replaced: PineTranscriptMessage | undefined,
    message: PineTranscriptMessage,
    appended: boolean,
  ): void {
    const users = userMessageList.value;
    if (replaced?.role === "user") {
      const at = users.indexOf(replaced);
      if (at >= 0) {
        const next = [...users];
        if (message.role === "user") next[at] = message;
        else next.splice(at, 1);
        userMessageList.value = next;
        return;
      }
    } else if (appended && message.role === "user") {
      userMessageList.value = [...users, message];
      return;
    }
    refreshUserMessages();
  }

  function toolCallMessageIndexFor(toolCallId: string): number {
    const cached = toolCallMessageIndexes.get(toolCallId);
    if (
      cached !== undefined &&
      messages.value[cached]?.blocks.some(
        (block) =>
          block.type === "toolCall" && block.toolCall.id === toolCallId,
      )
    ) {
      return cached;
    }
    const index = messages.value.findIndex((message) =>
      message.blocks.some(
        (block) =>
          block.type === "toolCall" && block.toolCall.id === toolCallId,
      ),
    );
    if (index >= 0) toolCallMessageIndexes.set(toolCallId, index);
    else toolCallMessageIndexes.delete(toolCallId);
    return index;
  }

  function rememberMessageIndex(
    message: PineTranscriptMessage,
    index: number,
  ): void {
    messageIndexes.set(message.id, index);
    for (const block of message.blocks) {
      if (block.type === "toolCall") {
        toolCallMessageIndexes.set(block.toolCall.id, index);
      }
    }
  }

  /** Replace (or append, without an index) one message; returns its index. */
  function putMessage(message: PineTranscriptMessage, index = -1): number {
    const current = messageList.value;
    if (index >= 0 && current[index] === message) return index;
    const appended = index < 0;
    const target = appended ? current.length : index;
    const replaced: PineTranscriptMessage | undefined = appended
      ? undefined
      : current[target];
    const next = [...current];
    next[target] = message;
    messageList.value = next;
    if (
      replaced &&
      replaced.id !== message.id &&
      messageIndexes.get(replaced.id) === target
    ) {
      messageIndexes.delete(replaced.id);
    }
    rememberMessageIndex(message, target);
    if (!replaced || replaced.id !== message.id) {
      structureVersionRef.value = nextStructureVersion();
    }
    if (message.role === "user" || replaced?.role === "user") {
      updateUserMessages(replaced, message, appended);
    }
    return target;
  }

  function approvalToolCallId(toolCallId: string, toolName: string): string {
    const linked = mcpApprovalToolCalls.get(toolCallId);
    if (linked) return linked;
    if (toolCallMessageIndexFor(toolCallId) >= 0) return toolCallId;

    const candidates = [...activeMcpToolCalls].filter(
      ([, activeName]) =>
        activeName === toolName ||
        activeName === "mcp" ||
        activeName === "mcpScript" ||
        activeName.startsWith("mcp__"),
    );
    if (candidates.length !== 1) return toolCallId;

    const parentId = candidates[0][0];
    mcpApprovalToolCalls.set(toolCallId, parentId);
    return parentId;
  }

  function resetMcpApprovalLinks(): void {
    activeMcpToolCalls.clear();
    mcpApprovalToolCalls.clear();
  }

  function setTodos(next: TaskState): void {
    const completed = new Set(
      next.tasks
        .filter((task) => task.status === "completed")
        .map((task) => task.id),
    );
    // A cleared list restarts its ids, so earlier hidden ids no longer apply.
    const restarted = todos.value !== null && next.nextId < todos.value.nextId;
    hiddenCompletedTodoIds.value = restarted
      ? new Set()
      : new Set(
          [...hiddenCompletedTodoIds.value].filter((id) => completed.has(id)),
        );
    todos.value = next;
  }

  /** The list of a saved session, without what had left the card already. */
  function restoreTodos(saved: TaskState, hiddenIds: number[] = []): void {
    setTodos(saved);
    hiddenCompletedTodoIds.value = new Set(hiddenIds);
    if (!isRunning.value) hideFinishedTodos();
  }

  function hideCompletedTodos(): void {
    const completed = (todos.value?.tasks ?? []).filter(
      (task) => task.status === "completed",
    );
    if (completed.every((task) => hiddenCompletedTodoIds.value.has(task.id)))
      return;
    hiddenCompletedTodoIds.value = new Set([
      ...hiddenCompletedTodoIds.value,
      ...completed.map((task) => task.id),
    ]);
  }

  /**
   * When a turn ends with every listed task completed, the whole list fades
   * from the Todos card, as finished background processes do.
   */
  function hideFinishedTodos(): void {
    const listed = (todos.value?.tasks ?? []).filter(
      (task) => task.status !== "deleted",
    );
    if (listed.every((task) => task.status === "completed"))
      hideCompletedTodos();
  }

  function patchToolCall(
    toolCallId: string,
    patch: Partial<PineToolCall>,
  ): void {
    const index = toolCallMessageIndexFor(toolCallId);
    if (index < 0) return;
    const message = messages.value[index];
    putMessage(
      {
        ...message,
        blocks: mergeToolCallBlocks(message.blocks, toolCallId, patch),
      },
      index,
    );
  }
  return reactive({
    summary: activeSession,
    messages,
    structureVersion,
    userMessages,
    outlineMessages,
    outlineTurns,
    earlierArtifacts,
    isLoadingMessages,
    isRunning,
    runQueue,
    runRetry,
    contextUsage,
    pendingApprovals,
    pendingQuestionnaires,
    steeringMessages,
    reviewingToolCallIds,
    respondingRequestIds,
    hasEarlierMessages,
    nextBefore,
    todos,
    hiddenCompletedTodoIds,
    setTodos,
    restoreTodos,
    hideCompletedTodos,
    hideFinishedTodos,
    indexOfMessage,
    toolCallMessageIndexFor,
    approvalToolCallId,
    activeMcpToolCalls,
    mcpApprovalToolCalls,
    resetMcpApprovalLinks,
    setMessages,
    putMessage,
    patchToolCall,
    notifiedAutoApprovalFailureIds: new Set<string>(),
    /**
     * Live messages that closed before this session's history was loaded.
     * Live ids differ from persisted ones, and a closed message is already
     * persisted, so the first history load replaces them with their copies.
     */
    settledLiveMessageIds: new Set<string>(),
    historyLoaded: false,
    historyLoad: null as Promise<void> | null,
    /** What the transcript calls a live message shown before it was reported. */
    shownMessageIds: new Map<string, string>(),
    /** The first message, shown as sent, until the agent reports it. */
    unreportedMessageId: null as string | null,
    /** The last run is over; nothing more comes of what was sent for it. */
    runEnded: false,
  });
}

type SessionState = ReturnType<typeof createSessionState>;

/** The agent's ids of the messages that were shown before it reported them. */
const reportedMessageIds = new Map<string, string>();

/** Keeps the row of a message shown early for the message the agent reports. */
function identifyMessage(
  state: SessionState,
  reportedId: string,
  shownId: string,
): void {
  state.shownMessageIds.set(reportedId, shownId);
  reportedMessageIds.set(shownId, reportedId);
}

let sentMessages = 0;

/**
 * A new conversation as it looks from the moment its first message is sent,
 * while the session for it is still being made.
 */
export function createStartingSession(message: string): SessionState {
  const state = createSessionState();
  const sent = transcriptMessageFromEvent(
    {
      type: "message-end",
      // It has none yet, and the message does not say.
      sessionId: "",
      messageId: `sent-${++sentMessages}`,
      message: {
        role: "user",
        content: [{ type: "text", text: message }],
        timestamp: Date.now(),
      },
    },
    undefined,
  );
  if (sent) state.putMessage(sent);
  return state;
}

/**
 * Goes on in the session with the message its starting view already shows. The
 * agent's own copy takes that message's place and id, so its row stays the same
 * and what it plays goes on.
 */
function continueStartingSession(
  state: SessionState,
  starting: SessionState,
): void {
  const shown = starting.messages[0];
  if (!shown) return;
  const index = state.messages.findIndex(({ role }) => role === "user");
  const reported = state.messages[index];
  if (reported) {
    identifyMessage(state, reported.id, shown.id);
    state.putMessage({ ...reported, id: shown.id }, index);
  } else if (!state.runEnded) {
    state.putMessage(shown);
    state.unreportedMessageId = shown.id;
  }
}

export const useSessionStore = defineStore("session", () => {
  const modelsStore = useModelsStore();
  /** Each open project's session list, newest first. */
  const recentByProject = shallowRef<
    ReadonlyMap<string, SessionSearchResult[]>
  >(new Map());
  const loadingRecentProjects = ref<ReadonlySet<string>>(new Set());
  /** The newest sessions of every project, for No Project's sidebar. */
  const allRecentSessions = shallowRef<ProjectSessionSearchResult[]>([]);
  const isLoadingAllRecent = ref(false);
  let allRecentSequence = 0;
  /** Which project each known session belongs to. */
  const sessionProjects = new Map<string, string>();
  /** The search palette's matches, across every project. */
  const searchResults = shallowRef<ProjectSessionSearchResult[]>([]);
  const isSearching = ref(false);
  const currentSessionId = ref<string | null>(null);
  const draftState = ref(createSessionState());
  const sessionCache = reactive(new Map<string, SessionState>());

  function stateFor(sessionId: string): SessionState {
    let state = sessionCache.get(sessionId);
    if (!state) {
      state = createSessionState();
      sessionCache.set(sessionId, state);
    }
    return state;
  }

  const activeState = computed(() =>
    currentSessionId.value
      ? stateFor(currentSessionId.value)
      : draftState.value,
  );
  function projection<K extends keyof SessionState>(key: K) {
    return computed({
      get: () => activeState.value[key],
      set: (value: SessionState[K]) => {
        activeState.value[key] = value;
      },
    });
  }
  const activeSession = projection("summary");
  /** The session in front is still being resumed; `activeSession` is null. */
  const isResuming = computed(
    () => currentSessionId.value !== null && activeSession.value === null,
  );
  const messages = projection("messages");
  const outlineMessages = projection("outlineMessages");
  const earlierArtifacts = projection("earlierArtifacts");
  const isLoadingMessages = projection("isLoadingMessages");
  const isRunning = projection("isRunning");
  const contextUsage = projection("contextUsage");
  const pendingApprovals = projection("pendingApprovals");
  const pendingQuestionnaires = projection("pendingQuestionnaires");
  const steeringMessages = projection("steeringMessages");
  const reviewingToolCallIds = projection("reviewingToolCallIds");
  const hasEarlierMessages = projection("hasEarlierMessages");
  const todos = projection("todos");
  const hiddenCompletedTodoIds = projection("hiddenCompletedTodoIds");
  function dropSessionCache(sessionId: string): void {
    // Closing a view must not discard a running session or its interaction queue.
    const state = sessionCache.get(sessionId);
    if (
      state &&
      !state.isRunning &&
      !state.pendingApprovals.length &&
      !state.pendingQuestionnaires.length
    )
      sessionCache.delete(sessionId);
  }
  let stopAgentEvents: (() => void) | null = null;
  let searchSequence = 0;
  const recentSequences = new Map<string, number>();
  let activationSequence = 0;
  /** Bumped when a project closes, so its in-flight results are discarded. */
  const projectEpochs = new Map<string, number>();

  function epochOf(projectId: string): number {
    return projectEpochs.get(projectId) ?? 0;
  }

  function bumpRecentSequence(projectId: string): number {
    const next = (recentSequences.get(projectId) ?? 0) + 1;
    recentSequences.set(projectId, next);
    return next;
  }

  function setLoadingRecent(projectId: string, loading: boolean): void {
    const next = new Set(loadingRecentProjects.value);
    if (loading) next.add(projectId);
    else next.delete(projectId);
    loadingRecentProjects.value = next;
  }

  function setRecent(projectId: string, sessions: SessionSearchResult[]): void {
    for (const session of sessions) sessionProjects.set(session.id, projectId);
    const next = new Map(recentByProject.value);
    next.set(projectId, sessions);
    recentByProject.value = next;
  }

  function recentSessionsFor(projectId: string | null | undefined) {
    return (projectId && recentByProject.value.get(projectId)) || NO_SESSIONS;
  }

  function isLoadingRecentFor(projectId: string | null | undefined): boolean {
    return Boolean(projectId && loadingRecentProjects.value.has(projectId));
  }

  /** The project that owns a session this window has seen. */
  function projectOf(sessionId: string): string | undefined {
    return (
      sessionProjects.get(sessionId) ??
      allRecentSessions.value.find((session) => session.id === sessionId)
        ?.projectId
    );
  }

  function requireProjectOf(sessionId: string): string {
    const projectId = projectOf(sessionId);
    if (!projectId) throw new Error("The session's project is unknown.");
    return projectId;
  }

  function mergeSessionSummary(
    session: PineSessionSummary,
    previous?: PineSessionSummary,
  ): PineSessionSummary {
    const merged: PineSessionSummary = {
      ...previous,
      ...session,
      ...(session.name || previous?.name
        ? { name: session.name || previous?.name }
        : {}),
      ...(session.preview || previous?.preview
        ? { preview: session.preview || previous?.preview }
        : {}),
    };
    // Every summary states the open title suggestion; without one, an
    // earlier suggestion has been answered.
    if (!session.titleSuggestion) delete merged.titleSuggestion;
    // Likewise the kept reply suggestion.
    if (!session.replySuggestion) delete merged.replySuggestion;
    // And the folders opened for the conversation: the last may be closed.
    if (!session.folderGrants) delete merged.folderGrants;
    return merged;
  }

  /**
   * Newest first, stably. Each timestamp is parsed once: these lists are
   * re-sorted on every appended entry of a running session, and parsing in
   * the comparator cost two date parses per comparison.
   */
  function sortByNewest<T extends PineSessionSummary>(sessions: T[]): T[] {
    const times = new Map<T, number>();
    for (const session of sessions)
      times.set(session, new Date(session.updatedAt).getTime());
    return sessions.sort((left, right) => times.get(right)! - times.get(left)!);
  }

  /**
   * Whether sorting the list with its entry at `index` re-inserted first
   * would leave it exactly as it is: newest first throughout, and the entry
   * not tied with the one before it (a re-inserted entry leads its tie).
   */
  function isSortedWithEntryAt(
    sessions: readonly PineSessionSummary[],
    index: number,
  ): boolean {
    let previousTime = Infinity;
    for (let position = 0; position < sessions.length; position++) {
      const time = new Date(sessions[position].updatedAt).getTime();
      if (Number.isNaN(time) || time > previousTime) return false;
      if (position === index && position > 0 && time === previousTime)
        return false;
      previousTime = time;
    }
    return true;
  }

  /** Keep the cross-project list in step with one session's latest state. */
  function upsertAllRecent(projectId: string, session: PineSessionSummary) {
    const index = allRecentSessions.value.findIndex(
      (candidate) => candidate.id === session.id,
    );
    const previous = index >= 0 ? allRecentSessions.value[index] : undefined;
    const nextSession = {
      ...mergeSessionSummary(session, previous),
      projectId,
    };
    // A repeated summary leaves the list, and everything rendering it, alone.
    if (
      previous &&
      jsonEqual(nextSession, previous) &&
      isSortedWithEntryAt(allRecentSessions.value, index)
    )
      return;
    allRecentSessions.value = sortByNewest([
      nextSession,
      ...allRecentSessions.value.filter(
        (candidate) => candidate.id !== session.id,
      ),
    ]);
  }

  async function loadAllRecent(): Promise<ProjectSessionSearchResult[]> {
    const sequence = ++allRecentSequence;
    isLoadingAllRecent.value = true;
    try {
      const { sessions } = await window.pine.listAllRecentSessions();
      if (sequence === allRecentSequence) {
        for (const session of sessions)
          if (!sessionProjects.has(session.id))
            sessionProjects.set(session.id, session.projectId);
        allRecentSessions.value = sessions;
      }
      return sessions;
    } finally {
      if (sequence === allRecentSequence) isLoadingAllRecent.value = false;
    }
  }

  function upsertRecentSession(
    projectId: string,
    session: PineSessionSummary,
  ): SessionSearchResult {
    bumpRecentSequence(projectId);
    setLoadingRecent(projectId, false);
    const recent = recentSessionsFor(projectId);
    const index = recent.findIndex((candidate) => candidate.id === session.id);
    const previous = index >= 0 ? recent[index] : undefined;
    const nextSession = mergeSessionSummary(session, previous);
    // The Assistant's conversation has its own sidebar entry, in no list.
    if (session.orchestrator) return nextSession;
    // A repeated summary leaves the list, and everything rendering it, alone.
    if (
      previous &&
      jsonEqual(nextSession, previous) &&
      isSortedWithEntryAt(recent, index)
    ) {
      upsertAllRecent(projectId, previous);
      return previous;
    }
    setRecent(
      projectId,
      sortByNewest([
        nextSession,
        ...recent.filter((candidate) => candidate.id !== session.id),
      ]),
    );
    upsertAllRecent(projectId, nextSession);
    return nextSession;
  }

  async function loadRecent(projectId: string): Promise<SessionSearchResult[]> {
    const sequence = bumpRecentSequence(projectId);
    const epoch = epochOf(projectId);
    setLoadingRecent(projectId, true);

    try {
      const result = await window.pine.searchSessions({
        projectId,
        query: "",
      });
      if (
        sequence === recentSequences.get(projectId) &&
        epoch === epochOf(projectId)
      )
        setRecent(projectId, result.sessions);
      return result.sessions;
    } finally {
      if (sequence === recentSequences.get(projectId))
        setLoadingRecent(projectId, false);
    }
  }

  async function search(query: string): Promise<ProjectSessionSearchResult[]> {
    const sequence = ++searchSequence;
    isSearching.value = true;

    try {
      const { sessions } = await window.pine.searchAllSessions({ query });
      for (const session of sessions)
        sessionProjects.set(session.id, session.projectId);
      if (sequence === searchSequence) searchResults.value = sessions;
      return sessions;
    } finally {
      if (sequence === searchSequence) isSearching.value = false;
    }
  }

  async function resume(
    projectId: string,
    sessionId: string,
  ): Promise<PineSessionSummary> {
    const sequence = ++activationSequence;
    const epoch = epochOf(projectId);
    sessionProjects.set(sessionId, projectId);
    const state = stateFor(sessionId);
    currentSessionId.value = sessionId;
    if (state.summary && state.historyLoaded) return state.summary;
    // The transcript is on disk, so it shows without waiting for the agent to
    // open the session, which can take much longer.
    const history = loadInitialMessages(sessionId);
    // Reported below, once the session is open.
    history.catch(() => undefined);
    try {
      const result = await window.pine.resumeSession({ projectId, sessionId });
      if (epoch !== epochOf(projectId)) return result.session;
      const summary = upsertRecentSession(projectId, result.session);
      state.summary = mergeSessionSummary(summary, state.summary ?? undefined);
      modelsStore.setSessionSelection(sessionId, summary.modelSelection);
      state.contextUsage = state.contextUsage ?? result.contextUsage ?? null;
      // Joining a run under way: its `run-state` event went out before this
      // window was listening, yet its stream arrives from now on.
      if (result.running) state.isRunning = true;
      // Before waiting for the history, so an answer given meanwhile removes
      // them.
      const joined = (result.waitingFor ?? []).filter(
        ({ requestId }) =>
          ![...state.pendingApprovals, ...state.pendingQuestionnaires].some(
            (pending) => pending.requestId === requestId,
          ),
      );
      for (const request of joined) handleAgentEvent(request);
      await history;
      // What the run finished before this window joined it may be missing.
      if (result.running) await rereadMessages(sessionId);
      // Their tool calls came with the history.
      if (joined.length)
        for (const { toolCallId } of state.pendingApprovals)
          state.patchToolCall(toolCallId, {
            approval: { state: "awaiting-user" },
          });
      return state.summary;
    } catch (error) {
      if (sequence === activationSequence) currentSessionId.value = null;
      throw error;
    }
  }

  /**
   * A conversation can be continued here again, such as after it moved back
   * from another device. What this window shows of it is read anew.
   */
  async function rejoin(projectId: string, sessionId: string): Promise<void> {
    const state = sessionCache.get(sessionId);
    if (!state?.historyLoaded) return;
    const result = await window.pine.resumeSession({ projectId, sessionId });
    const summary = upsertRecentSession(projectId, result.session);
    state.summary = mergeSessionSummary(summary, state.summary ?? undefined);
    modelsStore.setSessionSelection(sessionId, summary.modelSelection);
    state.contextUsage = result.contextUsage ?? null;
    await rereadMessages(sessionId);
  }

  function mergeHistory(
    source: readonly PineTextMessage[],
    live: PineTranscriptMessage[],
    settled: ReadonlySet<string> = new Set(),
  ): PineTranscriptMessage[] {
    let history = toTranscriptMessages(source);
    if (settled.size > 0) {
      // A settled live message is in `source` under its persisted id: drop
      // the live copy, and keep the tool state it gathered (status, output)
      // on the persisted one.
      const liveToolCalls = live.flatMap((message) =>
        settled.has(message.id)
          ? message.blocks.filter((block) => block.type === "toolCall")
          : [],
      );
      live = live.filter((message) => !settled.has(message.id));
      if (liveToolCalls.length > 0)
        history = history.map((message) => ({
          ...message,
          blocks: mergeBlockStatuses(message.blocks, liveToolCalls),
        }));
    }
    const byId = new Map(history.map((message) => [message.id, message]));
    for (const message of live) byId.set(message.id, message);
    return [...byId.values()];
  }

  function fetchInitialMessages(projectId: string, sessionId: string) {
    return window.pine.loadSessionMessages({
      includeOutline: true,
      projectId,
      sessionId,
      limit: 50,
    });
  }

  function applyHistory(
    state: SessionState,
    result: Awaited<ReturnType<typeof fetchInitialMessages>>,
    settled?: ReadonlySet<string>,
  ): void {
    state.messages = mergeHistory(result.messages, state.messages, settled);
    state.settledLiveMessageIds.clear();
    state.outlineMessages = mergeHistory(
      result.outline ?? result.messages,
      state.outlineMessages,
    );
    state.outlineTurns = result.outlineTurns ?? {};
    state.earlierArtifacts = result.earlierArtifacts ?? [];
    // A live todo result that arrived during the load is newer.
    if (result.todos && !state.todos)
      state.restoreTodos(result.todos, result.hiddenTodoIds);
    state.hasEarlierMessages = result.hasMore;
    state.nextBefore = result.nextBefore;
    state.historyLoaded = true;
  }

  async function loadInitialMessages(sessionId: string): Promise<void> {
    const state = stateFor(sessionId);
    if (state.historyLoaded) return;
    if (state.historyLoad) return state.historyLoad;
    state.isLoadingMessages = true;
    // Only messages closed before the request are sure to be in its result;
    // one that closes while it is read may or may not be.
    const settled = new Set(state.settledLiveMessageIds);
    const request = (async () => {
      applyHistory(
        state,
        await fetchInitialMessages(requireProjectOf(sessionId), sessionId),
        settled,
      );
    })();
    state.historyLoad = request;
    try {
      await request;
    } finally {
      state.historyLoad = null;
      state.isLoadingMessages = false;
    }
  }

  /** Replaces what was read before with the same messages as they are now. */
  async function rereadMessages(sessionId: string): Promise<void> {
    const state = stateFor(sessionId);
    // Everything closed by now is in the result; what still streams is not.
    const closed = new Set(
      state.messages
        .filter(({ status }) => status !== "streaming")
        .map(({ id }) => id),
    );
    const result = await fetchInitialMessages(
      requireProjectOf(sessionId),
      sessionId,
    );
    state.messages = state.messages.filter(({ id }) => !closed.has(id));
    applyHistory(state, result);
  }

  function loadEarlierMessages(
    sessionId = currentSessionId.value,
  ): Promise<void> {
    if (!sessionId) return Promise.resolve();
    const state = stateFor(sessionId);
    if (state.historyLoad) return state.historyLoad;
    if (!state.hasEarlierMessages || !state.nextBefore)
      return Promise.resolve();
    const before = state.nextBefore;
    state.isLoadingMessages = true;
    const request = (async () => {
      const result = await window.pine.loadSessionMessages({
        before,
        projectId: requireProjectOf(sessionId),
        sessionId,
        limit: 50,
      });
      state.messages = mergeHistory(result.messages, state.messages);
      // The loaded messages list their own artifacts from now on.
      state.earlierArtifacts = state.earlierArtifacts.filter(
        ({ messageId }) => state.indexOfMessage(messageId) < 0,
      );
      // The outline already lists every turn; a page must not move its own
      // ones to the front.
      const outlined = new Set(state.outlineMessages.map(({ id }) => id));
      const missing = result.messages.filter(
        ({ id, role }) => role === "user" && !outlined.has(id),
      );
      if (missing.length > 0)
        state.outlineMessages = mergeHistory(missing, state.outlineMessages);
      state.hasEarlierMessages = result.hasMore;
      state.nextBefore = result.nextBefore;
    })();
    state.historyLoad = request;
    return request.finally(() => {
      state.historyLoad = null;
      state.isLoadingMessages = false;
    });
  }

  /**
   * Send a message. Without `sessionId` this starts a new session in
   * `projectId`; with it, the message continues that session.
   */
  async function prompt(
    message: string,
    target: {
      projectId: string;
      sessionId?: string;
      /** A new message for the Assistant, whose conversation it starts. */
      orchestrator?: true;
    },
    approvalMode?: PineApprovalMode,
    streamingBehavior?: "follow-up" | "steer",
    mutators?: readonly PineSessionMutator[],
    /** The view that shows a new session's first message already. */
    starting?: SessionState,
  ): Promise<PineSessionSummary> {
    const { projectId, sessionId, orchestrator } = target;
    if (sessionId && isCostLimitReached(sessionId)) {
      throw new Error(
        localeMessages[currentAppLocale()].project.composer.contextUsage
          .limitReachedPrompt,
      );
    }
    const sequence = activationSequence;
    const epoch = epochOf(projectId);
    const targetState = sessionId ? stateFor(sessionId) : draftState.value;
    targetState.isRunning = true;
    if (!sessionId) pendingNewSessionLimit = draftCostLimit.value;
    try {
      const result = await window.pine.promptSession({
        locale: agentLocale(currentAppLocale()),
        message,
        target: sessionId
          ? { kind: "session", projectId, sessionId }
          : {
              kind: "new",
              projectId,
              ...(orchestrator ? { orchestrator } : {}),
            },
        ...(approvalMode ? { approvalMode } : {}),
        ...(streamingBehavior ? { streamingBehavior } : {}),
        // Store state is reactive, and Electron cannot clone a proxy across IPC.
        ...(mutators?.length
          ? { mutators: uniqueSessionMutators(mutators) }
          : {}),
      });
      sessionProjects.set(result.session.id, projectId);
      // The next new session starts on the default model again, if one is set.
      if (!sessionId) modelsStore.restoreDefaultSelection();
      if (!sessionId && pendingNewSessionLimit != null) {
        setCostLimit(result.session.id, pendingNewSessionLimit);
        pendingNewSessionLimit = null;
        draftCostLimit.value = null;
      }
      if (epoch !== epochOf(projectId)) return result.session;
      const summary = withoutAutomationRun(
        upsertRecentSession(projectId, {
          ...result.session,
          // A new prompt only stands in for the preview of a new session; an
          // existing one keeps the preview it already has.
          ...(result.session.preview || !sessionId
            ? {
                preview:
                  result.session.preview || attachmentMessagePreview(message),
              }
            : {}),
        }),
      );
      // Replying to an automation run makes it an ordinary conversation.
      if (sessionId) forgetAutomationRun(projectId, sessionId);
      const state = stateFor(summary.id);
      state.summary = mergeSessionSummary(summary, state.summary ?? undefined);
      // A new session's whole transcript arrives through live events, whose
      // ids differ from the persisted ones. Loading history on top of them
      // (e.g. when its tab is reopened) would show every message twice.
      if (!sessionId) {
        // The Assistant's message can land in a conversation known here already.
        if (starting && !state.historyLoaded)
          continueStartingSession(state, starting);
        state.historyLoaded = true;
        state.settledLiveMessageIds.clear();
      }
      modelsStore.setSessionSelection(summary.id, summary.modelSelection);
      if (sequence === activationSequence) currentSessionId.value = summary.id;
      return summary;
    } catch (error) {
      if (!streamingBehavior) targetState.isRunning = false;
      throw error;
    } finally {
      if (!sessionId) pendingNewSessionLimit = null;
    }
  }

  /**
   * Start an empty session for Live Context to capture into and show it,
   * the way a draft's first message starts and shows its new session.
   */
  async function createLiveContextSession(
    projectId: string,
    approvalMode?: PineApprovalMode,
  ): Promise<PineSessionSummary> {
    const api = window.pine.liveContext;
    if (!api) throw new Error("Live Context is unavailable.");
    const sequence = activationSequence;
    const session = await api.createSession({
      projectId,
      ...(approvalMode ? { approvalMode } : {}),
    });
    sessionProjects.set(session.id, projectId);
    const summary = withoutAutomationRun(
      upsertRecentSession(projectId, session),
    );
    const state = stateFor(summary.id);
    state.summary = mergeSessionSummary(summary, state.summary ?? undefined);
    // Nothing is saved in it yet; later messages arrive as live events.
    state.historyLoaded = true;
    modelsStore.setSessionSelection(summary.id, summary.modelSelection);
    if (sequence === activationSequence) currentSessionId.value = summary.id;
    return summary;
  }

  /**
   * Replace an earlier user message and continue the session from it. The
   * edited message and everything after it leave the transcript immediately;
   * the rewritten message arrives back through the normal agent events.
   */
  async function rewrite(
    sessionId: string,
    messageId: string,
    message: string,
    approvalMode?: PineApprovalMode,
  ): Promise<void> {
    const state = stateFor(sessionId);
    const index = state.messages.findIndex((item) => item.id === messageId);
    if (index < 0) throw new Error("The message to edit is not loaded.");
    const userMessagesAfter = state.messages
      .slice(index + 1)
      .filter((item) => item.role === "user").length;
    const previousMessages = state.messages;
    const previousOutline = state.outlineMessages;
    const outlineIndex = state.outlineMessages.findIndex(
      (item) => item.id === messageId,
    );
    state.messages = state.messages.slice(0, index);
    if (outlineIndex >= 0)
      state.outlineMessages = state.outlineMessages.slice(0, outlineIndex);
    state.isRunning = true;
    try {
      await window.pine.promptSession({
        locale: agentLocale(currentAppLocale()),
        message,
        target: {
          kind: "session",
          projectId: requireProjectOf(sessionId),
          sessionId,
        },
        rewrite: { messageId, userMessagesAfter },
        ...(approvalMode ? { approvalMode } : {}),
      });
    } catch (error) {
      state.messages = previousMessages;
      state.outlineMessages = previousOutline;
      state.isRunning = false;
      throw error;
    }
  }

  /**
   * Delete a user message and what the agent did for it, up to the next user
   * message, from the conversation. The transcript drops them once they are
   * deleted and `beforeRemoval`, which can animate them out, has finished.
   */
  async function deleteTurn(
    sessionId: string,
    messageId: string,
    beforeRemoval?: (messageIds: readonly string[]) => Promise<void>,
  ): Promise<void> {
    const state = stateFor(sessionId);
    const index = state.messages.findIndex((item) => item.id === messageId);
    if (index < 0) throw new Error("The message to delete is not loaded.");
    const following = state.messages.slice(index + 1);
    const next = following.findIndex((item) => item.role === "user");
    const turn = next < 0 ? following : following.slice(0, next);
    const removed = [
      messageId,
      // A compaction during the turn summarized what came before it too, so
      // it stays in the conversation.
      ...turn
        .filter(({ blocks }) =>
          blocks.some(({ type }) => type !== "compaction"),
        )
        .map(({ id }) => id),
    ];
    const projectId = requireProjectOf(sessionId);
    const result = await window.pine.deleteSessionTurn({
      projectId,
      sessionId,
      target: {
        messageId,
        userMessagesAfter: following.filter((item) => item.role === "user")
          .length,
      },
    });
    forgetAutomationRun(projectId, sessionId);
    applyChangedSummary(projectId, sessionId, result.session);
    await beforeRemoval?.(removed).catch(() => undefined);
    const ids = new Set(removed);
    state.messages = state.messages.filter(({ id }) => !ids.has(id));
    state.outlineMessages = state.outlineMessages.filter(
      ({ id }) => !ids.has(id),
    );
    await Promise.all([
      reloadTodos(state, projectId, sessionId),
      // What is left may be too short to scroll, which loads the rest.
      state.messages.length < SHORT_HISTORY
        ? loadEarlierMessages(sessionId).catch(() => undefined)
        : undefined,
    ]);
  }

  /** The task list without the changes a deleted turn made to it. */
  async function reloadTodos(
    state: SessionState,
    projectId: string,
    sessionId: string,
  ): Promise<void> {
    const before = state.todos;
    if (!before) return;
    const saved = await window.pine
      .loadSessionMessages({
        includeOutline: true,
        projectId,
        sessionId,
        limit: 1,
      })
      .catch(() => undefined);
    // A run started meanwhile has the newer list.
    if (saved?.todos && state.todos === before && !state.isRunning)
      state.restoreTodos(saved.todos, saved.hiddenTodoIds);
  }

  /**
   * Repeat the model request the session's last run failed on. Nothing is
   * sent or removed: the transcript goes on below the error.
   */
  async function retry(
    sessionId: string,
    approvalMode?: PineApprovalMode,
  ): Promise<void> {
    if (isCostLimitReached(sessionId))
      throw new Error(
        localeMessages[currentAppLocale()].project.composer.contextUsage
          .limitReachedPrompt,
      );
    const state = stateFor(sessionId);
    const projectId = requireProjectOf(sessionId);
    state.isRunning = true;
    try {
      await window.pine.retrySession({
        locale: agentLocale(currentAppLocale()),
        projectId,
        sessionId,
        ...(approvalMode ? { approvalMode } : {}),
      });
      // Like replying, this makes an automation run an ordinary conversation.
      forgetAutomationRun(projectId, sessionId);
    } catch (error) {
      state.isRunning = false;
      throw error;
    }
  }

  async function steer(
    message: string,
    approvalMode?: PineApprovalMode,
    sessionId = currentSessionId.value,
  ): Promise<void> {
    if (!sessionId)
      throw new Error("The running session is not ready for steering yet.");
    await window.pine.promptSession({
      locale: agentLocale(currentAppLocale()),
      message,
      target: {
        kind: "session",
        projectId: requireProjectOf(sessionId),
        sessionId,
      },
      approvalMode,
      streamingBehavior: "steer",
    });
  }

  /** Spend limit in USD for a session; absent means unlimited. */
  const costLimits = ref<Record<string, number>>(readCostLimits());

  function costLimitFor(sessionId: string | null | undefined): number | null {
    return sessionId ? (costLimits.value[sessionId] ?? null) : null;
  }

  /** Limit chosen on the new-session page, handed to the session it starts. */
  const draftCostLimit = ref<number | null>(null);
  /** The draft limit of a new session's first prompt that is still in flight. */
  let pendingNewSessionLimit: number | null = null;

  /** The limit of the open session, or of the draft on the new-session page. */
  const activeCostLimit = computed(() =>
    currentSessionId.value
      ? costLimitFor(currentSessionId.value)
      : draftCostLimit.value,
  );

  function setActiveCostLimit(limit: number | null): void {
    const valid = limit != null && Number.isFinite(limit) && limit > 0;
    if (currentSessionId.value) setCostLimit(currentSessionId.value, limit);
    else draftCostLimit.value = valid ? limit : null;
  }

  /** Sets the session's spend limit; null, 0 or a non-number clears it. */
  function setCostLimit(sessionId: string, limit: number | null): void {
    const next = { ...costLimits.value };
    if (limit != null && Number.isFinite(limit) && limit > 0) {
      next[sessionId] = limit;
    } else {
      delete next[sessionId];
    }
    costLimits.value = next;
    writeCostLimits(next);
  }

  function isCostLimitReached(sessionId: string): boolean {
    const limit = costLimitFor(sessionId);
    if (limit == null) return false;
    const usage =
      sessionId === currentSessionId.value
        ? contextUsage.value
        : (sessionCache.get(sessionId)?.contextUsage ?? null);
    return usage != null && usage.cost >= limit;
  }

  async function abort(sessionId = currentSessionId.value): Promise<void> {
    if (sessionId) await window.pine.abortSession({ sessionId });
  }

  /** `focus` is what the summary should keep in particular. */
  async function compactContext(
    sessionId = currentSessionId.value,
    focus?: string,
  ): Promise<boolean> {
    if (!sessionId) return false;
    const request = { sessionId, ...(focus ? { focus } : {}) };
    return (await window.pine.compactSession(request)).compacted;
  }

  async function dequeueSteering(
    message: string,
    sessionId = currentSessionId.value,
  ): Promise<string | undefined> {
    if (!sessionId) return;
    const result = await window.pine.dequeueSteering({ message, sessionId });
    return result.removed ? result.message : undefined;
  }

  /** Every staged message goes, in order, without a `message`. */
  async function sendSteeringNow(
    message?: string,
    sessionId = currentSessionId.value,
  ): Promise<boolean> {
    if (!sessionId) return false;
    const request = {
      sessionId,
      ...(message === undefined ? {} : { message }),
    };
    return (await window.pine.sendSteeringNow(request)).sent;
  }

  async function setApprovalMode(
    approvalMode: PineApprovalMode,
    sessionId = currentSessionId.value,
  ): Promise<void> {
    if (sessionId) {
      const result = await window.pine.setApprovalMode({
        approvalMode,
        sessionId,
      });
      const state = stateFor(sessionId);
      if (result.updated && state.summary)
        state.summary = { ...state.summary, approvalMode };
    }
  }

  /** Closes a folder the user had opened for the conversation. */
  async function revokeFolderAccess(
    path: string,
    sessionId = currentSessionId.value,
  ): Promise<void> {
    if (!sessionId) return;
    const { session } = await window.pine.revokeFolderAccess({
      path,
      sessionId,
    });
    const state = stateFor(sessionId);
    if (state.summary)
      state.summary = { ...state.summary, folderGrants: session.folderGrants };
  }

  async function respondApproval(
    action: PineApprovalAction,
    guidance?: string,
    requestId?: string,
    sessionId = currentSessionId.value,
    folderAccess?: FolderAccessAnswer,
  ): Promise<void> {
    if (!sessionId) return;
    const state = stateFor(sessionId);
    const pending = requestId
      ? state.pendingApprovals.find((item) => item.requestId === requestId)
      : state.pendingApprovals[0];
    if (!pending) return;
    if (state.respondingRequestIds.has(pending.requestId)) return;
    state.respondingRequestIds = new Set([
      ...state.respondingRequestIds,
      pending.requestId,
    ]);
    try {
      await window.pine.respondApproval({
        requestId: pending.requestId,
        action,
        guidance,
        ...(folderAccess ? { folderAccess } : {}),
      });
      state.pendingApprovals = state.pendingApprovals.filter(
        (item) => item.requestId !== pending.requestId,
      );
    } finally {
      state.respondingRequestIds = new Set(
        [...state.respondingRequestIds].filter(
          (id) => id !== pending.requestId,
        ),
      );
    }
  }

  async function respondQuestionnaire(
    submission: AskUserQuestionSubmission,
    requestId?: string,
    sessionId = currentSessionId.value,
  ): Promise<void> {
    if (!sessionId) return;
    const state = stateFor(sessionId);
    const pending = requestId
      ? state.pendingQuestionnaires.find((item) => item.requestId === requestId)
      : state.pendingQuestionnaires[0];
    if (!pending || state.respondingRequestIds.has(pending.requestId)) return;
    state.respondingRequestIds = new Set([
      ...state.respondingRequestIds,
      pending.requestId,
    ]);
    try {
      await window.pine.respondQuestionnaire({
        requestId: pending.requestId,
        submission,
      });
      state.pendingQuestionnaires = state.pendingQuestionnaires.filter(
        (item) => item.requestId !== pending.requestId,
      );
    } finally {
      state.respondingRequestIds = new Set(
        [...state.respondingRequestIds].filter(
          (id) => id !== pending.requestId,
        ),
      );
    }
  }

  async function deleteSession(sessionId: string): Promise<boolean> {
    const projectId = requireProjectOf(sessionId);
    const { deleted } = await window.pine.deleteSession({
      projectId,
      sessionId,
    });
    if (!deleted) return false;
    forgetDeletedSession(sessionId);
    return true;
  }

  /** Drops what this window knows of a session deleted here or elsewhere. */
  function forgetDeletedSession(sessionId: string): void {
    const projectId = sessionProjects.get(sessionId);
    if (projectId) {
      bumpRecentSequence(projectId);
      setLoadingRecent(projectId, false);
      setRecent(
        projectId,
        recentSessionsFor(projectId).filter(
          (session) => session.id !== sessionId,
        ),
      );
    }
    searchResults.value = searchResults.value.filter(
      (session) => session.id !== sessionId,
    );
    allRecentSessions.value = allRecentSessions.value.filter(
      (session) => session.id !== sessionId,
    );
    sessionCache.delete(sessionId);
    sessionProjects.delete(sessionId);
    modelsStore.setSessionSelection(sessionId, undefined);
    useSessionUnreadStore().markRead(sessionId);
    if (currentSessionId.value === sessionId) startDraft();
  }

  async function renameSession(
    sessionId: string,
    name: string,
  ): Promise<PineSessionSummary> {
    const projectId = requireProjectOf(sessionId);
    const result = await window.pine.renameSession({
      projectId,
      sessionId,
      name,
    });
    return applyChangedSummary(projectId, sessionId, result.session);
  }

  /** Copies a conversation as it stands; the copy joins the lists. */
  async function forkSession(
    sessionId: string,
    name: string,
  ): Promise<ForkSessionResult> {
    const projectId = requireProjectOf(sessionId);
    const result = await window.pine.forkSession({
      projectId,
      sessionId,
      name,
    });
    upsertRecentSession(projectId, result.session);
    sessionProjects.set(result.session.id, projectId);
    return result;
  }

  /** The agent's open title suggestion for a session, if any. */
  function titleSuggestionFor(sessionId: string): string | undefined {
    if (activeSession.value?.id === sessionId)
      return activeSession.value.titleSuggestion;
    return (
      recentSessionsFor(sessionProjects.get(sessionId)).find(
        (session) => session.id === sessionId,
      )?.titleSuggestion ??
      sessionCache.get(sessionId)?.summary?.titleSuggestion
    );
  }

  /** The reply suggestion kept with a session, if it is still unused. */
  function replySuggestionFor(
    sessionId: string,
  ): KeptReplySuggestion | undefined {
    if (activeSession.value?.id === sessionId)
      return activeSession.value.replySuggestion;
    return (
      recentSessionsFor(sessionProjects.get(sessionId)).find(
        (session) => session.id === sessionId,
      )?.replySuggestion ??
      sessionCache.get(sessionId)?.summary?.replySuggestion
    );
  }

  /** Keeps a reply suggestion with the session, or drops it (null). */
  async function setReplySuggestion(
    sessionId: string,
    suggestion: KeptReplySuggestion | null,
  ): Promise<PineSessionSummary | undefined> {
    if (!window.pine.setReplySuggestion) return undefined;
    const projectId = projectOf(sessionId);
    if (!projectId) return undefined;
    const result = await window.pine.setReplySuggestion({
      projectId,
      sessionId,
      suggestion,
    });
    return applyChangedSummary(projectId, sessionId, result.session);
  }

  /**
   * Answers the agent's title suggestion: accepting renames the session as
   * the user would; "dismiss" and "never" keep the title.
   */
  async function replyTitleSuggestion(
    sessionId: string,
    reply: "accept" | TitleSuggestionReply,
  ): Promise<PineSessionSummary | undefined> {
    const suggestion = titleSuggestionFor(sessionId);
    if (reply === "accept")
      return suggestion ? renameSession(sessionId, suggestion) : undefined;
    const projectId = requireProjectOf(sessionId);
    const result = await window.pine.replyTitleSuggestion({
      projectId,
      sessionId,
      reply,
    });
    return applyChangedSummary(projectId, sessionId, result.session);
  }

  /** Puts a summary the user just changed into every list holding it. */
  function applyChangedSummary(
    projectId: string,
    sessionId: string,
    changed: PineSessionSummary,
  ): PineSessionSummary {
    const previous =
      recentSessionsFor(projectId).find(
        (session) => session.id === sessionId,
      ) ??
      searchResults.value.find((session) => session.id === sessionId) ??
      allRecentSessions.value.find((session) => session.id === sessionId) ??
      (activeSession.value?.id === sessionId
        ? activeSession.value
        : undefined) ??
      sessionCache.get(sessionId)?.summary ??
      undefined;
    const session = mergeSessionSummary(changed, previous ?? undefined);

    bumpRecentSequence(projectId);
    searchSequence += 1;
    setRecent(
      projectId,
      recentSessionsFor(projectId)
        .map((candidate) => (candidate.id === sessionId ? session : candidate))
        .sort(
          (left, right) =>
            new Date(right.updatedAt).getTime() -
            new Date(left.updatedAt).getTime(),
        ),
    );
    searchResults.value = searchResults.value.map((candidate) =>
      candidate.id === sessionId ? { ...candidate, ...session } : candidate,
    );
    allRecentSessions.value = allRecentSessions.value.map((candidate) =>
      candidate.id === sessionId ? { ...candidate, ...session } : candidate,
    );
    if (activeSession.value?.id === sessionId) activeSession.value = session;

    const cached = sessionCache.get(sessionId);
    if (cached) cached.summary = session;
    return session;
  }

  /** A temporary-workspace session now lives in another project. */
  function moveSessionToProject(
    sessionId: string,
    fromProjectId: string,
    projectId: string,
  ): void {
    sessionProjects.set(sessionId, projectId);
    allRecentSessions.value = allRecentSessions.value.map((session) =>
      session.id === sessionId ? { ...session, projectId } : session,
    );
    searchResults.value = searchResults.value.map((session) =>
      session.id === sessionId ? { ...session, projectId } : session,
    );
    const moved =
      recentSessionsFor(fromProjectId).find(
        (session) => session.id === sessionId,
      ) ?? sessionCache.get(sessionId)?.summary;
    if (recentByProject.value.has(fromProjectId)) {
      setRecent(
        fromProjectId,
        recentSessionsFor(fromProjectId).filter(
          (session) => session.id !== sessionId,
        ),
      );
    }
    if (moved && recentByProject.value.has(projectId))
      upsertRecentSession(projectId, moved);
  }

  function handleAgentEvent(event: PineSessionEvent): void {
    if (event.type === "session-read") {
      useSessionUnreadStore().markRead(event.sessionId);
      return;
    }
    if (event.type === "session-reset") {
      const previous = sessionCache.get(event.sessionId);
      if (!previous) return;
      const state = createSessionState();
      state.summary = previous.summary;
      state.contextUsage = previous.contextUsage;
      sessionCache.set(event.sessionId, state);
      sessionProjects.set(event.sessionId, event.projectId);
      void loadInitialMessages(event.sessionId).catch(() => undefined);
      return;
    }
    if (event.type === "session-teleported") {
      moveSessionToProject(
        event.sessionId,
        event.fromProjectId,
        event.projectId,
      );
      return;
    }
    const state = stateFor(event.sessionId);
    const {
      summary: activeSession,
      messages,
      isRunning,
      contextUsage,
      pendingApprovals,
      pendingQuestionnaires,
      steeringMessages,
      reviewingToolCallIds,
    } = toRefs(state);
    const {
      indexOfMessage,
      toolCallMessageIndexFor,
      approvalToolCallId,
      putMessage,
      patchToolCall,
    } = state;
    if (event.type === "run-queue") {
      state.runQueue = event.waitingFor;
      return;
    }
    if (event.type === "run-retry") {
      state.runRetry = event.retry;
      return;
    }
    if (event.type === "run-state") {
      if (event.state !== "running") {
        state.runQueue = null;
        state.runRetry = null;
      }
      if (event.state === "running" && !isRunning.value) {
        state.hideCompletedTodos();
      }
      state.runEnded = event.state === "idle" || event.state === "failed";
      if (state.runEnded && state.unreportedMessageId) {
        // Handled without a turn, such as a command of an extension.
        const id = state.unreportedMessageId;
        state.unreportedMessageId = null;
        messages.value = messages.value.filter((message) => message.id !== id);
      }
      const wasRunning = isRunning.value;
      isRunning.value = event.state === "running" || event.state === "aborting";
      if (wasRunning && !isRunning.value)
        useSessionUnreadStore().noteRunFinished(
          event.sessionId,
          currentSessionId.value,
        );
      if (event.state === "idle" || event.state === "failed") {
        messages.value.forEach((message, index) => {
          const blocks = stopUnfinishedToolCalls(message.blocks);
          if (blocks !== message.blocks)
            putMessage({ ...message, blocks }, index);
        });
        state.hideFinishedTodos();
        pendingApprovals.value = [];
        state.notifiedAutoApprovalFailureIds.clear();
        pendingQuestionnaires.value = [];
        reviewingToolCallIds.value = new Set();
        state.resetMcpApprovalLinks();
        steeringMessages.value = [];
      }
      return;
    }
    if (event.type === "steering-queue") {
      steeringMessages.value = [...event.messages];
      return;
    }
    if (event.type === "session-error") {
      putMessage({
        createdAt: new Date().toISOString(),
        id: `error-${event.errorId}`,
        role: "assistant",
        status: "complete",
        blocks: [
          {
            type: "error",
            error: {
              message: event.message,
              ...(event.retryable ? { retryable: true as const } : {}),
            },
          },
        ],
      });
      return;
    }
    if (event.type === "tool-review") {
      const toolCallId = approvalToolCallId(event.toolCallId, event.toolName);
      reviewingToolCallIds.value = new Set([
        ...reviewingToolCallIds.value,
        toolCallId,
      ]);
      patchToolCall(toolCallId, {
        approval: {
          state: "reviewing",
          ...(event.reviews ? { reviews: event.reviews } : {}),
        },
      });
      return;
    }
    if (event.type === "approval-request") {
      const toolCallId = approvalToolCallId(event.toolCallId, event.toolName);
      const input = event.input as
        { subject?: unknown; description?: unknown } | undefined;
      const explanation = approvalExplanation(event.explanation);
      const mcpChange = mcpChangeSummary(event.mcpChange);
      const liveContextCapture = liveContextCaptureSettings(
        event.liveContextCapture,
      );
      const folderAccess = folderAccessRequest(event.folderAccess);
      pendingApprovals.value = [
        ...pendingApprovals.value,
        {
          requestId: event.requestId,
          toolCallId,
          toolName: event.toolName,
          trigger: event.trigger,
          subject:
            typeof input?.subject === "string" ? input.subject : undefined,
          description:
            typeof input?.description === "string"
              ? input.description
              : undefined,
          evidence: event.evidence,
          autoApprovalFailure: event.autoApprovalFailure,
          ...(event.reasonCode ? { reasonCode: event.reasonCode } : {}),
          ...(event.reasonDetail ? { reasonDetail: event.reasonDetail } : {}),
          ...(explanation
            ? { explanation }
            : event.explanationPending === true
              ? { explanationPending: true }
              : {}),
          ...(mcpChange ? { mcpChange } : {}),
          ...(liveContextCapture ? { liveContextCapture } : {}),
          ...(folderAccess ? { folderAccess } : {}),
        },
      ];
      const failure = event.autoApprovalFailure;
      if (failure && !state.notifiedAutoApprovalFailureIds.has(failure.id)) {
        state.notifiedAutoApprovalFailureIds.add(failure.id);
        const messages = localeMessages[currentAppLocale()];
        toast.error(messages.project.approvalRequest.autoApprovalFailed, {
          id: `auto-approval-failed-${failure.id}`,
          description: autoApprovalFailureText(messages, failure.message),
        });
      }
      patchToolCall(toolCallId, {
        approval: {
          state: "awaiting-user",
          ...(event.reviews ? { reviews: event.reviews } : {}),
        },
      });
      return;
    }
    if (event.type === "approval-explanation") {
      const explanation = approvalExplanation(event.explanation);
      if (
        !pendingApprovals.value.some(
          (approval) => approval.requestId === event.requestId,
        )
      ) {
        return;
      }
      pendingApprovals.value = pendingApprovals.value.map((approval) =>
        approval.requestId === event.requestId
          ? {
              ...approval,
              explanationPending: false,
              ...(explanation ? { explanation } : {}),
            }
          : approval,
      );
      return;
    }
    if (event.type === "approval-decided") {
      const toolCallId =
        state.mcpApprovalToolCalls.get(event.toolCallId) ?? event.toolCallId;
      state.mcpApprovalToolCalls.delete(event.toolCallId);
      pendingApprovals.value = pendingApprovals.value.filter(
        (approval) => approval.requestId !== event.requestId,
      );
      const remaining = new Set(reviewingToolCallIds.value);
      if (![...state.mcpApprovalToolCalls.values()].includes(toolCallId)) {
        remaining.delete(toolCallId);
      }
      reviewingToolCallIds.value = remaining;
      if (remaining.has(toolCallId)) return;
      patchToolCall(toolCallId, {
        approval: {
          state: event.verdict === "approved" ? "approved" : "denied",
          decidedBy: event.decidedBy,
          ...(event.reviews ? { reviews: event.reviews } : {}),
          ...(event.reason ? { reason: event.reason } : {}),
          ...(event.reasonCode ? { reasonCode: event.reasonCode } : {}),
          ...(event.reasonDetail ? { reasonDetail: event.reasonDetail } : {}),
        },
      });
      return;
    }
    if (event.type === "questionnaire-request") {
      pendingQuestionnaires.value = [
        ...pendingQuestionnaires.value,
        {
          requestId: event.requestId,
          toolCallId: event.toolCallId,
          questionnaire: event.questionnaire,
        },
      ];
      return;
    }
    if (event.type === "questionnaire-decided") {
      pendingQuestionnaires.value = pendingQuestionnaires.value.filter(
        (questionnaire) => questionnaire.requestId !== event.requestId,
      );
      return;
    }
    if (event.type === "session-updated") {
      const projectId = sessionProjects.get(event.sessionId);
      const previous =
        activeSession.value?.id === event.sessionId
          ? activeSession.value
          : recentSessionsFor(projectId).find(
              (session) => session.id === event.sessionId,
            );
      const summary = mergeSessionSummary(event.summary, previous);
      modelsStore.setSessionSelection(event.sessionId, summary.modelSelection);
      activeSession.value = summary;
      // A brand-new session joins its list once its prompt call returns.
      if (projectId) upsertRecentSession(projectId, summary);
      return;
    }
    if (event.type === "context-usage") {
      const usage: PineContextUsage = {
        tokens: event.tokens,
        contextWindow: event.contextWindow,
        percent: event.percent,
        cost: event.cost,
        cacheHitRate: event.cacheHitRate,
        responseSpeed: event.responseSpeed,
        promptCache: event.promptCache,
      };
      contextUsage.value = usage;
      const cached = sessionCache.get(event.sessionId);
      if (cached) cached.contextUsage = usage;
      // Usage can arrive before the prompt call returns the new session.
      if (
        pendingNewSessionLimit != null &&
        costLimitFor(event.sessionId) == null &&
        !sessionProjects.has(event.sessionId)
      ) {
        setCostLimit(event.sessionId, pendingNewSessionLimit);
      }
      const limit = costLimitFor(event.sessionId);
      if (
        limit != null &&
        usage.cost >= limit &&
        !costLimitStopped.has(event.sessionId)
      ) {
        costLimitStopped.add(event.sessionId);
        const messages = localeMessages[currentAppLocale()];
        toast.warning(
          messages.project.composer.contextUsage.limitReachedTitle,
          {
            id: `cost-limit-${event.sessionId}`,
            description:
              messages.project.composer.contextUsage.limitReachedDescription
                .replace("{cost}", usage.cost.toFixed(2))
                .replace("{limit}", limit.toFixed(2)),
            // The cost step of the context guide explains what is charged.
            ...(useAppearanceStore().helpGuides
              ? {
                  action: {
                    label: messages.help.learnWhy,
                    onClick: () =>
                      useHelpStore().openTopic("context-window", 1),
                  },
                }
              : {}),
          },
        );
        void window.pine.abortSession({ sessionId: event.sessionId });
      } else if (limit == null || usage.cost < limit) {
        costLimitStopped.delete(event.sessionId);
      }
      return;
    }
    if (event.type === "compaction-start" || event.type === "compaction-end") {
      const status: PineCompactionStatus =
        event.type === "compaction-start" ? "running" : event.status;
      const messageIndex = indexOfMessage(`compaction-${event.compactionId}`);
      const previous =
        messageIndex >= 0 ? messages.value[messageIndex] : undefined;
      const nextMessage = previous
        ? {
            ...previous,
            status:
              status === "running"
                ? ("streaming" as const)
                : ("complete" as const),
            blocks: [
              {
                type: "compaction" as const,
                compaction: { id: event.compactionId, status },
              },
            ],
          }
        : compactionMessage(event.compactionId, status);
      putMessage(nextMessage, messageIndex);
      return;
    }
    if (
      event.type === "tool-start" ||
      event.type === "tool-update" ||
      event.type === "tool-end"
    ) {
      // A progress report is reply text, not a tool marker: its execution events show nothing.
      if (event.toolName === REPORT_PROGRESS_TOOL_NAME) return;
      if (event.type === "tool-start") {
        state.activeMcpToolCalls.set(event.toolCallId, event.toolName);
      }
      const now = Date.now();
      let messageIndex = toolCallMessageIndexFor(event.toolCallId);
      if (messageIndex < 0) {
        messageIndex = putMessage({
          createdAt: new Date(now).toISOString(),
          id: `tool-${event.toolCallId}`,
          role: "assistant",
          status: "complete",
          blocks: [
            {
              type: "toolCall",
              toolCall: {
                id: event.toolCallId,
                name: event.toolName,
                status: "pending",
              },
            },
          ],
        });
      }

      const message = messages.value[messageIndex];
      const existing = message.blocks.find(
        (block) =>
          block.type === "toolCall" && block.toolCall.id === event.toolCallId,
      );
      const existingToolCall =
        existing?.type === "toolCall" ? existing.toolCall : undefined;
      const startedAt =
        existingToolCall?.startedAt ??
        event.startedAt ??
        (event.type === "tool-start" ? new Date(now).toISOString() : undefined);
      const patch: Partial<PineToolCall> = {
        name: event.toolName,
        status:
          event.type === "tool-end"
            ? event.isError
              ? ("error" as const)
              : ("complete" as const)
            : ("running" as const),
        // A deterministic sandbox rejection of an ordinary bash call is a
        // denial (warning), not a runtime execution failure (destructive).
        ...(event.type === "tool-end" &&
        event.isError &&
        isSandboxDeniedPayload(event.payload)
          ? {
              approval: {
                state: "denied" as const,
                decidedBy: "sandbox" as const,
              },
            }
          : {}),
        ...(event.type === "tool-end"
          ? { stopped: event.stopped === true }
          : {}),
        ...(event.type === "tool-start" && event.payload !== undefined
          ? { input: event.payload }
          : {}),
        ...(event.type !== "tool-start" && event.payload !== undefined
          ? { output: event.payload }
          : {}),
        ...(startedAt ? { startedAt } : {}),
        ...(event.type === "tool-end" && startedAt
          ? {
              durationMs: Math.max(0, now - new Date(startedAt).getTime()),
            }
          : {}),
      };
      putMessage(
        {
          ...message,
          blocks: mergeToolCallBlocks(message.blocks, event.toolCallId, patch),
        },
        messageIndex,
      );
      if (event.type === "tool-end") {
        state.activeMcpToolCalls.delete(event.toolCallId);
        const details =
          typeof event.payload === "object" &&
          event.payload !== null &&
          !Array.isArray(event.payload)
            ? event.payload.details
            : undefined;
        if (
          event.toolName === TODO_TOOL_NAME &&
          !event.isError &&
          isTaskDetails(details)
        ) {
          state.setTodos(taskStateFromDetails(details));
        }
      }
      return;
    }
    if (
      (event.type !== "message-start" &&
        event.type !== "message-update" &&
        event.type !== "message-end") ||
      false
    ) {
      return;
    }

    if (
      state.unreportedMessageId &&
      event.type !== "message-update" &&
      messageRole(event.message) === "user"
    ) {
      identifyMessage(state, event.messageId, state.unreportedMessageId);
      state.unreportedMessageId = null;
    }
    const messageId =
      state.shownMessageIds.get(event.messageId) ?? event.messageId;
    const previousIndex = indexOfMessage(messageId);
    const previous =
      previousIndex >= 0 ? messages.value[previousIndex] : undefined;
    const nextMessage = transcriptMessageFromEvent(
      { ...event, messageId },
      previous,
    );
    if (!nextMessage) return;
    putMessage(nextMessage, previousIndex);
    // A session running before it is opened (a sub-session, an automation
    // run, another window's session) builds live messages before its history.
    if (event.type === "message-end" && !state.historyLoaded)
      state.settledLiveMessageIds.add(messageId);
  }

  /** The id the agent knows a message of the transcript by. */
  function reportedMessageId(messageId: string): string {
    return reportedMessageIds.get(messageId) ?? messageId;
  }

  function connectAgentEvents(): void {
    if (stopAgentEvents || !window.pine.onSessionEvent) return;
    // Events for a session being restored wait until its snapshot is applied.
    const restoring = new Map<string, PineSessionEvent[]>();
    stopAgentEvents = onSessionEvent((event) => {
      const queued = restoring.get(event.sessionId);
      if (queued) queued.push(event);
      else handleAgentEvent(event);
    });
    window.pine.onSessionSnapshot?.((snapshots) => {
      const liveIds = new Set(snapshots.map((snapshot) => snapshot.sessionId));
      for (const id of restoring.keys())
        if (!liveIds.has(id)) restoring.delete(id);
      for (const [id, state] of sessionCache) {
        if (liveIds.has(id)) continue;
        state.isRunning = false;
        state.pendingApprovals = [];
        state.pendingQuestionnaires = [];
        state.reviewingToolCallIds = new Set();
        state.steeringMessages = [];
      }
      for (const snapshot of snapshots)
        void restoreSnapshot(snapshot, restoring);
    });
  }

  /**
   * Live message ids differ from history ids, so history must come first: the
   * snapshot then only adds the streaming message and patches tools in place.
   */
  async function restoreSnapshot(
    snapshot: WebSessionSnapshot,
    restoring: Map<string, PineSessionEvent[]>,
  ): Promise<void> {
    const { sessionId, projectId } = snapshot;
    const previous = sessionCache.get(sessionId);
    const state = createSessionState();
    state.summary = previous?.summary ?? null;
    const apply = (queued: PineSessionEvent[] = []) => {
      sessionCache.set(sessionId, state);
      sessionProjects.set(sessionId, projectId);
      for (const event of [...snapshot.events, ...queued])
        handleAgentEvent(event);
    };
    const needsHistory =
      previous?.historyLoaded ||
      snapshot.events.some(
        (event) => "messageId" in event || "toolCallId" in event,
      );
    if (!needsHistory) {
      restoring.delete(sessionId);
      apply();
      return;
    }
    const queued: PineSessionEvent[] = [];
    restoring.set(sessionId, queued);
    try {
      applyHistory(state, await fetchInitialMessages(projectId, sessionId));
    } catch {
      // The live part still shows; opening the session retries history.
    }
    // A newer snapshot has taken over.
    if (restoring.get(sessionId) !== queued) return;
    restoring.delete(sessionId);
    apply(queued);
  }

  function startDraft(): void {
    activationSequence += 1;
    currentSessionId.value = null;
    draftState.value = createSessionState();
  }

  /** Show the session of the active tab, or the draft when it has none. */
  function activate(sessionId: string | null): void {
    activationSequence += 1;
    currentSessionId.value = sessionId;
  }

  /** Drop everything cached for a project this window no longer holds. */
  function forgetProject(projectId: string): void {
    projectEpochs.set(projectId, epochOf(projectId) + 1);
    bumpRecentSequence(projectId);
    setLoadingRecent(projectId, false);
    const next = new Map(recentByProject.value);
    next.delete(projectId);
    recentByProject.value = next;
    for (const [sessionId, owner] of sessionProjects) {
      if (owner !== projectId) continue;
      sessionCache.delete(sessionId);
      modelsStore.setSessionSelection(sessionId, undefined);
      sessionProjects.delete(sessionId);
      if (currentSessionId.value === sessionId) currentSessionId.value = null;
    }
    searchResults.value = searchResults.value.filter((session) =>
      sessionProjects.has(session.id),
    );
  }

  function withoutAutomationRun<T extends PineSessionSummary>(session: T): T {
    if (!session.automationRun) return session;
    const rest = { ...session };
    delete rest.automationRun;
    return rest;
  }

  /** The session is no longer an automation run in any list here. */
  function forgetAutomationRun(projectId: string, sessionId: string): void {
    const recent = recentSessionsFor(projectId);
    if (
      recent.some(
        (session) => session.id === sessionId && session.automationRun,
      )
    )
      setRecent(
        projectId,
        recent.map((session) =>
          session.id === sessionId ? withoutAutomationRun(session) : session,
        ),
      );
    if (
      allRecentSessions.value.some(
        (session) => session.id === sessionId && session.automationRun,
      )
    )
      allRecentSessions.value = allRecentSessions.value.map((session) =>
        session.id === sessionId ? withoutAutomationRun(session) : session,
      );
    const state = sessionCache.get(sessionId);
    if (state?.summary) state.summary = withoutAutomationRun(state.summary);
  }

  /**
   * The automation run this session still is, until the user replies and it
   * becomes an ordinary conversation.
   */
  function automationRunOf(
    sessionId: string,
  ): PineSessionSummary["automationRun"] {
    const projectId = sessionProjects.get(sessionId);
    return (
      sessionCache.get(sessionId)?.summary?.automationRun ??
      recentSessionsFor(projectId).find((session) => session.id === sessionId)
        ?.automationRun ??
      allRecentSessions.value.find((session) => session.id === sessionId)
        ?.automationRun
    );
  }

  /**
   * How WeChat touched this session: started it, or sent it a message later.
   * An automation run shows as one until it becomes an ordinary conversation.
   */
  function originOf(sessionId: string): PineSessionSummary["origin"] {
    if (automationRunOf(sessionId)) return undefined;
    const projectId = sessionProjects.get(sessionId);
    return (
      sessionCache.get(sessionId)?.summary?.origin ??
      recentSessionsFor(projectId).find((session) => session.id === sessionId)
        ?.origin ??
      allRecentSessions.value.find((session) => session.id === sessionId)
        ?.origin
    );
  }

  /** Whether Pine's Assistant dispatched the session ("From Assistant"). */
  function isFromAssistant(sessionId: string): boolean {
    const projectId = sessionProjects.get(sessionId);
    return !!(
      sessionCache.get(sessionId)?.summary?.fromAssistant ??
      recentSessionsFor(projectId).find((session) => session.id === sessionId)
        ?.fromAssistant ??
      allRecentSessions.value.find((session) => session.id === sessionId)
        ?.fromAssistant
    );
  }

  /** Whether the session is mid-run; false for sessions never loaded here. */
  function isSessionRunning(sessionId: string): boolean {
    return sessionCache.get(sessionId)?.isRunning ?? false;
  }

  /** Whether the session is stopped on an approval only the user can give. */
  function isSessionAwaitingApproval(sessionId: string): boolean {
    return (sessionCache.get(sessionId)?.pendingApprovals.length ?? 0) > 0;
  }

  /** Whether the session is stopped on a question only the user can answer. */
  function isSessionAwaitingAnswer(sessionId: string): boolean {
    return (sessionCache.get(sessionId)?.pendingQuestionnaires.length ?? 0) > 0;
  }

  /** Whether any session of the project is mid-run or awaiting the user. */
  function hasActiveWork(projectId: string): boolean {
    for (const [sessionId, owner] of sessionProjects) {
      if (owner !== projectId) continue;
      const state = sessionCache.get(sessionId);
      if (
        state &&
        (state.isRunning ||
          state.pendingApprovals.length > 0 ||
          state.pendingQuestionnaires.length > 0)
      )
        return true;
    }
    return false;
  }

  function reset(): void {
    for (const projectId of recentByProject.value.keys())
      projectEpochs.set(projectId, epochOf(projectId) + 1);
    activationSequence += 1;
    searchSequence += 1;
    recentSequences.clear();
    currentSessionId.value = null;
    sessionCache.clear();
    sessionProjects.clear();
    draftState.value = createSessionState();
    recentByProject.value = new Map();
    loadingRecentProjects.value = new Set();
    allRecentSequence += 1;
    allRecentSessions.value = [];
    isLoadingAllRecent.value = false;
    searchResults.value = [];
    modelsStore.clearSessionSelections();
    isSearching.value = false;
  }

  return {
    activate,
    activeSession,
    automationRunOf,
    originOf,
    isFromAssistant,
    allRecentSessions,
    isLoadingAllRecent,
    loadAllRecent,
    forgetDeletedSession,
    forgetProject,
    hasActiveWork,
    isLoadingRecentFor,
    isSessionRunning,
    isSessionAwaitingApproval,
    isSessionAwaitingAnswer,
    projectOf,
    recentSessionsFor,
    stateFor,
    abort,
    connectAgentEvents,
    compactContext,
    contextUsage,
    costLimits,
    costLimitFor,
    activeCostLimit,
    draftCostLimit,
    setActiveCostLimit,
    setCostLimit,
    isCostLimitReached,
    deleteSession,
    forkSession,
    dequeueSteering,
    sendSteeringNow,
    dropSessionCache,
    hasEarlierMessages,
    hiddenCompletedTodoIds,
    isLoadingMessages,
    isResuming,
    isRunning,
    isSearching,
    loadRecent,
    loadEarlierMessages,
    messages,
    outlineMessages,
    earlierArtifacts,
    pendingApprovals,
    pendingQuestionnaires,
    createLiveContextSession,
    prompt,
    renameSession,
    replyTitleSuggestion,
    titleSuggestionFor,
    replySuggestionFor,
    setReplySuggestion,
    reportedMessageId,
    reset,
    respondApproval,
    revokeFolderAccess,
    respondQuestionnaire,
    rejoin,
    resume,
    reviewingToolCallIds,
    rewrite,
    deleteTurn,
    retry,
    search,
    searchResults,
    setApprovalMode,
    startDraft,
    steer,
    steeringMessages,
    todos,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useSessionStore, import.meta.hot));
}
