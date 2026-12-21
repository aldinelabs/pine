import { useI18n } from "vue-i18n";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";

/** A provider's name, which only Octavo through an Aldine Account has in the app's language. */
export function useProviderName(): (id: string, name: string) => string {
  const { t } = useI18n();
  return (id, name) =>
    id === OCTAVO_ACCOUNT_PROVIDER_ID
      ? t("preferences.aldineAccount.provider")
      : name;
}
