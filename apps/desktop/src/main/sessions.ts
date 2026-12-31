import type { KeptReplySuggestion } from "../shared/sessions";
import {
  PINE_TITLE_SUGGESTION_REPLY_ENTRY,
  PINE_USER_TITLE_ENTRY,
  approvalModeFromEntries,
  isLiveContextSession,
  isOrchestratorSession,
  sessionNoticeOf,
  titleSuggestionField,
  replySuggestionField,
  replySuggestionEntryData,
  PINE_REPLY_SUGGESTION_ENTRY,
  type SessionRenamer,
  type TitleSuggestionReply,
} from "../shared/sessions";
import type {
  SessionEntry as Entry,
  SessionManager,
} from "@earendil-works/pi-coding-agent";
import {
  mkdir,
  open,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import sanitizeFilename from "sanitize-filename";
import { outlineTurns } from "../shared/turnOutline";
import type {
  LoadSessionMessagesResult,
  PineContentBlock,
  PineSessionModel,
  PineSessionSummary,
  PineTextMessage,
  PineToolCall,
  PineToolCallApproval,
  PineApprovalDecision,
  PineApprovalReasonCode,
  SessionSearchResult,
} from "../shared/sessions";
import {
  PINE_APPROVAL_DECISION_ENTRY,
  PINE_DELETED_TURN_MESSAGE,
  PINE_STOPPED_TOOL_CALL_ENTRY,
} from "../shared/sessions";
import {
  isSandboxDeniedPayload,
  type PineApprovalMode,
  type PineJsonValue,
  UI_SUBMIT_ARTIFACT_TOOL_NAME,
} from "../shared/agent";
import {
  PINE_SESSION_FORK_MESSAGE,
  SESSION_FORK_NOTICE,
  withoutUnfinishedStep,
  type ForkableEntry,
} from "../shared/sessionFork";
import {
  artifactsOfBlocks,
  collectArtifacts,
  submittedArtifactsOfCall,
  type MessageArtifacts,
  type SessionArtifact,
} from "../shared/artifacts";
import { formatSessionAsMarkdown } from "../shared/sessionExport";
import { sessionActivityAt } from "../shared/sessionActivity";
import { attachmentMessagePreview } from "../shared/attachments";
import {
  parseMessageBlocks,
  progressReportText,
  withoutRelayPrefix,
} from "../shared/sessions";
import { sessionMovesOf, valueAfterMoves } from "../shared/movedSessions";
import { sessionMutationToolCall } from "../shared/sessionMutators";
import { backgroundTaskNotificationTask } from "@pine/pi-background-tasks";

const SEARCH_RESULT_LIMIT = 50;
const SNIPPET_START = "\u0001";
const SNIPPET_END = "\u0002";
const SEARCH_INDEX_SCHEMA_VERSION = 4;
/**
 * Builds with different index schemas can share one data directory, at once
 * or in turn. Each schema keeps its own file, so opening one build never
 * drops the index another build filled and makes it parse every session again.
 */
export const SEARCH_INDEX_FILE = `session-search-v${SEARCH_INDEX_SCHEMA_VERSION}.sqlite`;
const SESSION_HEADER_CHUNK_BYTES = 4_096;
const SESSION_HEADER_READ_CONCURRENCY = 64;
const SESSION_PARSE_CACHE_LIMIT = 4;

import type { PineSessionExportDocument } from "../shared/sessionExport";
import { restoreTodos } from "./sessionTodos";
export type { PineSessionExportDocument } from "../shared/sessionExport";

export interface PineSessionDescriptor {
  sessionFile: string;
  summary: PineSessionSummary;
}

export interface ProjectSessionServiceOptions {
  cacheRoot: string;
  cwd: string;
  sessionsRoot: string;
}

interface SessionMetadata {
  createdAt: number;
  id: string;
  mtimeMs: number;
  path: string;
}

// The main bundle is CJS; coding-agent only exposes an ESM import entry.
async function loadSessionManager(): Promise<typeof SessionManager> {
  return (await import("@earendil-works/pi-coding-agent")).SessionManager;
}

/**
 * SessionManager skips malformed lines. A damaged file must fail instead, so
 * it is neither indexed from partial history nor appended to by a rename.
 */
async function assertWellFormed(sessionFile: string): Promise<void> {
  const text = await readFile(sessionFile, "utf8");
  for (const line of text.split("\n")) {
    if (line.trim()) JSON.parse(line);
  }
}

/**
 * A session file's header and entries. One still being written can end in part
 * of a line, which is left out.
 */
async function readStoredEntries(
  sessionFile: string,
): Promise<ForkableEntry[]> {
  const lines = (await readFile(sessionFile, "utf8")).split("\n");
  // Every whole line ends with a newline, so the last piece is not one.
  lines.pop();
  return lines
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as ForkableEntry);
}

async function readFirstLine(sessionFile: string): Promise<{
  line: string;
  mtimeMs: number;
}> {
  const handle = await open(sessionFile, "r");
  try {
    const { mtimeMs } = await handle.stat();
    const chunks: Buffer[] = [];
    let position = 0;
    for (;;) {
      const chunk = Buffer.alloc(SESSION_HEADER_CHUNK_BYTES);
      const { bytesRead } = await handle.read(chunk, 0, chunk.length, position);
      if (bytesRead === 0) break;
      const newline = chunk.subarray(0, bytesRead).indexOf(0x0a);
      chunks.push(chunk.subarray(0, newline < 0 ? bytesRead : newline));
      if (newline >= 0) break;
      position += bytesRead;
    }
    return { line: Buffer.concat(chunks).toString("utf8"), mtimeMs };
  } finally {
    await handle.close();
  }
}

/**
 * Listing reads only each file's header line. SessionManager.listAll parses
 * every file in full, which made each sidebar refresh scale with history size.
 */
async function readSessionMetadata(
  sessionFile: string,
): Promise<SessionMetadata | undefined> {
  try {
    const { line, mtimeMs } = await readFirstLine(sessionFile);
    const header = JSON.parse(line) as {
      id?: unknown;
      timestamp?: unknown;
      type?: unknown;
    };
    if (header.type !== "session" || typeof header.id !== "string") {
      return undefined;
    }
    return {
      id: header.id,
      path: sessionFile,
      createdAt:
        typeof header.timestamp === "string"
          ? Date.parse(header.timestamp)
          : Number.NaN,
      mtimeMs,
    };
  } catch {
    return undefined;
  }
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  map: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await map(items[index]);
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return results;
}

async function listSessionFiles(directory: string): Promise<string[]> {
  try {
    return (await readdir(directory))
      .filter((file) => file.endsWith(".jsonl"))
      .map((file) => path.join(directory, file));
  } catch {
    return [];
  }
}

/**
 * The path a completed `ui_present_file` call recorded: `undefined` for any
 * other call, `null` when the result names no path.
 */
function presentedFileOfCall(call: PineToolCall): string | null | undefined {
  if (call.name !== "ui_present_file" || call.status !== "complete")
    return undefined;
  const details =
    typeof call.output === "object" && call.output !== null
      ? (call.output as { details?: { path?: unknown } }).details
      : undefined;
  return typeof details?.path === "string" ? details.path : null;
}

function entryTimestamp(entry: Entry): number {
  return Date.parse(entry.timestamp);
}

interface SessionDocument extends PineSessionSummary {
  body: string;
  hasUserMessage: boolean;
  /** Started for Live Context: kept even before anyone writes in it. */
  liveContext: boolean;
  path: string;
  sourceMtimeMs: number;
}

interface SessionSearchRow {
  created_at: string;
  message_count: number;
  orchestrator: number;
  preview: string | null;
  session_id: string;
  snippet: string | null;
  title: string | null;
  updated_at: string;
}

interface IndexedSessionRow {
  message_count: number;
  session_id: string;
  source_mtime_ms: number;
}

interface IndexedTextMessage {
  cursor: number;
  message: PineTextMessage;
}

function isApprovalDecision(value: unknown): value is PineApprovalDecision {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const decision = value as Partial<PineApprovalDecision>;
  return (
    typeof decision.requestId === "string" &&
    typeof decision.toolCallId === "string" &&
    (decision.verdict === "approved" || decision.verdict === "denied") &&
    (decision.decidedBy === "user" ||
      decision.decidedBy === "judge" ||
      decision.decidedBy === "sandbox") &&
    (decision.reason === undefined || typeof decision.reason === "string")
  );
}

const APPROVAL_REASON_CODES: ReadonlySet<string> =
  new Set<PineApprovalReasonCode>([
    "autoReviewUnavailable",
    "autoReviewerDenied",
    "escalationLimit",
    "authorizationUnclear",
  ]);

/** A stored code from a newer build that this one does not know is dropped. */
function approvalReasonFields(
  decision: PineApprovalDecision,
): Pick<PineToolCallApproval, "reasonCode" | "reasonDetail"> {
  if (
    typeof decision.reasonCode !== "string" ||
    !APPROVAL_REASON_CODES.has(decision.reasonCode)
  )
    return {};
  return {
    reasonCode: decision.reasonCode,
    ...(typeof decision.reasonDetail === "string" && decision.reasonDetail
      ? { reasonDetail: decision.reasonDetail }
      : {}),
  };
}

function approvalDecisionsFromEntries(
  entries: readonly Entry[],
): Map<string, PineToolCallApproval> {
  const decisions = new Map<string, PineToolCallApproval>();
  for (const entry of entries) {
    if (
      entry.type !== "custom" ||
      entry.customType !== PINE_APPROVAL_DECISION_ENTRY ||
      !isApprovalDecision(entry.data)
    ) {
      continue;
    }
    decisions.set(entry.data.toolCallId, {
      state: entry.data.verdict,
      decidedBy: entry.data.decidedBy,
      ...(entry.data.reviews ? { reviews: entry.data.reviews } : {}),
      ...(entry.data.reason ? { reason: entry.data.reason } : {}),
      ...approvalReasonFields(entry.data),
    });
  }
  return decisions;
}

/** Tool calls the user's stop ended, as the runtime recorded them. */
function stoppedToolCallIdsFromEntries(entries: readonly Entry[]): Set<string> {
  const ids = new Set<string>();
  for (const entry of entries) {
    if (
      entry.type === "custom" &&
      entry.customType === PINE_STOPPED_TOOL_CALL_ENTRY &&
      typeof entry.data === "object" &&
      entry.data !== null &&
      "toolCallId" in entry.data &&
      typeof entry.data.toolCallId === "string"
    )
      ids.add(entry.data.toolCallId);
  }
  return ids;
}

function textFromContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";

  return content
    .flatMap((part) => {
      if (typeof part !== "object" || part === null) return [];
      if ("text" in part && typeof part.text === "string") return [part.text];
      // A progress report is reply text the user read, so it is searchable.
      if ("type" in part && part.type === "toolCall") {
        const report = progressReportText(
          "name" in part ? part.name : undefined,
          "arguments" in part ? part.arguments : undefined,
        );
        if (report) return [report];
      }
      return [];
    })
    .join("\n");
}

function thinkingDurationMs(
  entry: Extract<Entry, { type: "message" }>,
): number | undefined {
  const startedAt = entry.message.timestamp;
  const endedAt = entryTimestamp(entry);
  if (typeof startedAt !== "number" || Number.isNaN(endedAt)) return undefined;
  return Math.max(0, endedAt - startedAt);
}

function textFromMessage(entry: Extract<Entry, { type: "message" }>): string {
  const message = entry.message;

  if ("content" in message) return textFromContent(message.content);
  if ("summary" in message && typeof message.summary === "string") {
    return message.summary;
  }
  if ("command" in message && typeof message.command === "string") {
    return `${message.command}\n${"output" in message && typeof message.output === "string" ? message.output : ""}`;
  }

  return "";
}

function indexedTextMessages(entries: Entry[]): IndexedTextMessage[] {
  const messages: IndexedTextMessage[] = [];
  const toolOwners = new Map<string, PineTextMessage>();
  const approvalDecisions = approvalDecisionsFromEntries(entries);
  const stoppedToolCallIds = stoppedToolCallIdsFromEntries(entries);

  for (const [index, entry] of entries.entries()) {
    // Entries are only appended or, with a deleted turn, taken out behind
    // the loaded history, so the position stays a stable cursor.
    const cursor = index + 1;
    if (entry.type === "compaction") {
      messages.push({
        cursor,
        message: {
          createdAt: new Date(entryTimestamp(entry)).toISOString(),
          id: `compaction-${entry.id}`,
          role: "assistant",
          blocks: [
            {
              type: "compaction",
              compaction: {
                id: entry.id,
                status: "complete",
              },
            },
          ],
        },
      });
      continue;
    }
    if (entry.type === "custom_message") {
      const task = backgroundTaskNotificationTask(entry);
      const notice = sessionNoticeOf(entry);
      const toolCall = sessionMutationToolCall(entry, entry.id);
      const blocks: PineContentBlock[] = task
        ? [{ type: "backgroundTask", task }]
        : notice
          ? [{ type: "sessionNotice", notice }]
          : toolCall
            ? [{ type: "toolCall", toolCall }]
            : [];
      if (blocks.length === 0) continue;
      messages.push({
        cursor,
        message: {
          createdAt: new Date(entryTimestamp(entry)).toISOString(),
          id: entry.id,
          role: "assistant",
          blocks,
        },
      });
      continue;
    }
    if (entry.type !== "message") continue;
    const entryMessage = entry.message;
    if (
      entryMessage.role === "toolResult" &&
      "toolCallId" in entryMessage &&
      typeof entryMessage.toolCallId === "string" &&
      "isError" in entryMessage &&
      typeof entryMessage.isError === "boolean" &&
      "content" in entryMessage
    ) {
      const owner = toolOwners.get(entryMessage.toolCallId);
      if (!owner) continue;
      const sandboxDenied =
        entryMessage.isError &&
        isSandboxDeniedPayload(
          entryMessage.content as unknown as PineJsonValue,
        );
      const approval =
        approvalDecisions.get(entryMessage.toolCallId) ??
        (sandboxDenied
          ? { state: "denied" as const, decidedBy: "sandbox" as const }
          : undefined);
      owner.blocks = owner.blocks.map((block) => {
        if (
          block.type !== "toolCall" ||
          block.toolCall.id !== entryMessage.toolCallId
        ) {
          return block;
        }
        return {
          ...block,
          toolCall: {
            ...block.toolCall,
            status: entryMessage.isError
              ? ("error" as const)
              : ("complete" as const),
            // Keep the structured details envelope used by live tool events.
            // Questionnaire markers read `details.answers`, and other tools
            // use details for metadata such as fetched page titles.
            output:
              "details" in entryMessage && entryMessage.details !== undefined
                ? {
                    content: entryMessage.content,
                    details: entryMessage.details,
                  }
                : entryMessage.content,
            ...(approval ? { approval } : {}),
            ...(entryMessage.isError &&
            stoppedToolCallIds.has(entryMessage.toolCallId)
              ? { stopped: true }
              : {}),
          },
        };
      });
      continue;
    }
    if (entry.message.role !== "user" && entry.message.role !== "assistant") {
      continue;
    }

    const blocks = parseMessageBlocks(entry.message);
    const blocksWithApproval = blocks.map((block) => {
      if (block.type !== "toolCall") return block;
      const approval = approvalDecisions.get(block.toolCall.id);
      return approval
        ? { ...block, toolCall: { ...block.toolCall, approval } }
        : block;
    });
    const hasThinking = blocksWithApproval.some(
      (block) => block.type === "thinking",
    );
    if (blocksWithApproval.length === 0) continue;
    const messageTimestamp = entry.message.timestamp;
    const message: PineTextMessage = {
      createdAt:
        typeof messageTimestamp === "number"
          ? new Date(messageTimestamp).toISOString()
          : new Date(entryTimestamp(entry)).toISOString(),
      id: entry.id,
      role: entry.message.role,
      blocks: blocksWithApproval,
      ...(hasThinking ? { thinkingDurationMs: thinkingDurationMs(entry) } : {}),
    };
    messages.push({ cursor, message });
    for (const block of blocksWithApproval) {
      if (block.type === "toolCall") toolOwners.set(block.toolCall.id, message);
    }
  }

  // A call with no result never finished: the run was stopped (or the app
  // quit) before it did.
  for (const { message } of messages) {
    message.blocks = message.blocks.map((block) =>
      block.type === "toolCall" && block.toolCall.status === "pending"
        ? {
            ...block,
            toolCall: {
              ...block.toolCall,
              status: "error" as const,
              stopped: true,
            },
          }
        : block,
    );
  }

  // Files named before the conversation moved here are somewhere else now.
  const moves = sessionMovesOf(entries);
  if (moves.length > 0)
    for (const { cursor, message } of messages) {
      const later = moves
        .filter(({ index }) => index >= cursor)
        .map(({ move }) => move);
      if (later.length === 0) continue;
      message.blocks = message.blocks.map((block) =>
        block.type === "toolCall" || block.type === "attachments"
          ? valueAfterMoves(block, later)
          : block,
      );
    }

  return messages;
}

function textMessages(entries: Entry[]): PineTextMessage[] {
  return indexedTextMessages(entries).map(({ message }) => message);
}

function outlineMessages(
  messages: readonly IndexedTextMessage[],
): PineTextMessage[] {
  return messages
    .filter(({ message }) => message.role === "user")
    .map(({ message }) => ({
      ...message,
      // Text, plus the quotes, choices and attachments a user message split into:
      // the outline names an attachment-only turn, and the Orchestrator
      // finds the attachments it hands on here.
      blocks: message.blocks.filter(
        (block) =>
          block.type === "text" ||
          block.type === "quotes" ||
          block.type === "choices" ||
          block.type === "attachments",
      ),
    }));
}

/** What each of these messages added to the artifacts, if anything. */
function messageArtifacts(
  messages: readonly IndexedTextMessage[],
): MessageArtifacts[] {
  return messages.flatMap(({ message }) => {
    const found = artifactsOfBlocks(message.blocks);
    return found.submitted.length > 0 || found.legacy.length > 0
      ? [{ messageId: message.id, ...found }]
      : [];
  });
}

/**
 * A validated, opened session file. The branch and its messages are derived
 * once per parse; callers treat all of it as read-only.
 */
interface ParsedSession {
  branch?: Entry[];
  branchMessages?: IndexedTextMessage[];
  manager: SessionManager;
}

function branchOf(parsed: ParsedSession): Entry[] {
  parsed.branch ??= parsed.manager.getBranch();
  return parsed.branch;
}

function branchMessagesOf(parsed: ParsedSession): IndexedTextMessage[] {
  parsed.branchMessages ??= indexedTextMessages(branchOf(parsed));
  return parsed.branchMessages;
}

interface ParsedSessionRecord {
  key: string;
  parsed: Promise<ParsedSession>;
}

/**
 * Keeps the last few parsed session files, keyed on path, mtime and size, so
 * paging through history and a cold open do not re-parse the whole file for
 * every request. Appends change the size, so they always miss; Pine's own
 * writes also invalidate explicitly.
 */
class SessionParseCache {
  private readonly records = new Map<string, ParsedSessionRecord>();

  constructor(private readonly limit: number) {}

  async get(sessionFile: string): Promise<ParsedSession> {
    // Stat before reading: the parsed content is then never older than its key.
    const { mtimeMs, size } = await stat(sessionFile);
    const key = `${mtimeMs}:${size}`;
    const cached = this.records.get(sessionFile);
    this.records.delete(sessionFile);
    if (cached?.key === key) {
      this.records.set(sessionFile, cached);
      return cached.parsed;
    }

    const parsed = (async (): Promise<ParsedSession> => {
      await assertWellFormed(sessionFile);
      return { manager: (await loadSessionManager()).open(sessionFile) };
    })();
    const record = { key, parsed };
    this.records.set(sessionFile, record);
    for (const oldest of this.records.keys()) {
      if (this.records.size <= this.limit) break;
      this.records.delete(oldest);
    }
    // A failed parse is never served again; the next request retries.
    parsed.catch(() => {
      if (this.records.get(sessionFile) === record) {
        this.records.delete(sessionFile);
      }
    });
    return parsed;
  }

  invalidate(sessionFile: string): void {
    this.records.delete(sessionFile);
  }
}

function messageCursor(sequence: number): string {
  return `seq:${sequence}`;
}

function messageCursorIndex(
  messages: IndexedTextMessage[],
  cursor: string,
): number {
  if (cursor.startsWith("seq:")) {
    const sequence = Number(cursor.slice(4));
    if (!Number.isSafeInteger(sequence) || sequence < 1) return -1;
    // The message the cursor named may have been deleted; what came before
    // it is still what precedes its position.
    const index = messages.findIndex((message) => message.cursor >= sequence);
    return index < 0 ? messages.length : index;
  }

  // Accept entry-ID cursors returned by Pine before sequence cursors were
  // introduced. These remain stable for native v4 sessions.
  return messages.findIndex((message) => message.message.id === cursor);
}

function modelsFromEntries(entries: Entry[]): PineSessionModel[] {
  const models = new Map<string, PineSessionModel>();
  for (const entry of entries) {
    if (entry.type !== "message" || entry.message.role !== "assistant")
      continue;
    const assistant = entry.message as {
      model?: unknown;
      provider?: unknown;
    };
    if (
      typeof assistant.provider !== "string" ||
      typeof assistant.model !== "string"
    )
      continue;
    const model = {
      providerId: assistant.provider,
      modelId: assistant.model,
    };
    models.set(`${model.providerId}/${model.modelId}`, model);
  }
  return [...models.values()];
}

function sessionDisplayName(
  summary: PineSessionSummary,
  extension: string,
): string {
  const fallback = `conversation-${summary.id}`;
  const candidate = (summary.name || summary.preview || fallback)
    .replace(/\s+/gu, " ")
    .trim()
    .slice(0, 100);
  const base = sanitizeFilename(candidate, { replacement: "-" });
  return `${base && !/^[.\s-]+$/u.test(base) ? base : fallback}.${extension}`;
}

function exportFileName(summary: PineSessionSummary): string {
  return sessionDisplayName(summary, "md");
}

function firstUserMessage(entries: Entry[]): string | undefined {
  for (const entry of entries) {
    if (entry.type !== "message" || entry.message.role !== "user") continue;
    const text = withoutRelayPrefix(
      attachmentMessagePreview(textFromMessage(entry)),
    ).trim();
    if (text) return text;
  }

  return undefined;
}

/** Whether anyone wrote in the session, even if it was all deleted since. */
function hasUserMessage(entries: Entry[]): boolean {
  return entries.some(
    (entry) =>
      (entry.type === "message" && entry.message.role === "user") ||
      (entry.type === "custom_message" &&
        entry.customType === PINE_DELETED_TURN_MESSAGE),
  );
}

function sessionBody(entries: Entry[]): string {
  return entries
    .flatMap((entry) => {
      if (
        entry.type === "message" &&
        (entry.message.role === "user" || entry.message.role === "assistant")
      ) {
        const text = textFromMessage(entry);
        return [
          entry.message.role === "user" ? attachmentMessagePreview(text) : text,
        ];
      }
      if (entry.type === "compaction" || entry.type === "branch_summary") {
        return [entry.summary];
      }
      return [];
    })
    .filter(Boolean)
    .join("\n");
}

function rowToSearchResult(row: SessionSearchRow): SessionSearchResult {
  return {
    id: row.session_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    messageCount: row.message_count,
    ...(row.title ? { name: row.title } : {}),
    ...(row.preview ? { preview: row.preview } : {}),
    ...(row.snippet ? { snippet: row.snippet } : {}),
    ...(Number(row.orchestrator) ? { orchestrator: true as const } : {}),
  };
}

function quoteFtsQuery(query: string): string {
  return `"${query.replaceAll('"', '""')}"`;
}

export class ProjectSessionService {
  private readonly database: DatabaseSync;
  private readonly parseCache = new SessionParseCache(
    SESSION_PARSE_CACHE_LIMIT,
  );
  /** Session id to file, as of the last listing. */
  private sessionPaths = new Map<string, string>();
  private runningRefresh: Promise<void> | undefined;
  private queuedRefresh: Promise<void> | undefined;

  private constructor(
    private readonly sessionsRoot: string,
    databasePath: string,
  ) {
    this.database = new DatabaseSync(databasePath, { timeout: 5_000 });
    const schemaVersion = this.database.prepare("PRAGMA user_version").get() as
      { user_version: number } | undefined;
    if (schemaVersion?.user_version !== SEARCH_INDEX_SCHEMA_VERSION) {
      this.database.exec("DROP TABLE IF EXISTS session_search");
    }
    this.database.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      CREATE VIRTUAL TABLE IF NOT EXISTS session_search USING fts5(
        session_id UNINDEXED,
        path UNINDEXED,
        created_at UNINDEXED,
        updated_at UNINDEXED,
        title,
        body,
        preview UNINDEXED,
        message_count UNINDEXED,
        source_mtime_ms UNINDEXED,
        orchestrator UNINDEXED,
        tokenize = 'trigram'
      );
      PRAGMA user_version = ${SEARCH_INDEX_SCHEMA_VERSION};
    `);
  }

  static async create(
    options: ProjectSessionServiceOptions,
  ): Promise<ProjectSessionService> {
    const cacheDirectory = options.cacheRoot;
    await mkdir(cacheDirectory, { recursive: true });
    await mkdir(options.sessionsRoot, { recursive: true });

    return new ProjectSessionService(
      options.sessionsRoot,
      path.join(cacheDirectory, SEARCH_INDEX_FILE),
    );
  }

  // Each project keeps its sessions in its own subdirectory of the root, and
  // history stays visible across projects and default-folder changes.
  private async listSessions(): Promise<SessionMetadata[]> {
    const directories = (
      await readdir(this.sessionsRoot, { withFileTypes: true })
    )
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.join(this.sessionsRoot, entry.name));
    const files = (
      await Promise.all(
        directories.map((directory) => listSessionFiles(directory)),
      )
    ).flat();
    const sessions = await mapWithConcurrency(
      files,
      SESSION_HEADER_READ_CONCURRENCY,
      readSessionMetadata,
    );
    const listed = sessions.filter((session) => session !== undefined);
    const sessionPaths = new Map<string, string>();
    for (const session of listed) {
      // Match the listing lookup: the first file with an id wins.
      if (!sessionPaths.has(session.id)) {
        sessionPaths.set(session.id, session.path);
      }
    }
    this.sessionPaths = sessionPaths;
    return listed;
  }

  private async findSession(
    sessionId: string,
  ): Promise<SessionMetadata | undefined> {
    const knownPath = this.sessionPaths.get(sessionId);
    if (knownPath) {
      // The header read also confirms the file still holds this session.
      const known = await readSessionMetadata(knownPath);
      if (known?.id === sessionId) return known;
    }
    return (await this.listSessions()).find(
      (session) => session.id === sessionId,
    );
  }

  async describeSession(sessionId: string): Promise<PineSessionDescriptor> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) throw new Error("Session not found in the active project.");

    return {
      sessionFile: metadata.path,
      summary: await this.readSessionDocument(metadata),
    };
  }

  /** What a session attachment shows: its title and last update. */
  async attachmentTitle(
    sessionId: string,
  ): Promise<{ title: string; updatedAt: string }> {
    const { summary } = await this.describeSession(sessionId);
    return {
      title: (summary.name || summary.preview || "")
        .replace(/\s+/gu, " ")
        .trim()
        .slice(0, 100),
      updatedAt: summary.updatedAt,
    };
  }

  async loadMessages(
    sessionId: string,
    before?: string,
    limit = 50,
    includeOutline = false,
  ): Promise<LoadSessionMessagesResult> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) throw new Error("Session not found in the active project.");

    return this.withSession(metadata, (_session, parsed) => {
      // Edited history leaves abandoned entries in the file; only the active
      // branch (ending at the last appended entry) is the transcript.
      const entries = branchOf(parsed);
      const messages = branchMessagesOf(parsed);
      const end = before
        ? messageCursorIndex(messages, before)
        : messages.length;
      if (end < 0) throw new Error("Session message cursor not found.");

      const start = Math.max(0, end - limit);
      const page = messages.slice(start, end);
      return {
        hasMore: start > 0,
        messages: page.map(({ message }) => message),
        ...(start > 0 && page[0]
          ? { nextBefore: messageCursor(page[0].cursor) }
          : {}),
        ...(includeOutline
          ? {
              outline: outlineMessages(messages),
              outlineTurns: outlineTurns(
                messages.map(({ message }) => message),
              ),
              earlierArtifacts: messageArtifacts(messages.slice(0, start)),
              ...restoreTodos(entries),
            }
          : {}),
      };
    });
  }

  /**
   * Only a successful first-party presentation or submission can restore a
   * preview grant. A submission names many files, so `artifactPath` must be
   * one of the files it accepted.
   */
  async presentedFilePath(
    sessionId: string,
    toolCallId: string,
    artifactPath?: string,
  ): Promise<string | null> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) return null;

    return this.withSession(metadata, (session) => {
      for (const { message } of indexedTextMessages(session.getEntries())) {
        for (const block of message.blocks) {
          if (block.type !== "toolCall") continue;
          const call = block.toolCall;
          if (call.id !== toolCallId) continue;
          if (call.name === UI_SUBMIT_ARTIFACT_TOOL_NAME) {
            if (!artifactPath) return null;
            return submittedArtifactsOfCall(call).some(
              (artifact) => artifact.path === artifactPath,
            )
              ? artifactPath
              : null;
          }
          const presented = presentedFileOfCall(call);
          if (presented !== undefined) return presented;
        }
      }
      return null;
    });
  }

  /**
   * A session's artifacts over its whole stored transcript, newest first and
   * one per path: submitted files, or presentations for older sessions.
   */
  async listArtifacts(sessionId: string): Promise<SessionArtifact[]> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) return [];

    return this.withSession(metadata, (session) =>
      collectArtifacts(
        indexedTextMessages(session.getEntries()).map(({ message }) =>
          artifactsOfBlocks(message.blocks),
        ),
      ),
    );
  }

  /**
   * Every complete submission of one file over the session's whole stored
   * transcript, oldest first. Its tool results record each version's copy.
   */
  async artifactSubmissions(
    sessionId: string,
    artifactPath: string,
  ): Promise<SessionArtifact[]> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) return [];

    return this.withSession(metadata, (session) =>
      indexedTextMessages(session.getEntries()).flatMap(({ message }) =>
        message.blocks.flatMap((block) =>
          block.type === "toolCall"
            ? submittedArtifactsOfCall(block.toolCall).filter(
                (artifact) => artifact.path === artifactPath,
              )
            : [],
        ),
      ),
    );
  }

  async exportSession(
    sessionId: string,
    fallbackApprovalMode: PineApprovalMode,
  ): Promise<PineSessionExportDocument> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) throw new Error("Session not found in the active project.");

    return this.withSession(metadata, async (session) => {
      const entries = session.getBranch();
      const summary = await this.readSessionDocument(
        metadata,
        undefined,
        session,
      );
      return {
        fileName: exportFileName(summary),
        markdown: formatSessionAsMarkdown({
          approvalMode: approvalModeFromEntries(entries, fallbackApprovalMode),
          messages: textMessages(entries),
          models: modelsFromEntries(entries),
          summary,
        }),
      };
    });
  }

  async deleteSession(sessionId: string): Promise<boolean> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) return false;

    await unlink(metadata.path);
    this.parseCache.invalidate(metadata.path);
    this.sessionPaths.delete(sessionId);
    this.database
      .prepare("DELETE FROM session_search WHERE session_id = ?")
      .run(sessionId);
    return true;
  }

  async renameSession(
    sessionId: string,
    name: string,
    by: SessionRenamer = "user",
  ): Promise<PineSessionSummary> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) throw new Error("Session not found in the active project.");

    // SessionManager tolerates malformed lines. Validate the full document
    // before allowing a rename to append to a genuinely damaged source.
    await this.readSessionDocument(metadata);
    const manager = (await loadSessionManager()).open(metadata.path);
    try {
      if (by === "user")
        manager.appendCustomEntry(PINE_USER_TITLE_ENTRY, { name });
      manager.appendSessionInfo(name);
    } finally {
      this.parseCache.invalidate(metadata.path);
    }
    const summary = await this.readSessionDocument(metadata);
    await this.refreshIndex();
    return summary;
  }

  /**
   * Copies a conversation as it stands into a new session beside it, under
   * `name`. The entries are copied as written, so the model's request keeps
   * its cached prefix, and a hidden message after them says it is a copy.
   * Side chats and sub-sessions stay with the original.
   */
  async forkSession(
    sessionId: string,
    name: string,
  ): Promise<PineSessionSummary> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) throw new Error("Session not found in the active project.");

    const [header, ...entries] = await readStoredEntries(metadata.path);
    const id = randomUUID();
    const timestamp = new Date().toISOString();
    const file = path.join(
      path.dirname(metadata.path),
      `${timestamp.replace(/[:.]/g, "-")}_${id}.jsonl`,
    );
    // Listed only once it is whole.
    const temporary = `${file}.forking`;
    try {
      await writeFile(
        temporary,
        [
          { ...header, id, timestamp, parentSession: undefined },
          ...withoutUnfinishedStep(entries),
        ]
          .map((entry) => `${JSON.stringify(entry)}\n`)
          .join(""),
      );
      const manager = (await loadSessionManager()).open(temporary);
      manager.appendCustomMessageEntry(
        PINE_SESSION_FORK_MESSAGE,
        SESSION_FORK_NOTICE,
        false,
        { sourceSessionId: sessionId },
      );
      // The name is the user's doing, so the agent only suggests another.
      manager.appendCustomEntry(PINE_USER_TITLE_ENTRY, { name });
      manager.appendSessionInfo(name);
      await rename(temporary, file);
    } catch (error) {
      await rm(temporary, { force: true });
      throw error;
    }
    await this.refreshIndex();
    return (await this.describeSession(id)).summary;
  }

  /** The user turns a title suggestion down while the session is closed. */
  async replyTitleSuggestion(
    sessionId: string,
    reply: TitleSuggestionReply,
  ): Promise<PineSessionSummary> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) throw new Error("Session not found in the active project.");

    await this.readSessionDocument(metadata);
    const manager = (await loadSessionManager()).open(metadata.path);
    try {
      manager.appendCustomEntry(PINE_TITLE_SUGGESTION_REPLY_ENTRY, { reply });
    } finally {
      this.parseCache.invalidate(metadata.path);
    }
    const summary = await this.readSessionDocument(metadata);
    await this.refreshIndex();
    return summary;
  }

  /** Keeps or drops the composer's reply suggestion while closed. */
  async setReplySuggestion(
    sessionId: string,
    suggestion: KeptReplySuggestion | null,
  ): Promise<PineSessionSummary> {
    const metadata = await this.findSession(sessionId);
    if (!metadata) throw new Error("Session not found in the active project.");

    const current = await this.readSessionDocument(metadata);
    const manager = (await loadSessionManager()).open(metadata.path);
    const data = replySuggestionEntryData(manager.getBranch(), suggestion);
    if (!data) return current;
    try {
      manager.appendCustomEntry(PINE_REPLY_SUGGESTION_ENTRY, data);
    } finally {
      this.parseCache.invalidate(metadata.path);
    }
    const summary = await this.readSessionDocument(metadata);
    await this.refreshIndex();
    return summary;
  }

  /**
   * The best matches for a query. An empty query lists every session, newest
   * first: callers look a session up by id in that list, so a limit there
   * would make older sessions look deleted.
   */
  async search(query: string): Promise<SessionSearchResult[]> {
    await this.refreshIndex();
    const normalizedQuery = query.trim();

    if (!normalizedQuery) {
      const rows = this.database
        .prepare(
          `SELECT session_id, created_at, updated_at, title, preview,
                  message_count, orchestrator, NULL AS snippet
             FROM session_search
            WHERE orchestrator IS NOT 1
            ORDER BY updated_at DESC`,
        )
        .all() as unknown as SessionSearchRow[];
      return rows.map(rowToSearchResult);
    }

    const characterCount = Array.from(normalizedQuery).length;
    const rows =
      characterCount < 3
        ? (this.database
            .prepare(
              `SELECT session_id, created_at, updated_at, title, preview,
                      message_count, orchestrator,
                      CASE WHEN match_at > 0
                        THEN CASE WHEN match_at > 25 THEN '…' ELSE '' END
                          || substr(body, max(1, match_at - 24), min(match_at - 1, 24))
                          || ? || substr(body, match_at, ?) || ?
                          || substr(body, match_at + ?, 120)
                        ELSE preview END AS snippet
                 FROM (
                   SELECT *, instr(lower(body), lower(?)) AS match_at
                     FROM session_search
                    WHERE orchestrator IS NOT 1
                      AND (title LIKE '%' || ? || '%'
                       OR body LIKE '%' || ? || '%')
                 )
                ORDER BY updated_at DESC
                LIMIT ?`,
            )
            .all(
              SNIPPET_START,
              characterCount,
              SNIPPET_END,
              characterCount,
              normalizedQuery,
              normalizedQuery,
              normalizedQuery,
              SEARCH_RESULT_LIMIT,
            ) as unknown as SessionSearchRow[])
        : (this.database
            .prepare(
              `SELECT session_id, created_at, updated_at, title, preview,
                      message_count, orchestrator,
                      snippet(session_search, 5, ?, ?, ' … ', 24) AS snippet
                 FROM session_search
                WHERE session_search MATCH ? AND orchestrator IS NOT 1
                ORDER BY bm25(session_search, 0, 0, 0, 0, 8, 1), updated_at DESC
                LIMIT ?`,
            )
            .all(
              SNIPPET_START,
              SNIPPET_END,
              quoteFtsQuery(normalizedQuery),
              SEARCH_RESULT_LIMIT,
            ) as unknown as SessionSearchRow[]);

    return rows.map(rowToSearchResult);
  }

  /**
   * The Assistant's conversations, newest first. Search and every list leave
   * them out: the Assistant has an entry of its own.
   */
  async orchestratorSessions(): Promise<SessionSearchResult[]> {
    await this.refreshIndex();
    const rows = this.database
      .prepare(
        `SELECT session_id, created_at, updated_at, title, preview,
                message_count, orchestrator, NULL AS snippet
           FROM session_search
          WHERE orchestrator = 1
          ORDER BY updated_at DESC`,
      )
      .all() as unknown as SessionSearchRow[];
    return rows.map(rowToSearchResult);
  }

  dispose(): Promise<void> {
    this.database.close();
    return Promise.resolve();
  }

  /**
   * Concurrent callers share work: a caller arriving while a refresh runs
   * waits for one follow-up refresh, which every such caller shares, so each
   * result still reflects the files as of its own call.
   */
  private refreshIndex(): Promise<void> {
    if (!this.runningRefresh) return this.startRefresh();
    this.queuedRefresh ??= this.runningRefresh
      .catch(() => undefined)
      .then(() => {
        this.queuedRefresh = undefined;
        return this.startRefresh();
      });
    return this.queuedRefresh;
  }

  private startRefresh(): Promise<void> {
    const refresh = this.refreshIndexNow().finally(() => {
      if (this.runningRefresh === refresh) this.runningRefresh = undefined;
    });
    this.runningRefresh = refresh;
    return refresh;
  }

  private async refreshIndexNow(): Promise<void> {
    const metadataList = await this.listSessions();
    const indexedRows = this.database
      .prepare(
        "SELECT session_id, source_mtime_ms, message_count FROM session_search",
      )
      .all() as unknown as IndexedSessionRow[];
    const indexedSessions = new Map(
      indexedRows.map((row) => [row.session_id, row]),
    );
    const retainedSessionIds = new Set<string>();
    const changedDocuments: SessionDocument[] = [];

    for (const metadata of metadataList) {
      try {
        const sourceMtimeMs = metadata.mtimeMs;
        const indexedSession = indexedSessions.get(metadata.id);
        if (indexedSession?.source_mtime_ms === sourceMtimeMs) {
          // An empty row is a Live Context session; reading it again
          // decides whether it stays.
          if (Number(indexedSession.message_count) > 0) {
            retainedSessionIds.add(metadata.id);
            continue;
          }
        }

        const document = await this.readSessionDocument(
          metadata,
          sourceMtimeMs,
        );
        if (!document.hasUserMessage && !document.liveContext) {
          await unlink(metadata.path);
          this.parseCache.invalidate(metadata.path);
          continue;
        }

        retainedSessionIds.add(metadata.id);
        changedDocuments.push(document);
      } catch (error) {
        // Preserve any last good index row, leave the source untouched, and
        // retry next refresh. One broken file must not hide healthy sessions.
        if (indexedSessions.has(metadata.id)) {
          retainedSessionIds.add(metadata.id);
        }
        console.warn(`Failed to index session ${metadata.path}`, error);
      }
    }

    const deleteStatement = this.database.prepare(
      "DELETE FROM session_search WHERE session_id = ?",
    );
    const insertStatement = this.database.prepare(
      `INSERT INTO session_search(
        session_id, path, created_at, updated_at, title, body, preview,
        message_count, source_mtime_ms, orchestrator
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    this.database.exec("BEGIN IMMEDIATE");
    try {
      for (const indexedSessionId of indexedSessions.keys()) {
        if (!retainedSessionIds.has(indexedSessionId)) {
          deleteStatement.run(indexedSessionId);
        }
      }
      for (const document of changedDocuments) {
        deleteStatement.run(document.id);
        insertStatement.run(
          document.id,
          document.path,
          document.createdAt,
          document.updatedAt,
          document.name ?? null,
          document.body,
          document.preview ?? null,
          document.messageCount,
          document.sourceMtimeMs,
          document.orchestrator ? 1 : 0,
        );
      }
      this.database.exec("COMMIT");
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }

  private async readSessionDocument(
    metadata: SessionMetadata,
    sourceMtimeMs?: number,
    openedSession?: SessionManager,
  ): Promise<SessionDocument> {
    if (!openedSession) {
      return this.withSession(metadata, (session) =>
        this.readSessionDocument(metadata, sourceMtimeMs, session),
      );
    }

    const entries = openedSession.getBranch();
    const preview = firstUserMessage(entries);
    const name = openedSession.getSessionName()?.trim();
    const resolvedSourceMtimeMs =
      sourceMtimeMs ?? (await stat(metadata.path)).mtimeMs;

    return {
      approvalMode: approvalModeFromEntries(openedSession.getEntries()),
      id: metadata.id,
      path: metadata.path,
      createdAt: new Date(metadata.createdAt).toISOString(),
      updatedAt: sessionActivityAt(
        entries,
        metadata.createdAt,
        resolvedSourceMtimeMs,
      ),
      messageCount: entries.filter((entry) => entry.type === "message").length,
      hasUserMessage: hasUserMessage(entries),
      liveContext: isLiveContextSession(openedSession.getEntries()),
      ...(isOrchestratorSession(openedSession.getEntries())
        ? { orchestrator: true as const }
        : {}),
      sourceMtimeMs: resolvedSourceMtimeMs,
      body: sessionBody(entries),
      ...(name ? { name } : {}),
      ...(preview ? { preview } : {}),
      ...titleSuggestionField(openedSession.getEntries()),
      ...replySuggestionField(entries),
    };
  }

  private async withSession<T>(
    metadata: SessionMetadata,
    callback: (
      session: SessionManager,
      parsed: ParsedSession,
    ) => Promise<T> | T,
  ): Promise<T> {
    const parsed = await this.parseCache.get(metadata.path);
    return callback(parsed.manager, parsed);
  }
}
