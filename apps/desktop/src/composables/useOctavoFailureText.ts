import { useI18n } from "vue-i18n";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import { parseOctavoFailure } from "@/shared/octavoErrors";

/** An Octavo error in the app's language, its reset in local time; others as written. */
export function useOctavoFailureText(): (message: string) => string {
  const { t } = useI18n();
  const { formatResetFull } = useOctavoResetFormat();
  return (message) => {
    const failure = parseOctavoFailure(message);
    if (!failure) return message;
    return [
      t(`preferences.aldineAccount.requestProblem.${failure.problem}`),
      formatResetFull({ resetAt: failure.resetsAt }),
      failure.detail,
    ]
      .filter(Boolean)
      .join(" ");
  };
}
