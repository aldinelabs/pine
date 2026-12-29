import { useEventListener } from "@vueuse/core";
import { storeToRefs } from "pinia";
import { computed, watch } from "vue";
import { useSyncRequest } from "@/composables/useSyncRequest";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useProjectStore } from "@/stores/project";

/**
 * The account's projects that its machine in the cloud has not downloaded
 * yet. They can be used like the others; the first use brings the files.
 */
export function useCloudProjects() {
  const sync = useAccountSyncStore();
  const projectStore = useProjectStore();
  const { isBusy, run } = useSyncRequest();
  const { cloudWorkspaces } = storeToRefs(sync);
  void sync.connect();

  // Another device can add or delete one while this page is in the background.
  useEventListener(window, "focus", () => void sync.loadCloudWorkspaces());
  watch(
    () => {
      const { status } = sync;
      return status?.isCloud
        ? [
            status.isLocked,
            status.keyMode,
            status.untrustedKey,
            status.projects.map(({ workspaceId }) => workspaceId).join(),
          ].join("|")
        : undefined;
    },
    () => void sync.loadCloudWorkspaces(),
    { immediate: true },
  );

  const waiting = computed(() => {
    const here = new Set(
      sync.status?.projects.map(({ workspaceId }) => workspaceId),
    );
    return cloudWorkspaces.value.filter(
      ({ id, projectId }) => !projectId && !here.has(id),
    );
  });

  /** The project it became; undefined when that failed, which was then said. */
  async function open(workspaceId: string): Promise<string | undefined> {
    const added = await run((api) => api.addWorkspace({ workspaceId }));
    if (!added) return undefined;
    await projectStore.loadProjects().catch(() => undefined);
    return added.projectId;
  }

  return { isBusy, open, waiting };
}
