import { CloudIcon, LaptopIcon, MonitorIcon } from "@lucide/vue";
import {
  computed,
  onScopeDispose,
  ref,
  shallowRef,
  watch,
  type Component,
} from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { usePlanFeature } from "@/composables/usePlanFeature";
import { frameSettings, isConversationFrame } from "@/lib/conversationFrame";
import type { CloudStatus } from "@/shared/pineCloud";
import { isTemporaryWorkspace } from "@/shared/projects";
import type {
  EnvironmentsResult,
  SessionMoveProblem,
  WorkEnvironment,
} from "@/shared/sessionMoves";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAccountFlagsStore } from "@/stores/accountFlags";
import { useOctavoOfferStore } from "@/stores/octavoOffer";

/** Long enough to be read, short enough to notice a device coming online. */
const REFRESH_MS = 10_000;

export function deviceIcon(kind: WorkEnvironment["kind"]): Component {
  return kind === "cloud" ? CloudIcon : MonitorIcon;
}

export function environmentIcon(environment: WorkEnvironment): Component {
  return environment.isThisDevice && environment.kind !== "cloud"
    ? LaptopIcon
    : deviceIcon(environment.kind);
}

/** What there is to say of Pine Cloud, apart from whether it is reached. */
export function cloudStateOf(
  cloud: CloudStatus | undefined,
): "used-up" | "not-started" | "waking" | "locked" | "asleep" | undefined {
  switch (cloud?.state) {
    case undefined:
      return undefined;
    case "empty":
      return "used-up";
    case "failed":
      return "not-started";
    case "waking":
      return "waking";
    default:
      if (cloud?.isLocked) return "locked";
      return cloud?.state === "awake" ? undefined : "asleep";
  }
}

/** In plain words why something did not work with a device. */
export function useDeviceProblem() {
  const { t } = useI18n();
  return function deviceProblem(
    problem: SessionMoveProblem | "browser",
    device: string,
    isCloud: boolean,
  ): string {
    // Nobody opens Pine there, or adds a project to it.
    if (isCloud && (problem === "offline" || problem === "no-workspace"))
      return t(`environments.problems.cloud-${problem}`);
    return t(`environments.problems.${problem}`, { device });
  };
}

/** Tells why a conversation did not move; asking to end tasks is a dialog. */
export function useMoveProblem() {
  const { t } = useI18n();
  const deviceProblem = useDeviceProblem();
  return function reportMoveProblem(
    problem: SessionMoveProblem,
    device: string,
    isCloud: boolean,
  ): void {
    // Asked for by the person.
    if (problem === "cancelled") return;
    toast.error(t("environments.moveFailed"), {
      description: deviceProblem(problem, device, isCloud),
    });
  };
}

/**
 * Where a conversation can work: on this device, on another one of the
 * account, or in Pine Cloud. Empty when there is nothing to choose.
 */
export function useEnvironments(options: {
  projectId: () => string;
  /** Absent for a draft. */
  sessionId: () => string | undefined;
  /** Whether the menu shows; what it lists is then kept up to date. */
  isOpen: () => boolean;
  isRunning: () => boolean;
  /** Not every composer belongs to a project of this window. */
  isAvailable: () => boolean;
  /** The conversation is in YOLO, so background tasks end without asking. */
  neverAsks: () => boolean;
  /** The draft goes on in the environment that was chosen. */
  startOn: (environment: WorkEnvironment) => void;
  /** The device a conversation is on, unless it is this one. */
  onDevice?: () => string;
  /** The draft cannot leave the device it is on. */
  isDraftHeld?: () => boolean;
  /** The conversation has left for another device. */
  onMoved?: (environment: WorkEnvironment) => void;
  /** Without it, a run cannot be stopped from here. */
  abort?: () => void;
}) {
  const { t } = useI18n();
  const accountSync = useAccountSyncStore();
  const accountFlags = useAccountFlagsStore();
  void accountFlags.connect();
  const isAvailable = () => accountFlags.hasCloud && options.isAvailable();
  const offer = useOctavoOfferStore();
  /** The plans that moving and Pine Cloud need, where this account's lacks. */
  const neededSync = usePlanFeature("projectSync");
  const neededCloud = usePlanFeature("pineCloud");
  const reportMoveProblem = useMoveProblem();
  const result = shallowRef<EnvironmentsResult>({ environments: [] });
  /** Whether `result` says what can be done with this conversation now. */
  const isChecked = ref(false);
  const isFixing = ref(false);
  /** The device a move waits to go to until the person agrees. */
  const pendingMove = shallowRef<WorkEnvironment>();
  const asksAboutTasks = ref(false);
  let sequence = 0;

  async function refresh(checks = true): Promise<void> {
    const current = ++sequence;
    const api = window.pine?.sessionMoves;
    if (!api || !isAvailable()) {
      result.value = { environments: [] };
      return;
    }
    if (isConversationFrame()) {
      // The window around the page knows the devices, and has their menu.
      const device = frameSettings.value?.device;
      result.value = {
        environments: device
          ? [{ id: "frame", ...device, isThisDevice: false }]
          : [],
      };
      return;
    }
    const sessionId = checks ? options.sessionId() : undefined;
    const onDevice = options.sessionId() ? options.onDevice?.() : undefined;
    const next = await api
      .environments({
        projectId: options.projectId(),
        ...(sessionId ? { sessionId } : {}),
        ...(onDevice ? { onDevice } : {}),
      })
      .catch(() => undefined);
    if (current !== sequence || !next) return;
    result.value = next;
    isChecked.value = checks || !options.sessionId();
  }

  // Which devices there are is known before the menu opens; what they would
  // say about this conversation is only asked once it does.
  watch(
    [options.projectId, options.sessionId, isAvailable],
    () => {
      isChecked.value = false;
      void refresh(false);
    },
    { immediate: true },
  );
  let timer: ReturnType<typeof setInterval> | undefined;
  watch(options.isOpen, (isOpen) => {
    clearInterval(timer);
    if (!isOpen) return;
    isChecked.value = false;
    void refresh();
    timer = setInterval(() => void refresh(), REFRESH_MS);
  });
  if (isConversationFrame()) watch(frameSettings, () => void refresh());
  watch(options.isRunning, () => {
    if (options.isOpen()) void refresh();
  });
  onScopeDispose(() => {
    clearInterval(timer);
    sequence += 1;
  });

  const environments = computed(() => result.value.environments);
  const isCurrent = ({ id, isThisDevice }: WorkEnvironment): boolean => {
    if (isConversationFrame()) return true;
    const onDevice = options.onDevice?.();
    return onDevice ? id === onDevice : isThisDevice;
  };
  const current = computed(() => environments.value.find(isCurrent));
  const others = computed(() =>
    environments.value.filter((environment) => !isCurrent(environment)),
  );
  const isDraftHeld = computed(
    () => !options.sessionId() && !!options.isDraftHeld?.(),
  );
  const blocker = computed(() => result.value.blocker);

  function nameOf(environment: WorkEnvironment): string {
    if (environment.isThisDevice) return t("environments.thisDevice");
    return environment.kind === "cloud"
      ? t("environments.cloud")
      : environment.name;
  }

  /** For the button, which has little room. */
  function shortNameOf(environment: WorkEnvironment): string {
    if (environment.isThisDevice) return t("environments.short.thisDevice");
    return environment.kind === "cloud"
      ? t("environments.short.cloud")
      : environment.name;
  }

  /** What stands below a device's name. */
  function detailOf(environment: WorkEnvironment): string {
    if (environment.isThisDevice) return environment.name;
    const state = cloudStateOf(environment.cloud);
    if (!isCurrent(environment) && environment.problem)
      return t(`environments.unavailable.${environment.problem}`);
    if (state === "asleep") return t("environments.wakesWhenUsed");
    if (state === "waking" || state === "not-started")
      return t(`environments.cloudState.${state}`);
    if (isCurrent(environment)) return t("environments.available");
    return isChecked.value
      ? t("environments.available")
      : t("environments.checking");
  }

  /** Moving goes through the project in the cloud, which a plan may lack. */
  const planForMove = computed(() =>
    (blocker.value === "no-sync" &&
      !isTemporaryWorkspace(options.projectId())) ||
    blocker.value === "not-synced"
      ? neededSync.value
      : undefined,
  );

  /** Pine Cloud, listed for its plan where this account does not have it. */
  const lockedCloud = computed(() =>
    environments.value.length > 0 &&
    !isConversationFrame() &&
    !environments.value.some(({ kind }) => kind === "cloud")
      ? neededCloud.value
      : undefined,
  );

  function viewPlans(plan: string): void {
    offer.shown = plan;
  }

  /** The step that lets the conversation leave, if one click is enough. */
  const fix = computed(() => {
    if (planForMove.value) return "plans" as const;
    switch (blocker.value) {
      case "running":
        return options.abort ? ("stop" as const) : undefined;
      case "not-synced":
        return "sync" as const;
      case "no-sync":
        return options.onDevice || isTemporaryWorkspace(options.projectId())
          ? undefined
          : ("set-up" as const);
      case "key-untrusted":
        // Only the person at the device it is about can confirm it.
        return options.onDevice?.() || isConversationFrame()
          ? undefined
          : ("confirm-key" as const);
      default:
        return undefined;
    }
  });

  const blockerText = computed(() => {
    if (!blocker.value) return undefined;
    if (planForMove.value) return planForMove.value.notice;
    return blocker.value === "no-sync" &&
      isTemporaryWorkspace(options.projectId())
      ? t("environments.blockers.no-project")
      : t(`environments.blockers.${blocker.value}`);
  });

  async function applyFix(): Promise<void> {
    if (isFixing.value) return;
    if (planForMove.value) {
      viewPlans(planForMove.value.plan);
      return;
    }
    if (fix.value === "set-up") {
      accountSync.openProject(options.projectId());
      return;
    }
    if (fix.value === "confirm-key") {
      accountSync.openSettings();
      return;
    }
    if (fix.value === "stop") {
      options.abort?.();
      return;
    }
    if (fix.value !== "sync") return;
    isFixing.value = true;
    try {
      const { ok } = (await window.pine.sessionMoves?.syncNow(
        options.projectId(),
        options.onDevice?.(),
      )) ?? { ok: false };
      if (!ok) toast.error(t("environments.syncFailed"));
      await refresh();
    } finally {
      isFixing.value = false;
    }
  }

  async function move(
    environment: WorkEnvironment,
    endsTasks = options.neverAsks(),
  ): Promise<void> {
    const sessionId = options.sessionId();
    if (!sessionId) return;
    const onDevice = options.onDevice?.();
    const moved = await window.pine.sessionMoves
      ?.move({
        projectId: options.projectId(),
        sessionId,
        deviceId: environment.id,
        ...(endsTasks ? { endsTasks } : {}),
        ...(onDevice ? { onDevice } : {}),
      })
      .catch(() => ({ ok: false as const, problem: "failed" as const }));
    if (!moved) return;
    if (moved.ok) {
      options.onMoved?.(environment);
      return;
    }
    if (moved.problem === "background-tasks") {
      pendingMove.value = environment;
      asksAboutTasks.value = true;
    } else
      reportMoveProblem(
        moved.problem,
        nameOf(environment),
        environment.kind === "cloud",
      );
  }

  /** The person agreed that the background tasks end. */
  function confirmMove(): void {
    const environment = pendingMove.value;
    if (environment) void move(environment, true);
  }

  function choose(environment: WorkEnvironment): void {
    if (isCurrent(environment) || environment.problem) return;
    if (options.sessionId()) void move(environment);
    else if (!isDraftHeld.value) options.startOn(environment);
  }

  return {
    applyFix,
    asksAboutTasks,
    blocker,
    blockerText,
    choose,
    confirmMove,
    current,
    detailOf,
    environments,
    fix,
    isChecked,
    isCurrent,
    isDraftHeld,
    isFixing,
    lockedCloud,
    nameOf,
    shortNameOf,
    others,
    refresh,
    viewPlans,
  };
}
