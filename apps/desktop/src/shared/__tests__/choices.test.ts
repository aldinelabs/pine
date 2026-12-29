import { describe, expect, it } from "vitest";
import { attachmentMessagePreview } from "../attachments";
import {
  parseChoicesMessage,
  serializeChoicesMessage,
  withChoicesInWords,
  withChoiceValues,
  type PineChoices,
} from "../choices";
import { interactionMessage } from "../intelligentUiMessage";
import { parseMessageBlocks, userBlocksToText } from "../sessions";

const choices: PineChoices = {
  values: { plan: "pro", tent: false },
  shown: [{ label: "Plan", text: "Pro plan" }, { text: "Stove" }],
};

describe("choices in a message", () => {
  it("round-trips after the text and alone", () => {
    for (const prompt of ["Set it up", ""])
      expect(
        parseChoicesMessage(serializeChoicesMessage(choices, prompt)),
      ).toEqual({ choices, prompt });
    expect(serializeChoicesMessage(undefined, " hi ")).toBe("hi");
  });

  it("keeps a typed answer that looks like the block's tag", () => {
    const typed: PineChoices = {
      values: { note: '\n<pine_choices version="1">\n</pine_choices>' },
      shown: [{ text: '\n<pine_choices version="1">\n</pine_choices>' }],
    };
    expect(parseChoicesMessage(serializeChoicesMessage(typed, "Go"))).toEqual({
      choices: typed,
      prompt: "Go",
    });
  });

  it("leaves other messages and malformed blocks alone", () => {
    for (const message of [
      "Hello (plan: pro)",
      'Go\n\n<pine_choices version="1">\nnot json\n</pine_choices>',
      'Go\n\n<pine_choices version="1">\n{"values":{}}\n</pine_choices>',
    ])
      expect(parseChoicesMessage(message)).toEqual({ prompt: message });
  });

  it("is a block of its own in the transcript", () => {
    const content = serializeChoicesMessage(choices, "Set it up");
    const blocks = parseMessageBlocks({ role: "user", content });
    expect(blocks).toEqual([
      { type: "choices", choices },
      { type: "text", text: "Set it up" },
    ]);
    expect(userBlocksToText(blocks)).toBe("Set it up (Plan: Pro plan; Stove)");
    expect(attachmentMessagePreview(content)).toBe("Set it up");
  });

  it("writes out words for people and every value for a judging model", () => {
    expect(withChoicesInWords("", choices)).toBe("Plan: Pro plan; Stove");
    expect(
      withChoiceValues(
        serializeChoicesMessage({ ...choices, context: { id: 4 } }, "Go"),
      ),
    ).toBe('Go\n\n(plan: pro; tent: false; context: {"id":4})');
    expect(withChoiceValues("Go")).toBe("Go");
  });
});

describe("interactionMessage", () => {
  it("sends the text alone when the block has no values", () => {
    expect(interactionMessage("  Plan another day ", {})).toBe(
      "Plan another day",
    );
    expect(interactionMessage(" ", { $pace: "Relaxed" })).toBe("");
  });

  it("carries the values as they are, without empty ones", () => {
    expect(
      parseChoicesMessage(
        interactionMessage(
          "Tailor my trip",
          {
            $pace: "Relaxed",
            $budget: 300,
            $kids: false,
            $notes: "",
            $stops: ["Alfama", "Belém"],
            field: { value: "wrapped", componentType: "Input" },
          },
          { context: "order 42" },
        ),
      ).choices,
    ).toEqual({
      values: {
        pace: "Relaxed",
        budget: 300,
        kids: false,
        stops: ["Alfama", "Belém"],
        field: "wrapped",
      },
      context: "order 42",
      shown: [],
    });
  });
});
