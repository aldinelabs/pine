import { describe, expect, it } from "vitest";
import { refusal } from "../link";

describe("refusal", () => {
  it("tells an outdated Pine from one that is not accepting devices", () => {
    expect(refusal({ type: "unavailable", reason: "outdated" })).toBe(
      "outdated",
    );
    expect(refusal({ type: "unavailable", reason: "signed-out" })).toBe(
      "signed-out",
    );
    expect(refusal({ type: "unavailable", reason: "busy" })).toBe("busy");
    expect(refusal({ type: "unavailable" })).toBe("unavailable");
    expect(refusal({ type: "declined" })).toBe("declined");
  });

  it("is nothing for an answer", () => {
    expect(refusal({ type: "answer", answer: {} })).toBeUndefined();
  });
});
