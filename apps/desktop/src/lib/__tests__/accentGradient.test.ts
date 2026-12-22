import { describe, expect, it } from "vitest";
import { accentGradient } from "../accentGradient";

describe("accentGradient", () => {
  it("gives the default colours an accent's hue with muted chroma", () => {
    const blue = accentGradient("oklch(0.62 0.17 266.2)", "dark");
    // #1e3fd8, the first default, at 66% of its chroma.
    expect(blue[0]).toBe("#3050ad");
    const red = accentGradient("oklch(0.62 0.17 25)", "dark");
    expect(red).toHaveLength(4);
    expect(red).not.toEqual(blue);
    for (const color of red) {
      const [r, g, b] = [1, 3, 5].map((at) =>
        Number.parseInt(color.slice(at, at + 2), 16),
      );
      expect(r).toBeGreaterThan(Math.max(g, b));
    }
  });

  it("uses the lighter colours in light mode", () => {
    // #4f8ff7 at 85% of its chroma.
    expect(accentGradient("oklch(0.62 0.17 262)", "light")[0]).toBe("#608fe9");
  });

  it("keeps warm colours in light mode from turning brown", () => {
    const strongest = (hue: number) =>
      accentGradient(`oklch(0.6 0.2 ${hue})`, "light")[0];
    // Orange and yellow reach nearly full red; a brown does not.
    for (const hue of [25, 45, 85]) {
      expect(Number.parseInt(strongest(hue).slice(1, 3), 16)).toBeGreaterThan(
        220,
      );
    }
    // A hue just short of a full turn meets the one just past it.
    expect(strongest(359.99)).toBe(strongest(0));
  });

  it("gives greys for a grey accent or one it cannot read", () => {
    for (const accent of ["oklch(0.55 0 0)", "oklch(0.55 0 none)", ""]) {
      for (const color of accentGradient(accent, "light")) {
        expect(color).toMatch(/^#(..)\1\1$/);
      }
    }
  });
});
