import { expect, it } from "vitest";
import { formatOctavoPeriod, octavoElapsedPercent } from "../octavoPeriod";

it.each([
  ["30d", "30 days"],
  ["1mo", "1 month"],
  ["weekly", "7 days"],
  ["monthly", "30 days"],
  ["sometimes", undefined],
])("reads %s as %s", (period, expected) => {
  expect(formatOctavoPeriod(period, "en-US")).toBe(expected);
});

const elapsed = (
  resetPeriod: string | undefined,
  resetAt: string | undefined,
  now: string,
) => octavoElapsedPercent({ resetPeriod, resetAt }, Date.parse(now));

it("counts a model's period back from its reset", () => {
  expect(elapsed("30d", "2027-01-31T06:00:00Z", "2027-01-16T06:00:00Z")).toBe(
    50,
  );
  expect(elapsed("1w", "2027-01-08T00:00:00Z", "2027-01-01T00:00:00Z")).toBe(0);
  expect(elapsed("daily", "2027-01-02T00:00:00Z", "2027-01-01T18:00:00Z")).toBe(
    75,
  );
});

it("moves by calendar months, also from a day the month before lacks", () => {
  expect(elapsed("1mo", "2027-02-15T00:00:00Z", "2027-01-15T00:00:00Z")).toBe(
    0,
  );
  expect(elapsed("1mo", "2027-03-30T00:00:00Z", "2027-02-28T00:00:00Z")).toBe(
    0,
  );
  expect(elapsed("12mo", "2028-01-01T00:00:00Z", "2027-01-01T00:00:00Z")).toBe(
    0,
  );
});

it("knows nothing without both bounds or outside them", () => {
  const now = "2027-01-16T00:00:00Z";
  expect(elapsed(undefined, "2027-01-31T00:00:00Z", now)).toBeUndefined();
  expect(elapsed("30d", undefined, now)).toBeUndefined();
  expect(elapsed("sometimes", "2027-01-31T00:00:00Z", now)).toBeUndefined();
  expect(elapsed("0d", "2027-01-31T00:00:00Z", now)).toBeUndefined();
  // The reset has passed, so the figures are of the period before.
  expect(elapsed("30d", "2027-01-16T00:00:00Z", now)).toBeUndefined();
  expect(elapsed("1d", "2027-01-31T00:00:00Z", now)).toBeUndefined();
});
