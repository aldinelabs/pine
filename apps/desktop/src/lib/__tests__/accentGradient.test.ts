import { describe, expect, it } from "vitest";
import { accentGradient } from "../accentGradient";

describe("accentGradient", () => {
  it("gives the default colours an accent's hue with muted chroma", () => {
    const blue = accentGradient("oklch(0.62 0.17 266.2)");
    // #1e3fd8, the first default, at 66% of its chroma.
    expect(blue[0]).toBe("#3050ad");
    const red = accentGradient("oklch(0.62 0.17 25)");
    expect(red).toHaveLength(4);
    expect(red).not.toEqual(blue);
    for (const color of red) {
      const [r, g, b] = [1, 3, 5].map((at) =>
        Number.parseInt(color.slice(at, at + 2), 16),
      );
      expect(r).toBeGreaterThan(Math.max(g, b));
    }
  });

  it("gives greys for a grey accent or one it cannot read", () => {
    for (const accent of ["oklch(0.55 0 0)", "oklch(0.55 0 none)", ""]) {
      for (const color of accentGradient(accent)) {
        expect(color).toMatch(/^#(..)\1\1$/);
      }
    }
  });
});
