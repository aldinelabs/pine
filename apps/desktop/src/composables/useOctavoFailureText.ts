import { useI18n } from "vue-i18n";
import { useOctavoResetFormat } from "@/composables/useOctavoResetFormat";
import {
  BUILT_IN_OCTAVO_CONTENT,
  completeOctavoContent,
} from "@/shared/octavoContent";
import { parseOctavoFailure } from "@/shared/octavoErrors";
import { useOctavoContentStore } from "@/stores/octavoContent";

/** An Octavo error in the app's language, its reset in local time; others as written. */
export function useOctavoFailureText(): (message: string) => string {
  const { t, locale } = useI18n();
  const { formatResetFull } = useOctavoResetFormat();
  // Read only for a failure that names a plan: every tool call has one of
  // these, and few of them fail that way.
  const planName = (id: string): string =>
    completeOctavoContent(
      useOctavoContentStore().served[locale.value],
      BUILT_IN_OCTAVO_CONTENT,
    ).plans.find((plan) => plan.id === id)?.name ?? id;
  return (message) => {
    const failure = parseOctavoFailure(message);
    if (!failure) return message;
    const { plan } = failure;
    return [
      t(`preferences.aldineAccount.requestProblem.${failure.problem}`, {
        plan: plan ? planName(plan) : "",
      }),
      formatResetFull({ resetAt: failure.resetsAt }),
      failure.detail,
    ]
      .filter(Boolean)
      .join(" ");
  };
}
