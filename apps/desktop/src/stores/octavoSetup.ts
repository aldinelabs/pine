import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref } from "vue";
import type { PineModelDescriptor, PineModelSelection } from "@/shared/models";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import { useAutoApprovalStore } from "@/stores/autoApproval";
import { useModelsStore } from "@/stores/models";
import { useSessionStore } from "@/stores/session";

/**
 * Octavo's choice of a model for each kind of work, offered after signing in,
 * or applied at once when signing in during the first-run setup. All of it
 * comes from Octavo's lists.
 * Picks of Octavo's defaults then follow them, except the chat model.
 */
export const useOctavoSetupStore = defineStore("octavoSetup", () => {
  const modelsStore = useModelsStore();
  const isOffered = ref(false);
  const isApplying = ref(false);
  /** How far the first-run setup is, which applies it without asking. */
  const adoption = ref<"applying" | "applied" | "failed">();
  let before: Awaited<ReturnType<typeof remember>> | undefined;

  const chatModels = computed(() => modelsStore.models.filter(isFromAccount));
  const setup = computed(() => {
    const chat = chatModels.value.find(
      (model) => !model.specialized && !model.isTest,
    );
    if (!chat) return undefined;
    const recommended = (task: string): PineModelDescriptor | undefined =>
      chatModels.value.find((model) => model.recommendedFor?.includes(task));
    return {
      chat,
      title: recommended("title"),
      approval: recommended("approval"),
      prompt: recommended("prompt"),
      translation: recommended("translation"),
      image: modelsStore.imageModels.find(isDefault),
      decisions: modelsStore.decisionsModels.find(isDefault),
    };
  });
  /** A sign-in can come before the models, which the question waits for. */
  const isOpen = computed(() => isOffered.value && setup.value !== undefined);

  function isFromAccount({ providerId }: { providerId: string }): boolean {
    return providerId === OCTAVO_ACCOUNT_PROVIDER_ID;
  }

  /** The first is Octavo's default; a test model never is. */
  function isDefault(model: { providerId: string; isTest?: boolean }): boolean {
    return isFromAccount(model) && !model.isTest;
  }

  async function offer(): Promise<void> {
    await modelsStore.loadWithOctavo();
    isOffered.value = true;
  }

  function dismiss(): void {
    if (!isApplying.value) isOffered.value = false;
  }

  /** Saves every pick, then the chat model, also for the open session. */
  async function pickAll(chosen: NonNullable<typeof setup.value>) {
    if (chosen.title) await modelsStore.selectUtilityModel(chosen.title);
    if (chosen.approval) await modelsStore.selectApprovalModel(chosen.approval);
    if (chosen.prompt)
      await modelsStore.selectPromptRewriteModel(chosen.prompt);
    if (chosen.translation)
      await modelsStore.selectLiveTranslationModel(chosen.translation);
    if (chosen.image) await modelsStore.selectImageModel(chosen.image);
    if (chosen.decisions) {
      const autoApproval = useAutoApprovalStore();
      await autoApproval.load();
      await autoApproval.save({
        strategy: autoApproval.settings.strategy,
        decisionsModel: chosen.decisions.id,
        decisionsProviderId: OCTAVO_ACCOUNT_PROVIDER_ID,
        followsOctavo: true,
      });
    }
    // A default model of the user's would win over the pick below.
    if (modelsStore.defaultSelection)
      await modelsStore.selectDefaultModel(chosen.chat);
    await modelsStore.select(
      chosen.chat,
      undefined,
      useSessionStore().activeSession?.id,
    );
  }

  async function apply(): Promise<void> {
    const chosen = setup.value;
    if (!chosen || isApplying.value) return;
    isApplying.value = true;
    try {
      await pickAll(chosen);
      isOffered.value = false;
    } finally {
      isApplying.value = false;
    }
  }

  /** Applies the setup without asking; `undo` brings back what was there. */
  async function adopt(): Promise<void> {
    const chosen = setup.value;
    if (!chosen || isApplying.value) return;
    isOffered.value = false;
    isApplying.value = true;
    adoption.value = "applying";
    try {
      before ??= await remember();
      await pickAll(chosen);
      adoption.value = "applied";
    } catch (error) {
      adoption.value = "failed";
      throw error;
    } finally {
      isApplying.value = false;
    }
  }

  async function remember() {
    const sessionId = useSessionStore().activeSession?.id;
    return {
      picks: await window.pine.getModelPicks(),
      selection: modelsStore.selection,
      sessionId,
      sessionSelection: sessionId
        ? modelsStore.selectionFor(sessionId)
        : undefined,
    };
  }

  /**
   * Back to the choices from before `adopt`. Someone who had no model yet
   * keeps the chat model, to have one to talk to.
   */
  async function undo(): Promise<void> {
    if (isApplying.value) return;
    isApplying.value = true;
    try {
      if (before) {
        const { picks, selection, sessionId, sessionSelection } = before;
        await window.pine.restoreModelPicks(picks);
        if (sessionId) await reselect(sessionSelection, sessionId);
        // Last, as a session's pick also counts for the next new one.
        await reselect(selection);
        await modelsStore.load();
        await useAutoApprovalStore().load();
      }
      before = undefined;
      adoption.value = undefined;
    } finally {
      isApplying.value = false;
    }
  }

  async function reselect(
    selection: PineModelSelection | undefined,
    sessionId?: string,
  ): Promise<void> {
    const model = modelsStore.models.find(
      ({ providerId, id }) =>
        providerId === selection?.providerId && id === selection.modelId,
    );
    if (model)
      await modelsStore.select(model, selection?.thinkingLevel, sessionId);
  }

  /** What was adopted stays, and can no longer be undone. */
  function settle(): void {
    if (isApplying.value) return;
    before = undefined;
    adoption.value = undefined;
  }

  return {
    setup,
    isOpen,
    isApplying,
    adoption,
    offer,
    dismiss,
    apply,
    adopt,
    undo,
    settle,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useOctavoSetupStore, import.meta.hot));
}
