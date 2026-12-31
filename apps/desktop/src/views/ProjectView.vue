<script setup lang="ts">
import { isDesktopClient } from "@/lib/clientRuntime";
import { PanelRight } from "@lucide/vue";
import SideChatDiscardDialog from "@/components/workbench/SideChatDiscardDialog.vue";
import { onKeyStroke, useEventListener } from "@vueuse/core";
import {
  computed,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  useTemplateRef,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import { handleError } from "@/app/errors/errorHandler";
import McpManagerDialog from "@/components/mcp/McpManagerDialog.vue";
import MemoryManagerDialog from "@/components/memory/MemoryManagerDialog.vue";
import UsageDialog from "@/components/usage/UsageDialog.vue";
import AutomationManagerDialog from "@/components/automations/AutomationManagerDialog.vue";
import { useAutomationsStore } from "@/stores/automations";
import { PineLogo } from "@/components/pine";
import PinePreferencesDialog from "@/components/preferences/PinePreferencesDialog.vue";
import SkillManagerDialog from "@/components/skills/SkillManagerDialog.vue";
import SessionSearchOverlay from "@/components/sessions/SessionSearchOverlay.vue";
import OctavoKeyNoticeDialog from "@/components/octavo/OctavoKeyNoticeDialog.vue";
import OctavoNoticeDialog from "@/components/octavo/OctavoNoticeDialog.vue";
import ConnectModelDialog from "@/components/onboarding/ConnectModelDialog.vue";
import OnboardingPage from "@/components/onboarding/OnboardingPage.vue";
import ProjectBackgroundTaskInspector from "@/components/project/ProjectBackgroundTaskInspector.vue";
import ProjectContentTabs from "@/components/project/ProjectContentTabs.vue";
import ProjectIndexDialog from "@/components/project/ProjectIndexDialog.vue";
import ProjectSidebar from "@/components/project/ProjectSidebar.vue";
import PineUpdateDialog from "@/components/updates/PineUpdateDialog.vue";
import SyncDetailsDialog from "@/components/sync/SyncDetailsDialog.vue";
import WorkspaceSyncDialog from "@/components/sync/WorkspaceSyncDialog.vue";
import PineUpdatedDialog from "@/components/updates/PineUpdatedDialog.vue";
import ProjectWorkbench from "@/components/workbench/ProjectWorkbench.vue";
import WindowTitleBar from "@/components/window/WindowTitleBar.vue";
import { Button } from "@/components/ui/button";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { isTemporaryWorkspace } from "@/shared/projects";
import { isConversationFrame } from "@/lib/conversationFrame";
import { fontScale, scaledPx } from "@/lib/fontScale";
import { SIDEBAR_WIDTH } from "@/shared/window";
import { WORKBENCH_MIN_CONVERSATION_WIDTH } from "@/shared/workbench";
import { useBackgroundTasksStore } from "@/stores/backgroundTasks";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useOctavoOfferStore } from "@/stores/octavoOffer";
import { useOnboardingStore } from "@/stores/onboarding";
import { useProjectStore } from "@/stores/project";
import { useSessionStore } from "@/stores/session";
import { useSessionUnreadStore } from "@/stores/sessionUnread";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAccountFlagsStore } from "@/stores/accountFlags";
import { useUpdaterStore } from "@/stores/updater";
import { useProjectSidebarVisibilityStore } from "@/stores/projectSidebarVisibility";
import { useFrozenWindowResize } from "@/composables/useFrozenWindowResize";
import { useWorkbenchWindowResize } from "@/composables/useWorkbenchWindowResize";
import { useWindowEdgeTransitionDelay } from "@/composables/useWindowEdgeTransitionDelay";
import { WINDOW_COMMANDS_KEY } from "@/composables/useSessionCommands";
import { useWindowCommands } from "@/composables/useWindowCommands";
import { useWorkbenchEvents } from "@/composables/useWorkbenchEvents";
import { useConversationFrame } from "@/composables/useConversationFrame";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import type { PineAuthoringTarget } from "@/shared/sessionMutators";
import { useWorkbenchStore } from "@/stores/workbench";
import { holdSplash, holdSplashWhile } from "@/lib/splash";

const { t } = useI18n();
const isSessionSearchOpen = ref(false);
const isSkillManagerOpen = ref(false);
const isMcpManagerOpen = ref(false);
const isMemoryManagerOpen = ref(false);
const isUsageOpen = ref(false);
// Only one titlebar position renders the preferences dialog per platform.
const preferencesDialog =
  useTemplateRef<InstanceType<typeof PinePreferencesDialog>>(
    "preferencesDialog",
  );
const updater = useUpdaterStore();
const accountFlags = useAccountFlagsStore();
/** Tabs of other devices are kept, so some may come back without them. */
const isCloudKnown = ref(false);
watch([isCloudKnown, () => accountFlags.hasCloud], ([isKnown, isOn]) => {
  if (isKnown && !isOn) contentTabsStore.closeDeviceTabs();
});
const askAccountFlags = (): Promise<void> =>
  accountFlags.connect().then(() => {
    isCloudKnown.value = true;
  });
const accountSync = useAccountSyncStore();
watch(
  () => accountSync.settingsRequests,
  () => preferencesDialog.value?.open("sync"),
);
const sidebar = useProjectSidebarVisibilityStore();
const workbench = useWorkbenchStore();
useWorkbenchEvents();
const projectStore = useProjectStore();
const automations = useAutomationsStore();
const backgroundTasks = useBackgroundTasksStore();
const sessionStore = useSessionStore();
const contentTabsStore = useContentTabsStore();
const onboarding = useOnboardingStore();
const tabNavigation = useContentTabNavigation();
/** Only the conversation shows, in a window of Pine on another device. */
const isFrame = isConversationFrame();
const conversationFrame = useConversationFrame();
const isSidebarOpen = computed(() => !isFrame && sidebar.open);

/** "Create with Pine": a new draft in the project with that authoring on. */
function createWithPine(projectId: string, target: PineAuthoringTarget): void {
  void tabNavigation.openCollaborativeDraft(projectId, target);
}
const isWindowsPlatform = computed(
  () => isDesktopClient() && window.pine?.platform === "win32",
);
async function loadProjects(): Promise<void> {
  try {
    await projectStore.loadProjects();
  } catch (error) {
    handleError(error, {
      id: "project.list",
      title: t("errors.projectList.title"),
      description: t("errors.projectList.description"),
    });
    return;
  }
  // Restored tabs of a project deleted meanwhile cannot open again.
  const known = new Set(projectStore.projects.map((project) => project.id));
  for (const projectId of new Set([
    ...contentTabsStore.tabs.map((tab) => tab.projectId),
    contentTabsStore.lastDraftProjectId,
  ])) {
    if (!known.has(projectId)) contentTabsStore.removeProject(projectId);
  }
}

/**
 * A project stays open while a tab uses it, and for a grace period after,
 * so closing and reopening a tab is instant. Idle projects without running
 * or waiting sessions are then released; the temporary workspace never is,
 * because every new draft starts there.
 */
const PROJECT_RELEASE_DELAY_MS = 60_000;
const unusedSince = new Map<string, number>();
function releaseUnusedProjects(): void {
  const used = new Set([
    projectStore.currentProjectId,
    ...contentTabsStore.tabs.map((tab) => tab.projectId),
  ]);
  const now = Date.now();
  for (const projectId of projectStore.openProjectIds) {
    if (used.has(projectId) || isTemporaryWorkspace(projectId)) {
      unusedSince.delete(projectId);
      continue;
    }
    const since = unusedSince.get(projectId) ?? now;
    unusedSince.set(projectId, since);
    if (now - since < PROJECT_RELEASE_DELAY_MS) continue;
    if (sessionStore.hasActiveWork(projectId)) continue;
    unusedSince.delete(projectId);
    void projectStore.closeProject(projectId).catch(() => undefined);
  }
}
const releaseTimer = window.setInterval(
  releaseUnusedProjects,
  PROJECT_RELEASE_DELAY_MS / 4,
);
onBeforeUnmount(() => window.clearInterval(releaseTimer));

const frozenResize = useFrozenWindowResize();
/** The column is taking a new width, whether or not the window moves. */
const isColumnResizing = ref(false);
const { isResizing: isWorkbenchWindowResizing } = useWorkbenchWindowResize(
  () => !frozenResize.isResizing.value && !isColumnResizing.value,
  () => measureWorkbenchRoom(),
);

/**
 * Tells the workbench how wide a session's own width may get: the
 * conversation keeps its minimum. While the user drags the window's edge,
 * `useWorkbenchWindowResize` measures it together with the width.
 */
function measureWorkbenchRoom(windowWidth = window.innerWidth): void {
  workbench.setWidthRoom(
    windowWidth -
      (isSidebarOpen.value ? scaledPx(SIDEBAR_WIDTH) : 0) -
      WORKBENCH_MIN_CONVERSATION_WIDTH,
  );
}
function fitWorkbench(): void {
  if (!frozenResize.isResizing.value && !isWorkbenchWindowResizing.value)
    measureWorkbenchRoom();
}
watch(
  [
    frozenResize.isResizing,
    isWorkbenchWindowResizing,
    () => sidebar.open,
    fontScale,
  ],
  fitWorkbench,
  { immediate: true },
);
useEventListener(window, "resize", fitWorkbench);
const frozenLayoutStyle = computed(() =>
  frozenResize.frozenWidth.value === null
    ? undefined
    : {
        width: `${frozenResize.frozenWidth.value}px`,
        flex: "none",
        // Fixed sidebar containers lay out against the frozen box too.
        contain: "layout",
      },
);
// The window animation's delay goes onto the elements that follow its edge.
const layoutRoot =
  useTemplateRef<InstanceType<typeof SidebarProvider>>("layoutRoot");
useWindowEdgeTransitionDelay(
  () => {
    const element: unknown = layoutRoot.value?.$el;
    return element instanceof Element ? element : null;
  },
  () =>
    frozenResize.frozenWidth.value === null
      ? null
      : frozenResize.transitionDelay.value,
);

// While the sidebar slides with the window, the content keeps its width and
// is pushed along, so its right edge rides the moving window edge.
const inset = useTemplateRef<InstanceType<typeof SidebarInset>>("inset");
const frozenInsetWidth = ref<number | null>(null);
const frozenInsetStyle = computed(() =>
  frozenInsetWidth.value === null
    ? undefined
    : { width: `${frozenInsetWidth.value}px`, flex: "none" },
);

function freezeInset(): void {
  const element: unknown = inset.value?.$el;
  if (element instanceof HTMLElement)
    frozenInsetWidth.value = element.offsetWidth;
}

// The trailing window controls and the workbench column sit at the frozen
// layout's right edge. A transform with the window's own duration and easing
// keeps them on the moving window edge without reflowing anything.
const trailingControlsShift = ref(0);
const isTrailingControlsAnimated = ref(false);
const trailingControlsStyle = computed(() =>
  trailingControlsShift.value === 0 && !isTrailingControlsAnimated.value
    ? undefined
    : { transform: `translateX(${trailingControlsShift.value}px)` },
);

/** Starts at the visible edge of a widening window and rides it outwards. */
const growingWindowHooks = {
  beforeCommit: (delta: number) => {
    trailingControlsShift.value = -delta;
  },
  onCommitStart: () => {
    isTrailingControlsAnimated.value = true;
    trailingControlsShift.value = 0;
  },
};

/** Rides the right edge of a narrowing window inwards. */
function followShrinkingWindow(delta: number): void {
  isTrailingControlsAnimated.value = true;
  trailingControlsShift.value = delta;
}

function resetTrailingControls(): void {
  isTrailingControlsAnimated.value = false;
  trailingControlsShift.value = 0;
}

/**
 * Every sidebar toggle (trigger, rail, Cmd/Ctrl+B) lands here: the window
 * gains or gives back the sidebar's width at its right edge while the
 * sidebar's own transition, on the window's timeline, pushes the content.
 */
/**
 * While the left sidebar resizes the window, the workbench column rides the
 * window edge with the trailing controls. When the workbench itself resizes
 * it, the edge reveals or clips the column instead.
 */
const isWorkbenchOnWindowEdge = ref(false);

async function setSidebarOpen(open: boolean): Promise<void> {
  if (frozenResize.isResizing.value || open === sidebar.open) return;
  const resized = await frozenResize.run(
    {
      kind: "toggle-sidebar",
      open,
      ...(fontScale.value !== 1 && {
        sidebarWidth: Math.round(scaledPx(SIDEBAR_WIDTH)),
      }),
    },
    {
      beforeCommit: (delta) => {
        freezeInset();
        isWorkbenchOnWindowEdge.value = true;
        if (open) growingWindowHooks.beforeCommit(delta);
      },
      onCommitStart: (delta) => {
        sidebar.setOpen(open);
        if (open) growingWindowHooks.onCommitStart();
        else followShrinkingWindow(delta);
      },
      afterCommit: () => {
        frozenInsetWidth.value = null;
        isWorkbenchOnWindowEdge.value = false;
        resetTrailingControls();
      },
    },
  );
  frozenInsetWidth.value = null;
  isWorkbenchOnWindowEdge.value = false;
  resetTrailingControls();
  if (!resized) sidebar.setOpen(open);
  void syncWorkbench();
}

// While the window animates, the workbench switches state without its CSS
// transition: the moving window edge reveals or clips it instead.
const isWorkbenchInstant = ref(false);

async function resizeWorkbench(open: boolean): Promise<void> {
  const own = open ? workbench.ownWidth : workbench.appliedOwnWidth;
  const setInstantly = () => {
    isWorkbenchInstant.value = true;
    workbench.setDisplayedOpen(open);
  };
  const resized = await frozenResize.run(
    {
      kind: "set-workbench",
      open,
      width: open ? (own ?? workbench.sharedWidth) : workbench.width,
      ...(own === undefined
        ? {}
        : { usualWidth: workbench.sharedWidth, spare: workbench.widthRoom }),
    },
    open
      ? {
          beforeCommit: (delta) => {
            setInstantly();
            workbench.applyOwnWidth(own);
            // What the window cannot provide slides in from the conversation.
            if (own !== undefined && delta < own)
              workbench.holdWidth(Math.max(delta, workbench.sharedWidth));
            growingWindowHooks.beforeCommit(delta);
            measureWorkbenchRoom(window.innerWidth + delta);
          },
          onCommitStart: () => {
            growingWindowHooks.onCommitStart();
            releaseHeldWidth();
          },
          afterCommit: resetTrailingControls,
        }
      : {
          onCommitStart: (delta) => {
            workbench.setClosing(true);
            // The conversation takes back what it gave.
            if (own !== undefined) workbench.holdWidth(-delta);
            followShrinkingWindow(delta);
          },
          afterCommit: () => {
            setInstantly();
            workbench.setClosing(false);
            resetTrailingControls();
          },
        },
  );
  isWorkbenchInstant.value = false;
  workbench.setClosing(false);
  resetTrailingControls();
  if (!resized) workbench.setDisplayedOpen(open);
  workbench.applyOwnWidth(open ? own : undefined);
  workbench.holdWidth(undefined);
}

/** Lets the column slide to its width, beside the moving window edge. */
function releaseHeldWidth(): void {
  if (workbench.width === (workbench.appliedOwnWidth ?? workbench.sharedWidth))
    return;
  isWorkbenchInstant.value = false;
  workbench.holdWidth(undefined);
}

/** A maximized window kept width the column gave up; see `settleWindow`. */
let windowOwesWidth = false;

/**
 * The agent, or a switch of session, changes the open column's width. The
 * window grows or shrinks by the difference and the conversation keeps its
 * width; it only gives what the window cannot, and gets that back first.
 */
async function resizeWorkbenchColumn(): Promise<void> {
  const own = workbench.ownWidth;
  const from = workbench.width;
  const to = own ?? workbench.sharedWidth;
  const showInstantly = () => {
    isWorkbenchInstant.value = true;
    workbench.applyOwnWidth(own);
  };
  isColumnResizing.value = true;
  // On a narrow window the column is a sheet over the conversation.
  if (window.innerWidth > 768) {
    const resized = await frozenResize.run(
      {
        kind: "resize-workbench",
        from,
        to,
        usualWidth: workbench.sharedWidth,
        spare: workbench.widthRoom - from,
      },
      {
        beforeCommit: (delta) => {
          if (delta < 0) return;
          showInstantly();
          workbench.holdWidth(Math.min(from + delta, to));
          growingWindowHooks.beforeCommit(delta);
          measureWorkbenchRoom(window.innerWidth + delta);
        },
        onCommitStart: (delta) => {
          if (delta > 0) {
            growingWindowHooks.onCommitStart();
            releaseHeldWidth();
            return;
          }
          workbench.holdWidth(to - delta);
          followShrinkingWindow(delta);
        },
        afterCommit: () => {
          showInstantly();
          workbench.holdWidth(undefined);
          measureWorkbenchRoom();
          resetTrailingControls();
        },
      },
    );
    windowOwesWidth = !resized && to < from && isDesktopClient();
  }
  isWorkbenchInstant.value = false;
  resetTrailingControls();
  workbench.applyOwnWidth(own);
  workbench.holdWidth(undefined);
  isColumnResizing.value = false;
}

/**
 * Brings the column in line with the active session's workbench. The user,
 * the agent, and switching sessions all change that layout; the window
 * follows one resize at a time and catches up on whatever changed meanwhile.
 */
let isWorkbenchReady = false;
/** The first-run setup covers the window, which gains the column after it. */
const isWorkbenchWanted = computed(
  () => workbench.activeLayout.open && (isFrame || !onboarding.isFirstRun),
);
function isWorkbenchInSync(): boolean {
  const open = isWorkbenchWanted.value;
  return (
    open === workbench.displayedOpen &&
    (!open || workbench.ownWidth === workbench.appliedOwnWidth)
  );
}
async function syncWorkbench(force = false): Promise<void> {
  if (!isWorkbenchReady || frozenResize.isResizing.value) return;
  if (!force && isWorkbenchInSync()) return;
  const open = isWorkbenchWanted.value;
  if (open && workbench.displayedOpen) await resizeWorkbenchColumn();
  else await resizeWorkbench(open);
  if (!isWorkbenchInSync()) void syncWorkbench();
}
watch(
  () => [isWorkbenchWanted.value, workbench.ownWidth],
  () => void syncWorkbench(),
);

/** Once restored, the window gives back what it could not while maximized. */
async function settleWindow(): Promise<void> {
  if (!windowOwesWidth || !workbench.displayedOpen || !isWorkbenchInSync())
    return;
  await resizeWorkbenchColumn();
  void syncWorkbench();
}
watch(isWorkbenchWindowResizing, (resizing) => {
  if (!resizing) void settleWindow();
});

onBeforeUnmount(() => backgroundTasks.disconnect());
// Opening a session, or coming back to its window, reads it.
useSessionUnreadStore().trackReading(
  () => sessionStore.activeSession?.id ?? null,
);
watch(
  () => sessionStore.activeSession?.id,
  (sessionId) => {
    if (sessionId) void backgroundTasks.load(sessionId).catch(() => undefined);
  },
  { immediate: true },
);

// The tray's "manage more settings" opens a preferences section; one asked for
// while this window was still loading is waiting for it.
function openRequestedSection(section: string | null | undefined): void {
  if (section === "remote") preferencesDialog.value?.open("remote");
}
// An Octavo plan or the credits, from a reply's link or a hint.
const octavoOffer = useOctavoOfferStore();
watch(
  () => octavoOffer.shown,
  (offer) => {
    if (offer) preferencesDialog.value?.open("octavo");
  },
);
let stopPreferencesRequests: (() => void) | undefined;
onBeforeUnmount(() => stopPreferencesRequests?.());

onMounted(async () => {
  stopPreferencesRequests =
    window.pine?.onOpenPreferencesSection?.(openRequestedSection);
  void window.pine
    ?.takePendingPreferencesSection?.()
    .then(openRequestedSection);
  backgroundTasks.connect();
  sessionStore.connectAgentEvents();
  void automations.start();
  // The startup splash covers the window until the projects are listed and
  // the window has taken its layout.
  void holdSplashWhile(askAccountFlags());
  void holdSplashWhile(loadProjects().then(() => conversationFrame.start()));
  const releaseSplash = holdSplash();
  try {
    await window.pine?.setWindowLayout?.("project");
    const open = sidebar.open;
    await frozenResize.run(
      { kind: "fit-sidebar", open },
      open
        ? { ...growingWindowHooks, afterCommit: resetTrailingControls }
        : {
            onCommitStart: followShrinkingWindow,
            afterCommit: resetTrailingControls,
          },
    );
    resetTrailingControls();
    // Main remembers whether the window already holds the workbench, so a
    // reload neither adds its width twice nor leaves a closed one's width.
    isWorkbenchReady = true;
    await syncWorkbench(true);
  } finally {
    releaseSplash();
  }
});

// Cmd/Ctrl+B belongs to the left SidebarProvider; Cmd/Ctrl+Option/Alt+B
// toggles the workbench. Option changes event.key on macOS, so match the code.
useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (
    event.code !== "KeyB" ||
    !event.altKey ||
    !(event.metaKey || event.ctrlKey) ||
    event.shiftKey ||
    event.defaultPrevented
  )
    return;
  event.preventDefault();
  workbench.toggle();
});

// Cmd/Ctrl+, opens Pine Settings, K searches sessions, P manages projects,
// S manages skills, / manages MCP servers and U manages automations.
// Cmd/Ctrl+L, R and I live with the composer and Cmd/Ctrl+N is handled in
// the main process.
const sidebarShortcuts: Record<string, () => void> = {
  ",": () => preferencesDialog.value?.open(),
  k: () => (isSessionSearchOpen.value = true),
  p: () => preferencesDialog.value?.open("projects"),
  s: () => (isSkillManagerOpen.value = true),
  "/": () => (isMcpManagerOpen.value = true),
  u: () => automations.open(),
};
// The same dialogs from the composer's slash commands.
const { commands: windowCommands, targets: commandTargets } = useWindowCommands(
  {
    projectId: () => projectStore.activeProject?.id,
    dialogs: {
      mcp: isMcpManagerOpen,
      memory: isMemoryManagerOpen,
      search: isSessionSearchOpen,
      skills: isSkillManagerOpen,
      usage: isUsageOpen,
    },
    settings: () => preferencesDialog.value,
  },
);
provide(WINDOW_COMMANDS_KEY, windowCommands);
onKeyStroke(Object.keys(sidebarShortcuts), (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey)
    return;
  event.preventDefault();
  sidebarShortcuts[event.key]?.();
});
</script>

<template>
  <!-- Controlled without a v-model: setSidebarOpen decides when the open
       state changes, so the window can resize around it first. -->
  <SidebarProvider
    ref="layoutRoot"
    class="relative h-full min-h-0 [&_[data-slot=sidebar-container]]:duration-500 [&_[data-slot=sidebar-container]]:ease-out-expo [&_[data-slot=sidebar-gap]]:duration-500 [&_[data-slot=sidebar-gap]]:ease-out-expo"
    :style="frozenLayoutStyle"
    :open="isSidebarOpen"
    :inert="!isFrame && onboarding.isCovering"
    @update:open="setSidebarOpen"
  >
    <ProjectSidebar
      v-if="!isFrame"
      @manage-projects="preferencesDialog?.open('projects')"
      @manage-users="preferencesDialog?.open('users')"
      @open-octavo="preferencesDialog?.open('octavo')"
      @manage-skills="isSkillManagerOpen = true"
      @manage-mcp="isMcpManagerOpen = true"
      @manage-memory="isMemoryManagerOpen = true"
      @open-usage="isUsageOpen = true"
      @manage-automations="automations.open()"
      @search-sessions="isSessionSearchOpen = true"
    />

    <SidebarInset
      ref="inset"
      class="min-h-0 overflow-hidden"
      :style="frozenInsetStyle"
    >
      <ProjectContentTabs />
    </SidebarInset>

    <!-- A separate provider keeps useSidebar() inside the inset bound to the
         left sidebar. It is controlled without listening to update:open so
         the shared Cmd/Ctrl+B shortcut only toggles the left sidebar. -->
    <SidebarProvider
      data-testid="project-workbench-provider"
      :class="[
        'min-h-0 w-auto flex-none',
        isWorkbenchOnWindowEdge &&
          '[&_[data-slot=sidebar-container]]:translate-x-(--window-edge-shift)',
        isWorkbenchOnWindowEdge &&
          isTrailingControlsAnimated &&
          '[&_[data-slot=sidebar-container]]:transition-[left,right,width,translate]',
        (isWorkbenchInstant ||
          workbench.isResizing ||
          isWorkbenchWindowResizing) &&
          '[&_[data-slot=sidebar-container]]:transition-none! [&_[data-slot=sidebar-gap]]:transition-none!',
      ]"
      :style="{
        '--sidebar-width': `${workbench.width}px`,
        '--window-edge-shift': `${trailingControlsShift}px`,
      }"
      :open="workbench.displayedOpen"
    >
      <ProjectWorkbench @open-about="preferencesDialog?.open('about')" />
    </SidebarProvider>

    <!-- Electron applies overlapping drag/no-drag regions in DOM order.
         Register window controls after the content titlebar's drag region. -->
    <WindowTitleBar controls-only>
      <template #leading>
        <span
          v-if="isWindowsPlatform"
          data-slot="window-titlebar-logo-slot"
          class="window-titlebar-icon-slot"
        >
          <PineLogo
            data-testid="windows-titlebar-logo"
            aria-hidden="true"
            class="pointer-events-none size-4 fill-current text-foreground select-none"
          />
        </span>
        <PinePreferencesDialog
          v-if="isWindowsPlatform"
          ref="preferencesDialog"
          @manage-memory="isMemoryManagerOpen = true"
        />
        <SidebarTrigger v-if="!isFrame" />
      </template>
      <template #trailing>
        <div
          data-testid="project-trailing-controls"
          data-window-edge-follower
          :class="[
            'flex items-center gap-1',
            isTrailingControlsAnimated &&
              'transition-transform duration-500 ease-out-expo',
          ]"
          :style="trailingControlsStyle"
        >
          <!-- With no tab open the workbench has nothing to show: its toggle
               folds away, taking the gap beside it, and comes back with a
               tab. -->
          <div
            data-slot="project-workbench-toggle-slot"
            :data-state="workbench.isTabless ? 'collapsed' : 'expanded'"
            :inert="workbench.isTabless"
            :class="[
              'flex shrink-0 justify-end transition-[width,margin,opacity] duration-500 ease-out-expo motion-reduce:transition-none',
              workbench.isTabless
                ? 'pointer-events-none w-0 overflow-hidden opacity-0 not-last:-me-1'
                : 'w-7',
            ]"
          >
            <Button
              data-testid="project-workbench-toggle"
              variant="ghost"
              size="icon-sm"
              :class="[
                'shrink-0 transition-transform duration-500 ease-out-expo motion-reduce:transition-none',
                workbench.isTabless && 'scale-75',
              ]"
              :disabled="workbench.isTabless"
              :aria-label="t('project.workbench.toggle')"
              :aria-pressed="workbench.activeLayout.open"
              @click="workbench.toggle()"
            >
              <PanelRight aria-hidden="true" />
            </Button>
          </div>
          <!-- Commands of the composer open it, also in a frame. -->
          <span
            v-if="!isWindowsPlatform"
            :class="isFrame ? 'hidden' : 'contents'"
          >
            <PinePreferencesDialog
              ref="preferencesDialog"
              @manage-memory="isMemoryManagerOpen = true"
            />
          </span>
        </div>
      </template>
    </WindowTitleBar>

    <SessionSearchOverlay
      v-model:open="isSessionSearchOpen"
      :initial-query="commandTargets.search"
    />
    <ConnectModelDialog />
    <template v-if="!isFrame">
      <PineUpdateDialog v-model:open="updater.isDialogOpen" />
      <PineUpdatedDialog />
      <OctavoKeyNoticeDialog />
      <OctavoNoticeDialog />
      <SyncDetailsDialog />
      <WorkspaceSyncDialog />
      <ProjectIndexDialog @start="preferencesDialog?.dismiss()" />
    </template>
    <UsageDialog
      v-model:open="isUsageOpen"
      :initial-range="commandTargets.usage"
    />
    <SideChatDiscardDialog />
    <!-- Project-scoped settings follow the project of the active tab. -->
    <template v-if="projectStore.activeProject">
      <SkillManagerDialog
        v-model:open="isSkillManagerOpen"
        :project-id="projectStore.activeProject.id"
        :initial="commandTargets.skills"
        @create-with-pine="createWithPine($event, 'skill')"
      />
      <McpManagerDialog
        v-model:open="isMcpManagerOpen"
        :project-id="projectStore.activeProject.id"
        :initial="commandTargets.mcp"
        @create-with-pine="createWithPine($event, 'mcp')"
      />
      <MemoryManagerDialog
        v-model:open="isMemoryManagerOpen"
        :project-id="projectStore.activeProject.id"
        :initial="commandTargets.memory"
      />
      <AutomationManagerDialog
        v-model:open="automations.isManagerOpen"
        :project-id="projectStore.activeProject.id"
        @create-with-pine="createWithPine($event, 'automation')"
      />
    </template>
    <ProjectBackgroundTaskInspector />
  </SidebarProvider>
  <!-- Beside the window's content, which rests while the page covers it, and
       after it, so its drag region applies over the ones below. -->
  <OnboardingPage v-if="!isFrame" />
</template>
