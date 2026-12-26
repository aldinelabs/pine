import { computed, ref } from "vue";
import { defineStore } from "pinia";
import type { PineUpdateState } from "@/shared/updates";

/**
 * Where updating Pine stands. The main process checks, downloads and installs;
 * every window shows the same state and passes on what the user asks for.
 */
export const useUpdaterStore = defineStore("updater", () => {
  const state = ref<PineUpdateState>({ automatic: true, phase: "idle" });
  const phase = computed(() => state.value.phase);
  const update = computed(() => state.value.update);
  const failure = computed(() => state.value.failure);
  const isAutomatic = computed(() => state.value.automatic);
  const updatedNotes = computed(() => state.value.updatedNotes);
  const progress = computed(() => state.value.progress);
  const percent = computed(() => state.value.progress?.percent ?? 0);
  const isAvailable = computed(() => update.value !== undefined);
  /**
   * Whether the sidebar mentions the update. What Pine sees to by itself, such
   * as trying a failed download again, needs no attention.
   */
  const isInSidebar = computed(
    () =>
      isAvailable.value && (phase.value !== "available" || !isAutomatic.value),
  );
  const isDialogOpen = ref(false);
  let initialized = false;
  const isChecking = ref(false);
  // Whether the latest check could not reach the release feed.
  const checkFailed = ref(false);
  let pendingCheck: Promise<void> | undefined;
  // Settings › About runs its own check once it shows, so the result appears
  // there; the title bar version asks for that before opening it.
  const isAboutCheckRequested = ref(false);

  /** Checks now, and has a found update downloaded if that is automatic. */
  function check(): Promise<void> {
    if (pendingCheck) return pendingCheck;
    const checkForUpdate = window.pine?.checkForUpdate;
    if (typeof checkForUpdate !== "function") return Promise.resolve();
    isChecking.value = true;
    pendingCheck = (async () => {
      try {
        await checkForUpdate();
        checkFailed.value = false;
      } catch {
        // The last known release stays on offer.
        checkFailed.value = true;
      } finally {
        await refresh();
        isChecking.value = false;
        pendingCheck = undefined;
      }
    })();
    return pendingCheck;
  }

  async function refresh(): Promise<void> {
    const current = await window.pine
      ?.getUpdateState?.()
      .catch(() => undefined);
    if (current) state.value = current;
  }

  function requestAboutCheck(): void {
    isAboutCheckRequested.value = true;
  }

  /** Whether Settings › About should check now; answers yes once. */
  function takeAboutCheckRequest(): boolean {
    const requested = isAboutCheckRequested.value;
    isAboutCheckRequested.value = false;
    return requested;
  }

  async function checkAndOpenDialog(): Promise<void> {
    await check();
    isDialogOpen.value = isAvailable.value;
  }

  function initialize(): void {
    if (initialized) return;
    initialized = true;
    window.pine?.onUpdateEvent?.((event) => {
      state.value =
        event.type === "state"
          ? event.state
          : { ...state.value, progress: event.progress };
    });
    window.addEventListener("online", () => {
      void window.pine?.checkForUpdateOnline?.();
    });
    void refresh();
  }

  async function download(): Promise<void> {
    await window.pine?.downloadUpdate?.();
  }

  async function install(): Promise<void> {
    // The state says why it failed.
    await window.pine?.installUpdate?.().catch(() => undefined);
  }

  async function setAutomatic(automatic: boolean): Promise<void> {
    await window.pine?.setAutomaticUpdates?.(automatic);
  }

  async function dismissUpdatedNotes(): Promise<void> {
    await window.pine?.dismissUpdateNotes?.();
  }

  return {
    check,
    checkAndOpenDialog,
    checkFailed,
    dismissUpdatedNotes,
    download,
    failure,
    initialize,
    install,
    isAboutCheckRequested,
    isAutomatic,
    isAvailable,
    isChecking,
    isDialogOpen,
    isInSidebar,
    percent,
    phase,
    progress,
    requestAboutCheck,
    setAutomatic,
    state,
    takeAboutCheckRequest,
    update,
    updatedNotes,
  };
});
