import { describe, expect, it } from "vitest";
import type { UsageRow } from "@/shared/usage";
import {
  assignSeries,
  cachedShare,
  groupUsage,
  octavoEntries,
  rangeStart,
  rowsInRange,
  sumUsage,
  usageBars,
  usageKey,
} from "../usageSummary";

const row = (values: Partial<UsageRow>): UsageRow => ({
  day: "2026-12-22",
  kind: "chat",
  providerId: "openai",
  modelId: "a",
  projectId: "p1",
  calls: 1,
  input: 10,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  cost: 1,
  ...values,
});
const now = new Date(2026, 11, 22, 0, 30);

it("keeps the days of a range, counting today", () => {
  const rows = ["2026-12-22", "2026-12-16", "2026-12-15"].map((day) =>
    row({ day }),
  );
  expect(rowsInRange(rows, "7", now)).toEqual(rows.slice(0, 2));
  expect(rowsInRange(rows, "all", now)).toEqual(rows);
});

it("tells the share of input that came from caches", () => {
  expect(cachedShare(row({ input: 10, cacheRead: 30, output: 99 }))).toBe(0.75);
  expect(cachedShare(sumUsage([]))).toBeUndefined();
});

it("groups by model, purpose or project, the largest first", () => {
  const rows = [
    row({ cost: 1, input: 100 }),
    row({ cost: 2, providerId: "other" }),
    row({ cost: 4, modelId: "b", kind: "title", projectId: null }),
    row({ cost: 2 }),
  ];
  // The same model of another provider is another one.
  expect(
    groupUsage(rows, "model", "cost").map(({ sample, cost, calls }) => [
      sample.providerId,
      sample.modelId,
      cost,
      calls,
    ]),
  ).toEqual([
    ["openai", "b", 4, 1],
    ["openai", "a", 3, 2],
    ["other", "a", 2, 1],
  ]);
  expect(groupUsage(rows, "model", "tokens")[0].sample.modelId).toBe("a");
  expect(groupUsage(rows, "kind", "cost").map(({ key }) => key)).toEqual([
    "chat",
    "title",
  ]);
  expect(groupUsage(rows, "project", "cost").map(({ key }) => key)).toEqual([
    "p1",
    "",
  ]);
});

it("reads Octavo's records as rows, a kind standing for a missing model", () => {
  const record = {
    start: new Date(2026, 11, 21).toISOString(),
    kind: "chat" as const,
    model: "fish-1",
    requests: 3,
    inputTokens: 100,
    cachedInputTokens: 60,
    outputTokens: 5,
    cost: 0.25,
  };
  const entries = octavoEntries({
    since: null,
    modelNames: {},
    records: [
      record,
      { ...record, kind: "search", model: null, cost: null },
      { ...record, kind: "extract", model: null, cost: null },
    ],
  });
  expect(entries[0]).toEqual({
    day: "2026-12-21",
    kind: "chat",
    providerId: "octavo-account",
    modelId: "fish-1",
    projectId: null,
    calls: 3,
    input: 40,
    output: 5,
    cacheRead: 60,
    cacheWrite: 0,
    cost: 0.25,
  });
  expect(groupUsage(entries, "model", "cost")).toHaveLength(3);
});

it("tells the first day of a range", () => {
  expect(rangeStart("30", now)).toBe("2026-11-23");
  expect(rangeStart("all", now)).toBeUndefined();
});

it("keeps a colour with its model when the range changes", () => {
  const groups = (names: string) =>
    groupUsage(
      [...names].map((modelId, index) => row({ modelId, cost: 10 - index })),
      "model",
      "cost",
    );
  const names = (series: (string | undefined)[]) =>
    series.map((key) => key && (JSON.parse(key) as string[])[1]);
  const first = assignSeries([], groups("abcdef"), "cost");
  expect(names(first)).toEqual(["a", "b", "c", "d", "e"]);
  const next = assignSeries(first, groups("cfa"), "cost");
  expect(names(next)).toEqual(["a", "f", "c", undefined, undefined]);
  // Without a cost there is nothing to draw.
  expect(
    assignSeries([], groupUsage([row({ cost: 0 })], "model", "cost"), "cost"),
  ).toEqual(Array(5).fill(undefined));
});

describe("bars", () => {
  const a = usageKey(row({}), "model");
  it("has one for each day, empty ones included, and a part for the rest", () => {
    const { unit, bars } = usageBars(
      [row({ day: "2026-12-20", cost: 3 }), row({ modelId: "z", cost: 2 })],
      "7",
      now,
      "model",
      "cost",
      [a],
    );
    expect(unit).toBe("day");
    expect(bars).toHaveLength(7);
    expect(bars[0]).toEqual({ day: "2026-12-16", values: [0, 0, 0, 0, 0, 0] });
    expect(bars[4]).toEqual({ day: "2026-12-20", values: [3, 0, 0, 0, 0, 0] });
    expect(bars[6]).toEqual({ day: "2026-12-22", values: [0, 0, 0, 0, 0, 2] });
  });

  it("has one for each month over a long time", () => {
    const { unit, bars } = usageBars(
      [row({ day: "2026-08-31" }), row({ day: "2026-08-01" }), row({})],
      "all",
      now,
      "model",
      "cost",
      [a],
    );
    expect(unit).toBe("month");
    expect(bars.map(({ day, values }) => [day, values[0]])).toEqual([
      ["2026-08-01", 2],
      ["2026-09-01", 0],
      ["2026-10-01", 0],
      ["2026-11-01", 0],
      ["2026-12-01", 1],
    ]);
  });
});
