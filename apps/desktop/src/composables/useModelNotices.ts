import { useI18n } from "vue-i18n";

/** What a person should know before picking a model, one sentence each. */
export function useModelNotices(): (
  model: { retainsData?: boolean } | undefined,
) => string[] {
  const { t } = useI18n();
  return (model) =>
    model?.retainsData ? [t("models.picker.retainsData")] : [];
}
