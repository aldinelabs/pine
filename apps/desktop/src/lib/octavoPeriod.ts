const UNITS: Record<string, string> = {
  s: "second",
  m: "minute",
  h: "hour",
  d: "day",
  w: "week",
  mo: "month",
  y: "year",
};

/** The words Octavo also takes for a period. */
const WORDS: Record<string, string> = {
  hourly: "1h",
  daily: "1d",
  weekly: "7d",
  monthly: "30d",
};

function parsePeriod(
  period: string,
): { count: number; unit: string } | undefined {
  const match = /^(\d+)(mo|[smhdwy])$/.exec(WORDS[period] ?? period);
  return match ? { count: Number(match[1]), unit: match[2] } : undefined;
}

/** "30d" as "30 days" in `locale`; undefined for a form Pine does not know. */
export function formatOctavoPeriod(
  period: string,
  locale: string,
): string | undefined {
  const parsed = parsePeriod(period);
  if (!parsed) return undefined;
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: UNITS[parsed.unit],
    unitDisplay: "long",
  }).format(parsed.count);
}

const HOUR_MS = 3_600_000;
const UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60_000,
  h: HOUR_MS,
  d: 24 * HOUR_MS,
  w: 7 * 24 * HOUR_MS,
};

/**
 * 0–100 share of the current period that has passed at `now`; undefined when
 * the period's bounds are not known or `now` is outside them.
 *
 * Octavo resets a key's own "30d" limits on the 1st of each month, while a
 * model's "30d" is 30 days from its first use, hence `wholeKey`.
 */
export function octavoElapsedPercent(
  limit: {
    resetPeriod?: string;
    resetAt?: string;
    /** When the period began, for one whose length varies. */
    startAt?: string;
    wholeKey?: boolean;
  },
  now: number,
): number | undefined {
  const end = limit.resetAt ? Date.parse(limit.resetAt) : Number.NaN;
  if (limit.startAt) return elapsed(Date.parse(limit.startAt), end, now);
  const period = limit.resetPeriod ? parsePeriod(limit.resetPeriod) : undefined;
  if (!period || Number.isNaN(end)) return undefined;
  const { count, unit } = period;
  const isMonthly = limit.wholeKey === true && count === 30 && unit === "d";
  const months = isMonthly ? 1 : unit === "y" ? count * 12 : count;
  const start =
    unit === "mo" || unit === "y" || isMonthly
      ? monthsBefore(end, months)
      : end - count * UNIT_MS[unit];
  return elapsed(start, end, now);
}

function elapsed(start: number, end: number, now: number): number | undefined {
  // Past its end the figures are those of the period before.
  if (!(start < end) || now < start || now >= end) return undefined;
  return ((now - start) / (end - start)) * 100;
}

/**
 * `time` moved back by calendar months. Midnight on the 1st where Octavo runs
 * may be the last day of a month in UTC, so a time that can be such a midnight
 * is moved as the 1st it stands for.
 */
function monthsBefore(time: number, months: number): number {
  const date = new Date(time);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const first = [month, month + 1].find(
    (index) => Math.abs(Date.UTC(year, index, 1) - time) <= 14 * HOUR_MS,
  );
  if (first !== undefined) {
    const offset = time - Date.UTC(year, first, 1);
    return Date.UTC(year, first - months, 1) + offset;
  }
  const lastDay = new Date(Date.UTC(year, month - months + 1, 0)).getUTCDate();
  const moved = new Date(time);
  moved.setUTCMonth(month - months, Math.min(date.getUTCDate(), lastDay));
  return moved.getTime();
}
