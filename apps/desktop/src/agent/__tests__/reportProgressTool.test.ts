import { validateToolArguments, type ToolCall } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";
import {
  createReportProgressToolDefinition,
  REPORT_PROGRESS_ACK,
  REPORT_PROGRESS_LONG_ACK,
  REPORT_PROGRESS_LONG_CONTENT_CHARS,
} from "../reportProgressTool";

function run(content: string) {
  return createReportProgressToolDefinition().execute(
    "id",
    { content },
    undefined,
    undefined,
    undefined as never,
  );
}

/** What pi does with a call's arguments before `execute` runs. */
function validate(args: unknown) {
  const tool = createReportProgressToolDefinition();
  return validateToolArguments(tool, {
    type: "toolCall",
    id: "id",
    name: tool.name,
    arguments: tool.prepareArguments?.(args) as ToolCall["arguments"],
  });
}

describe("createReportProgressToolDefinition", () => {
  // The standard transcript folds text before a tool call away, the verbose
  // one shows it: the description is fixed, so it has to hold for both.
  it("tells a report apart from the text before a tool call", () => {
    const { description } = createReportProgressToolDefinition();
    expect(description).toMatch(
      /In the standard transcript style, the default/,
    );
    expect(description).toMatch(/Each new passage replaces the previous one/);
    expect(description).toMatch(/A report stays in the conversation/);
    expect(description).toMatch(/In the verbose style, both stay in view/);
    expect(description).toMatch(/review or look back on/);
    expect(description).toMatch(/passing progress notes and small findings/);
    expect(description).toMatch(/in one of the two, never both/);
  });

  it("asks for key steps during the work, not routine ones", () => {
    const { description } = createReportProgressToolDefinition();
    expect(description).toMatch(/report its key steps/);
    expect(description).toMatch(/the user should know about/);
    expect(description).toMatch(/whether the user would want to know it now/);
    expect(description).toMatch(/Routine steps need no report/);
  });

  // The user learns how a task will be done before they start waiting.
  it("opens a task with one report of the approach", () => {
    const { description } = createReportProgressToolDefinition();
    expect(description).toMatch(
      /always open the turn by calling report_progress with your approach/,
    );
    expect(description).toMatch(/in your first step/);
    expect(description).toMatch(/rough plan, the boundaries/);
    expect(description).toMatch(/the principles that guide your choices/);
    expect(description).toMatch(/an outline, not a list of steps/);
    expect(description).toMatch(/One opening report is enough/);
  });

  // Knowledge the model already has is worth showing before a slow lookup.
  it("asks for a preliminary answer before slow work", () => {
    const { description } = createReportProgressToolDefinition();
    expect(description).toMatch(/a question that needs slow work/);
    expect(description).toMatch(
      /open instead with a brief preliminary answer from what you already know/,
    );
    expect(description).toMatch(
      /clearly marked as preliminary and still to be verified/,
    );
    expect(description).not.toMatch(/Example:/);
  });

  it("keeps strongly time-sensitive questions as the exception", () => {
    const { description } = createReportProgressToolDefinition();
    expect(description).toMatch(/strongly time-sensitive/);
    expect(description).toMatch(/almost certainly be wrong or misleading/);
    expect(description).toMatch(/latest software versions/);
    expect(description).toMatch(/current events and news/);
    expect(description).toMatch(/prices/);
    expect(description).toMatch(/live data/);
    expect(description).toMatch(/look it up before giving any answer/);
  });

  it("reports multi-part work part by part", () => {
    const { description } = createReportProgressToolDefinition();
    expect(description).toMatch(/report solved parts as you go/);
    expect(description).toMatch(/several independent parts/);
  });

  it("still avoids duplicates and noise", () => {
    const { description } = createReportProgressToolDefinition();
    expect(description).toMatch(/Every report brings the user something new/);
    expect(description).toMatch(/instead of repeating them word for word/);
    expect(description).toMatch(
      /When you can give the complete answer right away, with no tool calls or other slow work, answer directly/,
    );
  });

  // Citation cards resolve within one text block, and each report is its own
  // block: a footnote defined only in the final reply would dangle here.
  it("tells the model to define a report's footnotes in that report", () => {
    const { description } = createReportProgressToolDefinition();
    expect(description).toMatch(/Each report is rendered on its own/);
    expect(description).toMatch(
      /define those footnotes at the end of that same report/,
    );
    expect(description).toMatch(
      /define them again in the final reply if it cites them too/,
    );
  });

  // The acknowledgement is the last thing the model reads before it goes on.
  it("acknowledges with the end-of-turn rule", () => {
    for (const ack of [REPORT_PROGRESS_ACK, REPORT_PROGRESS_LONG_ACK]) {
      expect(ack).toMatch(/^Shown to the user as reply text\./);
      expect(ack).toMatch(/Continue working now/);
      expect(ack).toMatch(
        /end with a normal reply that builds on this report instead of repeating it\.$/,
      );
    }
    expect(REPORT_PROGRESS_LONG_ACK).toMatch(/keep interim reports brief/);
    expect(REPORT_PROGRESS_ACK).not.toMatch(/keep interim reports brief/);
  });

  it("requires a non-empty string content and sets no upper bound", () => {
    const schema = createReportProgressToolDefinition().parameters as {
      required?: string[];
      properties: { content: Record<string, unknown> };
    };
    expect(schema.required).toEqual(["content"]);
    expect(schema.properties.content.type).toBe("string");
    expect(schema.properties.content.minLength).toBe(1);
    expect(schema.properties.content.maxLength).toBeUndefined();
  });

  it("accepts string content as it is", () => {
    expect(validate({ content: "Probably **X**." })).toEqual({
      content: "Probably **X**.",
    });
  });

  // pi coerces scalars to strings, but the transcript shows string content
  // only: an accepted null or number would be acknowledged and never shown.
  it("rejects content that is not a string", () => {
    for (const content of [null, 123, true, ["a"], { text: "a" }])
      expect(() => validate({ content })).toThrow(/content/);
    expect(() => validate({})).toThrow(/content/);
    expect(() => validate(null)).toThrow();
  });

  it("acknowledges a report and tells the model to continue", async () => {
    const result = await run("Preliminary: **yes**, checking the workspace.");
    expect(result.content).toEqual([
      { type: "text", text: REPORT_PROGRESS_ACK },
    ]);
    expect(result.details).toEqual({});
  });

  it("asks for shorter reports above the soft limit without rejecting", async () => {
    const atLimit = await run("a".repeat(REPORT_PROGRESS_LONG_CONTENT_CHARS));
    expect(atLimit.content).toEqual([
      { type: "text", text: REPORT_PROGRESS_ACK },
    ]);
    const over = await run("a".repeat(REPORT_PROGRESS_LONG_CONTENT_CHARS + 1));
    expect(over.content).toEqual([
      { type: "text", text: REPORT_PROGRESS_LONG_ACK },
    ]);
    expect(over.details).toEqual({});
  });

  it("rejects whitespace-only content", () => {
    expect(() => run(" \n\t ")).toThrow(/content is empty/);
  });
});
