import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import {
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import {
  USAGE_KINDS,
  type UsageAmounts,
  type UsageKind,
  type UsageReport,
  type UsageRow,
} from "../shared/usage";
import {
  PINE_DELETED_MEDIA_ENTRY,
  PINE_DELETED_REPLY_USAGE,
} from "../shared/sessions";

/** Raise it when what is read from a file, or its place in a row, changes. */
const CACHE_VERSION = 1;
/** Every time zone's day starts on a quarter of an hour in UTC. */
const SLOT_MS = 15 * 60_000;
const CHUNK_BYTES = 1 << 20;
/** A line's type, role and tool name are well within its start. */
const LINE_HEAD_BYTES = 2_048;
const STAT_CONCURRENCY = 64;

/** What one model used for one kind of work in a quarter of an hour. */
type SlotRow = [
  slot: number,
  kind: UsageKind,
  providerId: string,
  modelId: string,
  calls: number,
  input: number,
  output: number,
  cacheRead: number,
  cacheWrite: number,
  cost: number,
];

interface CachedFile {
  size: number;
  mtimeMs: number;
  rows: SlotRow[];
}

/** A folder of JSONL files, and what their replies count as. */
export interface UsageSource {
  directory: string;
  kind: UsageKind;
  projectId: string | null;
}

export interface UsageReportOptions {
  /** Keeps what was read from each file, so only changed ones are read again. */
  cacheFile: string;
  sources(): Promise<UsageSource[]>;
}

type JsonRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const amount = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
const text = (value: unknown): string =>
  typeof value === "string" ? value : "";

/** The names the entries' own `kind` has where Pine's differs. */
const ENTRY_KINDS: Readonly<Record<string, UsageKind>> = {
  cache_warm: "cache",
};

function entryKind(value: unknown): UsageKind {
  const name = text(value);
  if (Object.hasOwn(ENTRY_KINDS, name)) return ENTRY_KINDS[name];
  return USAGE_KINDS.find((kind) => kind === name) ?? "other";
}

/** Skips the lines without usage, most of a file, before parsing them. */
function mayHaveUsage(head: string): boolean {
  return (
    /^\{"type":"(?:session|usage|model_change|compaction|branch_summary)"/.test(
      head,
    ) ||
    head.includes('"role":"assistant"') ||
    head.includes(`"customType":"${PINE_DELETED_MEDIA_ENTRY}"`) ||
    /"toolName":"(?:generate_image|generate_video|get_video_generation)"/.test(
      head,
    )
  );
}

/** Adds up the usage of one file, line by line. */
class FileUsage {
  private readonly rows = new Map<string, SlotRow>();
  /** Checking a video again repeats its cost, so each job counts once. */
  private readonly videoJobs = new Set<string>();
  private startedAt = 0;
  private model = { providerId: "", modelId: "" };

  constructor(private readonly replyKind: UsageKind) {}

  read(line: string): void {
    let entry: unknown;
    try {
      entry = JSON.parse(line);
    } catch {
      // Damaged, or still being written.
      return;
    }
    if (!isRecord(entry)) return;
    const at = Date.parse(text(entry.timestamp));
    if (entry.type === "session") {
      this.startedAt = at || 0;
      return;
    }
    if (entry.type === "model_change") {
      this.follow(entry.provider, entry.modelId);
      return;
    }
    const message = isRecord(entry.message) ? entry.message : undefined;
    if (message?.role === "assistant")
      this.follow(message.provider, message.model);
    else if (entry.kind === PINE_DELETED_REPLY_USAGE)
      this.follow(entry.provider, entry.model);
    if (Number.isNaN(at)) return;
    // A fork begins with copies of the original's entries, counted there.
    if (at < this.startedAt) return;

    if (message?.role === "assistant")
      this.add(at, this.replyKind, this.model, message.usage);
    else if (message?.role === "toolResult") this.readMedia(at, message);
    else if (
      entry.type === "custom" &&
      entry.customType === PINE_DELETED_MEDIA_ENTRY &&
      isRecord(entry.data)
    )
      this.readMedia(at, entry.data);
    else if (entry.type === "usage")
      this.add(
        at,
        entry.kind === PINE_DELETED_REPLY_USAGE
          ? this.replyKind
          : entryKind(entry.kind),
        { providerId: text(entry.provider), modelId: text(entry.model) },
        entry.usage,
      );
    else if (entry.type === "compaction" || entry.type === "branch_summary")
      this.add(at, "compaction", this.model, entry.usage);
  }

  finish(): SlotRow[] {
    return [...this.rows.values()];
  }

  private follow(providerId: unknown, modelId: unknown): void {
    if (text(modelId))
      this.model = { providerId: text(providerId), modelId: text(modelId) };
  }

  private readMedia(at: number, message: JsonRecord): void {
    const details = isRecord(message.details) ? message.details : {};
    const model = {
      providerId: text(details.providerId) || "openrouter",
      modelId: text(details.model),
    };
    if (message.toolName === "generate_image") {
      this.add(at, "image", model, details.usage);
      return;
    }
    const id = text(details.id);
    if (!id || !amount(details.cost) || this.videoJobs.has(id)) return;
    this.videoJobs.add(id);
    this.add(at, "video", model, { cost: { total: details.cost } });
  }

  private add(
    at: number,
    kind: UsageKind,
    { providerId, modelId }: { providerId: string; modelId: string },
    usage: unknown,
  ): void {
    if (!isRecord(usage) || !modelId) return;
    const cost = isRecord(usage.cost) ? amount(usage.cost.total) : 0;
    const counts = [
      amount(usage.input),
      amount(usage.output),
      amount(usage.cacheRead),
      amount(usage.cacheWrite),
      cost,
    ];
    // A request that failed before the model answered.
    if (!counts.some(Boolean)) return;
    const slot = Math.floor(at / SLOT_MS);
    const key = JSON.stringify([slot, kind, providerId, modelId]);
    let row = this.rows.get(key);
    if (!row) {
      row = [slot, kind, providerId, modelId, 0, 0, 0, 0, 0, 0];
      this.rows.set(key, row);
    }
    row[4] += 1;
    row[5] += counts[0];
    row[6] += counts[1];
    row[7] += counts[2];
    row[8] += counts[3];
    row[9] += counts[4];
  }
}

/** Reads in chunks, so other work of the process runs in between. */
async function readUsage(file: string, kind: UsageKind): Promise<SlotRow[]> {
  const usage = new FileUsage(kind);
  const readLine = (line: Buffer) => {
    if (mayHaveUsage(line.toString("latin1", 0, LINE_HEAD_BYTES)))
      usage.read(line.toString("utf8"));
  };
  let rest: Buffer[] = [];
  const stream = createReadStream(file, { highWaterMark: CHUNK_BYTES });
  for await (const chunk of stream as AsyncIterable<Buffer>) {
    let start = 0;
    for (;;) {
      const end = chunk.indexOf(0x0a, start);
      if (end < 0) break;
      const part = chunk.subarray(start, end);
      readLine(rest.length ? Buffer.concat([...rest, part]) : part);
      rest = [];
      start = end + 1;
    }
    if (start < chunk.length) rest.push(chunk.subarray(start));
  }
  if (rest.length) readLine(Buffer.concat(rest));
  return usage.finish();
}

async function listFiles(source: UsageSource) {
  const names = await readdir(source.directory, {
    recursive: true,
    withFileTypes: true,
  }).catch(() => []);
  return names
    .filter((entry) => entry.isFile() && entry.name.endsWith(".jsonl"))
    .map((entry) => ({
      file: path.join(entry.parentPath, entry.name),
      source,
    }));
}

/**
 * Counts what every model used, from the conversations Pine keeps and the
 * usage recorded for the work beside them.
 */
export class UsageReportService {
  private cached: Map<string, CachedFile> | undefined;
  private reading: Promise<Map<UsageSource, SlotRow[][]>> | undefined;

  constructor(private readonly options: UsageReportOptions) {}

  async report(timeZone: string): Promise<UsageReport> {
    // Pages that ask at once share one reading.
    this.reading ??= this.read().finally(() => {
      this.reading = undefined;
    });
    const bySource = await this.reading;

    const format = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const days = new Map<number, string>();
    const dayOf = (slot: number): string => {
      let day = days.get(slot);
      if (day === undefined) {
        const parts = Object.fromEntries(
          format
            .formatToParts(slot * SLOT_MS)
            .map(({ type, value }) => [type, value]),
        );
        day = `${parts.year}-${parts.month}-${parts.day}`;
        days.set(slot, day);
      }
      return day;
    };

    const rows = new Map<string, UsageRow>();
    for (const [{ projectId }, files] of bySource) {
      for (const [slot, kind, providerId, modelId, ...counts] of files.flat()) {
        const day = dayOf(slot);
        const key = JSON.stringify([day, kind, providerId, modelId, projectId]);
        let row = rows.get(key);
        if (!row) {
          row = {
            day,
            kind,
            providerId,
            modelId,
            projectId,
            ...{ calls: 0, input: 0, output: 0 },
            ...{ cacheRead: 0, cacheWrite: 0, cost: 0 },
          };
          rows.set(key, row);
        }
        addCounts(row, counts);
      }
    }
    return { rows: [...rows.values()] };
  }

  private async read(): Promise<Map<UsageSource, SlotRow[][]>> {
    const before = (this.cached ??= await this.loadCache());
    const sources = await this.options.sources();
    const files = (await Promise.all(sources.map(listFiles))).flat();
    const after = new Map<string, CachedFile>();
    const bySource = new Map<UsageSource, SlotRow[][]>();
    let isChanged = false;

    for (let index = 0; index < files.length; index += STAT_CONCURRENCY) {
      const batch = files.slice(index, index + STAT_CONCURRENCY);
      const found = await Promise.all(
        batch.map(({ file }) => stat(file).catch(() => undefined)),
      );
      for (const [position, { file, source }] of batch.entries()) {
        const metadata = found[position];
        if (!metadata) continue;
        const { size, mtimeMs } = metadata;
        let entry = before.get(file);
        if (entry?.size !== size || entry.mtimeMs !== mtimeMs) {
          try {
            entry = { size, mtimeMs, rows: await readUsage(file, source.kind) };
          } catch {
            // Deleted meanwhile, or unreadable: the other files still count.
            continue;
          }
          isChanged = true;
        }
        after.set(file, entry);
        const rows = bySource.get(source);
        if (rows) rows.push(entry.rows);
        else bySource.set(source, [entry.rows]);
      }
    }
    this.cached = after;
    if (isChanged || after.size !== before.size) await this.saveCache(after);
    return bySource;
  }

  private async loadCache(): Promise<Map<string, CachedFile>> {
    try {
      const stored = JSON.parse(
        await readFile(this.options.cacheFile, "utf8"),
      ) as { version?: number; files?: [string, CachedFile][] };
      if (stored.version === CACHE_VERSION && Array.isArray(stored.files))
        return new Map(stored.files);
    } catch {
      // None yet, or damaged: every file is read again.
    }
    return new Map();
  }

  private async saveCache(files: Map<string, CachedFile>): Promise<void> {
    const target = this.options.cacheFile;
    const temporary = `${target}.${randomUUID()}.tmp`;
    try {
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(
        temporary,
        JSON.stringify({ version: CACHE_VERSION, files: [...files] }),
        { mode: 0o600 },
      );
      await rename(temporary, target);
    } catch {
      // The next start reads the files again.
      await rm(temporary, { force: true }).catch(() => undefined);
    }
  }
}

function addCounts(total: UsageAmounts, counts: readonly number[]): void {
  const [calls, input, output, cacheRead, cacheWrite, cost] = counts;
  total.calls += calls;
  total.input += input;
  total.output += output;
  total.cacheRead += cacheRead;
  total.cacheWrite += cacheWrite;
  total.cost += cost;
}
