import { octavoElapsedPercent } from "@/lib/octavoPeriod";
import type { OctavoAllowance, OctavoPlanUsage } from "@/shared/aldineAccount";
import type { OctavoUsageHints } from "@/shared/octavoContent";

export interface OctavoPaceWarning {
  /** `used-up`: nothing goes on until the reset, or a purchase. */
  level: "fast" | "low" | "used-up";
  window: OctavoAllowance;
}

/**
 * Whether an allowance is about to run out, or runs out well before its reset.
 * Credits pay from then on, so nobody who has some is warned. Octavo sets the
 * `limits`: before a good part is used, one busy day says little about the week.
 */
export function octavoPaceWarning(
  usage: OctavoPlanUsage,
  now: number,
  limits: OctavoUsageHints,
): OctavoPaceWarning | undefined {
  if (usage.closed || (usage.credits ?? 0) > 0) return undefined;
  return allowancePaceWarning(
    usage.windows.reduce((fullest, other) =>
      other.usedPercent > fullest.usedPercent ? other : fullest,
    ),
    now,
    limits,
  );
}

/** The same for one allowance that nothing else pays for. */
export function allowancePaceWarning(
  window: OctavoAllowance,
  now: number,
  limits: OctavoUsageHints,
): OctavoPaceWarning | undefined {
  const { usedPercent, resetsAt, startsAt } = window;
  // The figures are those of a week that is over.
  if (resetsAt && Date.parse(resetsAt) <= now) return undefined;
  if (usedPercent >= 100) return { level: "used-up", window };
  const elapsed =
    resetsAt && startsAt
      ? octavoElapsedPercent({ resetAt: resetsAt, startAt: startsAt }, now)
      : undefined;
  if (usedPercent >= limits.lowPercent)
    return elapsed === undefined || usedPercent > elapsed
      ? { level: "low", window }
      : undefined;
  return elapsed !== undefined &&
    usedPercent >= limits.fastFromPercent &&
    usedPercent >= elapsed * limits.fastFactor
    ? { level: "fast", window }
    : undefined;
}
