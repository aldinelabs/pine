import { useI18n } from "vue-i18n";

/** What a person should know before picking a model, one sentence each. */
export function useModelNotices(): (
  model: { usageMultiplier?: number; retainsData?: boolean } | undefined,
) => string[] {
  const { t, n } = useI18n();
  return (model) => [
    ...(model?.usageMultiplier
      ? [
          t("models.picker.usageMultiplier", {
            count: n(model.usageMultiplier),
          }),
        ]
      : []),
    ...(model?.retainsData ? [t("models.picker.retainsData")] : []),
  ];
}
