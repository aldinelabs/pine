import { octavoElapsedPercent } from "@/lib/octavoPeriod";
import type {
  OctavoAllowanceWindow,
  OctavoPlanUsage,
} from "@/shared/aldineAccount";

/** From here on little is left, unless the reset comes first. */
const LOW_PERCENT = 90;
/** Before this much is used, one busy day says little about the week. */
const FAST_FROM_PERCENT = 50;
/** Used up this many times faster than time passes. */
const FAST_FACTOR = 1.5;

export interface OctavoPaceWarning {
  /** `used-up`: nothing goes on until the reset, or a purchase. */
  level: "fast" | "low" | "used-up";
  window: OctavoAllowanceWindow;
}

/**
 * Whether an allowance is about to run out, or runs out well before its reset.
 * Credits pay from then on, so nobody who has some is warned.
 */
export function octavoPaceWarning(
  usage: OctavoPlanUsage,
  now: number,
): OctavoPaceWarning | undefined {
  if (usage.closed || (usage.credits ?? 0) > 0) return undefined;
  const window = usage.windows.reduce((fullest, other) =>
    other.usedPercent > fullest.usedPercent ? other : fullest,
  );
  const { usedPercent, resetsAt, startsAt } = window;
  // The figures are those of a week that is over.
  if (resetsAt && Date.parse(resetsAt) <= now) return undefined;
  if (usedPercent >= 100) return { level: "used-up", window };
  const elapsed =
    resetsAt && startsAt
      ? octavoElapsedPercent({ resetAt: resetsAt, startAt: startsAt }, now)
      : undefined;
  if (usedPercent >= LOW_PERCENT)
    return elapsed === undefined || usedPercent > elapsed
      ? { level: "low", window }
      : undefined;
  return elapsed !== undefined &&
    usedPercent >= FAST_FROM_PERCENT &&
    usedPercent >= elapsed * FAST_FACTOR
    ? { level: "fast", window }
    : undefined;
}
