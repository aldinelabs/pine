import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import {
  preferenceStorage,
  subscribePreference,
} from "@/lib/preferenceStorage";
import { DEVICE_ORIGIN } from "@/shared/deviceLinks";
import { ONBOARDING_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import { useModelsStore } from "@/stores/models";
import { useOctavoSetupStore } from "@/stores/octavoSetup";

export const ONBOARDING_STEPS = [
  "model",
  "octavo",
  "you",
  "work",
  "start",
] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

function wasSeenBefore(): boolean {
  // Another computer in a window of its own was set up at that computer.
  if (window.location.origin === DEVICE_ORIGIN) return true;
  try {
    return preferenceStorage.getItem(ONBOARDING_PREFERENCE_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * The first-run setup: connecting a model, how Pine talks and works with the
 * person, when it asks first, and the first conversation. It opens by itself
 * once; whoever has a provider by then only confirms what is set up, without
 * the last two steps, which are about the first conversation. Closing it in one
 * window closes it in every other, and Guides opens it again.
 */
export const useOnboardingStore = defineStore("onboarding", () => {
  const modelsStore = useModelsStore();
  const octavoSetup = useOctavoSetupStore();
  const wasSeen = ref(wasSeenBefore());
  const isOpen = ref(false);
  const step = ref<OnboardingStep>("model");
  /** Asked for only to connect a model, without the steps after it. */
  const isModelOnly = ref(false);
  /** It shows someone with a provider what they have, to confirm it. */
  const isConfirming = ref(false);
  /** Its page covers the window, whose own shortcuts then rest. */
  const isCovering = ref(false);
  /** Closed, its page is still leaving the window. */
  const isLeaving = ref(false);
  /** Until its page fades, the window has Pine's own colour, not a project's. */
  const isNeutral = ref(false);
  /** It opened by itself rather than on request. */
  const isAutomatic = ref(false);

  /** The catalog always lists providers, so an empty one is not loaded yet. */
  const isCatalogKnown = computed(() => modelsStore.providers.length > 0);
  /** Whether it opens by itself is known only with the catalog. */
  const isUndecided = computed(() => !wasSeen.value && !isCatalogKnown.value);
  /** From startup until its page is gone, when it opens by itself. */
  const isFirstRun = computed(
    () =>
      (!wasSeen.value && (isCatalogKnown.value || modelsStore.isLoading)) ||
      (isAutomatic.value && isLeaving.value),
  );
  const steps = computed<readonly OnboardingStep[]>(() =>
    ONBOARDING_STEPS.filter(
      (name) =>
        (!isConfirming.value || (name !== "work" && name !== "start")) &&
        // Only after signing in here, which applies Octavo's setup.
        (name !== "octavo" || octavoSetup.adoption !== undefined),
    ),
  );
  const hasModel = computed(() => modelsStore.availableModels.length > 0);
  const needsModel = computed(() => isCatalogKnown.value && !hasModel.value);

  function markSeen(): void {
    if (wasSeen.value) return;
    wasSeen.value = true;
    try {
      preferenceStorage.setItem(ONBOARDING_PREFERENCE_KEY, "seen");
    } catch {
      // Holds for this window.
    }
  }

  function show(
    options: {
      modelOnly?: boolean;
      automatic?: boolean;
      confirming?: boolean;
    } = {},
  ): void {
    octavoSetup.settle();
    step.value = "model";
    isModelOnly.value = options.modelOnly === true;
    isAutomatic.value = options.automatic === true;
    isConfirming.value = options.confirming === true;
    isOpen.value = true;
  }

  function open(): void {
    show();
  }

  function connectModel(): void {
    show({ modelOnly: true });
  }

  function close(): void {
    isOpen.value = false;
    markSeen();
  }

  subscribePreference(ONBOARDING_PREFERENCE_KEY, (value) => {
    wasSeen.value = value !== null;
    if (wasSeen.value && isAutomatic.value) isOpen.value = false;
  });

  watch(
    isCatalogKnown,
    (known) => {
      if (!known || wasSeen.value || isOpen.value) return;
      show({
        automatic: true,
        confirming: modelsStore.configuredProviders.length > 0,
      });
    },
    { immediate: true },
  );

  return {
    isOpen,
    step,
    steps,
    isModelOnly,
    isConfirming,
    isAutomatic,
    isCovering,
    isLeaving,
    isNeutral,
    isUndecided,
    isFirstRun,
    hasModel,
    needsModel,
    open,
    connectModel,
    close,
  };
});

if (import.meta.hot)
  import.meta.hot.accept(acceptHMRUpdate(useOnboardingStore, import.meta.hot));
