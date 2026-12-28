<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useProjectStore } from "@/stores/project";
import WorkspaceSyncManage from "./WorkspaceSyncManage.vue";
import WorkspaceSyncSetup from "./WorkspaceSyncSetup.vue";

/** Turns a project's sync on, or manages it once it is on. */
const { t } = useI18n();
const sync = useAccountSyncStore();
const projectStore = useProjectStore();
const projectId = computed(() => sync.openedProjectId);
const status = computed(() => sync.projectStatus(projectId.value));
const name = computed(
  () =>
    projectStore.projects.find(({ id }) => id === projectId.value)?.name ?? "",
);
const close = () => (sync.isProjectOpen = false);
</script>

<template>
  <Dialog v-model:open="sync.isProjectOpen">
    <DialogContent class="sm:max-w-lg" data-testid="workspace-sync">
      <DialogHeader>
        <DialogTitle>
          {{
            status
              ? t("sync.project.manageTitle", { name })
              : t("sync.project.setUpTitle", { name })
          }}
        </DialogTitle>
        <DialogDescription>
          {{
            status
              ? t("sync.project.manageDescription")
              : t("sync.project.setUpDescription")
          }}
        </DialogDescription>
      </DialogHeader>
      <WorkspaceSyncManage
        v-if="status"
        :key="`manage-${projectId}`"
        :name="name"
        :status="status"
        @done="close"
      />
      <WorkspaceSyncSetup
        v-else
        :key="projectId"
        :project-id="projectId"
        @cancel="close"
      />
    </DialogContent>
  </Dialog>
</template>
