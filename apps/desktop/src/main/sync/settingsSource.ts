import {
  parsePineAgentSettings,
  readPineAgentSettings,
  updatePineAgentSettings,
  type PineAgentSettings,
} from "../../agent/pineSettings";
import type { PineModelCatalog } from "../../shared/models";
import type { PineAutoApprovalSettings } from "../../shared/preferences";
import {
  PROFILE_ID_PREFIX,
  SYNCED_AGENT_SETTINGS,
  SYNCED_PREFERENCES,
  SYNCED_PROFILE_FIELDS,
  SYNCED_TOOL_GROUPS,
  TOOL_GROUP_ID_PREFIX,
} from "../../shared/syncedSettings";
import { createDefaultPineUserProfile } from "../../shared/userProfile";

/** The interface preferences of the desktop app; a server keeps none. */
export interface SyncedPreferences {
  get(key: string): string | undefined;
  /** Null removes it. Windows follow at once. */
  set(key: string, value: string | null): void;
}

/** The settings of this device that follow the account, by their id. */
export interface SettingsSource {
  /** Ids this device has a place for. */
  readonly ids: readonly string[];
  /** Only what is set; the rest is at its default. */
  read(): Promise<Map<string, unknown>>;
  /**
   * Applies values from the account; null goes back to the default. Returns
   * the ids applied. The others wait, because this device cannot use them.
   */
  apply(values: ReadonlyMap<string, unknown>): Promise<Set<string>>;
}

const DEFAULT_PROFILE = createDefaultPineUserProfile();
const MAX_VALUE_LENGTH = 200_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Whether this device has the model, so choosing it would not break work. */
function hasModel(
  id: string,
  value: Record<string, unknown>,
  catalog: PineModelCatalog,
): boolean {
  if (id === "autoApproval") {
    const { strategy, decisionsModel } =
      value as unknown as PineAutoApprovalSettings;
    return (
      strategy !== "decisions" ||
      (catalog.decisionsModels ?? []).some(
        (model) => model.id === decisionsModel,
      )
    );
  }
  const models =
    id === "imageModel"
      ? (catalog.imageModels ?? [])
      : id === "videoModel"
        ? (catalog.videoModels ?? [])
        : catalog.models;
  return models.some(
    (model) =>
      model.providerId === value.providerId && model.id === value.modelId,
  );
}

function needsModel(id: string): boolean {
  return id === "autoApproval" || id.endsWith("Model");
}

/** Levels of every model, those from the account first. */
function mergeThinkingLevels(
  current: PineAgentSettings["modelThinkingLevels"],
  incoming: PineAgentSettings["modelThinkingLevels"],
): PineAgentSettings["modelThinkingLevels"] {
  const merged: Record<string, Record<string, unknown>> = {};
  for (const levels of [current ?? {}, incoming ?? {}])
    for (const [provider, models] of Object.entries(levels))
      merged[provider] = { ...merged[provider], ...models };
  return merged as PineAgentSettings["modelThinkingLevels"];
}

export interface PineSettingsSourceOptions {
  agentDirectory: string;
  preferences?: SyncedPreferences;
  catalog(): Promise<PineModelCatalog>;
  /** Told what changed, for what does not read the settings each time. */
  onApplied?(settings: PineAgentSettings, ids: ReadonlySet<string>): void;
}

export class PineSettingsSource implements SettingsSource {
  readonly ids: readonly string[];

  constructor(private readonly options: PineSettingsSourceOptions) {
    this.ids = [
      ...(options.preferences ? Object.keys(SYNCED_PREFERENCES) : []),
      ...SYNCED_AGENT_SETTINGS,
      ...SYNCED_PROFILE_FIELDS.map((field) => `${PROFILE_ID_PREFIX}${field}`),
      ...SYNCED_TOOL_GROUPS.map((group) => `${TOOL_GROUP_ID_PREFIX}${group}`),
    ];
  }

  async read(): Promise<Map<string, unknown>> {
    const values = new Map<string, unknown>();
    const { preferences } = this.options;
    if (preferences)
      for (const [id, key] of Object.entries(SYNCED_PREFERENCES)) {
        const value = preferences.get(key);
        if (value !== undefined) values.set(id, value);
      }
    const settings = await readPineAgentSettings(this.options.agentDirectory);
    for (const id of SYNCED_AGENT_SETTINGS)
      if (settings[id] !== undefined) values.set(id, settings[id]);
    if (settings.userProfile)
      for (const field of SYNCED_PROFILE_FIELDS)
        if (settings.userProfile[field] !== DEFAULT_PROFILE[field])
          values.set(
            `${PROFILE_ID_PREFIX}${field}`,
            settings.userProfile[field],
          );
    // A group is on unless it says otherwise. Being on is worth telling only
    // when it was chosen over a default of Aldine's.
    for (const group of SYNCED_TOOL_GROUPS) {
      const id = `${TOOL_GROUP_ID_PREFIX}${group}`;
      const isOn = settings.toolGroups?.[group];
      if (isOn === false || (isOn && settings.keptDefaults?.[id] !== undefined))
        values.set(id, isOn);
    }
    return values;
  }

  async apply(values: ReadonlyMap<string, unknown>): Promise<Set<string>> {
    const applied = new Set<string>();
    const { preferences, agentDirectory } = this.options;
    const catalog = [...values].some(
      ([id, value]) => value !== null && needsModel(id),
    )
      ? await this.options.catalog().catch(() => undefined)
      : undefined;

    for (const [id, value] of values) {
      const key = Object.hasOwn(SYNCED_PREFERENCES, id)
        ? SYNCED_PREFERENCES[id]
        : undefined;
      if (!key || !preferences) continue;
      if (value !== null && typeof value !== "string") continue;
      if (value !== null && value.length > MAX_VALUE_LENGTH) continue;
      preferences.set(key, value);
      applied.add(id);
    }

    let result: PineAgentSettings = {};
    let touchesFile = false;
    for (const id of values.keys())
      touchesFile ||= !Object.hasOwn(SYNCED_PREFERENCES, id);
    if (touchesFile)
      await updatePineAgentSettings(agentDirectory, (current) => {
        const patch: Partial<Record<keyof PineAgentSettings, unknown>> = {};
        const profile: Record<string, unknown> = {
          ...(current.userProfile ?? DEFAULT_PROFILE),
        };
        let changesProfile = false;
        for (const id of SYNCED_AGENT_SETTINGS) {
          if (!values.has(id)) continue;
          const value = values.get(id);
          if (value === null) {
            patch[id] = undefined;
            applied.add(id);
            continue;
          }
          const parsed = parsePineAgentSettings({ [id]: value })[id];
          if (parsed === undefined) continue;
          if (
            needsModel(id) &&
            !(isRecord(parsed) && catalog && hasModel(id, parsed, catalog))
          )
            continue;
          patch[id] =
            id === "modelThinkingLevels"
              ? mergeThinkingLevels(
                  current.modelThinkingLevels,
                  parsed as PineAgentSettings["modelThinkingLevels"],
                )
              : parsed;
          applied.add(id);
        }
        for (const field of SYNCED_PROFILE_FIELDS) {
          const id = `${PROFILE_ID_PREFIX}${field}`;
          if (!values.has(id)) continue;
          const next = {
            ...profile,
            [field]: values.get(id) ?? DEFAULT_PROFILE[field],
          };
          const parsed = parsePineAgentSettings({
            userProfile: next,
          }).userProfile;
          // Reading repairs some fields, so what it kept must be the value.
          if (!parsed || parsed[field] !== next[field]) continue;
          profile[field] = next[field];
          changesProfile = true;
          applied.add(id);
        }
        if (changesProfile) patch.userProfile = profile;
        const groups = { ...current.toolGroups };
        for (const group of SYNCED_TOOL_GROUPS) {
          const id = `${TOOL_GROUP_ID_PREFIX}${group}`;
          if (!values.has(id)) continue;
          const value = values.get(id);
          if (value !== null && typeof value !== "boolean") continue;
          if (value === null) delete groups[group];
          else groups[group] = value;
          patch.toolGroups = groups;
          applied.add(id);
        }
        result = { ...current, ...patch } as PineAgentSettings;
        return patch as Partial<PineAgentSettings>;
      });
    if (applied.size > 0) this.options.onApplied?.(result, applied);
    return applied;
  }
}
