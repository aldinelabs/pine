import { createParser } from "@openuidev/lang-core";
import { describe, expect, it } from "vitest";
import {
  INTELLIGENT_UI_FENCE_LANGUAGE,
  createIntelligentUiLibrary,
  intelligentUiSchemas,
  intelligentUiSystemPrompt,
  withLegacyRoot,
} from "../intelligentUi";

function examplesFrom(prompt: string): string[] {
  const section = prompt.split("### Examples")[1]?.split(/^### /mu)[0] ?? "";
  return section
    .split(/\n\s*\n/u)
    .map((block) => block.trim())
    .filter((block) => block.startsWith("root = "));
}

describe("intelligentUiSystemPrompt", () => {
  const prompt = intelligentUiSystemPrompt();

  it("asks for fenced blocks instead of whole-reply OpenUI Lang", () => {
    expect(prompt.startsWith("## Interactive blocks")).toBe(true);
    expect(prompt).toContain(`\`\`\`${INTELLIGENT_UI_FENCE_LANGUAGE}\n`);
    expect(prompt).not.toContain("Your ENTIRE response must be");
    expect(prompt).not.toMatch(/^## (?!Interactive blocks)/mu);
  });

  it("documents every component's signature", () => {
    for (const name of Object.keys(intelligentUiSchemas)) {
      expect(prompt).toMatch(new RegExp(`^${name}\\(`, "mu"));
    }
    expect(prompt).toContain("Slider(value: $binding<number>");
    expect(prompt).toContain("action?: ActionExpression");
    expect(prompt).not.toContain('Col("Actions"');
  });

  it("only teaches examples the parser accepts", () => {
    const library = createIntelligentUiLibrary();
    const parser = createParser(library.toJSONSchema(), library.root);
    const examples = examplesFrom(prompt);

    expect(examples).toHaveLength(4);
    for (const example of examples) {
      const result = parser.parse(example);
      expect(result.root, example).toBeTruthy();
      expect(result.meta.errors, example).toEqual([]);
      expect(result.meta.unresolved, example).toEqual([]);
    }
  });

  it("ends by matching content shapes to components beyond tables and charts", () => {
    const choosing = prompt.split("### Choosing components")[1] ?? "";
    expect(choosing).not.toMatch(/^#/mu);
    for (const name of [
      "Steps",
      "timeline",
      "Card",
      "Tabs",
      "Accordion",
      "Carousel",
      "Popover",
      "Callout",
      "Stat",
      "Progress",
      "Timer",
      "Flashcard",
      "Slider",
    ])
      expect(choosing).toContain(name);
    // OpenUI's own advice names only tables, charts and forms. If an upgrade
    // rewords it, update UPSTREAM_CHOICE_RULE so it stays out.
    expect(prompt).not.toMatch(/tables for comparisons|Choose components/u);
    expect(prompt).not.toContain("### Important Rules");
  });

  it("shows the nested components in its examples", () => {
    const examples = examplesFrom(prompt).join("\n");
    for (const name of ["Tab", "Step", "ListItem", "AccordionItem"])
      expect(examples).toContain(`${name}(`);
  });

  it("teaches chart rows whose keys are the series, quoted when not ASCII", () => {
    const library = createIntelligentUiLibrary();
    const parser = createParser(library.toJSONSchema(), library.root);
    const rows = /\{species: "人", "全脑": 86, "皮层": 16\}/u.exec(prompt)?.[0];
    expect(rows).toBeDefined();

    const parsed = parser.parse(
      `root = Chart("bar", [${rows}], "species", ["全脑", "皮层"])`,
    );
    expect(parsed.root?.props.data).toEqual([
      { species: "人", 全脑: 86, 皮层: 16 },
    ]);
    // Unquoted, the same keys are lost, which the prompt warns about.
    expect(
      parser.parse(
        'root = Chart("bar", [{species: "人", 全脑: 86}], "species", ["全脑"])',
      ).root?.props.data,
    ).not.toEqual([{ species: "人", 全脑: 86 }]);
  });
});

describe("withLegacyRoot", () => {
  const library = createIntelligentUiLibrary();
  const parser = createParser(library.toJSONSchema(), library.root);

  it("leaves a block with a root statement as written", () => {
    const code = 'root = Card([t])\nt = Text("hi")';
    expect(withLegacyRoot(code)).toBe(code);
  });

  it("leaves a block whose first Stack call 1.x already starts from", () => {
    const code = 'intro = Text("hi")\nmain = Stack([intro])';
    expect(withLegacyRoot(code)).toBe(code);
  });

  it("starts a 0.4 block without root from its first component", () => {
    const code = '$open = false\nmain = Card([t], "Plan")\nt = Text("hi")';
    const result = parser.parse(withLegacyRoot(code));

    expect(result.root?.typeName).toBe("Card");
    expect(result.meta.errors).toEqual([]);
  });

  it("prefers a statement named after the root component, as 0.4 did", () => {
    const code =
      'main = Stack([a])\na = Text("a")\nStack = Card([b])\nb = Text("b")';
    const result = parser.parse(withLegacyRoot(code));

    expect(result.root?.typeName).toBe("Card");
  });

  it("leaves text that is not OpenUI Lang alone", () => {
    expect(withLegacyRoot("this is not openui lang")).toBe(
      "this is not openui lang",
    );
  });
});
