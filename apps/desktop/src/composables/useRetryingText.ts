import { useI18n } from "vue-i18n";
import { isNetworkError } from "@/lib/networkErrors";
import type { PineSessionError } from "@/shared/sessions";

/** What to say of a failed request that Pine is trying again. */
export function useRetryingText(): (error: PineSessionError) => string {
  const { t } = useI18n();
  return (error) => {
    const { attempt, maxAttempts } = error.retrying ?? {};
    const kind = isNetworkError(error.message) ? "networkError" : "busyError";
    return attempt !== undefined && maxAttempts !== undefined
      ? t(`project.transcript.${kind}.retryingCount`, {
          attempt,
          max: maxAttempts,
        })
      : t(`project.transcript.${kind}.retrying`);
  };
}
