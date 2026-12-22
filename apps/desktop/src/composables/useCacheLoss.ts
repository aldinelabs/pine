import { computed, ref, shallowRef, watch } from "vue";
import { LONG_CONTEXT_TOKENS } from "@/shared/longContext";
import type { PineModelSelection } from "@/shared/models";
import { isOctavoProvider } from "@/shared/octavo";
import type { PineContextUsage } from "@/shared/sessions";
import { useModelsStore } from "@/stores/models";

const keyOf = (selection: PineModelSelection | undefined) =>
  selection && JSON.stringify([selection.providerId, selection.modelId]);

/**
 * Whether the next message loses a long conversation's prompt cache, because
 * its model is another than the one that has read the context so far.
 */
export function useCacheLoss({
  sessionId,
  contextUsage,
  isRunning,
}: {
  sessionId: () => string | undefined;
  contextUsage: () => PineContextUsage | null;
  isRunning: () => boolean;
}) {
  const modelsStore = useModelsStore();
  const current = computed(() => modelsStore.selectionFor(sessionId()));

  /** The model that has read the context, whose cache there is. */
  const reader = shallowRef<PineModelSelection>();
  /** The model selected when the last message ended, which writes the next. */
  let writer: PineModelSelection | undefined;
  /** The switch the user has taken note of. */
  const noted = ref<string>();

  function readByCurrent(): void {
    reader.value = writer = current.value;
  }
  watch(sessionId, readByCurrent, { immediate: true, flush: "sync" });
  watch(
    current,
    (selection) => {
      // A session's own selection arrives after it opens.
      if (!reader.value) readByCurrent();
      else if (keyOf(selection) === keyOf(reader.value))
        noted.value = undefined;
    },
    { flush: "sync" },
  );
  watch(isRunning, (running) => {
    if (running) readByCurrent();
  });
  // Pine reports the usage as each message ends. A switch during a reply
  // takes effect with the one after it.
  watch(contextUsage, () => {
    reader.value = writer ?? current.value;
    writer = current.value;
  });

  const loss = computed(() => {
    const tokens = contextUsage()?.tokens;
    if (!sessionId() || tokens == null || tokens < LONG_CONTEXT_TOKENS)
      return undefined;
    const key = keyOf(current.value);
    if (!key || !reader.value || key === keyOf(reader.value)) return undefined;
    if (key === noted.value) return undefined;
    const model = modelsStore.selectedModelFor(sessionId());
    return (
      model && {
        model: model.name,
        /** Octavo's models draw on an allowance, others cost money. */
        usesAllowance: isOctavoProvider(model.providerId),
      }
    );
  });

  function dismiss(): void {
    noted.value = keyOf(current.value);
  }

  function switchBack(): void {
    const previous = reader.value;
    const model = modelsStore.models.find(
      ({ id, providerId }) =>
        id === previous?.modelId && providerId === previous.providerId,
    );
    if (model)
      void modelsStore.select(model, previous?.thinkingLevel, sessionId());
  }

  return { loss, dismiss, switchBack };
}
