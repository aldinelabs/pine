import { open, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { readAssistantMessage } from "../shared/assistant";
import { parseAttachmentMessage } from "../shared/attachments";
import { parseAutomationRunMessage } from "../shared/automationRunMessage";
import {
  REPLY_STYLE_SAMPLE_COUNT,
  REPLY_STYLE_SAMPLE_LENGTH,
  REPLY_STYLE_TOTAL_LENGTH,
} from "../shared/promptRewrite";
import { parseChoicesMessage } from "../shared/choices";
import { parseQuoteMessage } from "../shared/quotes";
import {
  PINE_REPLY_SUGGESTION_ENTRY,
  parseRelayPrefix,
} from "../shared/sessions";

/** Session files looked through, newest first, before giving up. */
const MAX_FILES = 200;
/** A long session's latest messages are at its end; the rest is not read. */
const MAX_FILE_BYTES = 4 * 1024 * 1024;

/**
 * Providers drop an unused prompt cache after five to ten minutes. Past that
 * a new batch costs nothing extra.
 */
export const BATCH_IDLE_MS = 10 * 60_000;
/** The longest a batch in constant use stays, at one cache miss per change. */
export const BATCH_MAX_AGE_MS = 60 * 60_000;

interface RecentPrompt {
  at: number;
  text: string;
}

interface SessionFile {
  path: string;
  mtimeMs: number;
  size: number;
}

/** A long run of mixed letters and digits: a key, a token, an id or a hash. */
function holdsToken(text: string): boolean {
  return (text.match(/[A-Za-z0-9_+=-]{20,}/g) ?? []).some(
    (run) => /\d/.test(run) && /[A-Za-z]/.test(run),
  );
}

/**
 * What the user typed in a stored user message, or undefined when Pine or
 * another session wrote it, or when it would not show how the user writes.
 */
export function userWrittenPrompt(stored: string): string | undefined {
  const { prompt } = parseQuoteMessage(
    parseAttachmentMessage(readAssistantMessage(stored).text).prompt,
  );
  // What a click in an interface block sent is not the user's writing.
  if (parseChoicesMessage(prompt).choices) return undefined;
  const text = prompt.trim();
  // A routing line means another session's agent wrote what follows.
  if (parseRelayPrefix(text).body !== text) return undefined;
  if (parseAutomationRunMessage(text)) return undefined;
  if (!text || text.length > REPLY_STYLE_SAMPLE_LENGTH) return undefined;
  if (/^\/\S+$/.test(text) || holdsToken(text)) return undefined;
  return text;
}

function contentText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .flatMap((part: { type?: unknown; text?: unknown } | null) =>
      part?.type === "text" && typeof part.text === "string" ? [part.text] : [],
    )
    .join("\n");
}

async function readTail(file: SessionFile): Promise<string> {
  const length = Math.min(file.size, MAX_FILE_BYTES);
  const handle = await open(file.path, "r");
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await handle.read(
      buffer,
      0,
      length,
      file.size - length,
    );
    return buffer.toString("utf8", 0, bytesRead);
  } finally {
    await handle.close();
  }
}

/** The prompts the user wrote in a session file. */
function promptsOf(jsonl: string): RecentPrompt[] {
  const prompts: RecentPrompt[] = [];
  // A suggestion the user took is the model's wording, not theirs.
  const suggested = new Set<string>();
  for (const line of jsonl.split("\n")) {
    const isUserMessage = line.includes('"role":"user"');
    if (!isUserMessage && !line.includes(PINE_REPLY_SUGGESTION_ENTRY)) continue;
    let entry: {
      type?: unknown;
      customType?: unknown;
      timestamp?: unknown;
      data?: { text?: unknown; alternatives?: unknown } | null;
      message?: { role?: unknown; content?: unknown };
    } | null;
    try {
      entry = JSON.parse(line) as typeof entry;
    } catch {
      // The line the tail starts in, or one still being written.
      continue;
    }
    if (entry?.customType === PINE_REPLY_SUGGESTION_ENTRY) {
      const { text, alternatives } = entry.data ?? {};
      const all: unknown[] = Array.isArray(alternatives) ? alternatives : [];
      for (const suggestion of [text, ...all])
        if (typeof suggestion === "string") suggested.add(suggestion.trim());
      continue;
    }
    if (entry?.type !== "message" || entry.message?.role !== "user") continue;
    const text = userWrittenPrompt(contentText(entry.message.content));
    const at = Date.parse(String(entry.timestamp));
    if (text && !suggested.has(text) && !Number.isNaN(at))
      prompts.push({ at, text });
  }
  return prompts;
}

async function sessionFilesOf(sessionsRoot: string): Promise<SessionFile[]> {
  const names = await readdir(sessionsRoot, { recursive: true }).catch(
    () => [],
  );
  const files = await Promise.all(
    names
      .filter((name) => name.endsWith(".jsonl"))
      .map(async (name): Promise<SessionFile[]> => {
        const file = path.join(sessionsRoot, name);
        try {
          const { mtimeMs, size } = await stat(file);
          return [{ path: file, mtimeMs, size }];
        } catch {
          return [];
        }
      }),
  );
  return files.flat();
}

/**
 * The user's latest distinct prompts over all these session folders, oldest
 * first, within the batch's limits.
 */
export async function readRecentPrompts(
  sessionsRoots: readonly string[],
): Promise<string[]> {
  const files = (await Promise.all(sessionsRoots.map(sessionFilesOf)))
    .flat()
    .sort((left, right) => right.mtimeMs - left.mtimeMs)
    .slice(0, MAX_FILES);
  // Keyed by text, so a repeated prompt counts once, at its latest time.
  const latest = new Map<string, number>();
  let newest: RecentPrompt[] = [];
  for (const file of files) {
    // Every message in this file and the ones after it is older than these.
    const last = newest[REPLY_STYLE_SAMPLE_COUNT - 1];
    if (last && last.at >= file.mtimeMs) break;
    const jsonl = await readTail(file).catch(() => "");
    for (const { at, text } of promptsOf(jsonl))
      latest.set(text, Math.max(at, latest.get(text) ?? 0));
    newest = [...latest]
      .map(([text, at]) => ({ at, text }))
      .sort((left, right) => right.at - left.at);
  }
  const batch: string[] = [];
  let length = 0;
  for (const { text } of newest.slice(0, REPLY_STYLE_SAMPLE_COUNT)) {
    length += text.length;
    if (length > REPLY_STYLE_TOTAL_LENGTH) break;
    batch.push(text);
  }
  return batch.reverse();
}

/**
 * Holds one batch of prompts still, so the requests that start with it share
 * a provider's prompt cache, and replaces it once that cache has likely
 * expired or the batch has been in use for long enough.
 */
export class RecentPromptBatch {
  private batch: string[] = [];
  private builtAt = Number.NEGATIVE_INFINITY;
  private usedAt = Number.NEGATIVE_INFINITY;
  private building: Promise<string[]> | undefined;

  constructor(
    private readonly read: () => Promise<string[]>,
    private readonly now: () => number = Date.now,
  ) {}

  get(): Promise<string[]> {
    if (this.building) return this.building;
    const now = this.now();
    const isFresh =
      now - this.usedAt < BATCH_IDLE_MS &&
      now - this.builtAt < BATCH_MAX_AGE_MS;
    this.usedAt = now;
    if (isFresh) return Promise.resolve(this.batch);
    this.building = this.read()
      .then((batch) => {
        this.batch = batch;
        this.builtAt = now;
        return batch;
      })
      // The style is optional: the last batch, or none, will do.
      .catch(() => this.batch)
      .finally(() => {
        this.building = undefined;
      });
    return this.building;
  }
}
