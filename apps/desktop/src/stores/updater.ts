import { computed, ref } from "vue";
import { defineStore } from "pinia";
import type { PineUpdateInfo } from "@/shared/updates";

export type UpdatePhase =
  "idle" | "available" | "downloading" | "ready" | "installing" | "error";

export const useUpdaterStore = defineStore("updater", () => {
  const phase = ref<UpdatePhase>("idle");
  const update = ref<PineUpdateInfo>();
  const progress = ref(0);
  /** Bytes of the running or interrupted download, once it has started. */
  const downloaded = ref<{ total: number; transferred: number }>();
  const error = ref<string>();
  // Shared so the title bar notice and the first-found prompt open one dialog.
  const isDialogOpen = ref(false);
  const isAvailable = computed(() => update.value !== undefined);
  let initialized = false;
  const isChecking = ref(false);
  // Whether the latest check could not reach the release feed.
  const checkFailed = ref(false);
  let pendingCheck: Promise<void> | undefined;
  // Settings › About runs its own check once it shows, so the result appears
  // there; the title bar version asks for that before opening it.
  const isAboutCheckRequested = ref(false);

  function check(): Promise<void> {
    if (pendingCheck) return pendingCheck;
    const checkForUpdate = window.pine?.checkForUpdate;
    // Keep the release tied to an in-flight download or installation.
    if (
      typeof checkForUpdate !== "function" ||
      phase.value === "downloading" ||
      phase.value === "installing"
    )
      return Promise.resolve();
    isChecking.value = true;
    pendingCheck = (async () => {
      try {
        const result = await checkForUpdate();
        checkFailed.value = false;
        if (result.status === "available") {
          if (update.value?.version !== result.update.version) {
            phase.value = "available";
            progress.value = 0;
            downloaded.value = undefined;
            error.value = undefined;
          }
          update.value = result.update;
        } else {
          update.value = undefined;
          phase.value = "idle";
          progress.value = 0;
          error.value = undefined;
        }
      } catch {
        checkFailed.value = true;
        // Background failures leave the last known release available.
      } finally {
        isChecking.value = false;
        pendingCheck = undefined;
      }
    })();
    return pendingCheck;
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

  async function openDialog(): Promise<void> {
    await check();
    isDialogOpen.value = isAvailable.value;
  }

  function initialize(): void {
    if (initialized) return;
    initialized = true;
    window.pine?.onUpdateEvent?.((event) => {
      if (event.type === "download-progress") {
        phase.value = "downloading";
        progress.value = event.percent;
        downloaded.value = {
          total: event.totalBytes,
          transferred: event.transferredBytes,
        };
      } else if (event.type === "download-ready") {
        phase.value = "ready";
        progress.value = 100;
      } else {
        phase.value = "error";
        error.value = event.message;
      }
    });
    void check();
    window.setInterval(() => void check(), 2 * 60 * 60_000);
  }

  async function download(): Promise<void> {
    if (typeof window.pine?.downloadUpdate !== "function") return;
    phase.value = "downloading";
    progress.value = 0;
    downloaded.value = undefined;
    error.value = undefined;
    try {
      await window.pine.downloadUpdate();
    } catch (cause) {
      phase.value = "error";
      error.value = String(cause);
    }
  }

  async function install(): Promise<void> {
    if (typeof window.pine?.installUpdate !== "function") return;
    phase.value = "installing";
    error.value = undefined;
    try {
      await window.pine.installUpdate();
    } catch (cause) {
      phase.value = "error";
      error.value = String(cause);
    }
  }

  return {
    check,
    checkFailed,
    download,
    downloaded,
    error,
    initialize,
    install,
    isAboutCheckRequested,
    isAvailable,
    isChecking,
    isDialogOpen,
    openDialog,
    phase,
    progress,
    requestAboutCheck,
    takeAboutCheckRequest,
    update,
  };
});
