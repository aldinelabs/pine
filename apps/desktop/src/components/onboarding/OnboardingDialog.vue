<script setup lang="ts">
import { CheckIcon } from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import DialogScrollArea from "@/components/dialogs/DialogScrollArea.vue";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useDraftProjectOpener } from "@/composables/useDraftProjectOpener";
import { isDesktopClient } from "@/lib/clientRuntime";
import { PHONE_FULLSCREEN_DIALOG } from "@/lib/dialogLayout";
import type { PineApprovalMode } from "@/shared/agent";
import {
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type ProjectFolderInput,
} from "@/shared/projects";
import {
  createDefaultPineUserProfile,
  type PineTechnicalBackground,
  type PineWorkStyle,
} from "@/shared/userProfile";
import { isNewSessionDraft, useContentTabsStore } from "@/stores/contentTabs";
import { useOctavoKeyNoticeStore } from "@/stores/octavoKeyNotice";
import { useOnboardingStore, type OnboardingStep } from "@/stores/onboarding";
import { useProjectStore } from "@/stores/project";
import { useUpdaterStore } from "@/stores/updater";
import { useUserProfileStore } from "@/stores/userProfile";
import OnboardingModelStep from "./OnboardingModelStep.vue";
import OnboardingStartStep from "./OnboardingStartStep.vue";
import OnboardingWorkStep from "./OnboardingWorkStep.vue";

/**
 * From installing Pine to the first message, in three steps that can each be
 * skipped. Whoever has a model already confirms the first two. The same dialog, with only its first step, answers the hint above
 * the composer while no model is connected.
 */
const { t } = useI18n();
const store = useOnboardingStore();
const updater = useUpdaterStore();
const keyNotice = useOctavoKeyNoticeStore();
const isDesktop = isDesktopClient();
const profileStore = useUserProfileStore();
const projectStore = useProjectStore();
const contentTabsStore = useContentTabsStore();
const tabNavigation = useContentTabNavigation();
const openForDraft = useDraftProjectOpener();

/** Notes on a new version and on an old Octavo key come first. */
const isWaiting = computed(
  () =>
    store.isAutomatic &&
    (updater.updatedNotes !== undefined || (isDesktop && keyNotice.isOpen)),
);
const isShown = computed(() => store.isOpen && !isWaiting.value);
const stepIndex = computed(() => store.steps.indexOf(store.step));
const isLastStep = computed(() => stepIndex.value === store.steps.length - 1);

const heading = computed(() => {
  if (store.isConfirming && store.step === "work")
    return {
      title: t("onboarding.confirm.workTitle"),
      description: t("onboarding.confirm.workDescription"),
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
const defaults = createDefaultPineUserProfile();
const workStyle = ref<PineWorkStyle>(defaults.workStyle);
const technicalBackground = ref<PineTechnicalBackground>(
  defaults.technicalBackground,
);
/** The second step's choices were taken over, rather than skipped. */
const isWorkDone = ref(false);
const isSaving = ref(false);
const isOpening = ref(false);
/** The draft the flow ended in; its composer gets the focus. */
let landedTabId: string | undefined;

/** Shows what applies now, dropping choices that were skipped. */
function readChoices(): void {
  const draft = tabNavigation.activeTab.value;
  const mode = isNewSessionDraft(draft)
    ? contentTabsStore.draftApprovalModeFor(draft.id)
    : "auto-approve";
  approvalMode.value = mode === "YOLO" ? undefined : mode;
  workStyle.value = profileStore.profile.workStyle;
  technicalBackground.value = profileStore.profile.technicalBackground;
}

watch(
  isShown,
  async (shown) => {
    if (!shown) return;
    isWorkDone.value = false;
    landedTabId = undefined;
    readChoices();
    try {
      await profileStore.load();
    } catch (error) {
      console.error("[Pine] onboarding", error);
    }
    if (!isWorkDone.value && store.step === "model") readChoices();
  },
  { immediate: true },
);

const isStepDone = computed<Record<OnboardingStep, boolean>>(() => ({
  model: store.hasModel,
  work: isWorkDone.value,
  start: false,
}));

/** The footer's main button goes on; until then the step can be skipped. */
const canContinue = computed(
  () =>
    store.step === "work" || (store.step === "model" && isStepDone.value.model),
);

function goTo(step: OnboardingStep): void {
  store.step = step;
}

async function saveWork(): Promise<void> {
  isSaving.value = true;
  try {
    const { profile } = profileStore;
    if (
      profile.workStyle !== workStyle.value ||
      profile.technicalBackground !== technicalBackground.value
    )
      await profileStore.save({
        ...profile,
        workStyle: workStyle.value,
        technicalBackground: technicalBackground.value,
      });
    isWorkDone.value = true;
    if (store.isConfirming) {
      store.close();
      return;
    }
    const draft = tabNavigation.activeTab.value;
    if (approvalMode.value && isNewSessionDraft(draft))
      contentTabsStore.setDraftApprovalMode(draft.id, approvalMode.value);
    goTo("start");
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

function next(): void {
  if (store.isModelOnly) store.close();
  else if (store.step === "model") goTo("work");
  else void saveWork();
}

function skip(): void {
  if (store.isModelOnly || isLastStep.value) store.close();
  else if (store.step === "model") goTo("work");
  else {
    if (!isWorkDone.value) readChoices();
    goTo("start");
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
  landedTabId = tab.id;
  store.close();
}

async function startChat(): Promise<void> {
  if (isOpening.value) return;
  isOpening.value = true;
  try {
    await land(TEMPORARY_WORKSPACE_PROJECT_ID);
  } finally {
    isOpening.value = false;
  }
}

async function startInFolder(folder: ProjectFolderInput): Promise<void> {
  if (isOpening.value) return;
  isOpening.value = true;
  try {
    const existing = projectStore.projects.find((project) =>
      project.folders.some(
        ({ id, path }) =>
          id === project.defaultFolderId && path === folder.path,
      ),
    );
    const project =
      existing ??
      (await projectStore.createProject({
        name: folder.name,
        defaultFolderId: folder.id,
        folders: [{ ...folder, access: "read-write" }],
      }));
    await land(project.id);
  } catch (error) {
    handleError(error, {
      id: "project.create",
      title: t("errors.projectCreate.title"),
      description: t("errors.projectCreate.description"),
    });
  } finally {
    isOpening.value = false;
  }
}

/** The dialog hands focus back where it was, unless the flow led elsewhere. */
function onCloseAutoFocus(event: Event): void {
  if (!landedTabId) return;
  event.preventDefault();
  contentTabsStore.composerFocusTabId = landedTabId;
  landedTabId = undefined;
}
</script>

<template>
  <Dialog :open="isShown" @update:open="(open) => !open && store.close()">
    <!-- A click beside it would end the setup by accident. -->
    <DialogContent
      data-testid="onboarding"
      :data-step="store.step"
      :class="[
        'flex max-h-[min(90vh,46rem)] flex-col gap-5 sm:max-w-xl',
        PHONE_FULLSCREEN_DIALOG,
      ]"
      @interact-outside="(event) => event.preventDefault()"
      @close-auto-focus="onCloseAutoFocus"
    >
      <ol
        v-if="!store.isModelOnly"
        class="flex flex-wrap items-center gap-x-5 gap-y-2 pe-10"
        data-slot="onboarding-steps"
      >
        <li
          v-for="(step, index) in store.steps"
          :key="step"
          :data-step="step"
          :data-done="isStepDone[step]"
          :aria-current="step === store.step ? 'step' : undefined"
          :class="[
            'flex items-center gap-2 text-xs font-medium',
            step === store.step ? 'text-foreground' : 'text-muted-foreground',
          ]"
        >
          <span
            :class="[
              'flex size-5 items-center justify-center rounded-full tabular-nums [&_svg]:size-3',
              step === store.step
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted',
            ]"
          >
            <CheckIcon v-if="isStepDone[step]" :aria-label="t('help.done')" />
            <template v-else>{{ index + 1 }}</template>
          </span>
          {{ t(`onboarding.steps.${step}`) }}
        </li>
      </ol>

      <DialogHeader class="text-pretty [line-break:strict]">
        <DialogTitle class="text-lg font-semibold">
          {{ heading.title }}
        </DialogTitle>
        <DialogDescription>
          {{ heading.description }}
        </DialogDescription>
      </DialogHeader>

      <DialogScrollArea
        :key="store.step"
        class="flex-1"
        viewport-class="scroll-fade-y"
        content-class="pb-1 text-pretty [line-break:strict]"
      >
        <OnboardingModelStep v-if="store.step === 'model'" />
        <OnboardingWorkStep
          v-else-if="store.step === 'work'"
          v-model:approval-mode="approvalMode"
          v-model:work-style="workStyle"
          v-model:technical-background="technicalBackground"
          :has-approval="!store.isConfirming"
        />
        <OnboardingStartStep
          v-else
          :is-opening="isOpening"
          @folder="startInFolder"
          @chat="startChat"
        />
      </DialogScrollArea>

      <div class="flex shrink-0 items-center gap-2">
        <Button
          v-if="stepIndex > 0"
          data-testid="onboarding-back"
          type="button"
          variant="ghost"
          :disabled="isSaving || isOpening"
          @click="goTo(store.steps[stepIndex - 1])"
        >
          {{ t("common.back") }}
        </Button>
        <span class="flex-1" />
        <Button
          v-if="!(store.step === 'model' && canContinue)"
          data-testid="onboarding-skip"
          type="button"
          variant="ghost"
          :disabled="isSaving || isOpening"
          @click="skip"
        >
          {{ store.isModelOnly ? t("common.cancel") : t("onboarding.skip") }}
        </Button>
        <Button
          v-if="canContinue"
          data-testid="onboarding-continue"
          type="button"
          :disabled="isSaving"
          @click="next"
        >
          <Spinner v-if="isSaving" data-icon="inline-start" />
          {{
            store.isModelOnly || isLastStep
              ? t("common.done")
              : t("providers.auth.continue")
          }}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
</template>
