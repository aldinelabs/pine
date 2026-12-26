import { expect, it } from "vitest";
import { octavoUsageParts } from "../octavoUsageParts";

const breakdown = [
  { kind: "chat" as const, share: 87 },
  { kind: "search" as const, share: 4 },
  { kind: "image" as const, share: 3 },
  { kind: "extract" as const, share: 3 },
  { kind: "decisions" as const, share: 3 },
];
const percents = (usedPercent: number, shares = breakdown) =>
  octavoUsageParts(shares, usedPercent).map(({ percent }) => percent);

it("gives each kind its share of the whole allowance", () => {
  expect(octavoUsageParts(breakdown.slice(0, 1), 49)).toEqual([
    { kind: "chat", percent: 49 },
  ]);
  expect(percents(100)).toEqual([87, 4, 3, 3, 3]);
  expect(percents(49)).toEqual([42.6, 1.9, 1.5, 1.5, 1.5]);
});

it.each([1, 7, 33.4, 49, 82.6, 100])(
  "adds up to the %d%% shown as used",
  (used) => {
    const tenths = percents(used).reduce((sum, p) => sum + p * 10, 0);
    expect(Math.round(tenths)).toBe(Math.round(used) * 10);
  },
);

it("keeps what was used below half a percent", () => {
  expect(percents(0.4)).toEqual([0.4, 0, 0, 0, 0]);
  expect(percents(0)).toEqual([0, 0, 0, 0, 0]);
  expect(percents(5, [{ kind: "chat", share: 0 }])).toEqual([0]);
});
