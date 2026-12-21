import { describe, expect, it } from "vitest";
import type { OctavoPlanUsage } from "@/shared/aldineAccount";
import { BUILT_IN_OCTAVO_CONTENT } from "@/shared/octavoContent";
import { octavoPaceWarning } from "../octavoPace";

const DAY = 86_400_000;
const START = Date.parse("2026-12-20T08:00:00.000Z");
/** A week that is longer than seven days. */
const LENGTH = 7.75 * DAY;

function level(
  usedPercent: number,
  elapsed: number,
  change: Partial<OctavoPlanUsage> = {},
  startsAt: string | null = new Date(START).toISOString(),
  limits = BUILT_IN_OCTAVO_CONTENT.usageHints,
) {
  return octavoPaceWarning(
    {
      plan: "plus",
      windows: [
        {
          id: "week",
          usedPercent,
          resetsAt: new Date(START + LENGTH).toISOString(),
          ...(startsAt ? { startsAt } : {}),
        },
      ],
      subscription: null,
      ...change,
    },
    START + LENGTH * elapsed,
    limits,
  )?.level;
}

describe("the warning about an Octavo allowance", () => {
  it("comes when half is used one and a half times too fast", () => {
    expect(level(50, 0.33)).toBe("fast");
    expect(level(60, 0.4)).toBe("fast");
    expect(level(60, 0.41)).toBeUndefined();
    expect(level(49, 0.1)).toBeUndefined();
  });

  it("comes when little is left, unless even use would last", () => {
    expect(level(89, 0.7)).toBeUndefined();
    expect(level(90, 0.7)).toBe("low");
    expect(level(92, 0.95)).toBeUndefined();
    expect(level(100, 0.99)).toBe("used-up");
  });

  it("goes by the limits that Octavo sets", () => {
    const limits = {
      lowPercent: 80,
      fastFromPercent: 30,
      fastFactor: 2,
      littleLeftPercent: 20,
    };
    const at = (used: number, elapsed: number) =>
      level(used, elapsed, {}, undefined, limits);
    expect(at(80, 0.7)).toBe("low");
    expect(at(30, 0.15)).toBe("fast");
    expect(at(60, 0.4)).toBeUndefined();
  });

  it("knows no pace without the start of the week", () => {
    const now = 0.1;
    expect(level(60, now, {}, null)).toBeUndefined();
    expect(level(90, now, {}, null)).toBe("low");
  });

  it("stays away from who has credits, an old week, or no access", () => {
    expect(level(100, 0.5, { credits: 1 })).toBeUndefined();
    expect(level(100, 0.5, { credits: 0 })).toBe("used-up");
    expect(level(100, 1.01)).toBeUndefined();
    expect(level(100, 0.5, { closed: true })).toBeUndefined();
  });
});
