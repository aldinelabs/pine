/**
 * DeepSeek charges twice as much in its peak hours: 9:00-12:00 and
 * 14:00-18:00 in Beijing, Monday to Friday, except China's public holidays
 * (https://api-docs.deepseek.com/quick_start/pricing).
 */
const DAY_MS = 86_400_000;
/** Beijing has no daylight saving time. */
const BEIJING_OFFSET_MS = 8 * 3_600_000;

const lunarDate = new Intl.DateTimeFormat("en-u-ca-chinese", {
  timeZone: "UTC",
  month: "numeric",
  day: "numeric",
});

/** Whether this is a DeepSeek model, going by its id or display name. */
export function isDeepSeekModel(...names: (string | undefined)[]): boolean {
  return names.some((name) => name?.toLowerCase().includes("deepseek"));
}

/** Month and day in the Chinese calendar, such as "1/1"; a leap month differs. */
function lunarDay(day: Date): string {
  const parts = lunarDate.formatToParts(day);
  const part = (type: string) =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("month")}/${part("day")}`;
}

/** The day in April of the Qingming solar term, for the years 2000 to 2099. */
function qingmingDay(year: number): number {
  const inCentury = year - 2000;
  return Math.floor(inCentury * 0.2422 + 4.81) - Math.floor(inCentury / 4);
}

/**
 * The public holidays set by law. The days off that the yearly notice adds by
 * moving weekends around cannot be worked out, and are not included.
 */
function isChinesePublicHoliday(day: Date): boolean {
  const date = `${day.getUTCMonth() + 1}/${day.getUTCDate()}`;
  return (
    ["1/1", "5/1", "5/2", "10/1", "10/2", "10/3"].includes(date) ||
    date === `4/${qingmingDay(day.getUTCFullYear())}` ||
    ["1/1", "1/2", "1/3", "5/5", "8/15"].includes(lunarDay(day)) ||
    // New Year's Eve: the last lunar month has 29 or 30 days.
    lunarDay(new Date(day.getTime() + DAY_MS)) === "1/1"
  );
}

export function isDeepSeekPeakTime(now: Date): boolean {
  // Its UTC fields read as Beijing's clock.
  const beijing = new Date(now.getTime() + BEIJING_OFFSET_MS);
  const hour = beijing.getUTCHours();
  const weekday = beijing.getUTCDay();
  return (
    ((hour >= 9 && hour < 12) || (hour >= 14 && hour < 18)) &&
    weekday >= 1 &&
    weekday <= 5 &&
    !isChinesePublicHoliday(beijing)
  );
}
