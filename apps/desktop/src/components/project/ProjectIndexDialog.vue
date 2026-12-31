<script setup lang="ts">
import { FolderSearchIcon } from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useDraftProjectOpener } from "@/composables/useDraftProjectOpener";
import { useProjectDisplayName } from "@/composables/useProjectDisplayName";
import type { PineProject } from "@/shared/projects";
import { isNewSessionDraft, useContentTabsStore } from "@/stores/contentTabs";
import { useOnboardingStore } from "@/stores/onboarding";
import { useProjectIndexStore } from "@/stores/projectIndex";

/**
 * Offers to index a project the user just created. Accepting opens a new
 * session in it with the preset message in the composer, not yet sent.
 */
const emit = defineEmits<{
  /** The new session is about to show: whatever covers it should close. */
  start: [];
}>();

const { t } = useI18n();
const store = useProjectIndexStore();
const contentTabs = useContentTabsStore();
const onboarding = useOnboardingStore();
const tabNavigation = useContentTabNavigation();
const openForDraft = useDraftProjectOpener();
const displayName = useProjectDisplayName();

/** Waits until the first-run setup, which can create a project, has left. */
const isOpen = computed(
  () =>
    store.offeredProject !== null &&
    !onboarding.isOpen &&
    !onboarding.isLeaving,
);
/** Kept while the dialog closes. */
const shown = ref<PineProject>();
let isStarting = false;
watch(
  () => store.offeredProject,
  (project) => {
    if (!project) return;
    shown.value = project;
    isStarting = false;
  },
  { immediate: true },
);

/**
 * An untouched new session on screen becomes the indexing one; a draft the
 * user has started on keeps its place, and a new tab opens beside it.
 */
function draftFor(projectId: string): string {
  const active = tabNavigation.activeTab.value;
  if (isNewSessionDraft(active) && contentTabs.isDraftUntouched(active.id)) {
    contentTabs.setDraftProject(active.id, projectId);
    return active.id;
  }
  return contentTabs.createSessionTab({ projectId, reuseDraft: false }).id;
}

async function openIndexSession(project: PineProject): Promise<void> {
  if (!(await openForDraft(project.id))) return;
  const tabId = draftFor(project.id);
  tabNavigation.activate(tabId);
  store.deliver(
    tabId,
    `${t("projects.index.prompt")}\n\n${t("projects.index.extraLine")}`,
  );
}

/** The action has closed the dialog by now, so the offer is already gone. */
function start(): void {
  const project = shown.value;
  if (!project) return;
  isStarting = true;
  emit("start");
  void openIndexSession(project);
}

/** The composer takes the focus, not what had it before the dialog. */
function onCloseAutoFocus(event: Event): void {
  if (isStarting) event.preventDefault();
}
</script>

<template>
  <AlertDialog
    :open="isOpen"
    @update:open="(open) => !open && store.dismissOffer()"
  >
    <AlertDialogContent
      data-testid="project-index-dialog"
      @close-auto-focus="onCloseAutoFocus"
    >
      <AlertDialogHeader>
        <AlertDialogMedia>
          <FolderSearchIcon aria-hidden="true" />
        </AlertDialogMedia>
        <AlertDialogTitle>
          {{ t("projects.index.title", { name: displayName(shown) }) }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("projects.index.description") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel data-testid="project-index-later">
          {{ t("projects.index.later") }}
        </AlertDialogCancel>
        <AlertDialogAction data-testid="project-index-start" @click="start">
          {{ t("projects.index.confirm") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
