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

  function formatPeriod(resetPeriod: string | undefined): string | undefined {
    const period = resetPeriod
      ? formatOctavoPeriod(resetPeriod, locale.value)
      : undefined;
    return period ? t("preferences.octavo.every", { period }) : undefined;
  }

  return { formatResetTime, formatPeriod };
}
