import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";

const DeviceSchema = z.object({ id: z.string(), name: z.string() });

/**
 * A conversation that left, or is leaving. Every phase is written down
 * before the step it stands for, so a restart knows what may have happened:
 * - `uploading`: nothing was handed over;
 * - `committing`: the handover may or may not have reached the cloud;
 * - `moving`: handed over, not taken yet;
 * - `away`: the other device has it.
 */
const OutgoingSchema = z.object({
  phase: z.enum(["uploading", "committing", "moving", "away"]),
  device: DeviceSchema,
  /** The conversation and its sub-sessions. */
  sessions: z.array(z.string()),
});

/**
 * A conversation this device retrieved: `taking` before the commit that
 * makes it this device's, `taken` until it is in place.
 */
const IncomingSchema = z.object({
  phase: z.enum(["taking", "taken"]),
  from: z.string(),
  since: z.number(),
});

/**
 * A conversation whose copy here is the one in the cloud, or was when this
 * was written. Comparing both with it tells which side changed.
 */
const SyncedSchema = z.object({
  /** The version in the cloud. */
  content: z.number(),
  /** The files here at that time, without reading them. */
  signature: z.string(),
  workspaceId: z.string(),
});

const RecordsSchema = z.object({
  version: z.literal(1),
  outgoing: z.record(z.string(), OutgoingSchema),
  incoming: z.record(z.string(), IncomingSchema),
  /** Deleted here; the cloud's copy goes too. */
  removed: z.array(z.string()),
  synced: z.record(z.string(), SyncedSchema).default({}),
  /** Another device's, deleted only here; they do not come again. */
  dismissed: z.array(z.string()).default([]),
});

export type OutgoingMove = z.infer<typeof OutgoingSchema>;
export type IncomingMove = z.infer<typeof IncomingSchema>;
export type SyncedSession = z.infer<typeof SyncedSchema>;
export type MoveRecords = z.infer<typeof RecordsSchema>;

export function emptyRecords(): MoveRecords {
  return {
    version: 1,
    outgoing: {},
    incoming: {},
    removed: [],
    synced: {},
    dismissed: [],
  };
}

/** The records of one project, kept beside its other data. */
export class MoveRecordFile {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly file: string) {}

  async read(): Promise<MoveRecords> {
    let text: string;
    try {
      text = await readFile(this.file, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT")
        return emptyRecords();
      throw error;
    }
    return RecordsSchema.parse(JSON.parse(text));
  }

  /** What is current when it is called, written in the order of the calls. */
  write(records: MoveRecords): Promise<void> {
    const text = JSON.stringify(records);
    const work = this.queue.then(async () => {
      await mkdir(path.dirname(this.file), { recursive: true });
      const temporary = `${this.file}.tmp`;
      await writeFile(temporary, text, { flush: true });
      await rename(temporary, this.file);
    });
    this.queue = work.catch(() => undefined);
    return work;
  }
}
