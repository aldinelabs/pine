import { expect, it } from "vitest";
import { nameWithVariant, splitModelVariant } from "../modelVariant";

it("separates the variant at the end of a model id", () => {
  expect(splitModelVariant("maker/model-1:fast")).toEqual({
    modelId: "maker/model-1",
    variant: "fast",
  });
  for (const id of ["model-1", "model-1:", ":fast", "host:80/model"])
    expect(splitModelVariant(id)).toEqual({ modelId: id });
});

it("puts the variant in brackets behind the name", () => {
  expect(nameWithVariant("Model 1", "fast")).toBe("Model 1 (Fast)");
  expect(nameWithVariant("Model 1", "high-speed")).toBe("Model 1 (High Speed)");
  expect(nameWithVariant("Model 1")).toBe("Model 1");
});
