import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { signInPages } from "@/components/octavo/signInPages";
import type { AldineAccountProblem } from "@/shared/aldineAccount";
import { useAldineAccountStore } from "@/stores/aldineAccount";

/** Signing in from outside Settings, where a problem shows as a toast. */
export function useAldineSignIn(): () => Promise<void> {
  const { t } = useI18n();
  const store = useAldineAccountStore();
  return async () => {
    let problem: AldineAccountProblem | undefined;
    try {
      problem = await store.signIn({ pages: signInPages(t) });
    } catch (error) {
      problem = "failed";
      console.error("[Pine] aldine-account", error);
    }
    if (problem && problem !== "cancelled")
      toast.error(t(`preferences.aldineAccount.problem.${problem}`), {
        id: "aldine-account-sign-in",
      });
  };
}
