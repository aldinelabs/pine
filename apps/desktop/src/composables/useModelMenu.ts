import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { PineModelDescriptor } from "@/shared/models";
import { isOctavoProvider, OCTAVO_PROVIDER_NAME } from "@/shared/octavo";
import { pineModelKey, useModelsStore } from "@/stores/models";

/**
 * The composer's short list of models. The model in use is always listed, on
 * its own when the short list lacks it. Octavo's models come first, with one
 * border around them.
 */
export function useModelMenu(sessionId: () => string | undefined) {
  const { t } = useI18n();
  const modelsStore = useModelsStore();
  const isOctavo = (model: PineModelDescriptor) =>
    isOctavoProvider(model.providerId);

  const groups = computed(() => {
    const featured = modelsStore.featuredModels;
    const current = modelsStore.selectedModelFor(sessionId());
    const isCurrentListed =
      !current ||
      featured.some((model) => pineModelKey(model) === pineModelKey(current));
    const heading =
      modelsStore.favoriteModels.length > 0
        ? t("models.favorites")
        : featured.some(isOctavo)
          ? OCTAVO_PROVIDER_NAME
          : t("models.recent");
    const listed = [
      {
        id: "octavo",
        isOctavo: true,
        models: featured.filter(isOctavo),
      },
      {
        id: "others",
        isOctavo: false,
        models: featured.filter((model) => !isOctavo(model)),
      },
    ].filter((group) => group.models.length > 0);
    return [
      ...(isCurrentListed
        ? []
        : [
            {
              id: "current",
              heading: t("models.current"),
              isOctavo: isOctavo(current),
              models: [current],
            },
          ]),
      ...listed.map((group, index) => ({
        ...group,
        heading: index === 0 ? heading : undefined,
      })),
    ];
  });

  return { groups };
}
