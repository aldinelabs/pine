import { describe, expect, it } from "vitest";
import { withoutUnfilledExtraLine } from "../projectIndexPrompt";

const EXTRA = "Extra: [[optional]]";

describe("withoutUnfilledExtraLine", () => {
  it("drops the line left as it was put in", () => {
    expect(
      withoutUnfilledExtraLine(`Index it.\n\n${EXTRA}`, EXTRA).trim(),
    ).toBe("Index it.");
  });

  it("keeps a filled or emptied line, and other messages", () => {
    for (const message of [
      "Index it.\n\nExtra: the docs",
      "Index it.\n\nExtra: ",
      `Why does it say "${EXTRA}"?`,
    ])
      expect(withoutUnfilledExtraLine(message, EXTRA)).toBe(message);
  });
});
