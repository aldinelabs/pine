import { acceptHMRUpdate, defineStore } from "pinia";
import { reactive, ref, watch } from "vue";
import {
  createContentTabWriter,
  readContentTabs,
  readPresentedTabKeys,
  type ContentTabState,
} from "@/lib/contentTabStorage";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "@/shared/projects";
import { isQuickComposerHandoffWindow } from "@/stores/quickComposerHandoff";
import type { AccountDevice } from "@pine/account-sync";
import type { PineApprovalMode } from "@/shared/agent";
import type { PineSessionSummary } from "@/shared/sessions";
import type {
  FilePreviewTarget,
  FileReveal,
  ProjectFilePreviewRequest,
} from "@/shared/projectFiles";
import type { PineAttachment } from "@/shared/attachments";
import { isSameQuote, type PineQuote } from "@/shared/quotes";
import { fileName, fileTargetKey } from "@/lib/filePreviewTarget";
import { randomId } from "@/lib/randomId";
import { parseFileReveal } from "@/shared/projectFiles";
import { isConversationFrame } from "@/lib/conversationFrame";
import { preferenceStorage } from "@/lib/preferenceStorage";
import { useSessionStore } from "@/stores/session";
import {
  uniqueSessionMutators,
  type PineSessionMutator,
} from "@/shared/sessionMutators";

/**
 * Every tab belongs to one project: the sidebars and accent colour follow
 * the active tab's project. A draft's project is where it will be sent and
 * stays editable until the first message creates the session.
 */
export type FileContentTab = {
  id: string;
  kind: "file";
  label: string;
  projectId: string;
  /** Optional source location for the most recent presentation. */
  reveal?: FileReveal;
  /**
   * The submitted artifact the tab was opened from, so it can show its kept
   * versions. Saved with the tab; main checks the session submitted the path.
   */
  artifact?: TabArtifact;
} & FilePreviewTarget;

/** A submitted artifact: the session that submitted it and the path it recorded. */
export interface TabArtifact {
  sessionId: string;
  path: string;
}

export interface DraftSessionTab {
  id: string;
  kind: "session";
  projectId: string;
  state: "draft";
  /** Session state the first message sets up, e.g. pre-activated authoring
   * for "Create with Pine". */
  mutators?: PineSessionMutator[];
  /** The Assistant's tab (shared/assistant.ts), in No Project. */
  orchestrator?: true;
}

export interface CreatingSessionTab {
  id: string;
  kind: "session";
  label: string;
  projectId: string;
  state: "creating";
  /** Kept so a failed first message returns them to the draft. */
  mutators?: PineSessionMutator[];
  orchestrator?: true;
}

export interface BoundSessionTab {
  id: string;
  kind: "session";
  label?: string;
  projectId: string;
  sessionId: string;
  state: "bound";
  orchestrator?: true;
}

export type SessionContentTab =
  DraftSessionTab | CreatingSessionTab | BoundSessionTab;

/** Another device of the account, as a tab remembers it. */
export interface TabDevice {
  id: string;
  name: string;
  kind: AccountDevice["kind"];
}

/** A conversation on another device, shown by that device's own Pine. */
export interface DeviceContentTab {
  id: string;
  kind: "device";
  label?: string;
  /** The project here that the window follows, and a draft would return to. */
  projectId: string;
  device: TabDevice;
  /** Absent until a draft has begun there. */
  sessionId?: string;
  /** The conversation's project on the device; absent until it is known. */
  deviceProjectId?: string;
  /** The draft this tab was, until its first message is sent there. */
  draft?: DraftSessionTab;
}

export type ProjectContentTab =
  FileContentTab | SessionContentTab | DeviceContentTab;

/** The Assistant's tab, in any state. */
export function isOrchestratorTab(
  tab: ProjectContentTab | null | undefined,
): tab is SessionContentTab {
  return tab?.kind === "session" && tab.orchestrator === true;
}

/**
 * A draft that is a new session: not the Assistant's tab, which is a draft
 * too until its first message but never anyone's new session.
 */
export function isNewSessionDraft(
  tab: ProjectContentTab | null | undefined,
): tab is DraftSessionTab {
  return tab?.kind === "session" && tab.state === "draft" && !tab.orchestrator;
}

/** A closed tab that can come back, with the slot it left. */
interface ClosedTab {
  tab: BoundSessionTab | FileContentTab | DeviceContentTab;
  index: number;
}

const CLOSED_TABS_LIMIT = 20;

function sessionLabel(session: PineSessionSummary): string | undefined {
  return (
    session.name || session.automationRun?.name || session.preview || undefined
  );
}

/** Where new drafts go: the project the user last chose for one. */
export const LAST_DRAFT_PROJECT_STORAGE_KEY = "pine.last-draft-project";

function readLastDraftProject(): string {
  try {
    return (
      preferenceStorage.getItem(LAST_DRAFT_PROJECT_STORAGE_KEY) ||
      TEMPORARY_WORKSPACE_PROJECT_ID
    );
  } catch {
    return TEMPORARY_WORKSPACE_PROJECT_ID;
  }
}

export const useContentTabsStore = defineStore("content-tabs", () => {
  let nextSessionTabNumber = 2;
  const lastDraftProjectId = ref(readLastDraftProject());
  /** It starts with one draft; the floating composer chose its project. */
  const isHandoffWindow = isQuickComposerHandoffWindow();

  function initialTabs(): ProjectContentTab[] {
    return [
      {
        id: "session-1",
        kind: "session",
        projectId: isHandoffWindow
          ? TEMPORARY_WORKSPACE_PROJECT_ID
          : lastDraftProjectId.value,
        state: "draft",
      },
    ];
  }

  /** Remember a project the user chose for a draft, for the next draft. */
  function rememberDraftProject(projectId: string): void {
    lastDraftProjectId.value = projectId;
    try {
      if (projectId === TEMPORARY_WORKSPACE_PROJECT_ID)
        preferenceStorage.removeItem(LAST_DRAFT_PROJECT_STORAGE_KEY);
      else preferenceStorage.setItem(LAST_DRAFT_PROJECT_STORAGE_KEY, projectId);
    } catch {
      // The next draft then starts in No Project.
    }
  }

  /** Pages of one device share its storage, and each shows one conversation. */
  const isFrame = isConversationFrame();
  const saved = isHandoffWindow || isFrame ? null : readContentTabs();
  const tabs = ref<ProjectContentTab[]>(saved?.tabs ?? initialTabs());
  /** Presented files open before a reload, until `restorePresentedTab`. */
  const restorablePresented =
    isHandoffWindow || isFrame ? new Set<string>() : readPresentedTabKeys();
  /** A tab whose composer should take focus once it is shown. */
  const composerFocusTabId = ref<string | null>(null);
  // Main resolves a presentation to the exact file target, including its
  // project folder or temporary external-file grant. Keep that association
  // after a tab closes so its tool marker can reopen the same preview.
  // Reactive so the artifacts list follows a presented file that was renamed.
  // Keys are opaque: a presentation's tool call id, or a submitted artifact's
  // key (`artifactKey` in shared/artifacts.ts).
  const presentedTargets = reactive(new Map<string, FilePreviewTarget>());
  /**
   * The approval mode each draft picked for its first message, or for the
   * session Live Context starts from it. Not saved, like a draft's text.
   */
  const draftApprovalModes = reactive(new Map<string, PineApprovalMode>());
  /** Presentation or artifact keys whose file was trashed from the artifacts list. */
  const removedPresentations = reactive(new Set<string>());
  const composerAttachments = ref<Record<string, PineAttachment[]>>({});
  /** Quotes and preview comments staged in each session tab's composer. */
  const composerQuotes = ref<Record<string, PineQuote[]>>({});
  /** Session tabs whose composer holds typed text; the text stays with them. */
  const typedTabIds = new Set<string>();
  /**
   * The one tab a casual open (sidebar, search, file tree) may replace, as
   * in VS Code's preview tab. It stops being one as soon as the user does
   * anything with it. Not persisted: after a restart every tab is kept.
   */
  const previewTabId = ref<string | null>(null);
  /** Recently closed tabs, newest last, for reopening. */
  const closedTabs = ref<ClosedTab[]>([]);
  watch(
    () => tabs.value.map((tab) => tab.id),
    (ids) => {
      for (const id of Object.keys(composerAttachments.value)) {
        if (!ids.includes(id)) delete composerAttachments.value[id];
      }
      for (const id of Object.keys(composerQuotes.value)) {
        if (!ids.includes(id)) delete composerQuotes.value[id];
      }
      for (const id of typedTabIds) {
        if (!ids.includes(id)) typedTabIds.delete(id);
      }
    },
    { flush: "sync" },
  );

  /** The tab is the user's now: casual opens no longer replace it. */
  function keepTab(tabId: string): void {
    if (previewTabId.value === tabId) previewTabId.value = null;
  }

  function isPreviewTab(tabId: string): boolean {
    return previewTabId.value === tabId;
  }

  function attachmentsFor(tabId: string): PineAttachment[] {
    return composerAttachments.value[tabId] ?? [];
  }

  function setAttachments(
    tabId: string,
    attachments: PineAttachment[],
  ): boolean {
    if (!tabs.value.some((tab) => tab.id === tabId && tab.kind !== "file"))
      return false;
    composerAttachments.value[tabId] = [
      ...new Map(attachments.map((file) => [file.path, file])).values(),
    ];
    if (attachments.length) keepTab(tabId);
    return true;
  }

  function addAttachments(
    tabId: string,
    attachments: PineAttachment[],
  ): boolean {
    return setAttachments(tabId, [...attachmentsFor(tabId), ...attachments]);
  }

  function quotesFor(tabId: string): PineQuote[] {
    return composerQuotes.value[tabId] ?? [];
  }

  /** Replaces a session tab's staged quotes, dropping repeats. */
  function setQuotes(tabId: string, quotes: PineQuote[]): boolean {
    if (!tabs.value.some((tab) => tab.id === tabId && tab.kind !== "file"))
      return false;
    composerQuotes.value[tabId] = quotes.filter(
      (quote, index) =>
        quotes.findIndex((other) => isSameQuote(other, quote)) === index,
    );
    if (quotes.length) keepTab(tabId);
    return true;
  }

  /** Stages quotes after a session tab's current ones. */
  function addQuotes(tabId: string, quotes: PineQuote[]): boolean {
    return setQuotes(tabId, [...quotesFor(tabId), ...quotes]);
  }

  function moveTab(
    tabId: string,
    targetId: string,
    side: "before" | "after",
  ): void {
    if (tabId === targetId) return;
    keepTab(tabId);
    const tab = tabs.value.find((candidate) => candidate.id === tabId);
    if (!tab || !tabs.value.some((candidate) => candidate.id === targetId))
      return;
    const ordered = tabs.value.filter((candidate) => candidate.id !== tabId);
    const targetIndex = ordered.findIndex(
      (candidate) => candidate.id === targetId,
    );
    ordered.splice(targetIndex + (side === "after" ? 1 : 0), 0, tab);
    tabs.value = ordered;
  }
  // Router replacement is async. Keep the intended successor available while
  // the route still points to a tab that has just been removed.
  const fallbackActiveTabId = ref<string | null>(
    saved?.activeTabId ?? tabs.value[0]?.id ?? null,
  );

  function currentState(): ContentTabState {
    return {
      tabs: tabs.value,
      activeTabId: tabs.value.some(
        (tab) => tab.id === fallbackActiveTabId.value,
      )
        ? fallbackActiveTabId.value
        : (tabs.value[0]?.id ?? null),
    };
  }
  const writeContentTabs = isFrame
    ? () => undefined
    : createContentTabWriter(currentState());
  function persist(): void {
    writeContentTabs(currentState());
  }
  watch([tabs, fallbackActiveTabId], persist, { deep: true, flush: "sync" });

  // A preview tab that left the list (closed, removed, merged) has no slot.
  watch(
    () => tabs.value.some((tab) => tab.id === previewTabId.value),
    (present) => {
      if (!present) previewTabId.value = null;
    },
    { flush: "sync" },
  );

  /**
   * Add a tab. A preview tab takes the place of the current preview tab, in
   * the same position, instead of adding another; otherwise it is appended.
   */
  function placeTab(tab: ProjectContentTab, preview: boolean): void {
    const previewIndex = preview
      ? tabs.value.findIndex((candidate) => candidate.id === previewTabId.value)
      : -1;
    if (previewIndex >= 0) {
      tabs.value = tabs.value.map((candidate, index) =>
        index === previewIndex ? tab : candidate,
      );
    } else {
      tabs.value = [...tabs.value, tab];
    }
    if (preview) previewTabId.value = tab.id;
  }

  function setActiveTab(tabId: string): void {
    if (tabs.value.some((tab) => tab.id === tabId))
      fallbackActiveTabId.value = tabId;
  }

  function ensureFileTab(
    target: FilePreviewTarget,
    projectId: string,
    preview = false,
  ): FileContentTab {
    const key = fileTargetKey(target);
    const existing = tabs.value.find(
      (tab): tab is FileContentTab =>
        tab.kind === "file" && fileTargetKey(tab) === key,
    );
    if (existing) {
      // Opening a file on purpose keeps the tab it already sits in.
      if (!preview) keepTab(existing.id);
      return existing;
    }
    const path =
      target.source === "project" ? target.relativePath : target.path;
    const tab: FileContentTab = {
      ...target,
      id: `file-${randomId()}`,
      kind: "file",
      label: fileName(path),
      projectId: target.source === "project" ? target.projectId : projectId,
    };
    placeTab(tab, preview);
    return tab;
  }

  /**
   * Open or reuse the tab for a file the user selected in the project. A
   * casual open (`preview`) replaces the current preview tab.
   */
  function openFile(
    file: ProjectFilePreviewRequest,
    { preview = false }: { preview?: boolean } = {},
  ): FileContentTab {
    return ensureFileTab(
      { ...file, source: "project" },
      file.projectId,
      preview,
    );
  }

  /**
   * Open or reuse the tab for a file the agent presented. Reuses the existing
   * tab for the same file so presenting twice refreshes attention instead of
   * duplicating the view.
   */
  function presentFile(
    target: FilePreviewTarget,
    projectId: string,
    toolCallId?: string,
    reveal?: FileReveal,
    artifact?: TabArtifact,
  ): FileContentTab {
    if (toolCallId) presentedTargets.set(toolCallId, target);
    const tab = ensureFileTab(target, projectId);
    if (artifact) {
      // Through the list, so the change is saved with the tab.
      const stored = tabs.value.find(
        (candidate): candidate is FileContentTab =>
          candidate.id === tab.id && candidate.kind === "file",
      );
      if (stored)
        stored.artifact = {
          sessionId: artifact.sessionId,
          path: artifact.path,
        };
    }
    const location = parseFileReveal(reveal);
    if (location) tab.reveal = location;
    else delete tab.reveal;
    return tab;
  }

  /** Reopens a presented file's tab only if it was open before the reload. */
  function restorePresentedTab(
    target: FilePreviewTarget,
    projectId: string,
  ): void {
    if (restorablePresented.delete(fileTargetKey(target)))
      ensureFileTab(target, projectId);
  }

  /** Remembers where a presented file resolved, without opening a tab. */
  function rememberPresentedTarget(
    toolCallId: string,
    target: FilePreviewTarget,
  ): void {
    presentedTargets.set(toolCallId, target);
  }

  function presentedTargetFor(
    toolCallId: string,
  ): FilePreviewTarget | undefined {
    return presentedTargets.get(toolCallId);
  }

  function markPresentationRemoved(toolCallId: string): void {
    presentedTargets.delete(toolCallId);
    removedPresentations.add(toolCallId);
  }

  function isPresentationRemoved(toolCallId: string): boolean {
    return removedPresentations.has(toolCallId);
  }

  function makeDraftTab(projectId: string): DraftSessionTab {
    while (
      tabs.value.some((tab) => tab.id === `session-${nextSessionTabNumber}`)
    )
      nextSessionTabNumber += 1;
    const tab = {
      id: `session-${nextSessionTabNumber}`,
      kind: "session" as const,
      projectId,
      state: "draft" as const,
    };
    nextSessionTabNumber += 1;
    return tab;
  }

  function makeOrchestratorDraft(): DraftSessionTab {
    return {
      ...makeDraftTab(TEMPORARY_WORKSPACE_PROJECT_ID),
      orchestrator: true,
    };
  }

  /**
   * Open a new-session tab. Default to the latest session activity in memory,
   * falling back to the last draft choice before history loads. Reusing a
   * draft retargets it only when an explicit project is given.
   */
  function createSessionTab({
    projectId,
    reuseDraft = true,
    mutators,
    replaceActivePreview,
  }: {
    projectId?: string;
    reuseDraft?: boolean;
    mutators?: PineSessionMutator[];
    /** The active tab; when it is an untouched preview tab, the new draft
     * takes its place instead of adding a tab. */
    replaceActivePreview?: string;
  } = {}): DraftSessionTab {
    const existingDraft = tabs.value.find(isNewSessionDraft);
    if (reuseDraft && existingDraft) {
      if (projectId) setDraftProject(existingDraft.id, projectId);
      if (mutators) setDraftMutators(existingDraft.id, mutators);
      composerFocusTabId.value = existingDraft.id;
      return (
        tabs.value.find(
          (tab): tab is DraftSessionTab => tab.id === existingDraft.id,
        ) ?? existingDraft
      );
    }

    const created = makeDraftTab(
      projectId ??
        useSessionStore().allRecentSessions[0]?.projectId ??
        lastDraftProjectId.value,
    );
    const tab: DraftSessionTab = mutators?.length
      ? { ...created, mutators: uniqueSessionMutators(mutators) }
      : created;
    const replaced =
      replaceActivePreview !== undefined &&
      replaceActivePreview === previewTabId.value
        ? tabs.value.findIndex(
            (candidate) => candidate.id === previewTabId.value,
          )
        : -1;
    if (replaced >= 0) {
      tabs.value = tabs.value.map((candidate, index) =>
        index === replaced ? tab : candidate,
      );
    } else {
      tabs.value = [...tabs.value, tab];
    }
    composerFocusTabId.value = tab.id;
    return tab;
  }

  /**
   * The Assistant's one tab: the open one if any, else its conversation, or
   * a draft that starts it. A draft already open binds to a conversation
   * started meanwhile, as from WeChat.
   */
  function openAssistant(session?: PineSessionSummary): ProjectContentTab {
    const existing = tabs.value.find(isOrchestratorTab);
    if (existing?.kind === "session") {
      keepTab(existing.id);
      if (existing.state === "draft" && session)
        return bindSession(existing.id, session) ?? existing;
      if (
        existing.state === "bound" &&
        session &&
        existing.sessionId !== session.id
      )
        return bindSession(existing.id, session) ?? existing;
      return existing;
    }
    if (session) return openSession(session, TEMPORARY_WORKSPACE_PROJECT_ID);
    const tab = makeOrchestratorDraft();
    tabs.value = [...tabs.value, tab];
    composerFocusTabId.value = tab.id;
    return tab;
  }

  /** Replace what a draft's first message sets up; empty clears it. */
  function setDraftMutators(
    tabId: string,
    mutators: readonly PineSessionMutator[],
  ): boolean {
    const target = tabs.value.find((tab) => tab.id === tabId);
    if (target?.kind !== "session" || target.state !== "draft") return false;
    if (mutators.length) keepTab(tabId);
    const rest: DraftSessionTab = { ...target };
    delete rest.mutators;
    const next: DraftSessionTab = mutators.length
      ? { ...rest, mutators: uniqueSessionMutators(mutators) }
      : rest;
    tabs.value = tabs.value.map((tab) => (tab.id === tabId ? next : tab));
    return true;
  }

  function draftApprovalModeFor(tabId: string): PineApprovalMode {
    return draftApprovalModes.get(tabId) ?? "auto-approve";
  }

  function setDraftApprovalMode(tabId: string, mode: PineApprovalMode): void {
    draftApprovalModes.set(tabId, mode);
  }

  function mutatorsFor(tabId: string): PineSessionMutator[] {
    const target = tabs.value.find((tab) => tab.id === tabId);
    return target?.kind === "session" && target.state !== "bound"
      ? (target.mutators ?? [])
      : [];
  }

  function noteComposerText(tabId: string, hasText: boolean): void {
    if (hasText) typedTabIds.add(tabId);
    else typedTabIds.delete(tabId);
  }

  /** Nothing typed, staged or set up yet: the draft can be used for else. */
  function isDraftUntouched(tabId: string): boolean {
    return (
      !typedTabIds.has(tabId) &&
      attachmentsFor(tabId).length === 0 &&
      quotesFor(tabId).length === 0 &&
      mutatorsFor(tabId).length === 0
    );
  }

  /** Change where a draft will be sent. Bound sessions keep their project. */
  function setDraftProject(tabId: string, projectId: string): boolean {
    const target = tabs.value.find((tab) => tab.id === tabId);
    if (target?.kind !== "session" || target.state !== "draft") return false;
    if (target.projectId === projectId) return true;
    tabs.value = tabs.value.map((tab) =>
      tab.id === tabId ? { ...target, projectId } : tab,
    );
    return true;
  }

  function beginPrompt(tabId: string, message: string): boolean {
    const target = tabs.value.find((tab) => tab.id === tabId);
    if (!target || target.kind !== "session") return false;
    if (target.state !== "draft") return target.state === "bound";
    keepTab(tabId);

    const creating: CreatingSessionTab = {
      id: target.id,
      kind: "session",
      label: message,
      projectId: target.projectId,
      state: "creating",
      ...(target.mutators ? { mutators: target.mutators } : {}),
      ...(target.orchestrator ? { orchestrator: true as const } : {}),
    };
    tabs.value = tabs.value.map((tab) =>
      tab.id === target.id ? creating : tab,
    );
    return true;
  }

  /** The tab is a draft again, so its message can be sent once more. */
  function failPrompt(tabId: string): string | null {
    const target = tabs.value.find((tab) => tab.id === tabId);
    if (!target || target.kind !== "session" || target.state !== "creating") {
      return null;
    }
    // A draft of its own, even beside another one: only this tab's composer
    // has the text that was not sent.
    const draft: DraftSessionTab = {
      id: target.id,
      kind: "session",
      projectId: target.projectId,
      state: "draft",
      ...(target.mutators ? { mutators: target.mutators } : {}),
      ...(target.orchestrator ? { orchestrator: true as const } : {}),
    };
    tabs.value = tabs.value.map((tab) => (tab.id === target.id ? draft : tab));
    return draft.id;
  }

  function openSession(
    session: PineSessionSummary,
    projectId: string,
    reusableTabId?: string,
    { preview = false }: { preview?: boolean } = {},
  ): BoundSessionTab {
    const existing = tabs.value.find(
      (tab): tab is BoundSessionTab =>
        tab.kind === "session" &&
        tab.state === "bound" &&
        tab.sessionId === session.id,
    );
    if (existing) {
      updateSession(session);
      if (!preview) keepTab(existing.id);
      return existing;
    }

    const current = tabs.value.find(
      (tab): tab is DraftSessionTab =>
        tab.id === reusableTabId &&
        tab.kind === "session" &&
        tab.state === "draft",
    );
    const tab: BoundSessionTab = {
      id: current?.state === "draft" ? current.id : makeDraftTab(projectId).id,
      kind: "session",
      projectId,
      state: "bound",
      sessionId: session.id,
      ...(sessionLabel(session) ? { label: sessionLabel(session) } : {}),
      ...(session.orchestrator ? { orchestrator: true as const } : {}),
    };

    if (current?.state === "draft") {
      tabs.value = tabs.value.map((candidate) =>
        candidate.id === current.id ? tab : candidate,
      );
      if (preview) previewTabId.value = tab.id;
      else keepTab(tab.id);
    } else {
      placeTab(tab, preview);
    }
    return tab;
  }

  function replaceTab(tabId: string, tab: ProjectContentTab): void {
    tabs.value = tabs.value.map((candidate) =>
      candidate.id === tabId ? tab : candidate,
    );
  }

  /** Another tab already shows what this one was to become. */
  function giveWay(tabId: string, otherId: string): void {
    if (fallbackActiveTabId.value === tabId)
      fallbackActiveTabId.value = otherId;
    tabs.value = tabs.value.filter(({ id }) => id !== tabId);
  }

  function deviceTabOf(
    deviceId: string,
    sessionId: string,
  ): DeviceContentTab | undefined {
    return tabs.value.find(
      (tab): tab is DeviceContentTab =>
        tab.kind === "device" &&
        tab.device.id === deviceId &&
        tab.sessionId === sessionId,
    );
  }

  /**
   * Opens or reuses the tab of a conversation on another device. `inTabId`
   * names the tab that becomes it, in place; it closes when another tab
   * already shows the conversation.
   */
  function openOnDevice(
    device: TabDevice,
    conversation: {
      sessionId: string;
      projectId?: string;
      label?: string;
    },
    { preview = false, inTabId }: { preview?: boolean; inTabId?: string } = {},
  ): DeviceContentTab {
    const { sessionId, projectId: deviceProjectId, label } = conversation;
    const existing = deviceTabOf(device.id, sessionId);
    if (existing) {
      if (inTabId && inTabId !== existing.id) giveWay(inTabId, existing.id);
      if (!preview) keepTab(existing.id);
      return existing;
    }
    const current = tabs.value.find((tab) => tab.id === inTabId);
    const projectId = current?.projectId ?? TEMPORARY_WORKSPACE_PROJECT_ID;
    const tab: DeviceContentTab = {
      id: current?.id ?? makeDraftTab(projectId).id,
      kind: "device",
      projectId,
      device,
      sessionId,
      ...(deviceProjectId ? { deviceProjectId } : {}),
      ...(label ? { label } : {}),
    };
    if (current) {
      replaceTab(current.id, tab);
      keepTab(tab.id);
    } else placeTab(tab, preview);
    return tab;
  }

  /** The draft in a tab goes on, on another device. */
  function sendDraftTo(tabId: string, device: TabDevice): boolean {
    const current = tabs.value.find((tab) => tab.id === tabId);
    const draft =
      current?.kind === "device"
        ? (current.draft ?? makeReturningDraft(current))
        : current;
    if (!isNewSessionDraft(draft)) return false;
    keepTab(tabId);
    replaceTab(tabId, {
      id: tabId,
      kind: "device",
      projectId: draft.projectId,
      device,
      draft,
    });
    return true;
  }

  function makeReturningDraft(tab: DeviceContentTab): DraftSessionTab {
    return {
      id: tab.id,
      kind: "session",
      projectId: tab.projectId,
      state: "draft",
    };
  }

  /** A draft that has not begun on another device goes on here instead. */
  function returnDraft(tabId: string): void {
    const tab = tabs.value.find((candidate) => candidate.id === tabId);
    if (tab?.kind !== "device" || tab.sessionId) return;
    replaceTab(tabId, tab.draft ?? makeReturningDraft(tab));
  }

  /**
   * Without the cloud features no tab shows another device. Drafts that have
   * not begun there go on here; the conversations stay where they are.
   */
  function closeDeviceTabs(): void {
    for (const tab of tabs.value)
      if (tab.kind === "device" && !tab.sessionId) returnDraft(tab.id);
    closedTabs.value = closedTabs.value.filter(
      ({ tab }) => tab.kind !== "device",
    );
    const kept = tabs.value.filter(({ kind }) => kind !== "device");
    if (kept.length === tabs.value.length) return;
    tabs.value = kept.length > 0 ? kept : initialTabs();
  }

  /** What the device says of the conversation in a tab. */
  function updateDeviceTab(
    tabId: string,
    known: { sessionId?: string; deviceProjectId?: string; label?: string },
  ): void {
    const tab = tabs.value.find((candidate) => candidate.id === tabId);
    if (tab?.kind !== "device") return;
    const next: DeviceContentTab = { ...tab };
    if (known.label) next.label = known.label;
    if (known.sessionId) {
      next.sessionId = known.sessionId;
      delete next.draft;
      keepTab(tabId);
    }
    if (known.deviceProjectId && next.sessionId)
      next.deviceProjectId = known.deviceProjectId;
    if (JSON.stringify(next) !== JSON.stringify(tab)) replaceTab(tabId, next);
  }

  /** The conversations that tabs show from other devices came to this one. */
  function arriveFromDevice(sessionId: string, projectId: string): void {
    for (const tab of tabs.value) {
      if (tab.kind !== "device" || tab.sessionId !== sessionId) continue;
      const here = tabs.value.find(
        (other) =>
          other.kind === "session" &&
          other.state === "bound" &&
          other.sessionId === sessionId,
      );
      if (here) {
        giveWay(tab.id, here.id);
        continue;
      }
      replaceTab(tab.id, {
        id: tab.id,
        kind: "session",
        state: "bound",
        projectId,
        sessionId,
        ...(tab.label ? { label: tab.label } : {}),
      });
    }
  }

  function bindSession(
    tabId: string,
    session: PineSessionSummary,
  ): BoundSessionTab | null {
    const target = tabs.value.find((tab) => tab.id === tabId);
    if (!target || target.kind !== "session") return null;

    const existing = tabs.value.find(
      (tab): tab is BoundSessionTab =>
        tab.kind === "session" &&
        tab.state === "bound" &&
        tab.sessionId === session.id &&
        tab.id !== tabId,
    );
    if (existing) {
      addAttachments(existing.id, attachmentsFor(tabId));
      addQuotes(existing.id, quotesFor(tabId));
      tabs.value = tabs.value.filter((tab) => tab.id !== tabId);
      updateSession(session);
      return existing;
    }

    draftApprovalModes.delete(tabId);
    // A conversation that is taken up again may come without its title.
    const label =
      sessionLabel(session) ??
      (target.state === "bound" && target.sessionId === session.id
        ? target.label
        : undefined);
    const bound: BoundSessionTab = {
      id: tabId,
      kind: "session",
      projectId: target.projectId,
      state: "bound",
      sessionId: session.id,
      ...(label ? { label } : {}),
      ...(session.orchestrator || target.orchestrator
        ? { orchestrator: true as const }
        : {}),
    };
    tabs.value = tabs.value.map((tab) => (tab.id === tabId ? bound : tab));
    return bound;
  }

  function updateSession(session: PineSessionSummary): void {
    const label = sessionLabel(session);
    // A running session reports itself on every appended entry; leave the
    // tabs (and their persisted copy) alone unless a label actually changes.
    if (!label) return;
    let changed = false;
    const next = tabs.value.map((tab) => {
      if (
        tab.kind !== "session" ||
        tab.state !== "bound" ||
        tab.sessionId !== session.id ||
        tab.label === label
      ) {
        return tab;
      }
      changed = true;
      return { ...tab, label };
    });
    if (changed) tabs.value = next;
  }

  function close(tabId: string, activeTabId: string): string {
    const closingIndex = tabs.value.findIndex((tab) => tab.id === tabId);
    if (closingIndex < 0) return activeTabId;

    const wasActive = activeTabId === tabId;
    draftApprovalModes.delete(tabId);
    const nextTabs = tabs.value.filter((tab) => tab.id !== tabId);
    const closing = tabs.value[closingIndex];
    // Drafts hold nothing to come back to, and a presented file's access
    // grant only covers the run that presented it.
    if (
      closing &&
      ((closing.kind === "session" && closing.state === "bound") ||
        (closing.kind === "device" && closing.sessionId) ||
        (closing.kind === "file" && closing.source === "project"))
    ) {
      closedTabs.value = [
        ...closedTabs.value.slice(1 - CLOSED_TABS_LIMIT),
        { tab: closing, index: closingIndex },
      ];
    }

    const nextActiveTabId = wasActive
      ? (nextTabs[Math.min(closingIndex, nextTabs.length - 1)]?.id ?? "")
      : activeTabId;
    if (wasActive) fallbackActiveTabId.value = nextActiveTabId;
    tabs.value = nextTabs;
    return nextActiveTabId;
  }

  function sameContent(a: ProjectContentTab, b: ProjectContentTab): boolean {
    if (a.kind === "file" || b.kind === "file")
      return (
        a.kind === "file" &&
        b.kind === "file" &&
        fileTargetKey(a) === fileTargetKey(b)
      );
    if (a.kind === "device" || b.kind === "device")
      return (
        a.kind === "device" &&
        b.kind === "device" &&
        a.device.id === b.device.id &&
        a.sessionId === b.sessionId
      );
    return (
      a.state === "bound" && b.state === "bound" && a.sessionId === b.sessionId
    );
  }

  /**
   * Bring back the most recently closed tab, in the slot it left. Content
   * that is open again in the meantime is skipped. Returns the tab to show.
   */
  function reopenClosedTab(): ProjectContentTab | null {
    while (closedTabs.value.length > 0) {
      const entry = closedTabs.value.at(-1)!;
      closedTabs.value = closedTabs.value.slice(0, -1);
      if (tabs.value.some((tab) => sameContent(tab, entry.tab))) continue;
      const tab = tabs.value.some((candidate) => candidate.id === entry.tab.id)
        ? { ...entry.tab, id: `${entry.tab.kind}-${randomId()}` }
        : entry.tab;
      const next = [...tabs.value];
      next.splice(Math.min(entry.index, next.length), 0, tab);
      tabs.value = next;
      return tab;
    }
    return null;
  }

  function removeSession(sessionId: string, activeTabId: string): string {
    closedTabs.value = closedTabs.value.filter(
      ({ tab }) => tab.kind !== "session" || tab.sessionId !== sessionId,
    );
    const removedIds = new Set(
      tabs.value
        .filter(
          (tab): tab is BoundSessionTab =>
            tab.kind === "session" &&
            tab.state === "bound" &&
            tab.sessionId === sessionId,
        )
        .map((tab) => tab.id),
    );
    if (removedIds.size === 0) return activeTabId;

    const activeWasRemoved = removedIds.has(activeTabId);
    // Deleting the Assistant's conversation clears it: its tab stays, in
    // place, on the empty Assistant, ready for the next conversation.
    let assistantDraft: DraftSessionTab | undefined;
    tabs.value = tabs.value.flatMap((tab) => {
      if (!removedIds.has(tab.id)) return [tab];
      if (!isOrchestratorTab(tab)) return [];
      if (assistantDraft) return [];
      assistantDraft = makeOrchestratorDraft();
      return [assistantDraft];
    });
    if (assistantDraft && activeWasRemoved) {
      fallbackActiveTabId.value = assistantDraft.id;
      composerFocusTabId.value = assistantDraft.id;
      return assistantDraft.id;
    }
    if (activeWasRemoved) {
      const nextActiveTabId = tabs.value[0]?.id ?? "";
      fallbackActiveTabId.value = nextActiveTabId;
      return nextActiveTabId;
    }
    return activeTabId;
  }

  function hasSessionTab(sessionId: string): boolean {
    return tabs.value.some(
      (tab) =>
        tab.kind === "session" &&
        tab.state === "bound" &&
        tab.sessionId === sessionId,
    );
  }

  /** Tabs of a session that moved to another project follow it there. */
  function moveSessionToProject(sessionId: string, projectId: string): void {
    tabs.value = tabs.value.map((tab) =>
      tab.kind === "session" &&
      tab.state === "bound" &&
      tab.sessionId === sessionId
        ? { ...tab, projectId }
        : tab,
    );
  }

  /** Close every tab of a deleted project. */
  function removeProject(projectId: string): void {
    if (lastDraftProjectId.value === projectId)
      rememberDraftProject(TEMPORARY_WORKSPACE_PROJECT_ID);
    closedTabs.value = closedTabs.value.filter(
      ({ tab }) => tab.projectId !== projectId,
    );
    const remaining = tabs.value.filter((tab) => tab.projectId !== projectId);
    if (remaining.length === tabs.value.length) return;
    tabs.value = remaining.length > 0 ? remaining : initialTabs();
    if (!tabs.value.some((tab) => tab.id === fallbackActiveTabId.value))
      fallbackActiveTabId.value = tabs.value[0]?.id ?? null;
  }

  function clearComposerFocus(tabId: string): void {
    if (composerFocusTabId.value === tabId) composerFocusTabId.value = null;
  }

  function reset(): void {
    presentedTargets.clear();
    removedPresentations.clear();
    composerFocusTabId.value = null;
    composerAttachments.value = {};
    composerQuotes.value = {};
    previewTabId.value = null;
    closedTabs.value = [];
    nextSessionTabNumber = 2;
    fallbackActiveTabId.value = null;
    tabs.value = initialTabs();
  }

  return {
    arriveFromDevice,
    closeDeviceTabs,
    openOnDevice,
    returnDraft,
    sendDraftTo,
    updateDeviceTab,
    draftApprovalModeFor,
    setDraftApprovalMode,
    addAttachments,
    addQuotes,
    attachmentsFor,
    beginPrompt,
    bindSession,
    clearComposerFocus,
    close,
    composerAttachments,
    composerFocusTabId,
    composerQuotes,
    createSessionTab,
    failPrompt,
    fallbackActiveTabId,
    hasSessionTab,
    isDraftUntouched,
    isPreviewTab,
    keepTab,
    lastDraftProjectId,
    moveSessionToProject,
    moveTab,
    mutatorsFor,
    noteComposerText,
    openAssistant,
    openFile,
    openSession,
    presentFile,
    presentedTargetFor,
    previewTabId,
    quotesFor,
    rememberPresentedTarget,
    restorePresentedTab,
    reopenClosedTab,
    markPresentationRemoved,
    isPresentationRemoved,
    rememberDraftProject,
    removeProject,
    removeSession,
    reset,
    setActiveTab,
    setAttachments,
    setDraftMutators,
    setDraftProject,
    setQuotes,
    tabs,
    updateSession,
  };
});

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useContentTabsStore, import.meta.hot));
}
