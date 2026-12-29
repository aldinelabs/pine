import { acceptHMRUpdate, defineStore } from "pinia";
import { computed, ref, watch } from "vue";
import type {
  AccountSyncStatus,
  ProjectSyncStatus,
  SyncIndicator,
} from "@/shared/accountSync";
import type {
  AccountSyncApi,
  CloudWorkspaceView,
} from "@/shared/accountSyncApi";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import { useAutoApprovalStore } from "@/stores/autoApproval";
import { useModelsStore } from "@/stores/models";
import { useUserProfileStore } from "@/stores/userProfile";

const QUIET: SyncIndicator = { kind: "quiet" };

/** What syncs with the account, as the main process says. */
export const useAccountSyncStore = defineStore("accountSync", () => {
  const status = ref<AccountSyncStatus | null>(null);
  const isDetailsOpen = ref(false);
  const isProjectOpen = ref(false);
  /** Kept after its dialog closes, so the text stays while it fades out. */
  const openedProjectId = ref("");
  /** Grows whenever something asks for the Sync page of the settings. */
  const settingsRequests = ref(0);
  /** The Sync page asks which settings to keep as soon as it shows. */
  const wantsSettingsChoice = ref(false);
  /** Grows when settings from another device were applied here. */
  const appliedRevision = ref(0);
  /** The account's workspaces, read only on its machine in the cloud. */
  const cloudWorkspaces = ref<CloudWorkspaceView[]>([]);
  let isConnected = false;

  const isAvailable = computed(() => status.value?.isAvailable === true);
  const hasSettings = computed(
    () => isAvailable.value && status.value?.scope.settings === true,
  );
  const hasProjects = computed(
    () => isAvailable.value && status.value?.scope.projects === true,
  );
  // Its dialogs have nothing to show then.
  watch(isAvailable, (isShown) => {
    if (!isShown) isDetailsOpen.value = false;
  });
  watch(hasProjects, (isShown) => {
    if (!isShown) isProjectOpen.value = false;
  });
  const indicator = computed(() => status.value?.indicator ?? QUIET);
  /** Whether the sidebar has something to say about sync. */
  const isInSidebar = computed(
    () => isAvailable.value && indicator.value.kind !== "quiet",
  );
  /** This page shows the account's machine in the cloud. */
  const isCloud = computed(() => status.value?.isCloud === true);
  const isOn = computed(
    () =>
      status.value !== null &&
      (status.value.settingsEnabled || status.value.projects.length > 0),
  );

  const api = (): AccountSyncApi | undefined => window.pine?.accountSync;

  /** Reads the status once, then follows it. */
  async function connect(): Promise<void> {
    const sync = api();
    if (!sync || isConnected) return;
    isConnected = true;
    let isNewer = false;
    sync.onChanged((next) => {
      isNewer = true;
      status.value = next;
    });
    sync.onSettingsApplied(settingsApplied);
    try {
      const first = await sync.status();
      if (!isNewer) status.value = first;
    } catch {
      // An older Pine behind a newer page has no sync.
    }
  }

  /** What was read from the settings once is read again. */
  function settingsApplied(): void {
    appliedRevision.value += 1;
    void useModelsStore()
      .load()
      .catch(() => undefined);
    void useAutoApprovalStore()
      .load()
      .catch(() => undefined);
    void useUserProfileStore()
      .reload()
      .catch(() => undefined);
  }

  async function loadCloudWorkspaces(): Promise<void> {
    if (!isCloud.value) return;
    const result = await api()
      ?.cloudWorkspaces()
      .catch(() => undefined);
    // Offline, what was read before is still the best answer.
    if (result?.ok) cloudWorkspaces.value = result.workspaces;
  }

  function projectStatus(projectId: string): ProjectSyncStatus | undefined {
    return status.value?.projects.find(
      (project) => project.projectId === projectId,
    );
  }

  /** Setting up, or managing, how a project syncs. */
  function openProject(projectId: string): void {
    isDetailsOpen.value = false;
    openedProjectId.value = projectId;
    isProjectOpen.value = true;
  }

  /** Signed out, goes to where one signs in instead, and returns false. */
  function openProjectOrSignIn(projectId: string): boolean {
    const canOpen = useAldineAccountStore().isSignedIn || isCloud.value;
    if (canOpen) openProject(projectId);
    else openSettings();
    return canOpen;
  }

  function openSettings(): void {
    isDetailsOpen.value = false;
    isProjectOpen.value = false;
    settingsRequests.value += 1;
  }

  async function refresh(): Promise<void> {
    const next = await api()?.refresh();
    if (next) status.value = next;
  }

  return {
    appliedRevision,
    cloudWorkspaces,
    connect,
    hasProjects,
    hasSettings,
    indicator,
    isAvailable,
    isCloud,
    isDetailsOpen,
    isInSidebar,
    isOn,
    isProjectOpen,
    loadCloudWorkspaces,
    openedProjectId,
    openProject,
    openProjectOrSignIn,
    openSettings,
    projectStatus,
    refresh,
    settingsRequests,
    status,
    wantsSettingsChoice,
  };
});

if (import.meta.hot)
  import.meta.hot.accept(acceptHMRUpdate(useAccountSyncStore, import.meta.hot));
