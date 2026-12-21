import type { OctavoCharge, OctavoPrices } from "@/shared/aldineAccount";

/** Paddle counts in the smallest unit, of which a yen has none. */
export function formatOctavoCharge(
  { amount, currency }: OctavoCharge,
  locale: string,
  options?: Intl.NumberFormatOptions,
): string {
  const format = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    ...options,
  });
  const digits = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(Number(amount) / 10 ** digits);
}

/**
 * The price set for the wanted currency, else the one in US dollars. It is
 * never converted, as no checkout would charge the result.
 */
export function octavoPriceIn(
  prices: OctavoPrices,
  wanted: string,
): OctavoCharge {
  const amount = prices[wanted];
  return amount === undefined
    ? { amount: prices.USD, currency: "USD" }
    : { amount, currency: wanted };
}

/** A listed price, where "$5" reads better than "$5.00". */
export function formatOctavoPrice(
  prices: OctavoPrices,
  wanted: string,
  locale: string,
): string {
  const price = octavoPriceIn(prices, wanted);
  const isWhole = Number(price.amount) % 100 === 0;
  return formatOctavoCharge(
    price,
    locale,
    isWhole ? { minimumFractionDigits: 0 } : {},
  );
}
