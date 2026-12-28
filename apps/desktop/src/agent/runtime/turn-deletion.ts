import { randomUUID } from "node:crypto";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import type {
  SessionEntry,
  SessionManager,
} from "@earendil-works/pi-coding-agent";
import {
  PINE_APPROVAL_DECISION_ENTRY,
  PINE_AUTHORIZATION_GRANT_ENTRY,
  PINE_DELETED_MEDIA_ENTRY,
  PINE_DELETED_REPLY_USAGE,
  PINE_DELETED_TURN_MESSAGE,
  PINE_REPLY_SUGGESTION_ENTRY,
  PINE_SESSION_UPDATES_TYPE,
  PINE_STOPPED_TOOL_CALL_ENTRY,
} from "../../shared/sessions";
import { PINE_SESSION_MUTATION_MESSAGE } from "../../shared/sessionMutators";
import {
  SUBSCRIPTION_STRATEGY_ENDED_MESSAGE,
  SUBSCRIPTION_STRATEGY_MESSAGE,
} from "../octavoPlan";
import { PINE_CONTEXT_NOTICE } from "./context-notices";
import { PINE_LIVE_CONTEXT_NOTICE } from "./live-context";
import { PINE_APPROVAL_MODE_NOTICE } from "./session-state";

/**
 * Messages that tell the model a state still in force, whichever turn they
 * came with. The other custom messages belong to their turn's work.
 */
const STATE_MESSAGES: ReadonlySet<string> = new Set([
  PINE_CONTEXT_NOTICE,
  PINE_APPROVAL_MODE_NOTICE,
  PINE_LIVE_CONTEXT_NOTICE,
  PINE_SESSION_MUTATION_MESSAGE,
  // Told once, and about sub-sessions rather than the turn it came with.
  PINE_SESSION_UPDATES_TYPE,
  SUBSCRIPTION_STRATEGY_MESSAGE,
  SUBSCRIPTION_STRATEGY_ENDED_MESSAGE,
]);

/** Pine's records of a turn's own work; the others hold session state. */
const TURN_RECORDS: ReadonlySet<string> = new Set([
  PINE_APPROVAL_DECISION_ENTRY,
  PINE_AUTHORIZATION_GRANT_ENTRY,
  PINE_REPLY_SUGGESTION_ENTRY,
  PINE_STOPPED_TOOL_CALL_ENTRY,
]);

const MEDIA_TOOLS: ReadonlySet<string> = new Set([
  "generate_image",
  "generate_video",
  "get_video_generation",
]);

function isUserMessage(entry: SessionEntry): boolean {
  return entry.type === "message" && entry.message.role === "user";
}

/**
 * What stays of a turn's entry: the entry itself, a record of what it cost
 * in its place (so spending still adds up), or nothing.
 */
function remainder(entry: SessionEntry): SessionEntry | undefined {
  const { id, parentId, timestamp } = entry;
  if (entry.type === "custom_message")
    return STATE_MESSAGES.has(entry.customType) ? entry : undefined;
  if (entry.type === "custom")
    return TURN_RECORDS.has(entry.customType) ? undefined : entry;
  if (entry.type !== "message") return entry;
  const { message } = entry;
  // The system prompt and tool list as they changed here still apply.
  if (message.role === "system") return entry;
  if (message.role === "assistant" && message.usage)
    return {
      type: "usage",
      id,
      parentId,
      timestamp,
      kind: PINE_DELETED_REPLY_USAGE,
      provider: message.provider,
      model: message.model,
      usage: message.usage,
    };
  if (message.role === "toolResult" && MEDIA_TOOLS.has(message.toolName)) {
    const details = message.details as Record<string, unknown> | undefined;
    if (details?.usage === undefined && details?.cost === undefined)
      return undefined;
    return {
      type: "custom",
      customType: PINE_DELETED_MEDIA_ENTRY,
      id,
      parentId,
      timestamp,
      data: {
        toolName: message.toolName,
        details: {
          id: details.id,
          providerId: details.providerId,
          model: details.model,
          usage: details.usage,
          cost: details.cost,
        },
      },
    };
  }
  return undefined;
}

/**
 * A session's entries without one turn: the user message and everything the
 * agent did up to the next user message on the branch. What came before and
 * after keeps its ids and content; later entries hang from what precedes the
 * turn. Entries end on `leafId`'s branch, which reopening the file reads.
 */
export function entriesWithoutTurn(
  entries: readonly SessionEntry[],
  branch: readonly SessionEntry[],
  userEntryId: string,
): SessionEntry[] {
  const start = branch.findIndex((entry) => entry.id === userEntryId);
  const target = branch[start];
  if (!target || !isUserMessage(target))
    throw new Error("The message to delete is no longer in history.");
  const next = branch.findIndex(
    (entry, index) => index > start && isUserMessage(entry),
  );
  const kept = new Map<string, SessionEntry | undefined>();
  for (const entry of branch.slice(start, next < 0 ? undefined : next))
    kept.set(entry.id, remainder(entry));

  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  // An edit or a label of an entry that left has nothing to apply to.
  for (const entry of entries) {
    if (entry.type !== "context_edit" && entry.type !== "label") continue;
    if (
      kept.has(entry.targetId) &&
      kept.get(entry.targetId) !== byId.get(entry.targetId)
    )
      kept.set(entry.id, undefined);
  }
  const isGone = (id: string) => kept.has(id) && !kept.get(id);
  const survivor = (id: string | null): string | null => {
    let current = id;
    while (current && isGone(current))
      current = byId.get(current)?.parentId ?? null;
    return current;
  };
  /** Where a compaction's kept range starts once its first entry left. */
  const firstKept = (compaction: SessionEntry, firstId: string): string => {
    let result = compaction.id;
    let current = compaction.parentId;
    while (current && current !== firstId) {
      if (!isGone(current)) result = current;
      current = byId.get(current)?.parentId ?? null;
    }
    return result;
  };

  const result: SessionEntry[] = [];
  for (const entry of entries) {
    if (isGone(entry.id)) continue;
    const remaining = kept.get(entry.id) ?? entry;
    const parentId = survivor(remaining.parentId);
    const relinked =
      parentId === remaining.parentId ? remaining : { ...remaining, parentId };
    result.push(
      relinked.type === "compaction" && isGone(relinked.firstKeptEntryId)
        ? {
            ...relinked,
            firstKeptEntryId: firstKept(entry, relinked.firstKeptEntryId),
          }
        : relinked,
    );
  }

  // Reopening a file continues from its last entry, which without the turn
  // could be one of an abandoned branch. The edit also tells Pi that context
  // sizes reported before it no longer hold.
  const newId = () => {
    let id: string;
    do id = randomUUID().slice(0, 8);
    while (byId.has(id));
    return id;
  };
  const timestamp = new Date().toISOString();
  const marker: SessionEntry = {
    type: "custom_message",
    customType: PINE_DELETED_TURN_MESSAGE,
    content: "",
    display: false,
    id: newId(),
    parentId: survivor(branch.at(-1)?.id ?? null),
    timestamp,
  };
  byId.set(marker.id, marker);
  result.push(marker, {
    type: "context_edit",
    id: newId(),
    parentId: marker.id,
    timestamp,
    targetId: marker.id,
    replacement: null,
  });
  return result;
}

/**
 * Deletes a turn from a session and its file. Pi only appends to a session
 * file, and marking entries would leave them to whatever reads the file (the
 * recall tool, algorithmic compaction, search), so the file is replaced in
 * one step. It all runs in one tick: nothing can append in between.
 */
export function deleteTurnFromSession(
  manager: SessionManager,
  userEntryId: string,
): void {
  const file = manager.getSessionFile();
  const header = manager.getHeader();
  if (!file || !header) throw new Error("This conversation is not saved.");
  const entries = entriesWithoutTurn(
    manager.getEntries(),
    manager.getBranch(),
    userEntryId,
  );
  mkdirSync(path.dirname(file), { recursive: true });
  const draft = `${file}.tmp`;
  try {
    writeFileSync(
      draft,
      [header, ...entries]
        .map((entry) => `${JSON.stringify(entry)}\n`)
        .join(""),
    );
    if (existsSync(file)) chmodSync(draft, statSync(file).mode);
    renameSync(draft, file);
  } catch (error) {
    rmSync(draft, { force: true });
    throw error;
  }
  manager.setSessionFile(file);
}
