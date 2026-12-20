import { defineStore } from "pinia";
import { computed, ref } from "vue";
import type {
  AldineAccountPage,
  AldineAccountProblem,
  AldineAccountStatus,
  OctavoPlanUsage,
  SignInAldineAccountRequest,
} from "@/shared/aldineAccount";
import { useModelsStore } from "@/stores/models";

/** Octavo settles use with a delay, so asking more often tells nothing. */
const FRESH_FOR_MS = 30_000;

/** The signed-in Aldine Account and its Octavo plan; never any token. */
export const useAldineAccountStore = defineStore("aldineAccount", () => {
  const modelsStore = useModelsStore();
  /** Null until Pine has said whether there are accounts. */
  const status = ref<AldineAccountStatus | null>(null);
  const usage = ref<OctavoPlanUsage | null>(null);
  const usageUpdatedAt = ref<number | null>(null);
  const usageProblem = ref<AldineAccountProblem | null>(null);
  const isLoadingUsage = ref(false);
  let stopListening: (() => void) | undefined;
  let usageRequest = 0;

  const isAvailable = computed(
    () => status.value !== null && status.value.state !== "unavailable",
  );
  const isSignedIn = computed(() => status.value?.state === "signed-in");

  /** Reads the status once, then follows it. */
  async function connect(): Promise<void> {
    const api = window.pine?.aldineAccount;
    if (stopListening || !api) return;
    stopListening = api.onChanged(apply);
    try {
      apply(await api.status());
    } catch {
      // An older Pine behind a newer page knows no accounts.
      status.value ??= { state: "unavailable" };
    }
  }

  function apply(next: AldineAccountStatus): void {
    const wasSignedIn = isSignedIn.value;
    const isFirst = status.value === null;
    status.value = next;
    if (wasSignedIn === isSignedIn.value) return;
    resetUsage();
    // Octavo's models came or went with the account.
    if (!isFirst) void modelsStore.load().catch(() => undefined);
  }

  function resetUsage(): void {
    usageRequest += 1;
    usage.value = null;
    usageUpdatedAt.value = null;
    usageProblem.value = null;
    isLoadingUsage.value = false;
  }

  /** Reads the usage unless it is recent; a failure keeps the last figures. */
  async function loadUsage({ force = false } = {}): Promise<void> {
    const api = window.pine?.aldineAccount;
    if (!api || !isSignedIn.value) return;
    const isFresh =
      usageUpdatedAt.value !== null &&
      Date.now() - usageUpdatedAt.value < FRESH_FOR_MS;
    if (!force && (isLoadingUsage.value || (isFresh && !usageProblem.value)))
      return;
    const request = ++usageRequest;
    isLoadingUsage.value = true;
    try {
      const result = await api.usage();
      if (request !== usageRequest) return;
      if (result.status === "ready") {
        usage.value = result.usage;
        usageUpdatedAt.value = Date.now();
        usageProblem.value = null;
      } else
        usageProblem.value =
          result.status === "failed" ? result.problem : "signed-out";
    } catch {
      if (request === usageRequest) usageProblem.value = "failed";
    } finally {
      if (request === usageRequest) isLoadingUsage.value = false;
    }
  }

  /** Resolves to what went wrong, or undefined. */
  async function signIn(
    request: SignInAldineAccountRequest,
  ): Promise<AldineAccountProblem | undefined> {
    const result = await window.pine.aldineAccount?.signIn(request);
    return !result || result.ok ? undefined : result.problem;
  }

  async function cancelSignIn(): Promise<void> {
    await window.pine.aldineAccount?.cancelSignIn();
  }

  /** Resolves to whether the account service confirmed it. */
  async function signOut(): Promise<boolean> {
    const result = await window.pine.aldineAccount?.signOut();
    return result?.revoked ?? true;
  }

  async function openPage(
    page: AldineAccountPage,
  ): Promise<AldineAccountProblem | undefined> {
    const result = await window.pine.aldineAccount?.openPage(page);
    return !result || result.ok ? undefined : result.problem;
  }

  return {
    status,
    usage,
    usageUpdatedAt,
    usageProblem,
    isLoadingUsage,
    isAvailable,
    isSignedIn,
    connect,
    loadUsage,
    signIn,
    cancelSignIn,
    signOut,
    openPage,
  };
});
