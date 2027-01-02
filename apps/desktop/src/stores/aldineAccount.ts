import { useEventListener } from "@vueuse/core";
import { defineStore } from "pinia";
import { computed, onScopeDispose, ref } from "vue";
import type {
  AldineAccountCreditPacks,
  AldineAccountPage,
  AldineAccountPlanPreview,
  AldineAccountProblem,
  AldineAccountReferralsResult,
  AldineAccountResult,
  AldineAccountStatus,
  OctavoPlanDiscount,
  OctavoPlanUsage,
  OctavoReferrals,
  SignInAldineAccountRequest,
} from "@/shared/aldineAccount";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useModelsStore } from "@/stores/models";
import { useOctavoSetupStore } from "@/stores/octavoSetup";

/** Octavo settles use with a delay, so asking more often tells nothing. */
const FRESH_FOR_MS = 30_000;
/** How long after opening a payment page a return to Pine looks for a change. */
const WATCH_PLAN_FOR_MS = 60 * 60_000;
/** How long after opening the account page a return to Pine reads it again. */
const WATCH_ACCOUNT_FOR_MS = 60 * 60_000;
/** Octavo hears of a payment a little after the person does. */
const PLAN_RECHECKS_MS = [3_000, 10_000, 30_000];

/** The signed-in Aldine Account and its Octavo plan; never any token. */
export const useAldineAccountStore = defineStore("aldineAccount", () => {
  const modelsStore = useModelsStore();
  /** Null until Pine has said whether there are accounts. */
  const status = ref<AldineAccountStatus | null>(null);
  const usage = ref<OctavoPlanUsage | null>(null);
  const usageUpdatedAt = ref<number | null>(null);
  const usageProblem = ref<AldineAccountProblem | null>(null);
  const isLoadingUsage = ref(false);
  /** Null until Octavo told of them; kept for when the settings open again. */
  const referrals = ref<OctavoReferrals | null>(null);
  const isPlanClosed = computed(() => usage.value?.closed === true);
  /** An Octavo that tells no credits sells none; taken as sold until told. */
  const hasCredits = computed(() =>
    usage.value ? usage.value.credits !== undefined : !usageProblem.value,
  );
  /** The plan was changed here, and Octavo does not tell of it yet. */
  const isPlanUpdating = ref(false);
  let stopListening: (() => void) | undefined;
  let usageRequest = 0;
  let referralsRequest = 0;
  /**
   * The plan and credits before something that may change them. A change made
   * here says which plan it `wanted`, as resuming and upgrading can show one
   * after the other.
   */
  let watched:
    | {
        plan: string;
        credits: number;
        until: number;
        wanted?: string;
      }
    | undefined;
  /** Until when the person may be changing their name or picture. */
  let accountPageUntil = 0;
  let recheck: ReturnType<typeof setTimeout> | undefined;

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
    const { trialStartedAt } = status.value ?? {};
    status.value = next;
    if (wasSignedIn === isSignedIn.value) {
      // A message just began the trial, in this window or another.
      if (next.trialStartedAt && next.trialStartedAt !== trialStartedAt)
        void loadUsage({ force: true });
      return;
    }
    resetUsage();
    // Octavo's models came or went with the account.
    if (!isFirst) void modelsStore.load().catch(() => undefined);
  }

  function resetUsage(): void {
    usageRequest += 1;
    referralsRequest += 1;
    watched = undefined;
    isPlanUpdating.value = false;
    clearTimeout(recheck);
    usage.value = null;
    usageUpdatedAt.value = null;
    usageProblem.value = null;
    isLoadingUsage.value = false;
    referrals.value = null;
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
        const before = usage.value;
        usage.value = result.usage;
        usageUpdatedAt.value = Date.now();
        usageProblem.value = null;
        // A trial comes and goes without anything being bought.
        if (before?.trial && before.plan !== result.usage.plan) planChanged();
      } else
        usageProblem.value =
          result.status === "failed" ? result.problem : "signed-out";
    } catch {
      if (request === usageRequest) usageProblem.value = "failed";
    } finally {
      if (request === usageRequest) isLoadingUsage.value = false;
    }
  }

  function planState(): string {
    return JSON.stringify([usage.value?.plan, usage.value?.subscription]);
  }

  /** Whether the subscription goes on, with this plan from the next renewal. */
  function renewsAs(wanted: string): boolean {
    const { plan, subscription } = usage.value ?? {};
    return !subscription?.endsAt && (subscription?.nextPlan ?? plan) === wanted;
  }

  /** Back from the browser, where the person may have bought or changed a plan. */
  useEventListener(window, "focus", () => {
    clearTimeout(recheck);
    if (watched) void followPlan();
    // Reading the usage has Pine read the name and picture as well.
    else if (Date.now() < accountPageUntil) void loadUsage({ force: true });
    else if (usageUpdatedAt.value !== null) void loadUsage();
  });
  onScopeDispose(() => clearTimeout(recheck));

  /** Another plan can come with other models, sync and Pine Cloud. */
  function planChanged(): void {
    void modelsStore.load().catch(() => undefined);
    void useAccountSyncStore()
      .refresh()
      .catch(() => undefined);
  }

  async function followPlan(attempt = 0): Promise<void> {
    await loadUsage({ force: true });
    if (!watched) return;
    // Fewer credits only tell of their use.
    if (
      watched.wanted
        ? renewsAs(watched.wanted)
        : planState() !== watched.plan ||
          (usage.value?.credits ?? 0) > watched.credits
    ) {
      watched = undefined;
      isPlanUpdating.value = false;
      planChanged();
    } else if (Date.now() > watched.until) {
      watched = undefined;
      isPlanUpdating.value = false;
    } else if (attempt < PLAN_RECHECKS_MS.length) {
      clearTimeout(recheck);
      recheck = setTimeout(
        () => void followPlan(attempt + 1),
        PLAN_RECHECKS_MS[attempt],
      );
    } else isPlanUpdating.value = false;
  }

  /** Resolves to what went wrong, or undefined. */
  async function signIn(
    request: SignInAldineAccountRequest,
  ): Promise<AldineAccountProblem | undefined> {
    const result = await window.pine.aldineAccount?.signIn(request);
    // Only in the window that asked for it, and without holding up the page.
    if (result?.ok)
      void useOctavoSetupStore()
        .offer()
        .catch(() => undefined);
    return !result || result.ok ? undefined : result.problem;
  }

  async function cancelSignIn(): Promise<void> {
    await window.pine.aldineAccount?.cancelSignIn();
  }

  /** Resolves to whether the account service confirmed it. */
  async function signOut(): Promise<boolean> {
    useOctavoSetupStore().dismiss();
    const result = await window.pine.aldineAccount?.signOut();
    return result?.revoked ?? true;
  }

  async function openPage(
    page: AldineAccountPage,
  ): Promise<AldineAccountProblem | undefined> {
    const plan = planState();
    const result = await window.pine.aldineAccount?.openPage(page);
    if (result?.ok) {
      if (page === "account")
        accountPageUntil = Date.now() + WATCH_ACCOUNT_FOR_MS;
      else watchPlan(plan);
    }
    return problemIn(result);
  }

  async function checkout(
    wanted: string,
  ): Promise<AldineAccountProblem | undefined> {
    const plan = planState();
    const result = await window.pine.aldineAccount?.checkout(wanted);
    if (result?.ok) watchPlan(plan);
    return problemIn(result);
  }

  async function previewPlan(
    wanted: string,
  ): Promise<AldineAccountPlanPreview> {
    return (
      (await window.pine.aldineAccount?.previewPlan(wanted)) ?? {
        ok: false,
        problem: "failed",
      }
    );
  }

  /** Changes the plan and looks for the change until Octavo shows it. */
  async function changePlan(
    wanted: string,
  ): Promise<AldineAccountProblem | undefined> {
    const plan = planState();
    const result = await window.pine.aldineAccount?.changePlan(wanted);
    const problem = problemIn(result);
    if (result?.ok || problem === "plan-change-unknown") {
      clearTimeout(recheck);
      watchPlan(plan);
      if (watched) watched.wanted = wanted;
      isPlanUpdating.value = true;
      await followPlan();
    }
    return problem;
  }

  /** The plans that cost this account less, by `id`. */
  async function planDiscounts(): Promise<Record<string, OctavoPlanDiscount>> {
    try {
      return (await window.pine.aldineAccount?.planDiscounts()) ?? {};
    } catch {
      // An older Pine behind a newer page cannot tell.
      return {};
    }
  }

  async function creditPacks(): Promise<AldineAccountCreditPacks> {
    return (
      (await window.pine.aldineAccount?.creditPacks()) ?? {
        ok: false,
        problem: "failed",
      }
    );
  }

  async function buyCredits(
    credits: number,
  ): Promise<AldineAccountProblem | undefined> {
    const plan = planState();
    const before = usage.value?.credits;
    const result = await window.pine.aldineAccount?.buyCredits(credits);
    if (result?.ok) watchPlan(plan, before);
    return problemIn(result);
  }

  /** Reads whom the account invited; a failure keeps what was read before. */
  async function loadReferrals(): Promise<void> {
    await readReferrals(() => window.pine.aldineAccount?.referrals());
  }

  /** Makes the link to invite friends. */
  function createReferralLink(): Promise<AldineAccountProblem | undefined> {
    return readReferrals(() => window.pine.aldineAccount?.createReferralLink());
  }

  async function readReferrals(
    read: () => Promise<AldineAccountReferralsResult> | undefined,
  ): Promise<AldineAccountProblem | undefined> {
    const request = ++referralsRequest;
    try {
      const result = await read();
      if (request !== referralsRequest || !isSignedIn.value) return undefined;
      if (!result?.ok) return result?.problem ?? "failed";
      referrals.value = result.referrals;
      return undefined;
    } catch {
      // An older Pine behind a newer page knows of no friends.
      return "failed";
    }
  }

  function watchPlan(plan: string, credits = usage.value?.credits ?? 0): void {
    watched = { plan, credits, until: Date.now() + WATCH_PLAN_FOR_MS };
  }

  function problemIn(
    result: AldineAccountResult | undefined,
  ): AldineAccountProblem | undefined {
    return !result || result.ok ? undefined : result.problem;
  }

  return {
    status,
    usage,
    usageUpdatedAt,
    usageProblem,
    isLoadingUsage,
    referrals,
    isAvailable,
    isSignedIn,
    isPlanClosed,
    hasCredits,
    isPlanUpdating,
    connect,
    loadUsage,
    signIn,
    cancelSignIn,
    signOut,
    openPage,
    checkout,
    previewPlan,
    changePlan,
    planDiscounts,
    creditPacks,
    buyCredits,
    loadReferrals,
    createReferralLink,
  };
});
