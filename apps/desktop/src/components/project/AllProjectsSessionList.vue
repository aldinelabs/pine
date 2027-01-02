<script setup lang="ts">
import {
  Blocks,
  BookOpen,
  Brain,
  ChartColumn,
  ClockArrowDown,
  Cloud,
  Ellipsis,
  Folder,
  FolderKanban,
  FolderOpen,
  FolderPlus,
  FolderSearch,
  Library,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  Workflow,
} from "@lucide/vue";
import { useDebounceFn, useEventListener } from "@vueuse/core";
import { storeToRefs } from "pinia";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import { handleError } from "@/app/errors/errorHandler";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import AssistantSidebarEntry from "@/components/assistant/AssistantSidebarEntry.vue";
import CloudProjectRows from "@/components/project/CloudProjectRows.vue";
import DeviceSessionGroups from "@/components/project/DeviceSessionGroups.vue";
import ProjectDeleteDialog from "@/components/project/ProjectDeleteDialog.vue";
import ProjectDialog from "@/components/project/ProjectDialog.vue";
import {
  SESSION_TREE_ROW_CLASS,
  isSameRow,
  type DisplayRow,
  type RowMotion,
  type SessionRow,
} from "@/components/project/sessionTreeRow";
import SessionHistoryRows from "@/components/project/SessionHistoryRows.vue";
import SessionDeleteDialog from "@/components/sessions/SessionDeleteDialog.vue";
import SessionGroupDeleteDialog from "@/components/sessions/SessionGroupDeleteDialog.vue";
import SessionGroupDialog from "@/components/sessions/SessionGroupDialog.vue";
import SessionRenameDialog from "@/components/sessions/SessionRenameDialog.vue";
import ModifierShortcut from "@/components/window/ModifierShortcut.vue";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useDraftProjectOpener } from "@/composables/useDraftProjectOpener";
import { useIndexProject } from "@/composables/useIndexProject";
import { useProjectDisplayName } from "@/composables/useProjectDisplayName";
import { useProjectReorder } from "@/composables/useProjectReorder";
import { useSessionExport } from "@/composables/useSessionExport";
import { useSessionFork } from "@/composables/useSessionFork";
import { useSessionPin } from "@/composables/useSessionPin";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import { projectIconComponent } from "@/lib/projectIcons";
import { arrangeProjects } from "@/lib/projectOrder";
import { randomId } from "@/lib/randomId";
import { writeSessionDrag } from "@/lib/sessionDrag";
import {
  isTemporaryWorkspace,
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type PineLibraryChange,
  type PineProject,
  type PineSessionGroup,
} from "@/shared/projects";
import type { ProjectSessionSearchResult } from "@/shared/sessions";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAutomationsStore } from "@/stores/automations";
import { isNewSessionDraft } from "@/stores/contentTabs";
import { useConversationSearchStore } from "@/stores/conversationSearch";
import { useHelpStore } from "@/stores/help";
import { useProjectStore } from "@/stores/project";
import {
  PINNED_SESSIONS_LIST_ID,
  useSessionHistoryStore,
} from "@/stores/sessionHistory";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import { useSessionStore } from "@/stores/session";

/**
 * Project history composed from the native collapsible sidebar menu, with
 * each project's session folders nested above its loose sessions.
 * Sessions open in their own project, regardless of the active tab.
 */
const emit = defineEmits<{
  search: [];
  manageProjects: [];
  manageAutomations: [];
  manageSkills: [];
  manageMcp: [];
  manageMemory: [];
  openUsage: [];
}>();
const { t } = useI18n();
const tabNavigation = useContentTabNavigation();

// The managers live behind "More", so their count stays visible on it while
// the submenu is closed.
const automations = useAutomationsStore();
const help = useHelpStore();
const moreOpen = ref(false);
const unreadAutomations = computed(
  () => automations.unread + automations.approvals.length,
);

/** Picking a manager closes the menu it came from before the dialog opens. */
function pick(open: () => void): void {
  moreOpen.value = false;
  open();
}
const { activeSessionTab } = tabNavigation;
const projectStore = useProjectStore();
const sessionStore = useSessionStore();
const { allRecentSessions, isLoadingAllRecent } = storeToRefs(sessionStore);
const openProject = useDraftProjectOpener();
const indexProject = useIndexProject();
const { setOpenMobile } = useSidebar();
const displayName = useProjectDisplayName();
const { exportSession } = useSessionExport();
const { forkSession } = useSessionFork();
const { setSessionPinned } = useSessionPin();
const conversationSearch = useConversationSearchStore();

const historyStore = useSessionHistoryStore();
const syncStore = useAccountSyncStore();
// A project that was deleted elsewhere drops out with its sessions.
const sessions = computed(() =>
  allRecentSessions.value.filter((session) =>
    projectStore.projectById(session.projectId),
  ),
);
const sessionMoves = useSessionMovesStore();
const activeSessionId = computed(() => {
  const tab = tabNavigation.activeTab.value;
  // With sync, one that is shown on its own device has a row here too.
  if (tab?.kind === "device" && sessionMoves.syncsConversations)
    return tab.sessionId ?? null;
  return activeSessionTab.value?.state === "bound"
    ? activeSessionTab.value.sessionId
    : null;
});
/** One array for every project without folders, so its rows see no change. */
const NO_GROUPS: PineSessionGroup[] = [];
/** Every project's lists, and the rows its pinned sessions add to Pinned. */
const sessionTree = computed(() => {
  const pinned: { pinnedAt: string; rows: SessionRow[] }[] = [];
  const byProject = new Map<string, ProjectSessionSearchResult[]>();
  for (const session of sessions.value) {
    const list = byProject.get(session.projectId) ?? [];
    list.push(session);
    byProject.set(session.projectId, list);
  }
  // Keep the project's existing order stable as sessions receive updates.
  const projects = projectStore.projects.map((project) => {
    const all = byProject.get(project.id) ?? [];
    const parents = project.sessionParents ?? {};
    const listed = new Set(all.map((session) => session.id));
    // A sub-session sits under its parent while the parent is listed too.
    const subSessions = new Map<string, ProjectSessionSearchResult[]>();
    for (const session of all) {
      const parent = parents[session.id];
      if (!parent || !listed.has(parent)) continue;
      subSessions.set(parent, [...(subSessions.get(parent) ?? []), session]);
    }
    const topLevel = all.filter(
      (session) => !listed.has(parents[session.id] ?? ""),
    );
    const pins = project.pinnedSessions ?? {};
    const recent = topLevel.filter((session) => !pins[session.id]);
    const rowsOf = (list: ProjectSessionSearchResult[]): SessionRow[] =>
      list.flatMap((session) => {
        const children = subSessions.get(session.id) ?? [];
        const row = {
          session,
          depth: 0,
          subSessionCount: children.length,
        };
        if (!children.length || !historyStore.isOpen(session.id)) return [row];
        // Sub-sessions page like a project's sessions, keeping the open one.
        const limit = historyStore.visibleCount(session.id);
        const shown = children.filter(
          (child, index) => index < limit || child.id === activeSessionId.value,
        );
        const hasMore = shown.length < children.length;
        return [
          { ...row, shownSubSessionCount: shown.length },
          ...shown.map((child, index) => ({
            session: child,
            depth: 1,
            subSessionCount: 0,
            lastSubSession: index === shown.length - 1,
            moreSubSessionsOf:
              hasMore && index === shown.length - 1 ? session.id : undefined,
          })),
        ];
      });
    for (const session of topLevel)
      if (pins[session.id])
        pinned.push({ pinnedAt: pins[session.id], rows: rowsOf([session]) });
    const groups = project.sessionGroups ?? NO_GROUPS;
    const folders = groups.map((group) => {
      const sessionIds = new Set(group.sessionIds);
      return {
        group,
        rows: rowsOf(recent.filter((session) => sessionIds.has(session.id))),
        // With its sessions all under Pinned, it is not empty.
        isEmpty: !topLevel.some((session) => sessionIds.has(session.id)),
      };
    });
    const filed = new Set(groups.flatMap((group) => group.sessionIds));
    const loose = recent.filter((session) => !filed.has(session.id));
    const limit = historyStore.visibleCount(project.id);
    const activeParent = activeSessionId.value
      ? parents[activeSessionId.value]
      : undefined;
    const visible = loose.filter(
      (session, index) =>
        index < limit ||
        session.id === activeSessionId.value ||
        session.id === activeParent,
    );
    return {
      project,
      groups,
      folders,
      visible: rowsOf(visible),
      hasMore: visible.length < loose.length,
      isEmpty: !all.length && !groups.length,
    };
  });
  return {
    projects,
    // Newest pin first. Activity does not move them, so each keeps its place.
    pinned: pinned
      .sort((left, right) => right.pinnedAt.localeCompare(left.pinnedAt))
      .flatMap(({ rows }) => rows),
  };
});
type ProjectGroup = (typeof sessionTree.value.projects)[number];
/**
 * The projects in the order the user dragged them into, if any. The same
 * list again while nothing moved, so holding the order for a drag renders
 * nothing.
 */
const projectGroups = computed<ProjectGroup[]>((previous) => {
  const groups = sessionTree.value.projects;
  const byId = new Map(groups.map((group) => [group.project.id, group]));
  const arranged = arrangeProjects(
    groups.map((group) => group.project),
    historyStore.projectOrder,
  ).map((project) => byId.get(project.id)!);
  return previous?.length === arranged.length &&
    arranged.every((group, index) => group === previous[index])
    ? previous
    : arranged;
});
const {
  press: pressProject,
  step: stepProject,
  animate: animateProjects,
} = useProjectReorder({
  hold() {
    const before = historyStore.projectOrder;
    historyStore.projectOrder = projectGroups.value.map(
      (group) => group.project.id,
    );
    return () => (historyStore.projectOrder = before);
  },
  reorder(projectIds) {
    // Back in the recent order, there is nothing left to override.
    const recent = projectStore.projects
      .map((project) => project.id)
      .filter((id) => !isTemporaryWorkspace(id));
    historyStore.projectOrder =
      recent.join() === projectIds.join() ? null : projectIds;
  },
});

function sortProjectsByRecent(): void {
  animateProjects(() => (historyStore.projectOrder = null));
}

/*
 * Rows fold in when they appear in a list and fold out when they leave it.
 * Web Animations on each row, not TransitionGroup: TransitionGroup reads every
 * row's position during each update, and each forced style pass here costs
 * about 20ms, which made every expand or collapse in the sidebar lag ~200ms.
 */
const prefersReducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
/** Rows that left a list, kept at their old place while they fold out. */
interface LeavingRow {
  row: SessionRow;
  index: number;
}
type LeavingRows = Map<string, LeavingRow[]>;
const leavingRows = shallowRef<LeavingRows>(new Map());
const enteringIds = shallowRef(new Set<string>());
let previousRows = new Map<string, SessionRow[]>();
/*
 * Projects are known before their sessions load, so every list starts empty
 * and the first load would fold every row in. Rows animate only once the
 * first load has been rendered.
 */
let rowsSettled = allRecentSessions.value.length > 0;
/*
 * Projects that were open at the last update. Reopening a project resets it
 * to five rows in the same tick; folding the extra rows out would keep them
 * on screen while the project measures its height to expand.
 */
let previouslyOpen = new Set<string>();

watch(
  // Collapsing alone leaves the rows as they are; it still has to be seen.
  () => [sessionTree.value, [...historyStore.collapsed]] as const,
  ([{ projects, pinned }]) => {
    const next = new Map([[PINNED_SESSIONS_LIST_ID, pinned]]);
    const open = new Set<string>();
    // Lists of projects open both before and now; only these animate.
    const steady = new Set<string>();
    if (historyStore.isOpen(PINNED_SESSIONS_LIST_ID)) {
      open.add(PINNED_SESSIONS_LIST_ID);
      if (previouslyOpen.has(PINNED_SESSIONS_LIST_ID))
        steady.add(PINNED_SESSIONS_LIST_ID);
    }
    for (const group of projects) {
      const projectId = group.project.id;
      const lists: [string, SessionRow[]][] = [
        [projectId, group.visible],
        ...group.folders.map((folder): [string, SessionRow[]] => [
          folder.group.id,
          folder.rows,
        ]),
      ];
      const isSteady =
        historyStore.isOpen(projectId) && previouslyOpen.has(projectId);
      if (historyStore.isOpen(projectId)) open.add(projectId);
      for (const [listId, rows] of lists) {
        next.set(listId, rows);
        if (isSteady) steady.add(listId);
      }
    }
    const animate = rowsSettled && !prefersReducedMotion();
    const leaving: LeavingRows = new Map();
    const entering: string[] = [];
    for (const [listId, rows] of animate ? next : []) {
      const before = previousRows.get(listId);
      if (!before || !steady.has(listId)) continue;
      const now = new Set(rows.map((row) => row.session.id));
      const then = new Set(before.map((row) => row.session.id));
      const left = before.flatMap((row, index) =>
        now.has(row.session.id) ? [] : [{ row, index }],
      );
      if (left.length) leaving.set(listId, left);
      for (const row of rows)
        if (!then.has(row.session.id)) entering.push(row.session.id);
    }
    if (leaving.size) foldOut(leaving);
    if (entering.length) foldIn(entering);
    previousRows = next;
    previouslyOpen = open;
  },
  { immediate: true },
);

/*
 * Rows that leave or appear together settle together: every change here renders
 * the whole list again, so a timer per row would stall the end of the fold
 * once for each of them.
 */
function foldOut(leaving: LeavingRows) {
  const map = new Map(leavingRows.value);
  for (const [listId, entries] of leaving) {
    const ids = new Set(entries.map(({ row }) => row.session.id));
    const others = (map.get(listId) ?? []).filter(
      ({ row }) => !ids.has(row.session.id),
    );
    map.set(listId, [...others, ...entries]);
  }
  leavingRows.value = map;
  setTimeout(() => {
    const after = new Map(leavingRows.value);
    for (const [listId, entries] of leaving) {
      // A later fold-out of the same row replaced its entry; that one ends it.
      const rest = (after.get(listId) ?? []).filter(
        (entry) => !entries.includes(entry),
      );
      if (rest.length) after.set(listId, rest);
      else after.delete(listId);
    }
    leavingRows.value = after;
  }, DURATION_MS);
}

function foldIn(sessionIds: string[]) {
  enteringIds.value = new Set([...enteringIds.value, ...sessionIds]);
  setTimeout(() => {
    const after = new Set(enteringIds.value);
    for (const sessionId of sessionIds) after.delete(sessionId);
    enteringIds.value = after;
  }, DURATION_MS);
}

/** What each list showed last; see `displayRows`. */
const shownRows = new Map<string, DisplayRow[]>();

/**
 * A list's rows plus the ones still folding out of it. Expanding one list
 * builds the rows of all of them anew; a list whose rows are the same gets the
 * array it had, so its rows do not render again.
 */
function displayRows(listId: string, rows: SessionRow[]): DisplayRow[] {
  const shown: DisplayRow[] = rows.map((row) =>
    enteringIds.value.has(row.session.id) ? { ...row, motion: "enter" } : row,
  );
  const present = new Set(rows.map((row) => row.session.id));
  for (const { row, index } of leavingRows.value.get(listId) ?? [])
    if (!present.has(row.session.id))
      shown.splice(Math.min(index, shown.length), 0, {
        ...row,
        motion: "leave",
      });
  const last = shownRows.get(listId);
  if (
    last?.length === shown.length &&
    shown.every((row, index) => isSameRow(row, last[index]))
  )
    return last;
  shownRows.set(listId, shown);
  return shown;
}

const pinnedRows = computed(() =>
  displayRows(PINNED_SESSIONS_LIST_ID, sessionTree.value.pinned),
);
/** The Pinned header folds in with the first pin and out with the last one. */
const pinnedMotion = computed<RowMotion | undefined>(() => {
  const top = pinnedRows.value.filter((row) => row.depth === 0);
  const motion = top[0]?.motion;
  return top.every((row) => row.motion === motion) ? motion : undefined;
});

function isPinned(projectId: string, sessionId: string): boolean {
  return Boolean(
    projectStore.projectById(projectId)?.pinnedSessions?.[sessionId],
  );
}

/** A sub-session's parent in its project; the Orchestrator's are elsewhere. */
function parentOfSession(
  projectId: string,
  sessionId: string,
): string | undefined {
  const project = projectStore.projectById(projectId);
  return project?.sessionParentProjects?.[sessionId]
    ? undefined
    : project?.sessionParents?.[sessionId];
}

/** Sub-sessions deleted together with the session. */
function subSessionIdsOf(session: ProjectSessionSearchResult | null): string[] {
  if (!session) return [];
  return Object.entries(
    projectStore.projectById(session.projectId)?.sessionParents ?? {},
  )
    .filter(([, parent]) => parent === session.id)
    .map(([child]) => child);
}

function groupsOf(projectId: string): PineSessionGroup[] {
  return projectStore.projectById(projectId)?.sessionGroups ?? [];
}

function groupOfSession(
  projectId: string,
  sessionId: string,
): PineSessionGroup | undefined {
  return groupsOf(projectId).find((group) =>
    group.sessionIds.includes(sessionId),
  );
}

// Returning to a conversation through another tab reveals its project and
// the folder it was filed in.
watch(
  [() => activeSessionTab.value?.id, () => activeSessionTab.value?.projectId],
  () => {
    const projectId = activeSessionTab.value?.projectId;
    if (!projectId) return;
    const sessionId = activeSessionId.value;
    const parent = sessionId && parentOfSession(projectId, sessionId);
    if (parent) historyStore.setOpen(parent, true);
    const filedId = parent || sessionId;
    if (filedId && isPinned(projectId, filedId)) {
      historyStore.setOpen(PINNED_SESSIONS_LIST_ID, true);
      return;
    }
    historyStore.setOpen(projectId, true);
    const group = filedId && groupOfSession(projectId, filedId);
    if (group) historyStore.setOpen(group.id, true);
  },
  { immediate: true },
);
const projectPendingEdit = ref<PineProject | null>(null);
const isProjectDialogOpen = ref(false);
const projectPendingDelete = ref<PineProject | null>(null);
const isProjectDeleteDialogOpen = ref(false);
const sessionPendingDelete = ref<ProjectSessionSearchResult | null>(null);
const isDeleteDialogOpen = ref(false);
const sessionPendingRename = ref<ProjectSessionSearchResult | null>(null);
const isRenameDialogOpen = ref(false);
const groupDialogMode = ref<"create" | "rename">("create");
const groupDialogProjectId = ref<string | null>(null);
const groupPendingRename = ref<PineSessionGroup | null>(null);
const isGroupDialogOpen = ref(false);
const isSavingGroup = ref(false);
const groupPendingDelete = ref<{
  projectId: string;
  group: PineSessionGroup;
} | null>(null);
const isGroupDeleteDialogOpen = ref(false);
const isDeletingGroup = ref(false);

watch(isDeleteDialogOpen, (open) => {
  if (!open) sessionPendingDelete.value = null;
});
watch(isRenameDialogOpen, (open) => {
  if (!open) sessionPendingRename.value = null;
});
watch(isGroupDialogOpen, (open) => {
  if (!open) groupPendingRename.value = null;
});
watch(isGroupDeleteDialogOpen, (open) => {
  if (!open) groupPendingDelete.value = null;
});

/*
 * Projects arriving at startup start a second load, which discards the first
 * one's result; only the latest load settles the rows.
 */
let loadSequence = 0;

async function load(): Promise<void> {
  const sequence = ++loadSequence;
  try {
    await sessionStore.loadAllRecent();
  } catch (error) {
    handleError(error, {
      id: "sessions.sidebar.loadAll",
      title: t("errors.sessionSearch.title"),
      description: t("errors.sessionSearch.description"),
    });
  } finally {
    // After the rows watcher has taken the loaded lists as its baseline.
    await nextTick();
    if (sequence === loadSequence) rowsSettled = true;
  }
}

// Reload when projects are added or removed.
watch(
  () => projectStore.projects.map((project) => project.id).join(),
  () => {
    void load();
    for (const { id } of projectStore.projects) void sessionMoves.load(id);
  },
  { immediate: true },
);

watch(
  () => sessionMoves.kept,
  (kept) => {
    if (!kept) return;
    toast.info(t("environments.kept.title"), {
      description: t("environments.kept.description", {
        device: kept.device || t("environments.thisDevice"),
      }),
    });
  },
);

// Sessions started, renamed or deleted in another window show here too. A
// burst of changes, such as a run's updates, reloads once.
const pendingChanges = new Set<PineLibraryChange>();
const reloadChanged = useDebounceFn(async () => {
  const projectsChanged = pendingChanges.has("projects");
  pendingChanges.clear();
  if (projectsChanged) await projectStore.loadProjects().catch(() => undefined);
  await load();
}, 250);
onMounted(() => {
  const stop = window.pine.onLibraryChanged?.((change) => {
    pendingChanges.add(change);
    void reloadChanged();
  });
  // Sessions deleted elsewhere, such as by the agent, close their tabs here.
  const stopDeleted = window.pine.onSessionsDeleted?.((sessionIds) => {
    for (const sessionId of sessionIds) {
      tabNavigation.removeSession(sessionId);
      sessionStore.forgetDeletedSession(sessionId);
    }
  });
  onBeforeUnmount(() => {
    stop?.();
    stopDeleted?.();
  });
});

async function openSession(session: ProjectSessionSearchResult) {
  const onDevice =
    sessionMoves.syncsConversations &&
    tabNavigation.tabs.value.find(
      (tab) => tab.kind === "device" && tab.sessionId === session.id,
    );
  if (onDevice) {
    void tabNavigation.activate(onDevice.id);
    return;
  }
  if (await openProject(session.projectId))
    tabNavigation.openSession(session, session.projectId, {
      preview: true,
    });
}

/** Session actions run in the session's project, so open it first. */
async function withProject(
  session: ProjectSessionSearchResult,
  action: () => void,
): Promise<void> {
  if (await openProject(session.projectId)) action();
}

function requestCreateGroup(projectId: string): void {
  groupDialogMode.value = "create";
  groupDialogProjectId.value = projectId;
  groupPendingRename.value = null;
  isGroupDialogOpen.value = true;
}

/** The composer takes the focus, not the project row the menu opened on. */
let isStartingIndex = false;
function startIndex(project: PineProject): void {
  isStartingIndex = true;
  // On a phone the sidebar covers the new session, which may reuse its tab.
  setOpenMobile(false);
  void indexProject(project.id);
}
function onProjectMenuClosed(event: Event): void {
  if (!isStartingIndex) return;
  isStartingIndex = false;
  event.preventDefault();
}

function requestProjectEdit(project: PineProject): void {
  projectPendingEdit.value = project;
  isProjectDialogOpen.value = true;
}

function requestProjectDeletion(project: PineProject): void {
  projectPendingDelete.value = project;
  isProjectDeleteDialogOpen.value = true;
}

function requestGroupRename(projectId: string, group: PineSessionGroup): void {
  groupDialogMode.value = "rename";
  groupDialogProjectId.value = projectId;
  groupPendingRename.value = group;
  isGroupDialogOpen.value = true;
}

function requestGroupDeletion(projectId: string, group: PineSessionGroup) {
  groupPendingDelete.value = { projectId, group };
  isGroupDeleteDialogOpen.value = true;
}

async function saveGroup(name: string): Promise<void> {
  const projectId = groupDialogProjectId.value;
  if (!projectId || isSavingGroup.value) return;

  const current = groupsOf(projectId);
  const groups =
    groupDialogMode.value === "create"
      ? [...current, { id: randomId(), name, sessionIds: [] }]
      : current.map((group) =>
          group.id === groupPendingRename.value?.id
            ? { ...group, name }
            : group,
        );

  isSavingGroup.value = true;
  try {
    await projectStore.updateSessionGroups(projectId, groups);
    // A new folder shows inside its project.
    historyStore.setOpen(projectId, true);
    isGroupDialogOpen.value = false;
  } catch (error) {
    handleError(error, {
      id: "sessions.group.save",
      title: t("errors.sessionRename.title"),
      description: t("errors.sessionRename.description"),
    });
  } finally {
    isSavingGroup.value = false;
  }
}

async function deleteGroup(): Promise<void> {
  const pending = groupPendingDelete.value;
  if (!pending || isDeletingGroup.value) return;

  isDeletingGroup.value = true;
  try {
    await projectStore.updateSessionGroups(
      pending.projectId,
      groupsOf(pending.projectId).filter(
        (group) => group.id !== pending.group.id,
      ),
    );
    isGroupDeleteDialogOpen.value = false;
  } catch (error) {
    handleError(error, {
      id: "sessions.group.delete",
      title: t("errors.sessionDelete.title"),
      description: t("errors.sessionDelete.description"),
    });
  } finally {
    isDeletingGroup.value = false;
  }
}

function requestRename(session: ProjectSessionSearchResult) {
  return withProject(session, () => {
    sessionPendingRename.value = session;
    isRenameDialogOpen.value = true;
  });
}

/** Opens it here even if it also shows on another device: this one searches. */
function requestSearch(session: ProjectSessionSearchResult) {
  // On a phone the sidebar covers the conversation.
  setOpenMobile(false);
  return withProject(session, () => {
    tabNavigation.openSession(session, session.projectId, { preview: true });
    conversationSearch.request(session.id);
  });
}

function requestFork(session: ProjectSessionSearchResult) {
  return withProject(session, () => void forkSession(session));
}

function requestExport(session: ProjectSessionSearchResult) {
  return withProject(session, () => void exportSession(session.id));
}

function requestDelete(session: ProjectSessionSearchResult) {
  return withProject(session, () => {
    sessionPendingDelete.value = session;
    isDeleteDialogOpen.value = true;
  });
}

function setPinned(session: ProjectSessionSearchResult, pinned: boolean): void {
  void setSessionPinned(session.projectId, session.id, pinned);
}

/** Files a session into one of its project's folders, or back out of them. */
async function moveSession(
  session: Pick<ProjectSessionSearchResult, "id" | "projectId">,
  groupId: string | null,
): Promise<void> {
  const groups = groupsOf(session.projectId).map((group) => ({
    ...group,
    sessionIds: group.sessionIds.filter((id) => id !== session.id),
  }));
  const target = groups.find((group) => group.id === groupId);
  if (target) target.sessionIds.push(session.id);

  try {
    await projectStore.updateSessionGroups(session.projectId, groups);
    if (target) historyStore.setOpen(target.id, true);
  } catch (error) {
    handleError(error, {
      id: "sessions.group.move",
      title: t("errors.sessionRename.title"),
      description: t("errors.sessionRename.description"),
    });
  }
}

// The payload is unreadable until drop, so the dragged row is kept here.
const draggingSession = ref<ProjectSessionSearchResult | null>(null);
/** The folder or project row a dragged session would land in. */
const dropTargetId = ref<string | null>(null);
useEventListener(window, "dragend", () => {
  draggingSession.value = null;
  dropTargetId.value = null;
});

function projectNameOf(projectId: string): string {
  const project = projectStore.projectById(projectId);
  return project ? displayName(project) : "";
}

function startDrag(event: DragEvent, session: ProjectSessionSearchResult) {
  if (!event.dataTransfer) return;
  writeSessionDrag(event.dataTransfer, session);
  draggingSession.value = session;
}

/**
 * Sessions stay in their project: a folder or project row of another one
 * ignores them. A pinned session stays under Pinned wherever it is filed, so
 * dropping it would seem to do nothing.
 */
function canDrop(projectId: string, groupId: string | null): boolean {
  const session = draggingSession.value;
  if (session?.projectId !== projectId) return false;
  if (isPinned(projectId, session.id)) return false;
  return groupOfSession(projectId, session.id)?.id !== (groupId ?? undefined);
}

function dragOver(
  event: DragEvent,
  projectId: string,
  groupId: string | null,
): void {
  if (!canDrop(projectId, groupId)) return;
  event.preventDefault();
  event.stopPropagation();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  dropTargetId.value = groupId ?? projectId;
}

function dragLeave(event: DragEvent): void {
  if (
    event.relatedTarget instanceof Node &&
    (event.currentTarget as HTMLElement).contains(event.relatedTarget)
  )
    return;
  dropTargetId.value = null;
}

function drop(event: DragEvent, projectId: string, groupId: string | null) {
  const session = draggingSession.value;
  if (!session || !canDrop(projectId, groupId)) return;
  event.preventDefault();
  event.stopPropagation();
  dropTargetId.value = null;
  draggingSession.value = null;
  void moveSession(session, groupId);
}
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <SidebarGroup class="shrink-0 pt-0.5">
      <SidebarGroupContent>
        <SidebarMenu>
          <AssistantSidebarEntry />
          <SidebarMenuItem>
            <SidebarMenuButton @click="emit('search')">
              <Search aria-hidden="true" />
              <span>{{ t("sessions.searchAction") }}</span>
              <ModifierShortcut class="ml-auto" key-label="K" />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              :is-active="isNewSessionDraft(activeSessionTab)"
              @click="
                tabNavigation.createSessionTab({
                  projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
                })
              "
            >
              <Plus aria-hidden="true" />
              <span>{{ t("sessions.newSession") }}</span>
              <ModifierShortcut class="ml-auto" key-label="N" />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              data-testid="manage-projects"
              @click="emit('manageProjects')"
            >
              <FolderKanban aria-hidden="true" />
              <span>{{ t("preferences.sections.projects") }}</span>
              <ModifierShortcut class="ml-auto" key-label="P" />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <Popover v-model:open="moreOpen">
              <PopoverTrigger as-child>
                <SidebarMenuButton
                  data-testid="sidebar-more"
                  :aria-expanded="moreOpen"
                >
                  <Ellipsis aria-hidden="true" />
                  <span>{{ t("sessions.moreSidebarMenu") }}</span>
                  <span
                    v-if="unreadAutomations > 0 && !moreOpen"
                    data-testid="automation-unread-summary"
                    class="ms-auto flex h-5 min-w-5 items-center justify-center rounded-xl bg-sidebar-primary px-1 text-xs font-medium text-sidebar-primary-foreground tabular-nums select-none"
                    >{{ unreadAutomations }}</span
                  >
                </SidebarMenuButton>
              </PopoverTrigger>
              <PopoverContent
                side="right"
                align="start"
                :side-offset="8"
                class="w-56 gap-0 p-1.5"
              >
                <SidebarMenu class="gap-0.5">
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      data-testid="manage-automations"
                      class="rounded-2xl"
                      @click="pick(() => emit('manageAutomations'))"
                    >
                      <Workflow aria-hidden="true" />
                      <span>{{ t("automations.title") }}</span>
                      <ModifierShortcut class="ml-auto" key-label="U" />
                    </SidebarMenuButton>
                    <SidebarMenuBadge
                      v-if="unreadAutomations > 0"
                      data-testid="automation-unread"
                      >{{ unreadAutomations }}</SidebarMenuBadge
                    >
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      data-testid="manage-skills"
                      class="rounded-2xl"
                      @click="pick(() => emit('manageSkills'))"
                    >
                      <Library aria-hidden="true" />
                      <span>{{ t("project.skills") }}</span>
                      <ModifierShortcut class="ml-auto" key-label="S" />
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      data-testid="manage-mcp"
                      class="rounded-2xl"
                      @click="pick(() => emit('manageMcp'))"
                    >
                      <Blocks aria-hidden="true" />
                      <span>{{ t("mcp.title") }}</span>
                      <ModifierShortcut class="ml-auto" key-label="/" />
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      data-testid="manage-memory"
                      class="rounded-2xl"
                      @click="pick(() => emit('manageMemory'))"
                    >
                      <Brain aria-hidden="true" />
                      <span>{{ t("preferences.memory.managerTitle") }}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      data-testid="open-usage"
                      class="rounded-2xl"
                      aria-haspopup="dialog"
                      @click="pick(() => emit('openUsage'))"
                    >
                      <ChartColumn aria-hidden="true" />
                      <span>{{ t("usage.title") }}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      data-testid="open-guides"
                      class="rounded-2xl"
                      aria-haspopup="dialog"
                      @click="pick(() => help.openOverview())"
                    >
                      <BookOpen aria-hidden="true" />
                      <span>{{ t("help.guides") }}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </PopoverContent>
            </Popover>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>

    <SidebarGroup v-if="isLoadingAllRecent && !sessions.length" class="flex-1">
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem v-for="index in 5" :key="index">
            <SidebarMenuSkeleton />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>

    <SidebarGroup v-else-if="projectGroups.length === 0" class="flex-1">
      <SidebarGroupContent>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton disabled>
              <span>{{ t("sessions.noSessions") }}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>

    <div v-else class="min-h-0 flex-1">
      <ScrollArea
        class="h-full [&_[data-slot=scroll-area-scrollbar]]:hidden [&_[data-slot=scroll-area-viewport]]:scroll-fade"
      >
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <Collapsible
                v-if="pinnedRows.length"
                as-child
                :open="historyStore.isOpen(PINNED_SESSIONS_LIST_ID)"
                @update:open="
                  historyStore.setOpen(PINNED_SESSIONS_LIST_ID, $event)
                "
              >
                <SidebarMenuItem data-testid="pinned-sessions">
                  <div
                    class="pinned-header"
                    :data-motion="pinnedMotion"
                    :style="{
                      animationDuration: `${DURATION_MS}ms`,
                      animationTimingFunction: EASE_OUT_EXPO,
                    }"
                  >
                    <CollapsibleTrigger as-child>
                      <SidebarMenuButton
                        class="text-muted-foreground"
                        data-testid="pinned-sessions-toggle"
                      >
                        <Pin aria-hidden="true" />
                        <span>{{ t("sessions.pinned") }}</span>
                      </SidebarMenuButton>
                    </CollapsibleTrigger>
                  </div>
                  <CollapsibleContent
                    class="session-history-content overflow-hidden"
                    :style="{
                      animationDuration: `${DURATION_MS}ms`,
                      animationTimingFunction: EASE_OUT_EXPO,
                    }"
                  >
                    <SidebarMenuSub class="mr-0 translate-x-0 border-l-0 pr-0">
                      <!-- No folders to move to: a pinned session is listed
                           here whichever folder holds it. -->
                      <SessionHistoryRows
                        pinned
                        :rows="pinnedRows"
                        :groups="[]"
                        :project-name="projectNameOf"
                        :active-session-id="activeSessionId"
                        @open="openSession"
                        @search="requestSearch"
                        @pin="setPinned"
                        @rename="requestRename"
                        @fork="requestFork"
                        @export="requestExport"
                        @move="moveSession"
                        @delete="requestDelete"
                        @dragstart="startDrag"
                      />
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
              <Collapsible
                v-for="group in projectGroups"
                :key="group.project.id"
                as-child
                :open="historyStore.isOpen(group.project.id)"
                @update:open="historyStore.setOpen(group.project.id, $event)"
              >
                <SidebarMenuItem
                  class="group/project"
                  :data-project-item="
                    isTemporaryWorkspace(group.project.id)
                      ? undefined
                      : group.project.id
                  "
                >
                  <!-- The no-project workspace can be neither edited nor deleted. -->
                  <ContextMenu>
                    <ContextMenuTrigger
                      as-child
                      :disabled="isTemporaryWorkspace(group.project.id)"
                    >
                      <CollapsibleTrigger as-child>
                        <SidebarMenuButton
                          class="project-title text-muted-foreground group-has-data-[sidebar=menu-action]/menu-item:pr-3"
                          :class="{
                            'bg-sidebar-accent ring-1 ring-sidebar-ring':
                              dropTargetId === group.project.id,
                          }"
                          :data-project-toggle="group.project.id"
                          :title="displayName(group.project)"
                          :aria-keyshortcuts="
                            isTemporaryWorkspace(group.project.id)
                              ? undefined
                              : 'Alt+ArrowUp Alt+ArrowDown'
                          "
                          @pointerdown="pressProject"
                          @keydown.alt.up.exact.prevent="
                            stepProject($event, -1)
                          "
                          @keydown.alt.down.exact.prevent="
                            stepProject($event, 1)
                          "
                          @dragenter="dragOver($event, group.project.id, null)"
                          @dragover="dragOver($event, group.project.id, null)"
                          @dragleave="dragLeave"
                          @drop="drop($event, group.project.id, null)"
                        >
                          <component
                            :is="projectIconComponent(group.project)"
                            aria-hidden="true"
                          />
                          <span
                            class="min-w-0 flex-1 truncate group-focus-within/project:pr-10 group-hover/project:pr-10"
                            >{{ displayName(group.project) }}</span
                          >
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                    </ContextMenuTrigger>
                    <ContextMenuContent @close-auto-focus="onProjectMenuClosed">
                      <ContextMenuGroup>
                        <ContextMenuItem
                          data-project-action="edit"
                          @select="requestProjectEdit(group.project)"
                        >
                          <Pencil aria-hidden="true" />
                          {{ t("common.edit") }}
                        </ContextMenuItem>
                        <ContextMenuItem
                          data-project-action="index"
                          @select="startIndex(group.project)"
                        >
                          <FolderSearch aria-hidden="true" />
                          {{ t("projects.index.confirm") }}
                        </ContextMenuItem>
                        <ContextMenuItem
                          v-if="syncStore.hasProjects"
                          data-project-action="sync"
                          @select="
                            syncStore.openProjectOrSignIn(group.project.id)
                          "
                        >
                          <Cloud aria-hidden="true" />
                          {{
                            syncStore.projectStatus(group.project.id)
                              ? t("sync.project.manageCloud")
                              : t("sync.project.makeCloud")
                          }}
                        </ContextMenuItem>
                        <ContextMenuItem
                          v-if="historyStore.projectOrder"
                          data-project-action="sort-recent"
                          @select="sortProjectsByRecent"
                        >
                          <ClockArrowDown aria-hidden="true" />
                          {{ t("projects.sortByRecent") }}
                        </ContextMenuItem>
                        <ContextMenuItem
                          data-project-action="delete"
                          variant="destructive"
                          @select="requestProjectDeletion(group.project)"
                        >
                          <Trash2 aria-hidden="true" />
                          {{ t("projects.deleteAction") }}
                        </ContextMenuItem>
                      </ContextMenuGroup>
                    </ContextMenuContent>
                  </ContextMenu>
                  <SidebarMenuAction
                    show-on-hover
                    class="right-8"
                    :data-project-new-group="group.project.id"
                    :aria-label="
                      t('sessions.newProjectGroup', {
                        project: displayName(group.project),
                      })
                    "
                    :title="t('sessions.createGroupAction')"
                    @click="requestCreateGroup(group.project.id)"
                  >
                    <FolderPlus aria-hidden="true" />
                  </SidebarMenuAction>
                  <SidebarMenuAction
                    show-on-hover
                    class="right-2"
                    :data-project-new-session="group.project.id"
                    :aria-label="
                      t('sessions.newProjectSession', {
                        project: displayName(group.project),
                      })
                    "
                    :title="t('sessions.newSession')"
                    @click="
                      tabNavigation.createSessionTab({
                        projectId: group.project.id,
                      })
                    "
                  >
                    <Plus aria-hidden="true" />
                  </SidebarMenuAction>
                  <CollapsibleContent
                    class="session-history-content overflow-hidden"
                    :style="{
                      animationDuration: `${DURATION_MS}ms`,
                      animationTimingFunction: EASE_OUT_EXPO,
                    }"
                  >
                    <SidebarMenuSub class="mr-0 translate-x-0 border-l-0 pr-0">
                      <Collapsible
                        v-for="folder in group.folders"
                        :key="folder.group.id"
                        as-child
                        :open="historyStore.isOpen(folder.group.id)"
                        @update:open="
                          historyStore.setOpen(folder.group.id, $event)
                        "
                      >
                        <SidebarMenuSubItem
                          :data-session-group-id="folder.group.id"
                          @dragenter="
                            dragOver($event, group.project.id, folder.group.id)
                          "
                          @dragover="
                            dragOver($event, group.project.id, folder.group.id)
                          "
                          @dragleave="dragLeave"
                          @drop="
                            drop($event, group.project.id, folder.group.id)
                          "
                        >
                          <ContextMenu>
                            <ContextMenuTrigger as-child>
                              <CollapsibleTrigger as-child>
                                <SidebarMenuSubButton
                                  as="button"
                                  :class="[
                                    SESSION_TREE_ROW_CLASS,
                                    {
                                      'bg-sidebar-accent ring-1 ring-sidebar-ring':
                                        dropTargetId === folder.group.id,
                                    },
                                  ]"
                                  :data-session-group-toggle="folder.group.id"
                                  :title="folder.group.name"
                                >
                                  <FolderOpen
                                    v-if="historyStore.isOpen(folder.group.id)"
                                    aria-hidden="true"
                                  />
                                  <Folder v-else aria-hidden="true" />
                                  <span>{{ folder.group.name }}</span>
                                </SidebarMenuSubButton>
                              </CollapsibleTrigger>
                            </ContextMenuTrigger>
                            <ContextMenuContent>
                              <ContextMenuGroup>
                                <ContextMenuItem
                                  @select="
                                    requestGroupRename(
                                      group.project.id,
                                      folder.group,
                                    )
                                  "
                                >
                                  <Pencil aria-hidden="true" />
                                  {{ t("sessions.renameGroupAction") }}
                                </ContextMenuItem>
                                <ContextMenuItem
                                  variant="destructive"
                                  @select="
                                    requestGroupDeletion(
                                      group.project.id,
                                      folder.group,
                                    )
                                  "
                                >
                                  <Trash2 aria-hidden="true" />
                                  {{ t("sessions.deleteGroupAction") }}
                                </ContextMenuItem>
                              </ContextMenuGroup>
                            </ContextMenuContent>
                          </ContextMenu>
                          <CollapsibleContent
                            class="session-history-content overflow-hidden"
                            :style="{
                              animationDuration: `${DURATION_MS}ms`,
                              animationTimingFunction: EASE_OUT_EXPO,
                            }"
                          >
                            <SidebarMenuSub
                              class="mr-0 translate-x-0 border-l-0 pr-0"
                            >
                              <SessionHistoryRows
                                :rows="
                                  displayRows(folder.group.id, folder.rows)
                                "
                                :groups="group.groups"
                                :active-session-id="activeSessionId"
                                @open="openSession"
                                @search="requestSearch"
                                @pin="setPinned"
                                @rename="requestRename"
                                @fork="requestFork"
                                @export="requestExport"
                                @move="moveSession"
                                @delete="requestDelete"
                                @dragstart="startDrag"
                              />
                              <SidebarMenuSubItem v-if="folder.isEmpty">
                                <SidebarMenuSubButton
                                  as="button"
                                  :class="SESSION_TREE_ROW_CLASS"
                                  disabled
                                >
                                  <span>{{ t("sessions.emptyGroup") }}</span>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            </SidebarMenuSub>
                          </CollapsibleContent>
                        </SidebarMenuSubItem>
                      </Collapsible>
                      <SessionHistoryRows
                        :rows="displayRows(group.project.id, group.visible)"
                        :groups="group.groups"
                        :active-session-id="activeSessionId"
                        @open="openSession"
                        @search="requestSearch"
                        @pin="setPinned"
                        @rename="requestRename"
                        @fork="requestFork"
                        @export="requestExport"
                        @move="moveSession"
                        @delete="requestDelete"
                        @dragstart="startDrag"
                      />
                      <SidebarMenuSubItem v-if="group.hasMore">
                        <SidebarMenuSubButton
                          as="button"
                          :class="[
                            SESSION_TREE_ROW_CLASS,
                            'text-muted-foreground',
                          ]"
                          :data-project-show-more="group.project.id"
                          @click="historyStore.showMore(group.project.id)"
                        >
                          <span>{{ t("sessions.showMore") }}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      <SidebarMenuSubItem v-if="group.isEmpty">
                        <SidebarMenuSubButton
                          as="button"
                          :class="SESSION_TREE_ROW_CLASS"
                          disabled
                        >
                          <span>{{ t("sessions.noSessions") }}</span>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
              <CloudProjectRows />
              <DeviceSessionGroups />
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </ScrollArea>
    </div>

    <ProjectDialog
      v-model:open="isProjectDialogOpen"
      :project="projectPendingEdit"
    />
    <ProjectDeleteDialog
      v-model:open="isProjectDeleteDialogOpen"
      :project="projectPendingDelete"
    />
    <SessionDeleteDialog
      v-model:open="isDeleteDialogOpen"
      :session="sessionPendingDelete"
      :sub-session-ids="subSessionIdsOf(sessionPendingDelete)"
    />
    <SessionRenameDialog
      v-model:open="isRenameDialogOpen"
      :session="sessionPendingRename"
    />
    <SessionGroupDialog
      v-model:open="isGroupDialogOpen"
      :group="groupPendingRename"
      :mode="groupDialogMode"
      :is-saving="isSavingGroup"
      @submit="saveGroup"
    />
    <SessionGroupDeleteDialog
      v-model:open="isGroupDeleteDialogOpen"
      :group="groupPendingDelete?.group ?? null"
      :is-deleting="isDeletingGroup"
      @confirm="deleteGroup"
    />
  </div>
</template>

<style scoped>
.session-history-content[data-state="open"] {
  animation-name: session-history-expand;
}

.session-history-content[data-state="closed"] {
  animation-name: session-history-collapse;
}

@keyframes session-history-expand {
  from {
    height: 0;
    opacity: 0;
  }
  to {
    height: var(--reka-collapsible-content-height);
    opacity: 1;
  }
}

@keyframes session-history-collapse {
  from {
    height: var(--reka-collapsible-content-height);
    opacity: 1;
  }
  to {
    height: 0;
    opacity: 0;
  }
}

.project-title {
  transition-property: background-color, box-shadow, color;
  transition-duration: 150ms;
}

/* A dragged title passes over others, so it stays opaque, on the sidebar's
   material too, until it has settled. The accent is translucent there; as an
   inset shadow it lies over the opaque colour and fades in and out with it. */
[data-dragging] .project-title {
  background-color: var(--sidebar);
  box-shadow: inset 0 0 0 2rem var(--sidebar-accent);
  color: var(--sidebar-accent-foreground);
}

[data-dragging="held"] .project-title {
  box-shadow:
    inset 0 0 0 2rem var(--sidebar-accent),
    0 4px 12px rgb(0 0 0 / 18%);
  cursor: grabbing;
}

.pinned-header[data-motion] {
  overflow-y: clip;
}

.pinned-header[data-motion="enter"] {
  animation-name: pinned-header-unfold;
}

.pinned-header[data-motion="leave"] {
  animation-name: pinned-header-fold;
  animation-fill-mode: forwards;
}

/* The header button is 36px high. */
@keyframes pinned-header-unfold {
  from {
    max-height: 0;
    opacity: 0;
  }
  to {
    max-height: 2.25rem;
    opacity: 1;
  }
}

/* Not the unfold in reverse, which would reverse its easing too and leave the
   header behind the rows folding out under it. */
@keyframes pinned-header-fold {
  from {
    max-height: 2.25rem;
    opacity: 1;
  }
  to {
    max-height: 0;
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .session-history-content[data-state] {
    animation-name: none;
  }
}
</style>
