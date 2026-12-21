import type { ComposerTranslation } from "vue-i18n";
import type { SignInAldineAccountRequest } from "@/shared/aldineAccount";

/** What the browser shows once signing in to Aldine Account has ended. */
export function signInPages(
  t: ComposerTranslation,
): SignInAldineAccountRequest["pages"] {
  const page = (done: "Done" | "Failed") => ({
    title: t(`preferences.aldineAccount.page${done}`),
    description: t(`preferences.aldineAccount.page${done}Description`),
  });
  return { success: page("Done"), failure: page("Failed") };
}
