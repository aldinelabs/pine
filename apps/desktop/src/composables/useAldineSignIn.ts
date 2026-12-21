import { useI18n } from "vue-i18n";
import type { AldineAccountProblem } from "@/shared/aldineAccount";
import { useAldineAccountStore } from "@/stores/aldineAccount";

/** Signing in to Aldine Account in the browser, with its last page translated. */
export function useAldineSignIn(): () => Promise<
  AldineAccountProblem | undefined
> {
  const { t } = useI18n();
  const store = useAldineAccountStore();
  const page = (done: "Done" | "Failed") => ({
    title: t(`preferences.aldineAccount.page${done}`),
    description: t(`preferences.aldineAccount.page${done}Description`),
  });
  return () =>
    store.signIn({ pages: { success: page("Done"), failure: page("Failed") } });
}
