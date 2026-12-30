import { createHash } from "node:crypto";
import type {
  AccountCipher,
  SettingsState,
  SyncedSetting,
  SyncService,
} from "@pine/account-sync";
import { z } from "zod";
import { UNLISTED_SETTING_IDS } from "../../shared/syncedSettings";
import type { SettingsSource } from "./settingsSource";

export const SettingsSyncStateSchema = z.object({
  /** What this device had when it last agreed with the account. */
  items: z
    .record(
      z.string(),
      z.object({
        /** Of the value here; absent while it is at its default. */
        hash: z.string().optional(),
        /** Which version of the account's item that was. */
        version: z.string().optional(),
        /** Changed here at this time, and not sent yet. */
        changedAt: z.number().optional(),
      }),
    )
    .default({}),
});
export type SettingsSyncState = z.infer<typeof SettingsSyncStateSchema>;

export interface SettingsSyncOptions {
  deviceId: string;
  service: SyncService;
  source: SettingsSource;
  /** The key an item was sealed with, if this device has it. */
  cipherFor(keyId: string): Promise<AccountCipher | undefined>;
  state: SettingsSyncState;
  save(): Promise<void>;
  onApplied(ids: string[]): void;
  now?(): number;
}

/** The same value gives the same text, whatever the order of its keys. */
function stableJson(value: unknown): string {
  return JSON.stringify(value, (_key, entry: unknown) =>
    typeof entry === "object" && entry !== null && !Array.isArray(entry)
      ? Object.fromEntries(
          Object.entries(entry).sort(([left], [right]) =>
            left < right ? -1 : 1,
          ),
        )
      : entry,
  );
}

function hashOf(value: unknown): string | undefined {
  return value === undefined || value === null
    ? undefined
    : createHash("sha256").update(stableJson(value)).digest("base64url");
}

const versionOf = (item: SyncedSetting) => `${item.changedAt}/${item.deviceId}`;

/** Whether `item` counts over a change made here at `changedAt`. */
function isLater(
  item: SyncedSetting,
  changedAt: number,
  deviceId: string,
): boolean {
  return (
    item.changedAt > changedAt ||
    (item.changedAt === changedAt && item.deviceId > deviceId)
  );
}

export async function sealSetting(
  cipher: AccountCipher,
  id: string,
  value: unknown,
): Promise<string> {
  return cipher.seal(
    `setting/${id}`,
    new TextEncoder().encode(JSON.stringify(value)),
  );
}

export async function openSetting(
  cipher: AccountCipher,
  id: string,
  sealed: string,
): Promise<unknown> {
  return JSON.parse(
    new TextDecoder().decode(await cipher.unseal(`setting/${id}`, sealed)),
  );
}

/**
 * Keeps the settings in `source` the same as the account's, item by item: the
 * later change wins. What came from the account is remembered as such, so it
 * is not sent back.
 */
export class SettingsSync {
  constructor(private readonly options: SettingsSyncOptions) {}

  private now(): number {
    return this.options.now?.() ?? Date.now();
  }

  /**
   * Compares the account with this device before the first round. Undefined
   * when one of them has nothing of its own, or both have the same.
   */
  async compare(): Promise<
    { differing: string[]; accountChangedAt: number } | undefined
  > {
    const { service, source } = this.options;
    const [cloud, local] = await Promise.all([
      service.settings(),
      source.read(),
    ]);
    if (local.size === 0) return undefined;
    const differing: string[] = [];
    let accountChangedAt = 0;
    for (const id of source.ids) {
      const item = cloud.items[id];
      if (!item || UNLISTED_SETTING_IDS.includes(id)) continue;
      const value = await this.open(id, item);
      if (value === undefined) continue;
      if (hashOf(value) === hashOf(local.get(id))) continue;
      // A default here is nobody's choice, so there is nothing to lose.
      if (!local.has(id)) continue;
      differing.push(id);
      accountChangedAt = Math.max(accountChangedAt, item.changedAt);
    }
    return differing.length ? { differing, accountChangedAt } : undefined;
  }

  /** Starts over, with the account's settings or with those of this device. */
  async begin(keep: "account" | "device"): Promise<void> {
    const { state, source, service } = this.options;
    state.items = {};
    const cloud = await service.settings();
    const local = await source.read();
    const now = this.now();
    for (const id of source.ids) {
      const isSet = local.has(id);
      const inCloud = Object.hasOwn(cloud.items, id);
      // Whatever only this device has goes to the account in both cases.
      if (inCloud ? keep === "device" : isSet)
        state.items[id] = { changedAt: now };
      else if (!inCloud) state.items[id] = {};
    }
    await this.sync(cloud);
  }

  /** Remembers when a setting changed, for changes made while offline. */
  async noteChanges(): Promise<boolean> {
    const { state, source } = this.options;
    const local = await source.read();
    const now = this.now();
    let hasChanges = false;
    let isNew = false;
    for (const id of source.ids) {
      const known = state.items[id];
      if (!known) continue;
      const hash = hashOf(local.get(id));
      if (hash !== known.hash) {
        // Later than what it replaces, even when this clock is behind.
        known.changedAt = Math.max(
          now,
          Number.parseInt(known.version ?? "0", 10) + 1,
        );
        known.hash = hash;
        isNew = true;
      }
      hasChanges ||= known.changedAt !== undefined;
    }
    if (isNew) await this.options.save();
    return hasChanges;
  }

  /** One round. `cloud` is what the caller just read, if it did. */
  async sync(cloud?: SettingsState): Promise<void> {
    const { deviceId, service, source, state } = this.options;
    await this.noteChanges();
    const before = cloud ?? (await service.settings());
    const local = await source.read();

    const upload: Record<string, SyncedSetting> = {};
    for (const id of source.ids) {
      const known = state.items[id];
      if (known?.changedAt === undefined) continue;
      const item = before.items[id];
      if (
        item &&
        versionOf(item) !== known.version &&
        isLater(item, known.changedAt, deviceId)
      ) {
        delete known.changedAt;
        continue;
      }
      upload[id] = await this.seal(id, local.get(id) ?? null, known.changedAt);
      known.hash = hashOf(local.get(id));
    }
    const after = Object.keys(upload).length
      ? await service.putSettings(upload)
      : before;
    for (const [id, sent] of Object.entries(upload)) {
      const known = state.items[id];
      const item = after.items[id];
      if (!known || !item) continue;
      // The service may move a time in the future back to its own.
      if (item.deviceId === deviceId && item.value === sent.value) {
        known.version = versionOf(item);
        delete known.changedAt;
      } else if (item.deviceId !== deviceId) delete known.changedAt;
    }
    await this.applyNew(after);
    await this.options.save();
  }

  private async applyNew(cloud: SettingsState): Promise<void> {
    const { source, state } = this.options;
    const incoming = new Map<string, unknown>();
    const versions = new Map<string, string>();
    for (const id of source.ids) {
      const item = Object.hasOwn(cloud.items, id) ? cloud.items[id] : undefined;
      const known = state.items[id];
      if (!item || known?.changedAt !== undefined) {
        // An item of a newer Pine, which no device had until now.
        if (!item && !known) state.items[id] = {};
        continue;
      }
      if (versionOf(item) === known?.version) continue;
      const value = await this.open(id, item);
      if (value === undefined) {
        // Nothing here can read it. What is chosen here from now on counts.
        const hash = hashOf((await source.read()).get(id));
        state.items[id] ??= hash ? { hash } : {};
        continue;
      }
      incoming.set(id, value);
      versions.set(id, versionOf(item));
    }
    if (incoming.size === 0) return;
    const previous = await source.read();
    const applied = await source.apply(incoming);
    const current = await source.read();
    const changed: string[] = [];
    for (const id of incoming.keys()) {
      const hash = hashOf(current.get(id));
      // One that has to wait keeps its old version, so it is tried again
      // each round until something else is chosen here.
      state.items[id] = {
        ...(hash ? { hash } : {}),
        ...(applied.has(id)
          ? { version: versions.get(id) }
          : state.items[id]?.version
            ? { version: state.items[id].version }
            : {}),
      };
      if (hash !== hashOf(previous.get(id))) changed.push(id);
    }
    if (changed.length) this.options.onApplied(changed);
  }

  private async seal(
    id: string,
    value: unknown,
    changedAt: number,
  ): Promise<SyncedSetting> {
    const cipher = await this.options.cipherFor("");
    if (!cipher) throw new Error("The account key is locked.");
    return {
      value: value === null ? null : await sealSetting(cipher, id, value),
      changedAt,
      deviceId: this.options.deviceId,
      keyId: cipher.keyId,
    };
  }

  /** Undefined for one this device cannot open, which it leaves alone. */
  private async open(id: string, item: SyncedSetting): Promise<unknown> {
    if (item.value === null) return null;
    try {
      const cipher = await this.options.cipherFor(item.keyId);
      return cipher && (await openSetting(cipher, id, item.value));
    } catch {
      return undefined;
    }
  }
}
