<script setup lang="ts">
import { computed, provide, watch } from "vue";
import { useI18n } from "vue-i18n";
import HeightGlide from "@/components/dialogs/HeightGlide.vue";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import PlanNotice from "@/components/octavo/PlanNotice.vue";
import type { CarriedSize } from "@/composables/useHeightGlide";
import { usePlanFeature } from "@/composables/usePlanFeature";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useProjectStore } from "@/stores/project";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import { SYNC_BODY_SIZE } from "./SyncDialogBody.vue";
import WorkspaceSyncManage from "./WorkspaceSyncManage.vue";
import WorkspaceSyncSetup from "./WorkspaceSyncSetup.vue";

/** Turns a project's sync on, or manages it once it is on. */
const { t } = useI18n();
const sync = useAccountSyncStore();
const projectStore = useProjectStore();
const sessionMoves = useSessionMovesStore();
const projectId = computed(() => sync.openedProjectId);
const status = computed(() => sync.projectStatus(projectId.value));
const neededPlan = usePlanFeature("projectSync");
const name = computed(
  () =>
    projectStore.projects.find(({ id }) => id === projectId.value)?.name ?? "",
);
const close = () => (sync.isProjectOpen = false);
/** Starting to sync replaces the body, which goes on from the last height. */
const bodySize: CarriedSize = {};
provide(SYNC_BODY_SIZE, bodySize);
watch(
  () => sync.isProjectOpen,
  () => delete bodySize.value,
);
</script>

<template>
  <Dialog v-model:open="sync.isProjectOpen">
    <DialogContent class="sm:max-w-lg" data-testid="workspace-sync">
      <!-- Its text gets shorter or longer as the project starts to sync. -->
      <HeightGlide>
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
                : t(
                    sessionMoves.syncsConversations
                      ? "sync.project.setUpSyncedDescription"
                      : "sync.project.setUpDescription",
                  )
            }}
          </DialogDescription>
        </DialogHeader>
      </HeightGlide>
      <WorkspaceSyncManage
        v-if="status"
        :key="`manage-${projectId}`"
        :name="name"
        :status="status"
        @done="close"
      />
      <PlanNotice
        v-else-if="neededPlan"
        :title="t('sync.project.planTitle')"
        :needed="neededPlan"
        @leave="close"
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
