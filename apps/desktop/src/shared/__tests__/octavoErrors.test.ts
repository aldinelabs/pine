import { expect, it } from "vitest";
import { octavoFailureMessage, parseOctavoFailure } from "../octavoErrors";

it.each([
  { problem: "signed_out" },
  { problem: "usage_limit_reached", resetsAt: "2027-01-20T00:00:00.000Z" },
  { problem: "model_limit_reached", resetsAt: "2027-01-20T00:00:00.000Z" },
  { problem: "invalid_request", detail: "Too long." },
  { problem: "model_needs_plan", plan: "pro" },
] as const)("recognizes its own message: $problem", (failure) => {
  expect(parseOctavoFailure(octavoFailureMessage(failure))).toEqual(failure);
});

it("leaves other messages alone", () => {
  expect(parseOctavoFailure("429 Too many requests")).toBeUndefined();
});
