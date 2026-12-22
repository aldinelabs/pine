import { describe, expect, it } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { searchSettings, SETTINGS_INDEX } from "../settingsIndex";

describe("settings index", () => {
  it("names each setting once, by copy that exists", () => {
    const i18n = createAppI18n("en-US").global;
    const keys = SETTINGS_INDEX.flatMap(({ title, text = [] }) => [
      title,
      ...text,
    ]);
    expect(keys.filter((key) => !i18n.te(key))).toEqual([]);
    const titles = SETTINGS_INDEX.map(({ title }) => title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it("needs every word and puts title matches first", () => {
    const entries = [
      { title: "Show cost", text: "Beside the context usage" },
      { title: "Context compaction", text: "When a session grows" },
    ];
    expect(searchSettings(entries, "CONTEXT").map((e) => e.title)).toEqual([
      "Context compaction",
      "Show cost",
    ]);
    expect(searchSettings(entries, "context cost")).toEqual([entries[0]]);
    expect(searchSettings(entries, "  ")).toEqual([]);
  });
});
