import { useI18n } from "vue-i18n";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";

/** The window ids Octavo uses, as the periods Pine formats. */
const PERIODS: Record<string, string> = { month: "1mo", week: "7d" };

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
    if (id === "month" || id === "week" || id === "search")
      return t(`preferences.aldineAccount.${id}`);
    return t("preferences.octavo.window", { period: formatWindow(id) });
  }

  /** How long the allowance lasts, for the line at even use. */
  const allowancePeriod = (id: string): string => PERIODS[id] ?? id;

  return { formatPercent, allowanceName, allowancePeriod };
}
