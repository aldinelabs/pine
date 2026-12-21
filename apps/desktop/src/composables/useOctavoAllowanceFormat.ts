import { useI18n } from "vue-i18n";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";

/**
 * The window ids Octavo uses, as periods to count back from a reset. Its week
 * is a quarter of the billing month, so 7 to 7.75 days; the longest one keeps
 * the line at even use from missing on the first day.
 */
const PERIODS: Record<string, string> = { month: "1mo", week: "186h" };

/** How a plan's allowances read in the app language: shares, not amounts. */
export function useOctavoAllowanceFormat() {
  const { locale, t } = useI18n();
  const { formatWindow } = useOctavoResetFormat();

  function formatPercent(usedPercent: number): string {
    return new Intl.NumberFormat(locale.value, {
      style: "percent",
      maximumFractionDigits: 0,
    }).format(usedPercent / 100);
  }

  function allowanceName(id: string): string {
    if (id === "month" || id === "week")
      return t(`preferences.aldineAccount.${id}`);
    return t("preferences.octavo.window", { period: formatWindow(id) });
  }

  /** How long the allowance lasts, for the line at even use. */
  const allowancePeriod = (id: string): string => PERIODS[id] ?? id;

  /** A week is marked in seven, which is close: Octavo's can last a bit longer. */
  const allowanceParts = (id: string): number | undefined =>
    id === "week" ? 7 : undefined;

  return { formatPercent, allowanceName, allowancePeriod, allowanceParts };
}
