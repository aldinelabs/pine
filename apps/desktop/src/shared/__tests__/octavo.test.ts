import { expect, it } from "vitest";
import { findOctavoModelBudget } from "../octavo";

const find = (names: string[], modelId: string) =>
  findOctavoModelBudget(
    names.map((model) => ({ model, limit: 5, spent: 1, remaining: 4 })),
    modelId,
  )?.model;

it("takes a limit by the model's name before any other", () => {
  expect(find(["vendor/*", "fish", "vendor/fish"], "vendor/fish")).toBe(
    "vendor/fish",
  );
});

it("takes a limit set without the model's provider", () => {
  expect(find(["*", "fish"], "vendor/fish")).toBe("fish");
  // The other way round Octavo does not apply it either.
  expect(find(["vendor/fish"], "fish")).toBeUndefined();
});

it("takes the pattern that spells out the most", () => {
  expect(find(["*", "fish-*", "fish-2*"], "fish-2.1")).toBe("fish-2*");
  expect(find(["f**sh", "f*sh"], "fish")).toBe("f*sh");
  expect(find(["fish*"], "vendor/fish-2")).toBe("fish*");
});

it("reads everything but the star literally and fits the whole name", () => {
  expect(find(["fish-2.*"], "fish-2x1")).toBeUndefined();
  expect(find(["fish (a)*"], "fish (a) b")).toBe("fish (a)*");
  expect(find(["fish-*"], "a-fish-2")).toBeUndefined();
});

it("finds nothing for a model no limit names", () => {
  expect(find(["fish"], "fish-2")).toBeUndefined();
  expect(find([], "fish")).toBeUndefined();
});
