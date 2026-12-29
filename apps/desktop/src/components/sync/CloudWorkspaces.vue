<script setup lang="ts">
import { CloudDownloadIcon, Trash2Icon } from "@lucide/vue";
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import ProjectFolderPicker from "@/components/project/ProjectFolderPicker.vue";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { Skeleton } from "@/components/ui/skeleton";
import { useSyncFormat } from "@/composables/useSyncFormat";
import { useSyncRequest } from "@/composables/useSyncRequest";
import { projectIconNamed } from "@/lib/projectIcons";
import type { CloudWorkspaceView } from "@/shared/accountSyncApi";
import type { ProjectFolderInput } from "@/shared/projects";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useProjectStore } from "@/stores/project";

/** The account's projects in the cloud: bring one here, or delete its copy. */
const { t } = useI18n();
const { size, time } = useSyncFormat();
const loading = useSyncRequest();
const { isBusy, run } = useSyncRequest();
const sync = useAccountSyncStore();
const projectStore = useProjectStore();
const workspaces = ref<CloudWorkspaceView[]>();
const hasFailed = ref(false);
/** Kept after the dialog closes: its action closes it before the click runs. */
const deleting = ref<CloudWorkspaceView>();
const isDeleteOpen = ref(false);

async function load(): Promise<void> {
  const result = await loading.run((api) => api.cloudWorkspaces());
  if (result) workspaces.value = result.workspaces;
  hasFailed.value = !result;
}
const synced = computed(
  () =>
    sync.status?.projects.map(({ workspaceId }) => workspaceId).join() ?? "",
);
watch(synced, load, { immediate: true });

async function add(
  workspace: CloudWorkspaceView,
  folders?: ProjectFolderInput[],
): Promise<void> {
  const parentPath = folders?.[0]?.path;
  // Only the machine in the cloud has a place of its own for it.
  if (!parentPath && !sync.isCloud) return;
  const added = await run((api) =>
    api.addWorkspace({
      workspaceId: workspace.id,
      ...(parentPath ? { parentPath } : {}),
    }),
  );
  if (!added) return;
  toast.success(t("preferences.sync.added", { name: workspace.name }));
  await projectStore.loadProjects().catch(() => undefined);
}

function openDelete(workspace: CloudWorkspaceView): void {
  deleting.value = workspace;
  isDeleteOpen.value = true;
}

async function remove(): Promise<void> {
  const workspace = deleting.value;
  if (workspace && (await run((api) => api.deleteWorkspace(workspace.id))))
    await load();
}
</script>

<template>
  <ItemGroup
    v-if="workspaces?.length"
    class="gap-2"
    data-testid="cloud-workspaces"
  >
    <Item
      v-for="workspace in workspaces"
      :key="workspace.id"
      variant="muted"
      size="sm"
      data-testid="cloud-workspace"
    >
      <ItemMedia variant="icon">
        <component :is="projectIconNamed(workspace.icon)" aria-hidden="true" />
      </ItemMedia>
      <ItemContent class="min-w-48">
        <ItemTitle>{{ workspace.name }}</ItemTitle>
        <ItemDescription>
          {{
            t("preferences.sync.cloudDetail", {
              size: size(workspace.bytes),
              time: time(workspace.updatedAt),
            })
          }}
        </ItemDescription>
      </ItemContent>
      <ItemActions class="ml-auto">
        <span v-if="workspace.projectId" class="text-sm text-muted-foreground">
          {{
            sync.isCloud
              ? t("sync.cloud.here")
              : t("preferences.sync.onThisDevice")
          }}
        </span>
        <Button
          v-else-if="sync.isCloud"
          type="button"
          variant="outline"
          size="sm"
          data-testid="cloud-workspace-open"
          :disabled="isBusy"
          @click="add(workspace)"
        >
          <CloudDownloadIcon data-icon="inline-start" />
          {{ t("sync.cloud.download") }}
        </Button>
        <ProjectFolderPicker
          v-else
          mode="default"
          @picked="add(workspace, $event)"
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="cloud-workspace-add"
            :disabled="isBusy"
          >
            <CloudDownloadIcon data-icon="inline-start" />
            {{ t("preferences.sync.addToDevice") }}
          </Button>
        </ProjectFolderPicker>
        <Button
          v-if="!sync.isCloud"
          type="button"
          variant="ghost"
          size="icon-sm"
          data-testid="cloud-workspace-delete"
          :aria-label="t('preferences.sync.deleteCloud')"
          :disabled="isBusy"
          @click="openDelete(workspace)"
        >
          <Trash2Icon />
        </Button>
      </ItemActions>
    </Item>
  </ItemGroup>
  <p v-else-if="workspaces" class="text-sm text-muted-foreground">
    {{ t("preferences.sync.cloudEmpty") }}
  </p>
  <Button
    v-else-if="hasFailed"
    type="button"
    variant="outline"
    size="sm"
    class="self-start"
    @click="load"
  >
    {{ t("sync.project.tryAgain") }}
  </Button>
  <Skeleton v-else class="h-14 w-full" />

  <AlertDialog v-model:open="isDeleteOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {{
            t("preferences.sync.deleteCloudTitle", {
              name: deleting?.name ?? "",
            })
          }}
        </AlertDialogTitle>
        <AlertDialogDescription>
          {{ t("preferences.sync.deleteCloudDescription") }}
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
        <AlertDialogAction
          variant="destructive"
          data-testid="cloud-workspace-delete-confirm"
          @click="remove"
        >
          {{ t("preferences.sync.deleteCloud") }}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
