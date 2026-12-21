import type { OctavoCharge } from "@/shared/aldineAccount";

/** Paddle counts in the smallest unit, of which a yen has none. */
export function formatOctavoCharge(
  { amount, currency }: OctavoCharge,
  locale: string,
): string {
  const format = new Intl.NumberFormat(locale, { style: "currency", currency });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(Number(amount) / 10 ** digits);
}
