import { effectScope } from "vue";
import { describe, expect, it } from "vitest";
import { outlineStops, useOutlineSpy } from "../useOutlineSpy";

describe("outlineStops", () => {
  it("makes a heading current as it reaches the top", () => {
    expect(outlineStops([24, 324, 624], 1000)).toEqual([0, 300, 600]);
  });

  it("gives headings that cannot reach the top a share of what is left", () => {
    expect(outlineStops([24, 224, 624, 724], 400)).toEqual([0, 200, 300, 400]);
    expect(outlineStops([24, 324], 100)).toEqual([0, 100]);
  });
});

it("stays at the heading that was picked when the user takes over", () => {
  const scope = effectScope();
  scope.run(() => {
    const outline = useOutlineSpy({
      headings: () => ["first", "last"],
      viewport: () => undefined,
      find: () => undefined,
    });
    outline.mark("last");
    outline.release();
    expect(outline.current.value).toBe("last");
    outline.reset();
    expect(outline.current.value).toBe("first");
  });
  scope.stop();
});
