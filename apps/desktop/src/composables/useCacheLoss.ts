import { computed, ref, shallowRef, watch } from "vue";
import { LONG_CONTEXT_TOKENS } from "@/shared/longContext";
import type { PineModelDescriptor, PineModelSelection } from "@/shared/models";
import { isOctavoProvider } from "@/shared/octavo";
import type { PineContextUsage } from "@/shared/sessions";
import { useCacheLossConfirmationStore } from "@/stores/cacheLossConfirmation";
import { pineModelKey, useModelsStore } from "@/stores/models";

const keyOf = (selection: PineModelSelection | undefined) =>
  selection &&
  pineModelKey({ id: selection.modelId, providerId: selection.providerId });

export interface CacheLoss {
  /** The model's name. */
  model: string;
  /** Octavo's models draw on an allowance, others cost money. */
  kind: "allowance" | "cost";
}

/**
 * Whether the next message loses a long conversation's prompt cache, because
 * its model is another than the one that has read the context so far. Nothing
 * is said about it after "Don't show again".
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
  const confirmation = useCacheLossConfirmationStore();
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

  /** What the next message loses by using `model`, if anything. */
  function lossOf(model: PineModelDescriptor): CacheLoss | undefined {
    if (confirmation.isOff) return undefined;
    const tokens = contextUsage()?.tokens;
    if (!sessionId() || tokens == null || tokens < LONG_CONTEXT_TOKENS)
      return undefined;
    if (!reader.value || pineModelKey(model) === keyOf(reader.value))
      return undefined;
    return {
      model: model.name,
      kind: isOctavoProvider(model.providerId) ? "allowance" : "cost",
    };
  }

  /** The loss the present selection brings, until noted. */
  const loss = computed(() => {
    const model = modelsStore.selectedModelFor(sessionId());
    return model && pineModelKey(model) !== noted.value
      ? lossOf(model)
      : undefined;
  });

  /** The user knows what `model`, or the present one, brings. */
  function note(model = modelsStore.selectedModelFor(sessionId())): void {
    noted.value = model && pineModelKey(model);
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

  return { loss, lossOf, note, switchBack };
}

export type CacheLossControl = ReturnType<typeof useCacheLoss>;
