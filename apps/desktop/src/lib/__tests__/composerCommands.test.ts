import { describe, expect, it } from "vitest";
import {
  COMPOSER_COMMANDS,
  findCommand,
  labelMatches,
  matchCommands,
  parseCommandInput,
} from "../composerCommands";

describe("parseCommandInput", () => {
  it("reads the name and what follows it", () => {
    expect(parseCommandInput("/")).toEqual({ query: "" });
    expect(parseCommandInput("/Comp")).toEqual({ query: "comp" });
    expect(parseCommandInput("/mode ")).toEqual({
      query: "mode",
      argument: "",
    });
    expect(parseCommandInput("/rename  My talk ")).toEqual({
      query: "rename",
      argument: "My talk",
    });
  });

  it("takes what Chinese input methods type with the slash key", () => {
    expect(parseCommandInput("、压缩")).toEqual({ query: "压缩" });
    expect(parseCommandInput("／compact")).toEqual({ query: "compact" });
  });

  it("ignores what sending trims off", () => {
    expect(parseCommandInput(" /compact")).toEqual({ query: "compact" });
    expect(parseCommandInput("\u3000/compact")).toEqual({ query: "compact" });
    expect(parseCommandInput("/compact\n")).toEqual({ query: "compact" });
    expect(parseCommandInput("/rename a \n\n")).toEqual({
      query: "rename",
      argument: "a",
    });
  });

  it("leaves paths, prose and later slashes alone", () => {
    for (const text of [
      "",
      "hello /compact",
      "/Users/me/notes.md",
      "//comment",
      "/ compact",
      "/compact\nplease",
      "/rename a\nb",
    ])
      expect(parseCommandInput(text), text).toBeUndefined();
  });
});

describe("matchCommands", () => {
  const label = (command: { name: string }) =>
    command.name === "compact" ? "立即压缩上下文" : "";
  const names = (query: string) =>
    matchCommands(COMPOSER_COMMANDS, query, label).map(({ name }) => name);

  it("lists names before other names and labels", () => {
    expect(names("")).toHaveLength(COMPOSER_COMMANDS.length);
    expect(names("s")).toEqual([
      "stop",
      "side",
      "search",
      "skills",
      "settings",
      "export",
      "automations",
    ]);
    expect(names("压缩")).toEqual(["compact"]);
    expect(names("mode")).toEqual(["mode", "model"]);
    expect(names("clear")).toEqual(["new"]);
    expect(names("nothing")).toEqual([]);
  });

  it("matches a label only where a word starts, unless it has no spaces", () => {
    expect(labelMatches("Claude Opus 5.6", "opus")).toBe(true);
    expect(labelMatches("Claude Opus 5.6", "5.6")).toBe(true);
    expect(labelMatches("Claude Opus 5.6", "pus")).toBe(false);
    expect(labelMatches("自动审批", "审批")).toBe(true);
  });

  it("gives every name and alias to one command", () => {
    const all = COMPOSER_COMMANDS.flatMap(({ name, aliases }) => [
      name,
      ...aliases,
    ]);
    expect(new Set(all).size).toBe(all.length);
    expect(findCommand(COMPOSER_COMMANDS, "clear")?.name).toBe("new");
  });
});
