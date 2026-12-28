<script setup lang="ts">
import { useDocumentVisibility, useEventListener } from "@vueuse/core";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  useId,
  useTemplateRef,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import aldineOnDark from "@/assets/aldine/aldine-horizontal-on-dark.svg";
import aldineOnLight from "@/assets/aldine/aldine-horizontal-on-light.svg";
import PineCharacter from "@/components/pine/PineCharacter.vue";
import { PINE_LOGO_VIEW_BOX } from "@/components/pine/pineLogoPath";
import ProjectSessionBackground from "@/components/project/ProjectSessionBackground.vue";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useDraftProjectOpener } from "@/composables/useDraftProjectOpener";
import { isDesktopClient } from "@/lib/clientRuntime";
import { holdSplashWhile } from "@/lib/splash";
import type { PineApprovalMode } from "@/shared/agent";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "@/shared/projects";
import {
  createDefaultPineUserProfile,
  normalizePineUserProfile,
} from "@/shared/userProfile";
import { isNewSessionDraft, useContentTabsStore } from "@/stores/contentTabs";
import { useAppearanceStore } from "@/stores/appearance";
import { useModelsStore } from "@/stores/models";
import { useOctavoKeyNoticeStore } from "@/stores/octavoKeyNotice";
import { useOctavoSetupStore } from "@/stores/octavoSetup";
import { useOnboardingStore, type OnboardingStep } from "@/stores/onboarding";
import { useUpdaterStore } from "@/stores/updater";
import { useUserProfileStore } from "@/stores/userProfile";
import OnboardingModelStep from "./OnboardingModelStep.vue";
import OnboardingOctavoStep from "./OnboardingOctavoStep.vue";
import OnboardingStartStep from "./OnboardingStartStep.vue";
import OnboardingSteps from "./OnboardingSteps.vue";
import OnboardingWorkStep from "./OnboardingWorkStep.vue";
import OnboardingYouStep from "./OnboardingYouStep.vue";
import { playOnboardingExit } from "./onboardingExit";
import { hasSameChoices, profileChoicesOf } from "./profileChoices";

/**
 * From installing Pine to the first message, on a page of its own that covers
 * the window: steps that can each be skipped. Whoever has a provider already
 * confirms their models and profile. Dialogs the steps need open on top of it.
 */
const { t } = useI18n();
const store = useOnboardingStore();
const updater = useUpdaterStore();
const appearanceStore = useAppearanceStore();
const keyNotice = useOctavoKeyNoticeStore();
const isDesktop = isDesktopClient();
const profileStore = useUserProfileStore();
const contentTabsStore = useContentTabsStore();
const tabNavigation = useContentTabNavigation();
const openForDraft = useDraftProjectOpener();

// Opening by itself, it follows the startup splash: the window below does not
// show in between.
if (store.isUndecided)
  void holdSplashWhile(useModelsStore().load()).catch(() => undefined);

/** Notes on a new version and on an old Octavo key come first. */
const isWaiting = computed(
  () =>
    store.isAutomatic &&
    (updater.updatedNotes !== undefined || (isDesktop && keyNotice.isOpen)),
);
const isShown = computed(
  () => store.isOpen && !store.isModelOnly && !isWaiting.value,
);
const octavoSetup = useOctavoSetupStore();
const stepIndex = computed(() => store.steps.indexOf(store.step));
const isLastStep = computed(() => stepIndex.value === store.steps.length - 1);

const heading = computed(() => {
  if (store.step === "octavo") {
    if (octavoSetup.adoption === "failed")
      return {
        title: t("models.octavoSetup.failed"),
        description: t("models.octavoSetup.failedDescription"),
      };
    return {
      title: t(
        octavoSetup.adoption === "applying"
          ? "onboarding.octavo.applying"
          : "onboarding.octavo.title",
      ),
      description: t("onboarding.octavo.description"),
    };
  }
  if (store.isConfirming && store.step === "you")
    return {
      title: t("onboarding.confirm.youTitle"),
      description: t("onboarding.confirm.youDescription"),
    };
  if (store.isConfirming && store.step === "model" && store.hasModel)
    return {
      title: t("onboarding.confirm.modelTitle"),
      description: t("onboarding.confirm.modelDescription"),
    };
  return {
    title: t(`onboarding.${store.step}.title`),
    description: t(`onboarding.${store.step}.description`),
  };
});

const approvalMode = ref<PineApprovalMode>();
const profileChoices = ref(profileChoicesOf(createDefaultPineUserProfile()));
/** The choices of these steps were taken over, rather than skipped. */
const isYouDone = ref(false);
const isWorkDone = ref(false);
const isSaving = ref(false);
const isOpening = ref(false);
/** The footer's buttons rest, also while the finished page leaves. */
const isBusy = computed(
  () => isSaving.value || isOpening.value || store.isLeaving,
);

const headingId = useId();
const title = useTemplateRef<HTMLElement>("title");
const documentVisibility = useDocumentVisibility();
const page = useTemplateRef<HTMLElement>("page");
/** A page opened while the last one is still leaving is a new one. */
const pageKey = ref(0);
const { x, y, width, height } = PINE_LOGO_VIEW_BOX;
const logoViewBox = `${x} ${y} ${width} ${height}`;
/** Had the focus before the page took it. */
let returnFocus: HTMLElement | undefined;

// At once, so the window below takes the focus again as soon as it goes.
watch(
  isShown,
  (shown, wasShown) => {
    store.isCovering = shown;
    if (shown) pageKey.value += 1;
    // Making way for a dialog, it is not done and just goes.
    store.isLeaving = !shown && wasShown === true && !store.isOpen;
    if (shown || !store.isLeaving) store.isNeutral = shown;
    if (store.isLeaving) void leave();
  },
  { immediate: true, flush: "sync" },
);
/** The page stays until it has left, as its background goes blank with it. */
async function leave(): Promise<void> {
  const key = pageKey.value;
  if (page.value)
    await playOnboardingExit(page.value, {
      withLogo: appearanceStore.startupAnimation,
      // The window that comes through already has its own colour.
      onFade: () => {
        if (pageKey.value === key) store.isNeutral = false;
      },
    });
  if (pageKey.value !== key) return;
  store.isNeutral = false;
  store.isLeaving = false;
}
onBeforeUnmount(() => {
  store.isCovering = false;
  store.isNeutral = false;
  store.isLeaving = false;
});

/** Each step starts at its heading, for the keyboard and screen readers. */
async function focusHeading(): Promise<void> {
  await nextTick();
  title.value?.focus({ preventScroll: true });
}

/** What the window's shortcuts change would happen unseen below the page. */
useEventListener(
  window,
  "keydown",
  (event: KeyboardEvent) => {
    if (!isShown.value || !(event.metaKey || event.ctrlKey)) return;
    const { target } = event;
    if (
      target instanceof Element &&
      target.closest('[role="dialog"], [role="alertdialog"]')
    )
      return;
    event.stopPropagation();
  },
  { capture: true },
);

/** Shows what applies now, dropping choices that were skipped. */
function readApprovalMode(): void {
  const draft = tabNavigation.activeTab.value;
  const mode = isNewSessionDraft(draft)
    ? contentTabsStore.draftApprovalModeFor(draft.id)
    : "auto-approve";
  approvalMode.value = mode === "YOLO" ? undefined : mode;
}
function readProfile(): void {
  profileChoices.value = profileChoicesOf(profileStore.profile);
}

watch(
  isShown,
  async (shown) => {
    if (!shown) {
      await nextTick();
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      returnFocus = undefined;
      return;
    }
    const focused = document.activeElement;
    returnFocus =
      focused instanceof HTMLElement && focused !== document.body
        ? focused
        : undefined;
    isYouDone.value = false;
    isWorkDone.value = false;
    readApprovalMode();
    readProfile();
    void focusHeading();
    try {
      await profileStore.load();
    } catch (error) {
      console.error("[Pine] onboarding", error);
    }
    if (!isYouDone.value && store.step === "model") readProfile();
  },
  { immediate: true },
);

const isStepDone = computed<Record<OnboardingStep, boolean>>(() => ({
  model: store.hasModel,
  octavo: octavoSetup.adoption === "applied",
  you: isYouDone.value,
  work: isWorkDone.value,
  start: false,
}));

/** The footer's main button goes on; until then the step can be skipped. */
const canContinue = computed(
  () =>
    store.step === "you" ||
    store.step === "work" ||
    (store.step !== "start" && isStepDone.value[store.step]),
);

/** Nothing else leads on when Octavo's setup can be neither kept nor undone. */
const canSkip = computed(() => {
  if (store.step === "octavo") return octavoSetup.adoption === "failed";
  return store.step !== "model" || !canContinue.value;
});

function goTo(step: OnboardingStep): void {
  store.step = step;
  void focusHeading();
}

async function saveProfile(): Promise<void> {
  isSaving.value = true;
  try {
    const profile = normalizePineUserProfile({
      ...profileStore.profile,
      ...profileChoices.value,
    });
    if (!hasSameChoices(profile, profileStore.profile))
      await profileStore.save(profile);
    readProfile();
    isYouDone.value = true;
    if (isLastStep.value) store.close();
    else goOn();
  } catch (error) {
    handleError(error, {
      id: "user-profile.save",
      title: t("errors.userProfile.title"),
      description: t("errors.userProfile.description"),
    });
  } finally {
    isSaving.value = false;
  }
}

function keepApprovalMode(): void {
  isWorkDone.value = true;
  const draft = tabNavigation.activeTab.value;
  if (approvalMode.value && isNewSessionDraft(draft))
    contentTabsStore.setDraftApprovalMode(draft.id, approvalMode.value);
}

function goOn(): void {
  const following = store.steps[stepIndex.value + 1];
  if (following) goTo(following);
}

function next(): void {
  if (store.step === "you") {
    void saveProfile();
    return;
  }
  if (store.step === "work") keepApprovalMode();
  goOn();
}

function skip(): void {
  if (isLastStep.value) {
    store.close();
    return;
  }
  if (store.step === "you") readProfile();
  if (store.step === "work" && !isWorkDone.value) readApprovalMode();
  goOn();
}

/**
 * Signing in here applies Octavo's setup, whichever step it finds the person
 * on: their choices there stay while the step tells them of it.
 */
async function adoptOctavoSetup(): Promise<void> {
  const adopting = octavoSetup.adopt();
  goTo("octavo");
  try {
    await adopting;
  } catch (error) {
    console.error("[Pine] octavo-setup", error);
    if (!isShown.value)
      handleError(error, {
        id: "octavo-setup",
        title: t("models.octavoSetup.failed"),
        description: t("models.octavoSetup.failedDescription"),
      });
  }
}
watch(
  () =>
    isShown.value && octavoSetup.isOpen && !isSaving.value && !isOpening.value,
  (ready) => {
    if (ready) void adoptOctavoSetup();
  },
  { immediate: true },
);

async function useOwnModels(): Promise<void> {
  try {
    await octavoSetup.undo();
    // Its step is gone from the list by now.
    goTo("you");
  } catch (error) {
    handleError(error, {
      id: "octavo-setup",
      title: t("onboarding.octavo.undoFailed"),
      description: t("models.octavoSetup.failedDescription"),
    });
  }
}

/** Ends in a new session's composer, in the given project. */
async function land(projectId: string): Promise<void> {
  if (!(await openForDraft(projectId))) return;
  const tab = contentTabsStore.createSessionTab({ projectId });
  contentTabsStore.rememberDraftProject(projectId);
  if (isWorkDone.value && approvalMode.value)
    contentTabsStore.setDraftApprovalMode(tab.id, approvalMode.value);
  tabNavigation.activate(tab.id);
  returnFocus = undefined;
  store.close();
  // The composer takes the focus only once the page no longer covers it.
  await nextTick();
  contentTabsStore.composerFocusTabId = tab.id;
}

async function startIn(projectId: string): Promise<void> {
  if (isOpening.value) return;
  isOpening.value = true;
  try {
    await land(projectId);
  } finally {
    isOpening.value = false;
  }
}
</script>

<template>
  <Transition
    :enter-active-class="
      store.isAutomatic
        ? ''
        : 'transition-opacity duration-300 motion-reduce:transition-none'
    "
    :enter-from-class="store.isAutomatic ? '' : 'opacity-0'"
  >
    <!-- Below the dialogs, above the window's own controls. -->
    <section
      v-if="isShown || store.isLeaving"
      :key="pageKey"
      ref="page"
      data-testid="onboarding"
      :data-step="store.step"
      :aria-labelledby="headingId"
      class="fixed inset-0 z-45 flex overflow-hidden bg-background pt-(--safe-area-top) pr-(--safe-area-right) pb-(--safe-area-bottom) pl-(--safe-area-left) text-foreground"
    >
      <aside
        data-exit="left"
        :inert="!isShown"
        class="relative isolate hidden w-2/5 max-w-lg shrink-0 flex-col overflow-hidden border-e bg-muted/40 px-10 pt-[calc(var(--window-titlebar-height)+2rem)] pb-10 lg:flex"
      >
        <PineCharacter decorative size="lg" class="-ms-5 self-start" />
        <p class="mt-6 text-2xl font-semibold tracking-tight">
          {{ t("onboarding.reopen.title") }}
        </p>
        <OnboardingSteps
          class="mt-8 flex-col items-start gap-4"
          :steps="store.steps"
          :current="store.step"
          :done="isStepDone"
        />
        <div class="absolute inset-x-0 top-2/5 bottom-0 -z-10">
          <ProjectSessionBackground
            spectrum
            :active="documentVisibility === 'visible'"
          />
        </div>
      </aside>

      <div
        data-exit="right"
        :inert="!isShown"
        class="flex min-w-0 flex-1 flex-col pt-[var(--window-titlebar-height)]"
      >
        <OnboardingSteps
          class="mx-auto w-full max-w-2xl shrink-0 flex-wrap gap-x-5 gap-y-2 px-5 py-4 sm:px-10 lg:hidden"
          :steps="store.steps"
          :current="store.step"
          :done="isStepDone"
        />
        <div class="relative min-h-0 flex-1 overflow-hidden">
          <!-- One step sinks away before the next comes up. -->
          <Transition
            mode="out-in"
            type="transition"
            leave-active-class="pointer-events-none transition-[opacity,scale,filter] duration-500 ease-in-expo motion-reduce:transition-none"
            leave-to-class="scale-96 opacity-0 blur-sm"
            enter-active-class="transition-[opacity,scale,filter] duration-500 ease-out-expo motion-reduce:transition-none"
            enter-from-class="scale-96 opacity-0 blur-sm"
            @enter="focusHeading"
          >
            <div
              :key="store.step"
              class="scroll-fade-y absolute inset-0 overflow-y-auto [scrollbar-gutter:stable_both-edges]"
            >
              <div
                class="mx-auto flex min-h-full w-full max-w-2xl flex-col px-5 py-4 sm:px-10"
              >
                <div
                  class="my-auto flex flex-col gap-8 text-pretty [line-break:strict]"
                >
                  <header class="flex flex-col gap-2">
                    <h1
                      :id="headingId"
                      ref="title"
                      tabindex="-1"
                      class="text-2xl font-semibold tracking-tight outline-none sm:text-3xl"
                    >
                      {{ heading.title }}
                    </h1>
                    <p class="text-base text-muted-foreground">
                      {{ heading.description }}
                    </p>
                  </header>
                  <OnboardingModelStep v-if="store.step === 'model'" />
                  <OnboardingOctavoStep
                    v-else-if="store.step === 'octavo'"
                    @retry="adoptOctavoSetup"
                  />
                  <OnboardingYouStep
                    v-else-if="store.step === 'you'"
                    v-model="profileChoices"
                  />
                  <OnboardingWorkStep
                    v-else-if="store.step === 'work'"
                    v-model:approval-mode="approvalMode"
                  />
                  <OnboardingStartStep
                    v-else
                    :disabled="isBusy"
                    @project="startIn"
                    @chat="startIn(TEMPORARY_WORKSPACE_PROJECT_ID)"
                  />
                </div>
              </div>
            </div>
          </Transition>
        </div>

        <footer
          class="mx-auto flex w-full max-w-2xl shrink-0 flex-wrap items-center gap-2 px-5 py-5 sm:px-10 lg:pb-8"
        >
          <Button
            v-if="stepIndex > 0"
            data-testid="onboarding-back"
            type="button"
            variant="outline"
            size="lg"
            :disabled="isBusy"
            @click="goTo(store.steps[stepIndex - 1])"
          >
            {{ t("common.back") }}
          </Button>
          <span class="flex-1" />
          <Button
            v-if="store.step === 'octavo'"
            data-testid="onboarding-own-models"
            type="button"
            variant="secondary"
            size="lg"
            class="max-sm:order-last max-sm:w-full"
            :disabled="isBusy || octavoSetup.isApplying"
            @click="useOwnModels"
          >
            {{ t("onboarding.octavo.useOwn") }}
          </Button>
          <Button
            v-if="canSkip"
            data-testid="onboarding-skip"
            type="button"
            variant="ghost"
            size="lg"
            :disabled="isBusy"
            @click="skip"
          >
            {{ t("onboarding.skip") }}
          </Button>
          <Button
            v-if="canContinue || octavoSetup.adoption === 'applying'"
            data-testid="onboarding-continue"
            type="button"
            size="lg"
            :disabled="isBusy || !canContinue"
            @click="next"
          >
            <Spinner v-if="isSaving || !canContinue" data-icon="inline-start" />
            {{ isLastStep ? t("common.done") : t("providers.auth.continue") }}
          </Button>
        </footer>
      </div>

      <!-- Drawn as the page is left; see onboardingExit.ts. -->
      <svg
        data-exit-logo
        :viewBox="logoViewBox"
        class="pointer-events-none absolute inset-0 m-auto size-28 overflow-visible"
        aria-hidden="true"
      >
        <path fill="currentColor" fill-rule="evenodd" />
      </svg>
      <!-- As far above the logo as the welcome is below it. The files have
           about a quarter of their height as clear space on either side. -->
      <div
        data-exit-maker
        class="pointer-events-none absolute inset-x-0 bottom-1/2 mb-18 flex justify-center opacity-0"
        aria-hidden="true"
      >
        <img :src="aldineOnLight" alt="" class="h-12 dark:hidden" />
        <img :src="aldineOnDark" alt="" class="hidden h-12 dark:block" />
      </div>
      <p
        data-exit-welcome
        class="pointer-events-none absolute inset-x-0 top-1/2 mt-20 text-center text-2xl font-semibold tracking-tight opacity-0"
        aria-hidden="true"
      >
        {{ t("onboarding.welcome") }}
      </p>

      <!-- Last, as Electron applies drag regions in DOM order: the window
           moves by its top edge, clear of the native buttons on either side. -->
      <div
        data-slot="onboarding-titlebar"
        class="window-drag absolute inset-x-0 top-(--safe-area-top) h-[var(--window-titlebar-height)]"
      />
    </section>
  </Transition>
</template>
