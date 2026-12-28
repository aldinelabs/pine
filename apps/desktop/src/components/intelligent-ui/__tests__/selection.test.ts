import { twMerge } from "tailwind-merge";
import { describe, expect, it } from "vitest";
import { toggleVariants } from "@/components/ui/toggle";
import {
  CHOICE_CARD_CLASS,
  pressableSelectionClass,
  TOGGLE_SELECTION_CLASS,
} from "../selection";

describe("selection looks", () => {
  it("replaces the toggle's solid fills, which vanish on a card", () => {
    const merged = twMerge(
      "data-[state=on]:bg-muted",
      toggleVariants({ variant: "outline", size: "sm" }),
      TOGGLE_SELECTION_CLASS,
    );

    expect(merged).not.toContain("bg-muted");
    expect(merged).toContain("data-[state=on]:border-primary");
  });

  it("outlines what is picked and leaves the rest without one", () => {
    expect(CHOICE_CARD_CLASS).toContain("has-data-checked:border-primary");
    expect(pressableSelectionClass(true)).toContain("border-primary");
    expect(pressableSelectionClass(false)).not.toContain("border-primary");
  });
});
