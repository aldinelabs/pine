import { useOctavoContent } from "@/composables/useOctavoContent";

/** What a person should know before picking a model, one sentence each. */
export function useModelNotices(): (
  model: { notices?: readonly string[] } | undefined,
) => string[] {
  const { content } = useOctavoContent();
  return (model) => {
    const { modelNotices } = content.value;
    return (model?.notices ?? []).flatMap((name) =>
      Object.hasOwn(modelNotices, name) ? [modelNotices[name]] : [],
    );
  };
}
