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
import type { PineApprovalMode } from "@/shared/agent";
import type { PineAttachment } from "@/shared/attachments";
import { isTemporaryWorkspace } from "@/shared/projects";
import type {
  EnvironmentsResult,
  SessionMoveProblem,
  WorkEnvironment,
} from "@/shared/sessionMoves";

/** Long enough to be read, short enough to notice a device coming online. */
const REFRESH_MS = 10_000;

export function environmentIcon(environment: WorkEnvironment): Component {
  if (environment.kind === "cloud") return CloudIcon;
  return environment.isThisDevice ? LaptopIcon : MonitorIcon;
}

/** Tells why a conversation did not move; asking to end tasks is a dialog. */
export function useMoveProblem() {
  const { t } = useI18n();
  return function reportMoveProblem(
    problem: SessionMoveProblem,
    device: string,
  ): void {
    // Asked for by the person.
    if (problem === "cancelled") return;
    toast.error(t("environments.moveFailed"), {
      description: t(`environments.problems.${problem}`, { device }),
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
  approvalMode: () => PineApprovalMode;
  takeDraft: () => { text: string; attachments: PineAttachment[] };
  clearDraft: () => void;
  abort: () => void;
}) {
  const { t } = useI18n();
  const reportMoveProblem = useMoveProblem();
  const result = shallowRef<EnvironmentsResult>({ environments: [] });
  /** Whether `result` says what can be done with this conversation now. */
  const isChecked = ref(false);
  const isFixing = ref(false);
  const isSending = ref(false);
  /** The device a move waits to go to until the person agrees. */
  const pendingMove = shallowRef<WorkEnvironment>();
  const asksAboutTasks = ref(false);
  let sequence = 0;

  async function refresh(checks = true): Promise<void> {
    const current = ++sequence;
    const api = window.pine?.sessionMoves;
    if (!api || !options.isAvailable()) {
      result.value = { environments: [] };
      return;
    }
    const sessionId = checks ? options.sessionId() : undefined;
    const next = await api
      .environments({
        projectId: options.projectId(),
        ...(sessionId ? { sessionId } : {}),
      })
      .catch(() => undefined);
    if (current !== sequence || !next) return;
    result.value = next;
    isChecked.value = checks || !options.sessionId();
  }

  // Which devices there are is known before the menu opens; what they would
  // say about this conversation is only asked once it does.
  watch(
    [options.projectId, options.sessionId, options.isAvailable],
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
  watch(options.isRunning, () => {
    if (options.isOpen()) void refresh();
  });
  onScopeDispose(() => {
    clearInterval(timer);
    sequence += 1;
  });

  const environments = computed(() => result.value.environments);
  const current = computed(() =>
    environments.value.find(({ isThisDevice }) => isThisDevice),
  );
  const others = computed(() =>
    environments.value.filter(({ isThisDevice }) => !isThisDevice),
  );
  const blocker = computed(() => result.value.blocker);

  function nameOf(environment: WorkEnvironment): string {
    if (environment.isThisDevice) return t("environments.thisDevice");
    return environment.kind === "cloud"
      ? t("environments.cloud")
      : environment.name;
  }

  /** What stands below a device's name. */
  function detailOf(environment: WorkEnvironment): string {
    if (environment.isThisDevice) return environment.name;
    if (environment.problem)
      return t(`environments.unavailable.${environment.problem}`);
    return isChecked.value
      ? t("environments.available")
      : t("environments.checking");
  }

  /** The step that lets the conversation leave, if one click is enough. */
  const fix = computed(() => {
    switch (blocker.value) {
      case "running":
        return "stop" as const;
      case "not-synced":
        return "sync" as const;
      case "no-sync":
        return isTemporaryWorkspace(options.projectId())
          ? undefined
          : ("set-up" as const);
      default:
        return undefined;
    }
  });

  const blockerText = computed(() => {
    if (!blocker.value) return undefined;
    return blocker.value === "no-sync" &&
      isTemporaryWorkspace(options.projectId())
      ? t("environments.blockers.no-project")
      : t(`environments.blockers.${blocker.value}`);
  });

  /** Runs `sync` or `stop`; setting a project up is the caller's dialog. */
  async function applyFix(): Promise<void> {
    if (isFixing.value) return;
    if (fix.value === "stop") {
      options.abort();
      return;
    }
    if (fix.value !== "sync") return;
    isFixing.value = true;
    try {
      const { ok } = (await window.pine.sessionMoves?.syncNow(
        options.projectId(),
      )) ?? { ok: false };
      if (!ok) toast.error(t("environments.syncFailed"));
      await refresh();
    } finally {
      isFixing.value = false;
    }
  }

  async function sendDraft(environment: WorkEnvironment): Promise<void> {
    const api = window.pine?.sessionMoves;
    if (!api || isSending.value) return;
    isSending.value = true;
    const device = nameOf(environment);
    const progress = toast.loading(t("environments.opening", { device }));
    try {
      const sent = await api
        .sendDraft({
          deviceId: environment.id,
          projectId: options.projectId(),
          approvalMode: options.approvalMode(),
          ...options.takeDraft(),
        })
        .catch(() => ({ ok: false as const, problem: "failed" as const }));
      if (!sent.ok) {
        toast.error(t("environments.openFailed", { device }), {
          description: t(`environments.problems.${sent.problem}`, { device }),
        });
        return;
      }
      options.clearDraft();
      if (sent.left.length > 0)
        toast.warning(t("environments.attachmentsLeft"), {
          description: sent.left.join(", "),
        });
    } finally {
      toast.dismiss(progress);
      isSending.value = false;
    }
  }

  async function move(
    environment: WorkEnvironment,
    endsTasks = options.approvalMode() === "YOLO",
  ): Promise<void> {
    const sessionId = options.sessionId();
    if (!sessionId) return;
    const moved = await window.pine.sessionMoves
      ?.move({
        projectId: options.projectId(),
        sessionId,
        deviceId: environment.id,
        ...(endsTasks ? { endsTasks } : {}),
      })
      .catch(() => ({ ok: false as const, problem: "failed" as const }));
    if (!moved || moved.ok) return;
    if (moved.problem === "background-tasks") {
      pendingMove.value = environment;
      asksAboutTasks.value = true;
    } else reportMoveProblem(moved.problem, nameOf(environment));
  }

  /** The person agreed that the background tasks end. */
  function confirmMove(): void {
    const environment = pendingMove.value;
    if (environment) void move(environment, true);
  }

  function choose(environment: WorkEnvironment): void {
    if (environment.isThisDevice || environment.problem) return;
    void (options.sessionId() ? move(environment) : sendDraft(environment));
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
    isFixing,
    nameOf,
    others,
    refresh,
  };
}
