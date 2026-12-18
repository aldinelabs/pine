import { expect, it } from "vitest";
import { formatOctavoPeriod } from "../octavoPeriod";

it.each([
  ["30d", "30 days"],
  ["1mo", "1 month"],
  ["weekly", "7 days"],
  ["monthly", "30 days"],
  ["sometimes", undefined],
])("reads %s as %s", (period, expected) => {
  expect(formatOctavoPeriod(period, "en-US")).toBe(expected);
});
