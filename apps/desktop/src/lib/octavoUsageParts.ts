import type { OctavoUsageShare } from "@/shared/aldineAccount";

export interface OctavoUsagePart {
  kind: OctavoUsageShare["kind"];
  /** Percent of the whole allowance, to one decimal. */
  percent: number;
}

/**
 * Turns shares of what was used into shares of the allowance. They add up to
 * the used percentage as it is shown, a whole number from 1% on: what rounding
 * down leaves over goes to the parts that lost the most.
 */
export function octavoUsageParts(
  breakdown: OctavoUsageShare[],
  usedPercent: number,
): OctavoUsagePart[] {
  const shown = Math.round(usedPercent) || usedPercent;
  const tenths = Math.round(shown * 10);
  const sum = breakdown.reduce((total, { share }) => total + share, 0);
  const parts = breakdown.map(({ kind, share }) => {
    const exact = sum > 0 ? (share / sum) * tenths : 0;
    return { kind, tenths: Math.floor(exact), rest: exact % 1 };
  });
  const left = tenths - parts.reduce((total, part) => total + part.tenths, 0);
  if (sum > 0)
    for (const part of [...parts]
      .sort((a, b) => b.rest - a.rest)
      .slice(0, left))
      part.tenths += 1;
  return parts.map((part) => ({
    kind: part.kind,
    percent: part.tenths / 10,
  }));
}
