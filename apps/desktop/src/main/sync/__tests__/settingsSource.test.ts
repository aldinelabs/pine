import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PineModelCatalog } from "../../../shared/models";
import {
  SYNCED_SETTING_IDS,
  UNLISTED_SETTING_IDS,
  syncedSettingLabel,
} from "../../../shared/syncedSettings";
import { localeMessages } from "../../../app/i18n";
import { PineSettingsSource } from "../settingsSource";

let directory: string;
let stored: Map<string, string>;
let source: PineSettingsSource;
const onApplied = vi.fn();
const file = () => path.join(directory, "pine-settings.json");
const settings = async () =>
  JSON.parse(await readFile(file(), "utf8")) as Record<string, unknown>;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), "pine-source-"));
  stored = new Map();
  onApplied.mockReset();
  source = new PineSettingsSource({
    agentDirectory: directory,
    preferences: {
      get: (key) => stored.get(key),
      set: (key, value) =>
        value === null ? stored.delete(key) : stored.set(key, value),
    },
    catalog: () =>
      Promise.resolve({
        models: [{ providerId: "here", id: "m" }],
      } as unknown as PineModelCatalog),
    onApplied,
  });
});
afterEach(() => rm(directory, { recursive: true, force: true }));

describe("PineSettingsSource", () => {
  it("reads only what is on the list and not at its default", async () => {
    stored.set("pine.theme-preference", "dark");
    stored.set("pine.dictation-input-device", "microphone");
    await writeFile(
      file(),
      JSON.stringify({
        memoryEnabled: false,
        toolGroups: { web: false, shell: false, media: true },
        diagnosticLoggingEnabled: true,
      }),
    );
    expect(Object.fromEntries(await source.read())).toEqual({
      theme: "dark",
      memoryEnabled: false,
      "tools.web": false,
    });
  });

  it("applies values, defaults and one field of the profile at a time", async () => {
    await writeFile(
      file(),
      JSON.stringify({ memoryEnabled: false, toolGroups: { shell: false } }),
    );
    const applied = await source.apply(
      new Map<string, unknown>([
        ["theme", "dark"],
        ["memoryEnabled", null],
        ["tools.web", false],
        ["profile.nickname", "Kai"],
      ]),
    );
    expect(applied.size).toBe(4);
    expect(stored.get("pine.theme-preference")).toBe("dark");
    const saved = await settings();
    expect(saved.memoryEnabled).toBeUndefined();
    expect(saved.toolGroups).toEqual({ shell: false, web: false });
    expect(saved.userProfile).toMatchObject({ nickname: "Kai" });
    expect((await source.read()).get("profile.nickname")).toBe("Kai");
  });

  it("tells that a tool group is on only when chosen over a sent default", async () => {
    await writeFile(
      file(),
      JSON.stringify({
        toolGroups: { web: true, media: true },
        keptDefaults: { "tools.web": false },
      }),
    );
    expect(Object.fromEntries(await source.read())).toEqual({
      "tools.web": true,
      keptDefaults: { "tools.web": false },
    });
    await source.apply(
      new Map<string, unknown>([
        ["tools.web", null],
        ["keptDefaults", null],
      ]),
    );
    expect(await settings()).toEqual({ toolGroups: { media: true } });
  });

  it("holds a model this device does not have", async () => {
    const missing = { providerId: "elsewhere", modelId: "x" };
    const present = { providerId: "here", modelId: "m" };
    expect(await source.apply(new Map([["utilityModel", missing]]))).toEqual(
      new Set(),
    );
    expect(await source.apply(new Map([["utilityModel", present]]))).toEqual(
      new Set(["utilityModel"]),
    );
    expect((await source.read()).get("utilityModel")).toMatchObject(present);
  });

  it("ignores what is not a valid setting", async () => {
    const applied = await source.apply(
      new Map<string, unknown>([
        ["theme", { evil: true }],
        ["memoryEnabled", "yes"],
        ["tools.web", "off"],
        ["tools.shell", false],
        ["networkProxy", { mode: "manual" }],
      ]),
    );
    expect(applied.size).toBe(0);
    expect(onApplied).not.toHaveBeenCalled();
  });
});

it("has a name in Settings for every setting that syncs", () => {
  const read = (key: string) =>
    key
      .split(".")
      .reduce<unknown>(
        (value, part) => (value as Record<string, unknown> | undefined)?.[part],
        localeMessages["en-US"],
      );
  for (const id of SYNCED_SETTING_IDS) {
    if (UNLISTED_SETTING_IDS.includes(id)) continue;
    const key = syncedSettingLabel(id);
    expect(key, id).toBeDefined();
    expect(typeof read(key ?? ""), `${id}: ${key}`).toBe("string");
  }
});
