import { useI18n } from "vue-i18n";
import { formatOctavoPeriod } from "@/lib/octavoPeriod";

/** How an Octavo limit's next reset and its period read in the app language. */
export function useOctavoResetFormat() {
  const { locale, t } = useI18n();

  function formatResetTime(resetAt: string | undefined): string | undefined {
    return resetAt
      ? new Intl.DateTimeFormat(locale.value, {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(resetAt))
      : undefined;
  }

  /**
   * The next reset, short enough to share a line: the time within the next 24
   * hours, else the day, with its year once that could be taken for another.
   */
  function formatResetShort(resetAt: string | undefined): string | undefined {
    if (!resetAt) return undefined;
    const date = new Date(resetAt);
    const hoursLeft = (date.getTime() - Date.now()) / 3_600_000;
    const format: Intl.DateTimeFormatOptions =
      hoursLeft < 24 && hoursLeft > -24
        ? { timeStyle: "short" }
        : {
            month: "short",
            day: "numeric",
            ...(hoursLeft > 300 * 24 || hoursLeft < 0
              ? { year: "numeric" }
              : {}),
          };
    return t("preferences.octavo.resetsOn", {
      date: new Intl.DateTimeFormat(locale.value, format).format(date),
    });
  }

  /** The whole reset time and how often it comes, for a tooltip. */
  function formatResetFull(limit: {
    resetAt?: string;
    resetPeriod?: string;
  }): string | undefined {
    const time = formatResetTime(limit.resetAt);
    return (
      [
        time && t("preferences.octavo.resetsOn", { date: time }),
        formatPeriod(limit.resetPeriod),
      ]
        .filter(Boolean)
        .join(" · ") || undefined
    );
  }

  function formatPeriod(resetPeriod: string | undefined): string | undefined {
    const period = resetPeriod
      ? formatOctavoPeriod(resetPeriod, locale.value)
      : undefined;
    return period ? t("preferences.octavo.every", { period }) : undefined;
  }

  /** How long a window of that period lasts, as Octavo writes it if unknown. */
  function formatWindow(resetPeriod: string): string {
    return formatOctavoPeriod(resetPeriod, locale.value) ?? resetPeriod;
  }

  return {
    formatResetTime,
    formatResetShort,
    formatResetFull,
    formatPeriod,
    formatWindow,
  };
}
