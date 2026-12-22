import type { OctavoUsageHistory } from "@/shared/aldineAccount";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import type { UsageAmounts, UsageRow } from "@/shared/usage";

/** A row of Pine's own report, or one of Octavo's with a kind of its own. */
export type UsageEntry = Omit<UsageRow, "kind"> & { kind: string };

/** How many days back, counting today. */
export const USAGE_RANGES = ["7", "30", "90", "all"] as const;
export type UsageRange = (typeof USAGE_RANGES)[number];
export const USAGE_DIMENSIONS = ["model", "kind", "project"] as const;
export type UsageDimension = (typeof USAGE_DIMENSIONS)[number];
export const USAGE_METRICS = ["cost", "tokens"] as const;
export type UsageMetric = (typeof USAGE_METRICS)[number];

/** Beyond this a bar for each day is too thin, so a bar is a month. */
const MAX_DAILY_BARS = 92;
/** How many parts of a bar have a colour; the rest are one part. */
export const USAGE_SERIES = 5;

const zero = (): UsageAmounts => ({
  calls: 0,
  input: 0,
  output: 0,
  cacheRead: 0,
  cacheWrite: 0,
  cost: 0,
});

export const tokensOf = (amounts: UsageAmounts): number =>
  amounts.input + amounts.output + amounts.cacheRead + amounts.cacheWrite;

export const metricOf = (amounts: UsageAmounts, metric: UsageMetric): number =>
  metric === "cost" ? amounts.cost : tokensOf(amounts);

export function sumUsage(rows: readonly UsageAmounts[]): UsageAmounts {
  const total = zero();
  for (const row of rows) {
    total.calls += row.calls;
    total.input += row.input;
    total.output += row.output;
    total.cacheRead += row.cacheRead;
    total.cacheWrite += row.cacheWrite;
    total.cost += row.cost;
  }
  return total;
}

/** The share of what was sent to models that came from their caches, 0 to 1. */
export function cachedShare(amounts: UsageAmounts): number | undefined {
  const sent = amounts.input + amounts.cacheRead + amounts.cacheWrite;
  return sent > 0 ? amounts.cacheRead / sent : undefined;
}

const pad = (value: number) => String(value).padStart(2, "0");
/** A local date as YYYY-MM-DD, like the days of a report. */
export const localDay = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export function daysBefore(now: Date, days: number): string {
  const date = new Date(now);
  date.setDate(date.getDate() - days);
  return localDay(date);
}
/** Noon keeps the date through daylight saving changes. */
const dateOf = (day: string) => new Date(`${day}T12:00:00`);

export function rowsInRange(
  rows: readonly UsageEntry[],
  range: UsageRange,
  now: Date,
): UsageEntry[] {
  const from = rangeStart(range, now);
  if (from === undefined) return [...rows];
  return rows.filter(({ day }) => day >= from);
}

/** Octavo's days begin at midnight here, as they were asked for that way. */
export const octavoEntries = ({ records }: OctavoUsageHistory): UsageEntry[] =>
  records.map((record) => ({
    day: localDay(new Date(record.start)),
    kind: record.kind,
    providerId: OCTAVO_ACCOUNT_PROVIDER_ID,
    modelId: record.model ?? "",
    projectId: null,
    calls: record.requests,
    input: record.inputTokens - record.cachedInputTokens,
    output: record.outputTokens,
    cacheRead: record.cachedInputTokens,
    cacheWrite: 0,
    cost: record.cost ?? 0,
  }));

/** The first day of a range; none for all of it. */
export function rangeStart(range: UsageRange, now: Date): string | undefined {
  return range === "all" ? undefined : daysBefore(now, Number(range) - 1);
}

/** What a row belongs to in a dimension; the same key is the same thing. */
export function usageKey(row: UsageEntry, dimension: UsageDimension): string {
  if (dimension === "kind") return row.kind;
  if (dimension === "project") return row.projectId ?? "";
  // Octavo names no model for a search, so its kind stands for it.
  return JSON.stringify([row.providerId, row.modelId || `(${row.kind})`]);
}

export interface UsageGroup extends UsageAmounts {
  key: string;
  /** Any of its rows, which all name the same thing. */
  sample: UsageEntry;
}

/** What each thing used, the largest first. */
export function groupUsage(
  rows: readonly UsageEntry[],
  dimension: UsageDimension,
  metric: UsageMetric,
): UsageGroup[] {
  const byKey = new Map<string, UsageEntry[]>();
  for (const row of rows) {
    const key = usageKey(row, dimension);
    const found = byKey.get(key);
    if (found) found.push(row);
    else byKey.set(key, [row]);
  }
  return [...byKey]
    .map(([key, found]) => ({ key, sample: found[0], ...sumUsage(found) }))
    .sort(
      (a, b) =>
        metricOf(b, metric) - metricOf(a, metric) ||
        tokensOf(b) - tokensOf(a) ||
        a.key.localeCompare(b.key),
    );
}

/**
 * Gives the largest things a colour each. What keeps its place among them
 * keeps its colour, so another time range does not repaint the chart.
 */
export function assignSeries(
  previous: readonly (string | undefined)[],
  groups: readonly UsageGroup[],
  metric: UsageMetric,
): (string | undefined)[] {
  const top = groups
    .filter((group) => metricOf(group, metric) > 0)
    .slice(0, USAGE_SERIES)
    .map(({ key }) => key);
  const series = Array.from({ length: USAGE_SERIES }, (_item, index) => {
    const key = previous[index];
    return key !== undefined && top.includes(key) ? key : undefined;
  });
  for (const key of top)
    if (!series.includes(key)) series[series.indexOf(undefined)] = key;
  return series;
}

export interface UsageBar {
  /** The day, or the first day of the month. */
  day: string;
  /** One for each series, then the rest. */
  values: number[];
}

export interface UsageBars {
  unit: "day" | "month";
  bars: UsageBar[];
}

/** Bars from the start of the range to today, empty days included. */
export function usageBars(
  rows: readonly UsageEntry[],
  range: UsageRange,
  now: Date,
  dimension: UsageDimension,
  metric: UsageMetric,
  series: readonly (string | undefined)[],
): UsageBars {
  const last = localDay(now);
  const first =
    rangeStart(range, now) ??
    rows.reduce((earliest, { day }) => (day < earliest ? day : earliest), last);
  const span = (Number(dateOf(last)) - Number(dateOf(first))) / 86_400_000 + 1;
  const unit = span > MAX_DAILY_BARS ? "month" : "day";
  const barOf = (day: string) =>
    unit === "month" ? `${day.slice(0, 7)}-01` : day;

  const bars = new Map<string, UsageBar>();
  const end = barOf(last);
  const cursor = dateOf(barOf(first));
  for (let day = localDay(cursor); day <= end; day = localDay(cursor)) {
    bars.set(day, { day, values: Array<number>(USAGE_SERIES + 1).fill(0) });
    if (unit === "month") cursor.setMonth(cursor.getMonth() + 1);
    else cursor.setDate(cursor.getDate() + 1);
  }
  for (const row of rows) {
    const index = series.indexOf(usageKey(row, dimension));
    const bar = bars.get(barOf(row.day));
    if (bar)
      bar.values[index < 0 ? USAGE_SERIES : index] += metricOf(row, metric);
  }
  return { unit, bars: [...bars.values()] };
}
