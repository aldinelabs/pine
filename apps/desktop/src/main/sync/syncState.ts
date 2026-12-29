import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { SettingsSyncStateSchema } from "./settingsSync";

const SyncStateSchema = z.object({
  /** Whose sync this is. Another account starts from nothing. */
  accountId: z.string().optional(),
  settingsEnabled: z.boolean().default(false),
  settingsSyncedAt: z.number().optional(),
  /** Turned off by the person; they are on by default. */
  settingsDeclined: z.boolean().optional(),
  settings: SettingsSyncStateSchema.default({ items: {} }),
  /** Project id → its workspace in the cloud. */
  projects: z
    .record(
      z.string(),
      z.object({
        workspaceId: z.string(),
        /** Its files have not all arrived here yet. */
        isDownloading: z.boolean().optional(),
        /** The project's icon when it last was the same here and there. */
        icon: z.string().optional(),
      }),
    )
    .default({}),
  /**
   * Nothing changed since the last stop. Missing while Pine runs, so it is
   * missing after a crash too.
   */
  wasStopped: z.boolean().optional(),
  /** An account key is being replaced; what was sealed with it moves over. */
  rekey: z.object({ from: z.string() }).optional(),
  /** Another device replaces the key: how far it was, and since when. */
  rekeyWait: z.object({ progress: z.string(), since: z.number() }).optional(),
});
export type SyncState = z.infer<typeof SyncStateSchema>;

export const emptySyncState = (): SyncState => SyncStateSchema.parse({});

/** What this device remembers of sync; holds no keys and no names. */
export class SyncStateStore {
  value: SyncState = emptySyncState();
  private writing: Promise<void> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async load(): Promise<void> {
    try {
      this.value = SyncStateSchema.parse(
        JSON.parse(await readFile(this.filePath, "utf8")),
      );
    } catch {
      // Missing or damaged: nothing syncs until it is turned on again.
      this.value = emptySyncState();
    }
  }

  /** Resolves once everything saved so far is on disk. */
  settled(): Promise<void> {
    return this.writing.catch(() => undefined);
  }

  save(): Promise<void> {
    const write = async () => {
      await mkdir(path.dirname(this.filePath), { recursive: true });
      const temporary = `${this.filePath}.${randomUUID()}.tmp`;
      await writeFile(temporary, `${JSON.stringify(this.value)}\n`, {
        mode: 0o600,
      });
      await rename(temporary, this.filePath);
    };
    this.writing = this.writing.then(write, write);
    return this.writing;
  }
}
