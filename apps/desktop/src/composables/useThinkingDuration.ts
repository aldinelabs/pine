import { computed } from "vue";
import { useI18n } from "vue-i18n";

/** One decimal is shown below this; whole seconds from here on. */
export const FRACTIONAL_SECONDS_UNTIL_MS = 10_000;
/** How often a running thinking timer ticks while it shows a decimal. */
export const ELAPSED_TICK_MS = 250;

/**
 * Delay until a running thinking timer's label can next change: a quarter
 * second while a decimal is shown, then the next half-second boundary, where
 * the rounded whole second flips. Ticking faster only re-renders it.
 */
export function nextElapsedTickDelay(elapsedMs: number): number {
  if (elapsedMs < FRACTIONAL_SECONDS_UNTIL_MS) return ELAPSED_TICK_MS;
  return 1_000 - ((elapsedMs - 500) % 1_000) + 1;
}

/** How a thinking run's duration reads, as its markers show it. */
export function useThinkingDuration(): {
  formatDuration: (durationMs?: number) => string | undefined;
} {
  const { locale, t } = useI18n();
  const secondsFormat = computed(
    () =>
      new Intl.NumberFormat(locale.value, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
  );
  const integerFormat = computed(() => new Intl.NumberFormat(locale.value));

  function formatDuration(durationMs?: number): string | undefined {
    if (durationMs === undefined) return undefined;
    if (durationMs < 1_000) {
      return t("project.transcript.thinkingDuration.lessThanSecond");
    }
    const totalSeconds = Math.max(1, Math.round(durationMs / 1_000));
    if (totalSeconds < 60) {
      return t("project.transcript.thinkingDuration.seconds", {
        value:
          durationMs < FRACTIONAL_SECONDS_UNTIL_MS
            ? secondsFormat.value.format(durationMs / 1_000)
            : integerFormat.value.format(totalSeconds),
      });
    }
    return t("project.transcript.thinkingDuration.minutes", {
      minutes: integerFormat.value.format(Math.floor(totalSeconds / 60)),
      seconds: integerFormat.value.format(totalSeconds % 60),
    });
  }

  return { formatDuration };
}
