import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref } from "vue";
import type { PineModelDescriptor } from "@/shared/models";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import { useAutoApprovalStore } from "@/stores/autoApproval";
import { useModelsStore } from "@/stores/models";
import { useSessionStore } from "@/stores/session";

/**
 * Octavo's choice of a model for each kind of work, offered after signing in.
 * All of it comes from Octavo's lists, and nothing changes until it is applied.
 * Picks of Octavo's defaults then follow them, except the chat model.
 */
export const useOctavoSetupStore = defineStore("octavoSetup", () => {
  const modelsStore = useModelsStore();
  const isOffered = ref(false);
  const isApplying = ref(false);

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

  async function apply(): Promise<void> {
    const chosen = setup.value;
    if (!chosen || isApplying.value) return;
    isApplying.value = true;
    try {
      if (chosen.title) await modelsStore.selectUtilityModel(chosen.title);
      if (chosen.approval)
        await modelsStore.selectApprovalModel(chosen.approval);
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
      isOffered.value = false;
    } finally {
      isApplying.value = false;
    }
  }

  return { setup, isOpen, isApplying, offer, dismiss, apply };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useOctavoSetupStore, import.meta.hot));
}
