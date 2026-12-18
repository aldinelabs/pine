const UNITS: Record<string, string> = {
  s: "second",
  m: "minute",
  h: "hour",
  d: "day",
  w: "week",
  mo: "month",
};

/** The words Octavo also takes for a period. */
const WORDS: Record<string, string> = {
  hourly: "1h",
  daily: "1d",
  weekly: "7d",
  monthly: "30d",
};

/** "30d" as "30 days" in `locale`; undefined for a form Pine does not know. */
export function formatOctavoPeriod(
  period: string,
  locale: string,
): string | undefined {
  const match = /^(\d+)(mo|[smhdw])$/.exec(WORDS[period] ?? period);
  if (!match) return undefined;
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: UNITS[match[2]],
    unitDisplay: "long",
  }).format(Number(match[1]));
}
