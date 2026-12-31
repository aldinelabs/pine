<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { PHONE_FULLSCREEN_DIALOG } from "@/lib/dialogLayout";
import { handleError } from "@/app/errors/errorHandler";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PineProject, ProjectMutationInput } from "@/shared/projects";
import { useAppearanceStore } from "@/stores/appearance";
import { useProjectStore } from "@/stores/project";
import { useProjectIndexStore } from "@/stores/projectIndex";
import ProjectDeleteDialog from "./ProjectDeleteDialog.vue";
import ProjectEditor from "./ProjectEditor.vue";

interface Props {
  project?: PineProject | null;
}

const props = withDefaults(defineProps<Props>(), { project: null });
const open = defineModel<boolean>("open", { default: false });
const emit = defineEmits<{
  deleted: [projectId: string];
  saved: [project: PineProject];
}>();
const isDeleteConfirmOpen = ref(false);
const { t } = useI18n();
const projectStore = useProjectStore();
const appearanceStore = useAppearanceStore();
const projectIndexStore = useProjectIndexStore();

/** The main process rejects folders that repeat or nest inside each other. */
function isFolderOverlapError(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.message.includes("cannot be duplicated or nested")
  );
}

async function save(input: ProjectMutationInput): Promise<void> {
  try {
    const isNew = !props.project;
    const project = props.project
      ? await projectStore.updateProject({ id: props.project.id, ...input })
      : await projectStore.createProject(input);
    emit("saved", project);
    open.value = false;
    if (isNew) projectIndexStore.offer(project);
  } catch (error) {
    handleError(error, {
      id: props.project ? "project.update" : "project.create",
      title: t(
        props.project
          ? "errors.projectUpdate.title"
          : "errors.projectCreate.title",
      ),
      description: isFolderOverlapError(error)
        ? t("projects.editor.foldersOverlap")
        : t(
            props.project
              ? "errors.projectUpdate.description"
              : "errors.projectCreate.description",
          ),
    });
  }
}
function deleted(projectId: string): void {
  open.value = false;
  emit("deleted", projectId);
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent
      :class="[
        'max-h-[min(85vh,44rem)] gap-0 overflow-hidden p-0 sm:max-w-lg max-sm:flex max-sm:flex-col',
        PHONE_FULLSCREEN_DIALOG,
      ]"
    >
      <DialogHeader class="px-6 pt-6 pb-4 pr-16">
        <DialogTitle>
          {{ project ? t("projects.editTitle") : t("projects.createTitle") }}
        </DialogTitle>
        <DialogDescription>
          {{ t("projects.editor.dialogDescription") }}
        </DialogDescription>
      </DialogHeader>
      <ProjectEditor
        :key="project?.updatedAt ?? String(open)"
        :project="project"
        :default-color-theme="appearanceStore.pineColorTheme"
        :is-saving="projectStore.isSavingProject"
        @cancel="open = false"
        @delete="isDeleteConfirmOpen = true"
        @submit="save"
      />
    </DialogContent>
  </Dialog>

  <ProjectDeleteDialog
    v-model:open="isDeleteConfirmOpen"
    :project="project"
    @deleted="deleted"
  />
</template>
