<script setup lang="ts">
import { isConversationFrame } from "@/lib/conversationFrame";
import type { WorkEnvironment } from "@/shared/sessionMoves";
import { cloudMessageProblem } from "@/shared/pineCloud";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAutomationsStore } from "@/stores/automations";
import SwitchComputerButton from "@/components/window/SwitchComputerButton.vue";
import {
  dragContainsAttachments,
  useAttachmentDrop,
} from "@/composables/useAttachmentDrop";
import { FilesIcon, MessageCircleIcon } from "@lucide/vue";
import OrchestratorIcon from "@/components/assistant/OrchestratorIcon.vue";
import AssistantTypingBubble from "@/components/assistant/AssistantTypingBubble.vue";
import {
  assistantActivity,
  showsInAssistantView,
  showsOnlyReplies,
  type AssistantActivity,
} from "@/components/assistant/activity";
import { leaveTypingBubble } from "@/components/assistant/typingLeave";
import { assistantViewKey } from "@/components/assistant/context";
import { useAssistantEntry } from "@/composables/useAssistantEntry";
import {
  ASSISTANT_COMPOSER_TARGET,
  readAssistantMessage,
} from "@/shared/assistant";
import { useElementSize, useEventListener } from "@vueuse/core";
import {
  computed,
  nextTick,
  onMounted,
  provide,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import {
  UI_SUBMIT_ARTIFACT_TOOL_NAME,
  type PineApprovalAction,
  type PineApprovalMode,
} from "@/shared/agent";
import type { AskUserQuestionSubmission } from "@pine/rpiv-ask-user-question";
import {
  attachmentMessagePreview,
  parseAttachmentMessage,
  serializeAttachmentMessage,
  type PineAttachment,
} from "@/shared/attachments";
import { intelligentUiHostKey } from "@/components/intelligent-ui/context";
import { PineCharacter } from "@/components/pine";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { Spinner } from "@/components/ui/spinner";
import { useContentTabNavigation } from "@/composables/useContentTabNavigation";
import { useDocumentVisible } from "@/composables/useDocumentVisible";
import { useDraftProjectOpener } from "@/composables/useDraftProjectOpener";
import { useOpenSubmittedArtifact } from "@/composables/useOpenSubmittedArtifact";
import { usePhoneLayout } from "@/composables/usePhoneLayout";
import { useToolActivityExpansion } from "@/composables/useToolActivityExpansion";
import { useSteeringMessageTransition } from "@/composables/useSteeringMessageTransition";
import { useTurnDeletionMotion } from "@/composables/useTurnDeletionMotion";
import { releaseCanvases } from "@/lib/releaseCanvases";
import { renderWindowCut } from "./renderWindow";
import { isOrchestratorTab, useContentTabsStore } from "@/stores/contentTabs";
import { useProjectStore } from "@/stores/project";
import { useProjectIndexStore } from "@/stores/projectIndex";
import { useAppearanceStore } from "@/stores/appearance";
import { useDeviceOpeningStore } from "@/stores/deviceOpening";
import { useSessionMovesStore } from "@/stores/sessionMoves";
import { useCommandMessageStore } from "@/stores/commandMessage";
import { useQuickComposerHandoffStore } from "@/stores/quickComposerHandoff";
import {
  createStartingSession,
  useSessionStore,
  type PineTranscriptMessage,
} from "@/stores/session";
import { createRetryLayout } from "@/lib/networkErrors";
import ProjectAwaitingResponseMarker from "./ProjectAwaitingResponseMarker.vue";
import ProjectSessionBackground from "./ProjectSessionBackground.vue";
import type { FolderAccessAnswer } from "@/shared/folderAccess";
import ProjectSessionComposer from "./ProjectSessionComposer.vue";
import SessionElsewhereCard from "./SessionElsewhereCard.vue";
import ProjectSessionStatus from "./ProjectSessionStatus.vue";
import ProjectStagedSteering from "./ProjectStagedSteering.vue";
import ProjectTitleSuggestion from "./ProjectTitleSuggestion.vue";
import SessionRenameDialog from "@/components/sessions/SessionRenameDialog.vue";
import ProjectSessionHints from "./ProjectSessionHints.vue";
import ProjectSessionWheels from "./ProjectSessionWheels.vue";
import ProjectConversationSearch from "./ProjectConversationSearch.vue";
import ProjectTranscriptMessage from "./ProjectTranscriptMessage.vue";
import ProjectTranscriptSelectionMenu from "./ProjectTranscriptSelectionMenu.vue";
import { parseChoicesMessage, withChoicesInWords } from "@/shared/choices";
import { normalizeQuoteText, type PineQuote } from "@/shared/quotes";
import { useModelsStore } from "@/stores/models";
import { useOnboardingStore } from "@/stores/onboarding";
import { useYoloConfirmationStore } from "@/stores/yoloConfirmation";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import { isAwaitingFirstResponse } from "@/lib/sessionStatus";
import type { TranscriptSelection } from "@/lib/transcriptSelection";
import { useCacheLoss } from "@/composables/useCacheLoss";
import { useSessionCommands } from "@/composables/useSessionCommands";
import { useSideChat } from "@/composables/useSideChat";
import { REVEALED_TEXT_KEY } from "@/composables/useTranscriptJump";
import { useSideChatHighlights } from "@/composables/useSideChatHighlights";
import { useConversationSearchStore } from "@/stores/conversationSearch";
import { useSideChatStore } from "@/stores/sideChat";
import type { PineToolCall } from "@/shared/sessions";
import type { PineAuthoringTarget } from "@/shared/sessionMutators";
import { toolFileRequest } from "./toolViewAdapter";
import { leaveWelcome } from "./welcomeLeave";
import { markdownFileLinkOpener } from "@/components/markdown/fileLink";
import ProjectTranscriptOutline from "./ProjectTranscriptOutline.vue";
import { createTurnOutlines, type TurnOutline } from "./transcriptOutline";
import ProjectScrollToBottomButton from "./ProjectScrollToBottomButton.vue";
import {
  createStandardTranscriptLayout,
  standardItemsSignature,
  type StandardItem,
  type StandardRow,
} from "./standardTranscript";
import {
  EMPTY_MESSAGE_MARGIN_CLASS,
  JOINED_MESSAGE_MARGIN_CLASS,
  TOOL_CALL_TURN_MARGIN_CLASS,
  transcriptItemClass,
  retryableErrorMessage,
  transcriptMessageRenderSignature,
} from "./transcriptLayout";

const { t } = useI18n();
const isPhone = usePhoneLayout();
const props = defineProps<{
  /** The tab's project; for a draft, where its first message is sent. */
  projectId: string;
  sessionId?: string;
  tabId: string;
}>();
/**
 * The Assistant's conversation: it dispatches rather than works, so it has
 * no files, attachments, mode or model of its own to choose here.
 */
const contentTabsStore = useContentTabsStore();
const onboarding = useOnboardingStore();
const isAssistant = computed(() =>
  isOrchestratorTab(
    contentTabsStore.tabs.find((tab) => tab.id === props.tabId),
  ),
);
provide(assistantViewKey, isAssistant.value);
const { openAssistant } = useAssistantEntry();
const automationsStore = useAutomationsStore();
const automationApprovals = computed(() =>
  automationsStore.approvalsFor(props.sessionId),
);
const projectStore = useProjectStore();
const openForDraft = useDraftProjectOpener();
const tabNavigation = useContentTabNavigation();
const sessionStore = useSessionStore();
const { attachDrop } = useAttachmentDrop();
const HISTORY_LOAD_THRESHOLD = 240;
/**
 * The transcript renders a window ending at the newest message. While the
 * reader follows the live end it is trimmed back to RENDER_WINDOW_KEEP once it
 * grows past RENDER_WINDOW_MAX, so a long session costs what a freshly opened
 * one does. Scrolling up reveals trimmed messages a page at a time before
 * fetching older history.
 */
const RENDER_WINDOW_MAX = 120;
const RENDER_WINDOW_KEEP = 60;
const RENDER_WINDOW_PAGE = 50;
const isSubmitting = ref(false);
const accountSync = useAccountSyncStore();
void accountSync.connect();
const composer = ref<InstanceType<typeof ProjectSessionComposer> | null>(null);
const isActive = computed(
  () => tabNavigation.activeTabId.value === props.tabId,
);
const documentVisible = useDocumentVisible();
/**
 * Active and in a window the user can see. A hidden or minimised window holds
 * the transcript like a background tab does; everything else that follows the
 * tab (focus, Esc, selection menu, steering) still keys on `isActive`.
 */
const isShown = computed(() => isActive.value && documentVisible.value);
const wheels = useTemplateRef("wheels");
const { height: hintsHeight } = useElementSize(useTemplateRef("hints"));

// A newly opened tab lands in its composer once it is shown.
watch(
  () => isActive.value && contentTabsStore.composerFocusTabId === props.tabId,
  async (shouldFocus) => {
    if (!shouldFocus) return;
    contentTabsStore.clearComposerFocus(props.tabId);
    await nextTick();
    composer.value?.focus();
  },
  { immediate: true, flush: "post" },
);

const openSubmittedArtifact = useOpenSubmittedArtifact();

async function openToolFile(
  path: string,
  toolCall: PineToolCall,
): Promise<boolean> {
  // A submitted file opens as that submission left it.
  if (toolCall.name === UI_SUBMIT_ARTIFACT_TOOL_NAME)
    return props.sessionId
      ? openSubmittedArtifact({
          projectId: props.projectId,
          sessionId: props.sessionId,
          toolCallId: toolCall.id,
          path,
        })
      : false;
  const presentedTarget = contentTabsStore.presentedTargetFor(toolCall.id);
  if (presentedTarget) {
    tabNavigation.activate(
      contentTabsStore.presentFile(presentedTarget, props.projectId).id,
    );
    return true;
  }
  const request = toolFileRequest(
    path,
    projectStore.projectById(props.projectId),
  );
  if (request) {
    tabNavigation.openFile(request, { preview: true });
    return true;
  }
  const presented = tabNavigation.tabs.value.find(
    (tab) =>
      tab.kind === "file" && tab.source === "presented" && tab.path === path,
  );
  if (presented) {
    tabNavigation.activate(presented.id);
    return true;
  }
  if (!props.sessionId) return false;
  // Any other tool's file opens only from the project's temporary folder,
  // which the main process checks.
  const target = await window.pine
    .reopenPresentedToolFile({
      projectId: props.projectId,
      sessionId: props.sessionId,
      toolCallId: toolCall.id,
      ...(toolCall.name === "ui_present_file" ? {} : { path }),
    })
    .catch(() => null);
  if (!target) return false;
  tabNavigation.activate(
    contentTabsStore.presentFile(target, props.projectId, toolCall.id).id,
  );
  return true;
}
// A file link in a reply opens in the file preview, from a path inside one
// of the project's folders; relative paths resolve against its default folder.
provide(markdownFileLinkOpener, (path) => {
  const request = toolFileRequest(
    path,
    projectStore.projectById(props.projectId),
  );
  if (!request) return false;
  tabNavigation.openFile(request, { preview: true });
  return true;
});
// A retained tab always observes its own session, including background events.
const tabState = computed(() =>
  props.sessionId ? sessionStore.stateFor(props.sessionId) : starting.value,
);
/**
 * The conversation this draft's first message begins, shown at once: making
 * its session and preparing the run take a moment that varies.
 */
const starting = shallowRef<ReturnType<typeof createStartingSession> | null>(
  null,
);
/** The session begun here. Its view goes on from the draft without a break. */
const begunSessionId = ref<string>();
watch(
  () => props.sessionId,
  () => {
    starting.value = null;
  },
);
const hasEarlierMessages = computed(
  () => tabState.value?.hasEarlierMessages ?? false,
);
const isLoadingMessages = computed(
  () => tabState.value?.isLoadingMessages ?? false,
);
/**
 * The new-session welcome, for a draft or an empty session. A session Live
 * Context started stays blank instead, and a session whose summary has not
 * arrived yet shows nothing, so the welcome never flashes before it does.
 * It goes as soon as the first message is sent, not when it shows.
 */
const showsWelcome = computed(() => {
  if (isRunning.value) return false;
  if (renderedMessages.value.length || isLoadingMessages.value) return false;
  if (!props.sessionId) return true;
  const summary = tabState.value?.summary;
  return Boolean(summary) && !summary?.liveContext;
});
const sessionMoves = useSessionMovesStore();
/** Set while the conversation leaves, or continues on another device. */
const elsewhere = computed(() =>
  sessionMoves.stateOf(props.projectId, props.sessionId),
);
watch(
  [isActive, () => props.projectId, () => props.sessionId],
  ([active, projectId, sessionId]) => {
    if (active && sessionId) void sessionMoves.load(projectId);
  },
  { immediate: true },
);
const isRunning = computed(
  () => isSubmitting.value || (tabState.value?.isRunning ?? false),
);
const modelsStore = useModelsStore();
const usesOctavoAccount = computed(
  () =>
    modelsStore.selectedModelFor(props.sessionId)?.providerId ===
    OCTAVO_ACCOUNT_PROVIDER_ID,
);
const octavoTestModelId = computed(() => {
  const model = modelsStore.selectedModelFor(props.sessionId);
  return model?.isTest ? model.id : undefined;
});
const messages = computed(() => tabState.value?.messages ?? []);
/** Read here, as the list in the template would render the view per flush. */
const followsOctavoUsage = computed(
  () => isActive.value && messages.value.length > 0,
);
/** The live run has sent the user's message and no reply content is back yet. */
const awaitingFirstResponse = computed(() =>
  isAwaitingFirstResponse(messages.value, isRunning.value),
);
/**
 * On the account's machine in the cloud, a message starts once the project's
 * files are there. Until then its request is not answered.
 */
const filesAwaited = computed(() => {
  if (!accountSync.isCloud || !isSubmitting.value) return null;
  const status = accountSync.projectStatus(props.projectId);
  return status &&
    (status.isDownloading ||
      status.phase === "scanning" ||
      status.phase === "syncing")
    ? status
    : null;
});
/** Changes only when the set or order of message ids changes. */
const structureVersion = computed(() => tabState.value?.structureVersion ?? 0);
const NO_MESSAGES: readonly PineTranscriptMessage[] = [];
const userMessages = computed(
  () => tabState.value?.userMessages ?? NO_MESSAGES,
);
/** The index of a loaded message, or -1, without scanning the transcript. */
function indexOfMessage(messageId: string): number {
  return tabState.value?.indexOfMessage(messageId) ?? -1;
}
const scroller = useTemplateRef<{
  isFollowingBottom?: () => boolean;
  /** Exposed as a ref; the component proxy unwraps it. */
  followingBottom?: boolean;
  holdViewForRewrite?: () => void;
  releaseRewriteHold?: () => void;
  holdViewForNextTurn?: () => void;
  releaseTurnHold?: () => void;
  revealNextTurn?: (options?: { scrollToEnd?: boolean }) => void;
}>("scroller");
/** The first rendered message; null renders from the oldest loaded one. */
const windowStartId = ref<string | null>(null);
const renderStart = computed(() => {
  const id = windowStartId.value;
  if (!id) return 0;
  const index = indexOfMessage(id);
  // A rewrite can remove the first rendered message; keep the recent tail.
  return index >= 0
    ? index
    : Math.max(0, messages.value.length - RENDER_WINDOW_KEEP);
});
/** A broken connection or busy provider shows as an error only once Pine gives up. */
const layoutRetries = createRetryLayout();
/**
 * The messages the transcript renders. A background tab, or any tab of a
 * hidden window, holds its last frame: stream updates for it only land in the
 * store, and the view catches up in a single render when it is shown again.
 */
const renderedMessages = computed(
  (previous?: readonly PineTranscriptMessage[]) => {
    if (!isShown.value && previous) return previous;
    const start = renderStart.value;
    return layoutRetries(
      start > 0 ? messages.value.slice(start) : messages.value,
      isRunning.value,
      tabState.value?.runRetry ?? null,
    );
  },
);

const appearanceStore = useAppearanceStore();
/** The standard transcript folds each turn's work into work blocks. */
const layoutStandardTranscript = createStandardTranscriptLayout();
const standardRows = computed(
  (): ReadonlyMap<object, StandardRow> | undefined =>
    !isAssistant.value && appearanceStore.transcriptMode === "standard"
      ? layoutStandardTranscript(renderedMessages.value, isRunning.value)
      : undefined,
);
/** Only assistant messages have items; looking them up reads no message. */
function standardItemsOf(
  message: PineTranscriptMessage,
): readonly StandardItem[] | undefined {
  return standardRows.value?.get(message)?.items;
}

/**
 * In the Orchestrator's conversation a reply that shows nothing (only
 * thinking and tool calls, or text still being typed) takes no room.
 */
function messageItemClass(
  list: readonly PineTranscriptMessage[],
  index: number,
): string | undefined {
  const message = list[index];
  const row = message ? standardRows.value?.get(message) : undefined;
  if (row) {
    const standard = row.items;
    // A message whose work another message's block shows takes no room. A
    // work block keeps the full gap above it, so each block reads as a part
    // of its own; what follows a block in the turn stays close under it.
    if (standard.length === 0) return EMPTY_MESSAGE_MARGIN_CLASS;
    return standard[0].kind !== "work" && row.followsAssistant
      ? TOOL_CALL_TURN_MARGIN_CLASS
      : undefined;
  }
  if (isAssistant.value && message && !showsInAssistantView(message))
    return EMPTY_MESSAGE_MARGIN_CLASS;
  if (
    isAssistant.value &&
    message &&
    assistantJoins.value.rows.get(message.id)?.top
  )
    return JOINED_MESSAGE_MARGIN_CLASS;
  return transcriptItemClass(list, index);
}

/**
 * Orchestrator messages that show only reply bubbles, next to one another,
 * join into one bubble shape: which of each one's ends meet a neighbour.
 */
const assistantJoins = computed(() => {
  const rows = new Map<string, { top: boolean; bottom: boolean }>();
  if (!isAssistant.value) return { rows, typing: false };
  let previous: { id: string; replies: boolean } | undefined;
  for (const message of renderedMessages.value) {
    if (!showsInAssistantView(message)) continue;
    const replies = showsOnlyReplies(message);
    if (replies && previous?.replies) {
      rows.set(previous.id, {
        top: rows.get(previous.id)?.top ?? false,
        bottom: true,
      });
      rows.set(message.id, { top: true, bottom: false });
    }
    previous = { id: message.id, replies };
  }
  // The typing bubble under a reply joins it too, so the reply that takes
  // its place is already where it will stay.
  const typing = assistantTyping.value.typing && !!previous?.replies;
  if (typing && previous)
    rows.set(previous.id, {
      top: rows.get(previous.id)?.top ?? false,
      bottom: true,
    });
  return { rows, typing };
});

/** Sending the first message fades the welcome out; anything else swaps it. */
function leaveWelcomeOnSend(element: Element, done: () => void): void {
  if (isRunning.value) leaveWelcome(element, done);
  else done();
}

/** The typing bubble going: backward when the turn stayed quiet. */
function leaveTyping(element: Element, done: () => void): void {
  if (assistantTyping.value.quiet) leaveTypingBubble(element, done);
  else done();
}

/** How a message row joins the Orchestrator's replies, for its memo. */
function joinSignature(message: PineTranscriptMessage): string {
  if (!isAssistant.value) return "";
  const join = assistantJoins.value.rows.get(message.id);
  return join ? `${join.top}:${join.bottom}` : "";
}

/** The Orchestrator typing, and what it is doing, while its turn runs. */
const assistantTyping = computed<AssistantActivity>(() =>
  isAssistant.value
    ? assistantActivity(messages.value, isRunning.value)
    : { typing: false },
);
const assistantTypingToolCallId = computed(() =>
  assistantTyping.value.note?.kind === "tool"
    ? assistantTyping.value.note.toolCall.id
    : undefined,
);

function setWindowStart(index: number): void {
  windowStartId.value = index > 0 ? (messages.value[index]?.id ?? null) : null;
}

function trimRenderWindow(): void {
  if (isTranscriptNavigationActive.value) return;
  const count = messages.value.length;
  if (count - renderStart.value <= RENDER_WINDOW_MAX) return;
  // Only content above a reader pinned to the live end is safe to drop.
  if (!scroller.value?.isFollowingBottom?.()) return;
  const cut = renderWindowCutIndex(count - RENDER_WINDOW_KEEP);
  if (cut !== undefined) setWindowStart(cut);
}

/**
 * Where a trim may start the window: more than a view and the history
 * threshold above what is shown, so the view stays where it is.
 */
function renderWindowCutIndex(latest: number): number | undefined {
  const viewport = transcriptRegion.value?.querySelector<HTMLElement>(
    '[data-slot="message-scroller-viewport"]',
  );
  // Without a laid-out transcript there is no view to keep.
  if (!viewport || viewport.clientHeight === 0) return latest;
  const rows = new Map<string, HTMLElement>();
  for (const row of viewport.querySelectorAll<HTMLElement>(
    '[data-slot="message-scroller-item"][data-message-id]',
  ))
    rows.set(row.dataset.messageId!, row);
  const viewportTop = viewport.getBoundingClientRect().top;
  return renderWindowCut({
    current: renderStart.value,
    latest,
    topOf: (index) => {
      const id = messages.value[index]?.id;
      const row = id ? rows.get(id) : undefined;
      return row ? row.getBoundingClientRect().top - viewportTop : undefined;
    },
    reach: viewport.clientHeight + HISTORY_LOAD_THRESHOLD,
  });
}

/** Reveal trimmed messages above the window; false when none are left. */
function revealEarlierMessages(): boolean {
  const start = renderStart.value;
  if (start === 0) return false;
  setWindowStart(Math.max(0, start - RENDER_WINDOW_PAGE));
  return true;
}

watch(() => messages.value.length, trimRenderWindow);
// Nothing above the window is dropped while the reader is away from the live
// end, or while the tab is in the background; trim as soon as either ends
// rather than waiting for the next appended message.
watch(
  () => scroller.value?.followingBottom === true,
  (following) => {
    if (following) trimRenderWindow();
  },
);
watch(isActive, (active) => {
  if (active) trimRenderWindow();
});
watch(
  () => props.sessionId,
  () => {
    windowStartId.value = null;
  },
);
const outlineMessages = computed(() => tabState.value?.outlineMessages ?? []);
// Built from the user messages only, which the store replaces just when one
// of them changes, so a streaming reply never re-derives the outline.
const transcriptTurns = computed((previous?: PineTranscriptMessage[]) => {
  const allMessages = new Map(
    outlineMessages.value.map((message) => [message.id, message]),
  );
  for (const message of userMessages.value)
    allMessages.set(message.id, message);
  const next = [...allMessages.values()].filter(
    (message) => message.role === "user",
  );
  return previous &&
    previous.length === next.length &&
    next.every((message, index) => previous[index] === message)
    ? previous
    : next;
});
const readTurnOutlines = createTurnOutlines();
/** Read only while the outline is open, so a closed one costs nothing. */
const turnOutlines = computed(() =>
  readTurnOutlines({
    turns: transcriptTurns.value,
    messages: messages.value,
    saved: tabState.value?.outlineTurns ?? {},
    isRunning: isRunning.value,
  }),
);
function getTurnOutlines(): ReadonlyMap<string, TurnOutline> {
  return turnOutlines.value;
}
const pendingApprovals = computed(() => tabState.value?.pendingApprovals ?? []);
const pendingQuestionnaires = computed(
  () => tabState.value?.pendingQuestionnaires ?? [],
);
const steeringMessages = computed(() => tabState.value?.steeringMessages ?? []);
const titleSuggestion = computed(() =>
  props.sessionId
    ? sessionStore.titleSuggestionFor(props.sessionId)
    : undefined,
);
const reviewingToolCallIds = computed(
  () => tabState.value?.reviewingToolCallIds ?? new Set<string>(),
);
const draft = ref(useDeviceOpeningStore().takeText(props.tabId) ?? "");
// The window around this page asks before it leaves a draft behind.
if (isConversationFrame())
  watch(
    () => draft.value.trim() === "",
    (isEmpty) => useDeviceOpeningStore().noteDraft(props.tabId, isEmpty),
    { immediate: true },
  );
/** The tab goes on with the draft on another device. */
function continueDraftOn({ id, name, kind }: WorkEnvironment): void {
  useDeviceOpeningStore().keepText(props.tabId, draft.value);
  contentTabsStore.setDraftApprovalMode(props.tabId, approvalMode.value);
  contentTabsStore.sendDraftTo(props.tabId, { id, name, kind });
}
const hasSubmittedPrompt = ref(false);
const hasConversation = computed(
  () => messages.value.length > 0 || outlineMessages.value.length > 0,
);
const isNewConversation = computed(
  () => props.sessionId === undefined && !hasConversation.value,
);
const attachments = computed<PineAttachment[]>({
  get: () => contentTabsStore.attachmentsFor(props.tabId),
  set: (value) => {
    contentTabsStore.setAttachments(props.tabId, value);
  },
});
const approvalMode = computed<PineApprovalMode>({
  get: () =>
    props.sessionId
      ? (tabState.value?.summary?.approvalMode ??
        (sessionStore.automationRunOf(props.sessionId)
          ? "autonomous"
          : "auto-approve"))
      : contentTabsStore.draftApprovalModeFor(props.tabId),
  set: (value) => {
    contentTabsStore.keepTab(props.tabId);
    if (!props.sessionId)
      contentTabsStore.setDraftApprovalMode(props.tabId, value);
    else
      void sessionStore
        .setApprovalMode(value, props.sessionId)
        .catch(() => undefined);
  },
});
/** Switching models: the menu asks in a dialog, the wheel tells in a hint. */
const cacheLoss = useCacheLoss({
  sessionId: () => props.sessionId,
  contextUsage: () => tabState.value?.contextUsage ?? null,
  isRunning: () => isRunning.value,
});
const yoloConfirmation = useYoloConfirmationStore();
/** YOLO was picked on the wheel, and the user has yet to take note. */
const isYoloPicked = ref(false);
/** The wheel switches at once and a hint tells; the menu's dialog asks. */
const showsYoloHint = computed(
  () =>
    isYoloPicked.value &&
    approvalMode.value === "YOLO" &&
    yoloConfirmation.isNeeded,
);
watch([approvalMode, () => props.sessionId], ([mode, id], [, previousId]) => {
  if (mode !== "YOLO" || id !== previousId) isYoloPicked.value = false;
});
watch(isRunning, (running) => {
  if (running && showsYoloHint.value) dismissYoloHint();
});
function selectApprovalOnWheel(mode: PineApprovalMode): void {
  if (mode === approvalMode.value) return;
  isYoloPicked.value = mode === "YOLO";
  approvalMode.value = mode;
}
function dismissYoloHint(): void {
  isYoloPicked.value = false;
  yoloConfirmation.markShown();
}
/** Dispatched by the Assistant: a link back to it above the transcript. */
const isFromAssistant = computed(
  () => !!props.sessionId && sessionStore.isFromAssistant(props.sessionId),
);
/** "From WeChat" or "Used from WeChat", shown above the transcript. */
const weChatOriginLabel = computed(() => {
  if (!props.sessionId) return undefined;
  switch (sessionStore.originOf(props.sessionId)) {
    case "wechat":
      return t("sessions.fromWeChat");
    case "wechat-used":
      return t("sessions.usedFromWeChat");
    default:
      return undefined;
  }
});
/** Passages quoted from this transcript into the composer. */
const quotes = computed<PineQuote[]>({
  get: () => contentTabsStore.quotesFor(props.tabId),
  set: (value) => {
    contentTabsStore.setQuotes(props.tabId, value);
  },
});
const transcriptRegion = useTemplateRef<HTMLElement>("transcriptRegion");
const sessionLayout = useTemplateRef<HTMLElement>("sessionLayout");
const { glideStaged } = useSteeringMessageTransition({
  container: sessionLayout,
  queue: steeringMessages,
  // The transcript as rendered, not the outline: only this list says which
  // user message just arrived and where it landed.
  messages,
  structureVersion,
  userMessages,
  active: isActive,
  sessionId: computed(() =>
    props.sessionId === begunSessionId.value ? undefined : props.sessionId,
  ),
});

function messageRole(messageId: string): "assistant" | "user" | undefined {
  return messages.value.find((message) => message.id === messageId)?.role;
}

const sideChatStore = useSideChatStore();
const sideChat = useSideChat();
const sideChatHighlights = useSideChatHighlights({
  container: transcriptRegion,
  enabled: isActive,
  highlights: computed(() => sideChatStore.highlightsFor(props.sessionId)),
  activeSideChatId: computed(() => sideChatStore.active(props.sessionId)?.id),
  entryIdOf: (messageId) =>
    sideChatStore.entryIdOf(sessionStore.reportedMessageId(messageId)),
  open: (sideChatId) => void sideChat.open({ sideChatId }),
});

// Saved follow-ups are marked once the conversation shows.
watch(
  () => (isActive.value ? props.sessionId : undefined),
  (sessionId) => {
    if (sessionId) void sideChatStore.loadSaved(props.projectId, sessionId);
  },
  { immediate: true },
);

/** A follow-up asks about a finished message, never inside another's passage. */
function followUpAvailability(selection: TranscriptSelection): {
  enabled: boolean;
  reason?: string;
} {
  if (!props.sessionId)
    return { enabled: false, reason: t("project.sideChat.needsConversation") };
  const message = messages.value.find(
    (item) => item.id === selection.messageId,
  );
  if (!message || message.status !== "complete")
    return { enabled: false, reason: t("project.sideChat.waitForMessage") };
  if (sideChatHighlights.overlaps(selection))
    return { enabled: false, reason: t("project.sideChat.overlaps") };
  return { enabled: true };
}

async function followUpSelection(
  selection: TranscriptSelection,
): Promise<void> {
  const quote = selection.quote.trim();
  if (!quote) return;
  await sideChat.open({
    anchor: {
      messageId: sessionStore.reportedMessageId(selection.messageId),
      start: selection.start,
      end: selection.end,
      text: selection.text,
      quote: normalizeQuoteText(quote) ?? quote,
    },
  });
}

async function quoteSelection(selection: TranscriptSelection): Promise<void> {
  const text = normalizeQuoteText(selection.quote);
  if (!text) return;
  const role = messageRole(selection.messageId);
  contentTabsStore.addQuotes(props.tabId, [
    { text, ...(role ? { role } : {}) },
  ]);
  await nextTick();
  composer.value?.focus();
}
const isDraggingFiles = ref(false);
const isTranscriptNavigationActive = ref(false);
let fileDragDepth = 0;
/** The oldest pending approval renders above the composer. */
const pendingApproval = computed(() => pendingApprovals.value[0]);
const pendingQuestionnaire = computed(() => pendingQuestionnaires.value[0]);
/** Tool calls waiting for the user's decision (Let Me Review mode). */
const awaitingApprovalToolCallIds = computed(
  () => new Set(pendingApprovals.value.map((approval) => approval.toolCallId)),
);

/** While a response runs, its last two tool units (folded groups and
 * standalone calls alike) stay expanded; everything folds when it ends. */
const expandedToolRuns = useToolActivityExpansion({
  // Only rendered rows can show a run, and the window bounds the scan.
  messages: renderedMessages,
  isRunning,
});

/** Per-message `v-memo` key: only the transcript state a message reads. */
function messageRenderSignature(message: PineTranscriptMessage): string {
  const standard = standardItemsOf(message);
  if (standard)
    return standardItemsSignature(
      standard,
      reviewingToolCallIds.value,
      awaitingApprovalToolCallIds.value,
    );
  return transcriptMessageRenderSignature(message, {
    expandedToolRuns: expandedToolRuns.value,
    reviewingToolCallIds: reviewingToolCallIds.value,
    awaitingApprovalToolCallIds: awaitingApprovalToolCallIds.value,
    isRunning: isRunning.value,
    hasRewriteHandler: Boolean(props.sessionId),
  });
}

onMounted(() => sessionStore.connectAgentEvents());

// An empty new session can be taken for something else, such as indexing.
watch(
  () => draft.value.trim() !== "",
  (hasText) => contentTabsStore.noteComposerText(props.tabId, hasText),
  { immediate: true },
);

// The preset message that indexes a new project, waiting to be sent: what
// the user may add is selected.
const projectIndex = useProjectIndexStore();
watch(
  () => isActive.value && projectIndex.pendingPrompt?.tabId === props.tabId,
  async (ready) => {
    if (!ready) return;
    const prompt = projectIndex.take(props.tabId);
    if (!prompt) return;
    draft.value = prompt;
    await nextTick();
    composer.value?.focusFirstBlank();
  },
  { immediate: true, flush: "post" },
);

// Anything the user does in a tab makes it theirs: it stops being a preview
// that the next casual open would replace.
watch([draft, isRunning], ([text, running]) => {
  if (text || running) contentTabsStore.keepTab(props.tabId);
});

/** Blocks in replies send their follow-ups like typed messages. */
provide(intelligentUiHostKey, {
  send: (message) => submit(message, { keepDraft: true }),
});

/** What this draft's first message sets up ("Create with Pine"). */
const draftAuthoring = computed(() =>
  props.sessionId
    ? []
    : contentTabsStore
        .mutatorsFor(props.tabId)
        .filter((mutator) => mutator.kind === "activate-authoring")
        .map((mutator) => mutator.target),
);

function removeDraftAuthoring(target: PineAuthoringTarget): void {
  contentTabsStore.setDraftMutators(
    props.tabId,
    contentTabsStore
      .mutatorsFor(props.tabId)
      .filter((mutator) => mutator.target !== target),
  );
}

/**
 * Send from the composer. A send scrolls the transcript to the new turn,
 * or for a steer to the live end where it waits; `holdView` (Option/Alt+
 * Enter) leaves the transcript where it is instead. A draft has no
 * transcript yet, so its first message is shown either way.
 */
function submit(
  message: string,
  options?: {
    keepDraft?: boolean;
    holdView?: boolean;
    /** Once the message started its session. */
    onSent?: (sessionId: string) => void;
  },
): void {
  const holdView = options?.holdView === true && messages.value.length > 0;
  if (holdView) scroller.value?.holdViewForNextTurn?.();
  // The Orchestrator's chat has no anchors: a sent message shows at the end.
  else
    scroller.value?.revealNextTurn?.({
      scrollToEnd: isRunning.value || isAssistant.value,
    });
  const releaseHold = () => {
    if (holdView) scroller.value?.releaseTurnHold?.();
  };
  if (isRunning.value) {
    if (!options?.keepDraft) {
      // The composer shrinks before the message is staged.
      glideStaged({ hold: true });
      draft.value = "";
    }
    void sessionStore
      .steer(message, approvalMode.value, props.sessionId ?? null)
      .catch(() => {
        releaseHold();
        restoreComposerMessage(message);
        toast.error(t("errors.sessionPrompt.title"), {
          description: t("errors.sessionPrompt.description"),
        });
      });
    return;
  }

  const sessionId = props.sessionId;
  const projectId = props.projectId;
  const mutators = contentTabsStore.mutatorsFor(props.tabId);
  if (
    !contentTabsStore.beginPrompt(
      props.tabId,
      attachmentMessagePreview(message),
    )
  ) {
    releaseHold();
    return;
  }
  hasSubmittedPrompt.value = true;
  isSubmitting.value = true;
  if (!options?.keepDraft) draft.value = "";
  const begins = sessionId ? undefined : createStartingSession(message);
  if (begins) starting.value = begins;
  void projectStore
    .ensureOpen(projectId)
    .then(() => {
      // A draft's first message also sets up what "Create with Pine" asked.
      return !sessionId && mutators.length > 0
        ? sessionStore.prompt(
            message,
            { projectId, sessionId },
            approvalMode.value,
            undefined,
            mutators,
            begins,
          )
        : sessionStore.prompt(
            message,
            {
              projectId,
              sessionId,
              ...(isAssistant.value ? { orchestrator: true as const } : {}),
            },
            approvalMode.value,
            undefined,
            undefined,
            begins,
          );
    })
    .then((session) => {
      if (begins) begunSessionId.value = session.id;
      tabNavigation.bindSession(props.tabId, session);
      options?.onSent?.(session.id);
    })
    .catch((error: unknown) => {
      releaseHold();
      starting.value = null;
      restoreComposerMessage(message);
      tabNavigation.failPrompt(props.tabId);
      hasSubmittedPrompt.value = false;
      const cloudProblem = cloudMessageProblem(error);
      toast.error(t("errors.sessionPrompt.title"), {
        description: cloudProblem
          ? t(`sync.cloud.messageProblem.${cloudProblem}`)
          : t("errors.sessionPrompt.description"),
      });
    })
    .finally(() => {
      isSubmitting.value = false;
    });
}

async function rewriteMessage(
  messageId: string,
  message: string,
): Promise<boolean> {
  const sessionId = props.sessionId;
  if (!sessionId || isRunning.value) return false;
  // The edited message leaves and comes back as a new turn; neither should
  // move the transcript.
  scroller.value?.holdViewForRewrite?.();
  try {
    await sessionStore.rewrite(
      sessionId,
      messageId,
      message,
      approvalMode.value,
    );
    return true;
  } catch {
    scroller.value?.releaseRewriteHold?.();
    toast.error(t("project.transcript.editMessageFailed"));
    return false;
  }
}

const { closeGap, fadeOut } = useTurnDeletionMotion(
  () => transcriptRegion.value,
);

async function deleteMessage(messageId: string): Promise<void> {
  const sessionId = props.sessionId;
  if (!sessionId || isRunning.value) return;
  try {
    await projectStore.ensureOpen(props.projectId);
    await sessionStore.deleteTurn(sessionId, messageId, async (messageIds) => {
      if (!isShown.value) return;
      await fadeOut(messageIds);
      closeGap();
    });
  } catch {
    toast.error(t("project.transcript.deleteMessageFailed"));
  }
}

/** Messages of a conversation on another device stay as they are. */
const canChange = computed(() => !!props.sessionId && !elsewhere.value);

/** The message whose error offers Retry, if the session stopped on one. */
const retryMessage = computed(() =>
  props.sessionId && !elsewhere.value
    ? retryableErrorMessage(renderedMessages.value, isRunning.value)
    : undefined,
);

async function retryFailedRun(): Promise<void> {
  const sessionId = props.sessionId;
  if (!sessionId || isRunning.value) return;
  // The new attempt appears below the error, at the end of the transcript.
  scroller.value?.revealNextTurn?.({ scrollToEnd: true });
  // Hides the button at once, so a second click cannot start another retry.
  isSubmitting.value = true;
  try {
    await projectStore.ensureOpen(props.projectId);
    await sessionStore.retry(sessionId, approvalMode.value);
  } catch {
    toast.error(t("project.transcript.retryFailed"));
  } finally {
    isSubmitting.value = false;
  }
}

/** A draft may still change the project its first message goes to. */
function selectDraftProject(projectId: string): void {
  if (props.sessionId || isRunning.value) return;
  if (contentTabsStore.setDraftProject(props.tabId, projectId))
    contentTabsStore.rememberDraftProject(projectId);
}

/**
 * A window opened from the floating composer fills its draft with the
 * message, lets main move the window so this composer covers the floating
 * one, and only then sends it, so the message appears to stay in place.
 */
const quickComposerHandoff = useQuickComposerHandoffStore();
/** Shown as the floating composer showed it, until the message is sent. */
const handoffContext = ref<PineAttachment[]>([]);
watch(
  () =>
    isActive.value &&
    (!props.sessionId || isAssistant.value) &&
    quickComposerHandoff.pending !== null,
  async (ready) => {
    if (!ready) return;
    const forAssistant =
      quickComposerHandoff.pending?.projectId === ASSISTANT_COMPOSER_TARGET;
    // A message for the Assistant goes to its tab, a project's to a draft.
    if (forAssistant !== isAssistant.value) {
      if (forAssistant) void openAssistant();
      return;
    }
    const handoff = quickComposerHandoff.take();
    if (!handoff) return;
    // The view waits behind a spinner while its tab's project is not open
    // here, so open it before the draft moves there. The floating
    // composer's choice is not remembered for later drafts.
    if (!forAssistant && (await openForDraft(handoff.projectId))) {
      contentTabsStore.setDraftProject(props.tabId, handoff.projectId);
      await nextTick();
    }
    const parsed = parseAttachmentMessage(handoff.message);
    draft.value = parsed.prompt;
    attachments.value = parsed.attachments;
    handoffContext.value = handoff.context;
    approvalMode.value = handoff.approvalMode;
    await nextTick();
    // A hidden window may not run animation frames; layout is ready anyway.
    await new Promise((resolve) => {
      requestAnimationFrame(resolve);
      window.setTimeout(resolve, 50);
    });
    const element: unknown = composer.value?.$el;
    // Sent in the background, the window stays as it is; main tells the
    // user once the session answers.
    if (!handoff.background && element instanceof HTMLElement) {
      const rect = element.getBoundingClientRect();
      await window.pine
        .presentQuickComposerHandoff({
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        })
        .catch(() => undefined);
    }
    submit(
      handoff.context.length > 0
        ? serializeAttachmentMessage(
            [...handoff.context, ...parsed.attachments],
            parsed.prompt,
          )
        : handoff.message,
      handoff.background
        ? {
            onSent: (sessionId) =>
              void window.pine
                .watchQuickComposerReply?.(sessionId)
                .catch(() => undefined),
          }
        : undefined,
    );
    handoffContext.value = [];
  },
  { immediate: true, flush: "post" },
);

// Text after /new or /orchestrator is sent by the tab it opened; what that
// tab's composer already holds stays there.
const commandMessage = useCommandMessageStore();
watch(
  () =>
    isActive.value &&
    commandMessage.pending?.forAssistant === isAssistant.value &&
    (isAssistant.value || !props.sessionId),
  (ready) => {
    const message = ready ? commandMessage.take() : null;
    if (message) submit(message.text, { keepDraft: true });
  },
  { immediate: true, flush: "post" },
);

function restoreComposerMessage(message: string): void {
  const parsed = parseAttachmentMessage(message);
  // A WeChat message taken back into the Orchestrator's composer is the
  // desktop's to send now: it leaves its WeChat mark behind.
  const chosen = parseChoicesMessage(
    isAssistant.value
      ? readAssistantMessage(parsed.prompt).text
      : parsed.prompt,
  );
  // The composer holds text only: answers from an interface block come back
  // in the words the user saw.
  const prompt = withChoicesInWords(chosen.prompt, chosen.choices);
  draft.value = [prompt, draft.value]
    .filter((value) => value.trim())
    .join("\n\n");
  contentTabsStore.addAttachments(props.tabId, parsed.attachments);
}

async function withdrawSteering(message: string): Promise<void> {
  try {
    const restored = await sessionStore.dequeueSteering(
      message,
      props.sessionId ?? null,
    );
    if (!restored) return;
    glideStaged();
    restoreComposerMessage(restored);
  } catch {
    toast.error(t("project.composer.withdrawSteeringFailed"));
  }
}

/** Without a `message`, Enter in the empty composer sends all of them. */
async function sendSteeringNow(message?: string): Promise<void> {
  try {
    await sessionStore.sendSteeringNow(message, props.sessionId ?? null);
  } catch {
    toast.error(
      t(
        message === undefined
          ? "project.composer.sendAllSteeringNowFailed"
          : "project.composer.sendSteeringNowFailed",
      ),
    );
  }
}

function respondToApproval(
  action: PineApprovalAction,
  guidance?: string,
  folderAccess?: FolderAccessAnswer,
): void {
  void sessionStore
    .respondApproval(
      action,
      guidance,
      pendingApproval.value?.requestId,
      props.sessionId ?? null,
      folderAccess,
    )
    .catch(() => {
      if (folderAccess?.addToProject)
        toast.error(t("project.approvalRequest.folderAccess.addFailed"), {
          description: t(
            "project.approvalRequest.folderAccess.addFailedDescription",
          ),
        });
      else toast.error(t("errors.sessionPrompt.title"));
    });
}

function revokeFolder(path: string): void {
  void sessionStore
    .revokeFolderAccess(path, props.sessionId ?? null)
    .catch(() => toast.error(t("project.composer.folderGrants.revokeFailed")));
}

function respondToQuestionnaire(submission: AskUserQuestionSubmission): void {
  void sessionStore
    .respondQuestionnaire(
      submission,
      pendingQuestionnaire.value?.requestId,
      props.sessionId ?? null,
    )
    .catch(() => toast.error(t("errors.sessionPrompt.title")));
}

function abort(): void {
  void sessionStore.abort(props.sessionId ?? null).catch(() => {
    toast.error(t("errors.sessionAbort.title"), {
      description: t("errors.sessionAbort.description"),
    });
  });
}

const sessionCommands = useSessionCommands({
  projectId: () => props.projectId,
  session: () => tabState.value?.summary,
  sessionId: () => props.sessionId,
  isAssistant: () => isAssistant.value,
  isRunning: () => isRunning.value,
  abort,
});
const { isRenameOpen } = sessionCommands;

const NO_HIDDEN_TODOS: ReadonlySet<number> = new Set();

/** Esc already belongs to whatever dialog, menu, or list is open. */
const OPEN_OVERLAY_SELECTOR = [
  '[role="dialog"][data-state="open"]',
  '[data-testid="onboarding"]',
  '[role="alertdialog"][data-state="open"]',
  '[role="menu"][data-state="open"]',
  '[role="listbox"][data-state="open"]',
].join(", ");

const conversationSearch = useConversationSearchStore();
const searchPanel =
  useTemplateRef<InstanceType<typeof ProjectConversationSearch>>("searchPanel");
const isSearchOpen = ref(false);
/** The text a search goes to, for what folds it away. */
const revealedText = shallowRef<{ key: string }>();
provide(REVEALED_TEXT_KEY, revealedText);
/** Stays once a search went somewhere, so closing it moves nothing. */
const hasSearchRoom = ref(false);
watch(revealedText, (text) => {
  if (text) hasSearchRoom.value = true;
});

async function openSearch(): Promise<void> {
  if (!props.sessionId) return;
  isSearchOpen.value = true;
  await nextTick();
  searchPanel.value?.focus();
}
watch(
  () => props.sessionId,
  () => {
    isSearchOpen.value = false;
    hasSearchRoom.value = false;
  },
);
// Opened from a menu, which may open the conversation first.
watch(
  () =>
    isActive.value &&
    !!props.sessionId &&
    conversationSearch.requestedSessionId === props.sessionId,
  (requested) => {
    if (!requested) return;
    conversationSearch.clear();
    void openSearch();
  },
  { immediate: true, flush: "post" },
);

const isMacKeyboard = navigator.platform.startsWith("Mac");
/** Ctrl+F moves the cursor in a Mac's text fields, so only Cmd+F searches. */
function searchOnShortcut(event: KeyboardEvent): void {
  if (event.key.toLowerCase() !== "f" || event.defaultPrevented) return;
  if (event.altKey || event.shiftKey) return;
  if (
    isMacKeyboard
      ? !event.metaKey || event.ctrlKey
      : !event.ctrlKey || event.metaKey
  )
    return;
  if (!isActive.value || !props.sessionId) return;
  if (document.querySelector(OPEN_OVERLAY_SELECTOR)) return;
  event.preventDefault();
  void openSearch();
}
useEventListener(window, "keydown", searchOnShortcut);

/** Loads what the transcript has not loaded yet, for a search of all of it. */
async function loadWholeConversation(): Promise<void> {
  const { sessionId } = props;
  // What is loaded above the rendered messages stays unrendered.
  windowStartId.value ??= messages.value[0]?.id ?? null;
  while (
    isSearchOpen.value &&
    hasEarlierMessages.value &&
    props.sessionId === sessionId
  ) {
    const previousCount = messages.value.length;
    await loadEarlierMessages();
    if (messages.value.length === previousCount) return;
  }
}

function closeSearch(): void {
  isSearchOpen.value = false;
  // On a phone that would bring up the keyboard.
  if (!isPhone.value) composer.value?.focus();
}

/**
 * Esc closes an open search first. Otherwise it interrupts the running turn
 * of the visible conversation, wherever focus is. It yields to anything that
 * already gives Esc a meaning: inputs that handle it, open overlays, and a
 * pending approval or question, where Esc answers rather than stops.
 */
function interruptOnEscape(event: KeyboardEvent): void {
  if (event.key !== "Escape" || event.isComposing || event.defaultPrevented)
    return;
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  if (!isActive.value) return;
  if (isSearchOpen.value && !document.querySelector(OPEN_OVERLAY_SELECTOR)) {
    event.preventDefault();
    closeSearch();
    return;
  }
  if (!isRunning.value || isSubmitting.value) return;
  if (pendingApproval.value || pendingQuestionnaire.value) return;
  if (document.querySelector(OPEN_OVERLAY_SELECTOR)) return;
  event.preventDefault();
  abort();
}
useEventListener(window, "keydown", interruptOnEscape);

async function loadEarlierMessages(): Promise<void> {
  try {
    await sessionStore.loadEarlierMessages(props.sessionId ?? null);
  } catch (error) {
    toast.error(t("errors.sessionHistory.title"), {
      description: t("errors.sessionHistory.description"),
    });
    throw error;
  }
}

function handleTranscriptScroll(
  event: Event,
  isProgrammaticScroll = false,
): void {
  const viewport = event.currentTarget;
  if (!(viewport instanceof HTMLElement)) return;
  if (isProgrammaticScroll || isTranscriptNavigationActive.value) return;
  if (viewport.scrollTop <= HISTORY_LOAD_THRESHOLD) {
    if (revealEarlierMessages()) return;
    void loadEarlierMessages().catch(() => undefined);
  }
}

async function ensureTranscriptMessageLoaded(messageId: string): Promise<void> {
  while (indexOfMessage(messageId) < 0 && hasEarlierMessages.value) {
    const previousCount = messages.value.length;
    await loadEarlierMessages();
    if (messages.value.length === previousCount && hasEarlierMessages.value) {
      throw new Error(`Transcript message ${messageId} was not loaded`);
    }
  }
  const index = indexOfMessage(messageId);
  if (index < 0) {
    throw new Error(`Transcript message ${messageId} was not found`);
  }
  // Keep the message before the target rendered for the scroll peek.
  if (index <= renderStart.value) setWindowStart(Math.max(0, index - 1));
}

function handleDragEnter(event: DragEvent): void {
  if (!dragContainsAttachments(event)) return;
  event.preventDefault();
  fileDragDepth += 1;
  isDraggingFiles.value = true;
}

function handleDragOver(event: DragEvent): void {
  if (!dragContainsAttachments(event)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
}

function handleDragLeave(event: DragEvent): void {
  if (!isDraggingFiles.value) return;
  event.preventDefault();
  fileDragDepth = Math.max(0, fileDragDepth - 1);
  if (fileDragDepth === 0) isDraggingFiles.value = false;
}

async function handleDrop(event: DragEvent): Promise<void> {
  if (!dragContainsAttachments(event)) return;
  event.preventDefault();
  fileDragDepth = 0;
  isDraggingFiles.value = false;

  await attachDrop(event.dataTransfer, props.tabId, props.projectId);
}
</script>

<template>
  <MessageScrollerProvider
    ref="scroller"
    auto-scroll
    :active="isShown"
    :default-scroll-position="isAssistant ? 'end' : 'last-anchor'"
    :scroll-previous-item-peek="64"
    :follow-animated="isRunning"
  >
    <div
      ref="sessionLayout"
      class="session-layout relative flex h-full min-h-0 flex-col"
      @dragenter="handleDragEnter"
      @dragover="handleDragOver"
      @dragleave="handleDragLeave"
      @drop="handleDrop"
    >
      <div
        ref="transcriptRegion"
        data-slot="session-transcript-region"
        class="relative isolate min-h-0 w-full flex-1"
        @wheel.capture="wheels?.scrollOpen($event)"
        @wheel="wheels?.scrollContent($event)"
      >
        <ProjectTranscriptSelectionMenu
          v-if="isActive"
          :container="transcriptRegion"
          :follow-up-availability="followUpAvailability"
          @quote="quoteSelection"
          @follow-up="followUpSelection"
        />
        <Transition
          :css="false"
          @leave="leaveWelcomeOnSend"
          @after-leave="releaseCanvases"
        >
          <ProjectSessionBackground
            v-if="isNewConversation && !hasSubmittedPrompt"
            :active="isShown && !onboarding.isCovering"
            class="-z-10"
          />
        </Transition>

        <div
          v-if="
            isLoadingMessages &&
            messages.length &&
            !isSearchOpen &&
            !isTranscriptNavigationActive
          "
          data-slot="history-loading"
          class="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center"
          aria-live="polite"
        >
          <Spinner :aria-label="t('project.transcript.loadingHistory')" />
        </div>

        <MessageScroller>
          <MessageScrollerViewport
            @scroll="handleTranscriptScroll"
            @user-scroll-intent="isTranscriptNavigationActive = false"
          >
            <MessageScrollerContent
              class="session-transcript-content mx-auto py-8"
              :class="
                // Room for the first message below the search.
                hasSearchRoom ? 'pt-20' : undefined
              "
              spacer-class="h-16"
            >
              <div
                v-if="isFromAssistant || weChatOriginLabel"
                data-slot="session-origins"
                class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-muted-foreground"
              >
                <button
                  v-if="isFromAssistant"
                  type="button"
                  data-slot="session-assistant-origin"
                  class="flex cursor-pointer items-center gap-1.5 hover:text-foreground"
                  @click="openAssistant"
                >
                  <OrchestratorIcon class="size-3.5" aria-hidden="true" />
                  {{ t("sessions.dispatchedByAssistant") }}
                </button>
                <span
                  v-if="isFromAssistant && weChatOriginLabel"
                  data-slot="session-origin-separator"
                  aria-hidden="true"
                  >·</span
                >
                <span
                  v-if="weChatOriginLabel"
                  data-slot="session-wechat-origin"
                  class="flex items-center gap-1.5"
                >
                  <MessageCircleIcon class="size-3.5" aria-hidden="true" />
                  {{ weChatOriginLabel }}
                </span>
              </div>
              <Transition :css="false" @leave="leaveWelcomeOnSend">
                <Empty v-if="showsWelcome">
                  <EmptyHeader>
                    <template v-if="isAssistant">
                      <PineCharacter decorative size="lg" />
                      <EmptyTitle class="font-semibold">
                        {{ t("assistant.emptyTitle") }}
                      </EmptyTitle>
                      <EmptyDescription>
                        {{ t("assistant.emptyDescription") }}
                      </EmptyDescription>
                    </template>
                    <SwitchComputerButton />
                  </EmptyHeader>
                </Empty>
              </Transition>

              <MessageScrollerItem
                v-for="(message, index) in renderedMessages"
                :key="message.id"
                v-memo="[
                  message,
                  messageRenderSignature(message),
                  messageItemClass(renderedMessages, index),
                  joinSignature(message),
                  standardItemsOf(message),
                  message === retryMessage,
                  canChange,
                ]"
                :message-id="message.id"
                :scroll-anchor="!isAssistant && message.role === 'user'"
                :class="messageItemClass(renderedMessages, index)"
              >
                <ProjectTranscriptMessage
                  :message="message"
                  :open-file="openToolFile"
                  :expanded-tool-runs="expandedToolRuns"
                  :reviewing-tool-call-ids="reviewingToolCallIds"
                  :awaiting-approval-tool-call-ids="awaitingApprovalToolCallIds"
                  :can-rewrite="!isRunning"
                  :retry="message === retryMessage ? retryFailedRun : undefined"
                  :join-top="assistantJoins.rows.get(message.id)?.top"
                  :join-bottom="assistantJoins.rows.get(message.id)?.bottom"
                  :standard-items="standardItemsOf(message)"
                  :follows-assistant="
                    standardRows?.get(message)?.followsAssistant
                  "
                  :rewrite-message="canChange ? rewriteMessage : undefined"
                  :delete-message="canChange ? deleteMessage : undefined"
                />
              </MessageScrollerItem>
              <!-- A reply takes the typing bubble's place at once; a turn
                   that stays quiet plays its arrival backward. -->
              <Transition :css="false" @leave="leaveTyping">
                <MessageScrollerItem
                  v-if="assistantTyping.typing"
                  data-slot="assistant-typing-item"
                  :class="assistantJoins.typing && JOINED_MESSAGE_MARGIN_CLASS"
                >
                  <AssistantTypingBubble
                    :join-top="assistantJoins.typing"
                    :note="assistantTyping.note"
                    :reviewing="
                      !!assistantTypingToolCallId &&
                      reviewingToolCallIds.has(assistantTypingToolCallId)
                    "
                    :awaiting-approval="
                      !!assistantTypingToolCallId &&
                      awaitingApprovalToolCallIds.has(assistantTypingToolCallId)
                    "
                  />
                </MessageScrollerItem>
              </Transition>
              <ProjectAwaitingResponseMarker
                :waiting="awaitingFirstResponse || filesAwaited !== null"
                :files="filesAwaited"
                :queue="tabState?.runQueue ?? null"
                :active="isActive"
              />

              <template #tail>
                <ProjectStagedSteering
                  :steering-messages="steeringMessages"
                  @withdraw-steering="withdrawSteering"
                  @send-steering-now="sendSteeringNow"
                />
                <ProjectTitleSuggestion
                  v-if="props.sessionId && titleSuggestion && !elsewhere"
                  :session-id="props.sessionId"
                  :suggestion="titleSuggestion"
                />
                <ProjectSessionStatus
                  :todos="tabState?.todos ?? null"
                  :hidden-completed-ids="
                    tabState?.hiddenCompletedTodoIds ?? NO_HIDDEN_TODOS
                  "
                  :is-running="isRunning"
                  :top-gap="steeringMessages.length === 0"
                />
              </template>
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <!-- At the bottom end of the message column, once the reader has scrolled
               well away from the bottom; resumes following on click. -->
          <ProjectScrollToBottomButton v-if="renderedMessages.length > 0" />
        </MessageScroller>

        <!-- The welcome's words sit on the text box: they share its column,
             start where its rounded corner ends, and keep as far from it as
             the text of the controls below it does. -->
        <Transition :css="false" @leave="leaveWelcomeOnSend">
          <div
            v-if="showsWelcome && !isAssistant"
            data-slot="session-welcome-words"
            class="pointer-events-none absolute inset-x-0 bottom-0 mx-auto w-full max-w-[var(--session-composer-max-width)] px-[calc(var(--session-composer-gutter)+1.5rem)] pb-4"
          >
            <!-- At both ends of one line, or both at its start on two. -->
            <div
              class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3"
            >
              <div class="flex items-baseline gap-2.5">
                <!-- Without its own room at the sides, and without making
                     the title's line taller. -->
                <PineCharacter decorative size="lg" class="-my-2 min-w-0!" />
                <EmptyTitle class="leading-none font-semibold">
                  {{ t("project.transcript.emptyTitle") }}
                </EmptyTitle>
              </div>
              <p
                class="text-sm leading-tight text-balance text-muted-foreground"
              >
                {{ t("project.transcript.emptyDescription") }}
              </p>
            </div>
          </div>
        </Transition>

        <!-- A pending decision takes the place of the controls they are for. -->
        <ProjectSessionWheels
          v-if="!isPhone && appearanceStore.swipeGestures"
          ref="wheels"
          :active="
            isShown &&
            !elsewhere &&
            !pendingApproval &&
            !pendingQuestionnaire &&
            automationApprovals.length === 0
          "
          :approval-mode="approvalMode"
          :assistant="isAssistant"
          :below="hintsHeight"
          :session-id="props.sessionId"
          @select-approval="selectApprovalOnWheel"
        />

        <ProjectConversationSearch
          v-if="isSearchOpen"
          ref="searchPanel"
          v-model:revealed="revealedText"
          :messages="messages"
          :has-earlier="hasEarlierMessages"
          :load-all="loadWholeConversation"
          :ensure-message-loaded="ensureTranscriptMessageLoaded"
          :container="transcriptRegion"
          :assistant="isAssistant"
          @navigation-state-change="isTranscriptNavigationActive = $event"
          @close="closeSearch"
        />

        <ProjectTranscriptOutline
          :turns="transcriptTurns"
          :read-outlines="getTurnOutlines"
          :ensure-message-loaded="ensureTranscriptMessageLoaded"
          @navigation-state-change="isTranscriptNavigationActive = $event"
        />
      </div>

      <ProjectSessionHints
        ref="hints"
        class="relative z-20"
        :cache-loss="cacheLoss"
        :shows-yolo="showsYoloHint"
        :uses-octavo="usesOctavoAccount"
        :octavo-test-model-id="octavoTestModelId"
        :follows-octavo-usage="followsOctavoUsage"
        :is-running="isRunning"
        @dismiss-yolo="dismissYoloHint"
      />

      <SessionElsewhereCard
        v-if="elsewhere && props.sessionId"
        :move="elsewhere"
        :project-id="props.projectId"
        :session-id="props.sessionId"
        :is-yolo="approvalMode === 'YOLO'"
      />
      <ProjectSessionComposer
        v-else
        ref="composer"
        v-model="draft"
        v-model:attachments="attachments"
        v-model:quotes="quotes"
        v-model:approvalMode="approvalMode"
        :context="handoffContext"
        :context-animates="false"
        :authoring="draftAuthoring"
        :folder-grants="tabState?.summary?.folderGrants"
        :is-running="isRunning"
        :has-staged-messages="steeringMessages.length > 0"
        :is-active="isActive"
        :pending-approval="pendingApproval"
        :is-responding="
          pendingApproval
            ? tabState?.respondingRequestIds.has(pendingApproval.requestId)
            : false
        "
        :pending-questionnaire="pendingQuestionnaire"
        :pending-automation-approval="automationApprovals[0] ?? null"
        :project-id="props.projectId"
        :session-id="props.sessionId"
        :cache-loss="cacheLoss"
        :assistant="isAssistant"
        :commands="sessionCommands.commands.value"
        @command="sessionCommands.run"
        @scroll-wheel="(event, wheel) => wheels?.scroll(event, wheel)"
        @continue-on="continueDraftOn"
        @select-project="selectDraftProject"
        @remove-authoring="removeDraftAuthoring"
        @abort="abort"
        @send-staged="sendSteeringNow()"
        @respond="respondToApproval"
        @revoke-folder="revokeFolder"
        @respond-questionnaire="respondToQuestionnaire"
        @submit="
          (message: string, options?: { holdView?: boolean }) =>
            submit(message, options)
        "
      />

      <SessionRenameDialog
        v-model:open="isRenameOpen"
        :session="tabState?.summary ?? null"
      />

      <Empty
        v-if="isDraggingFiles"
        data-slot="attachment-drop-overlay"
        class="pointer-events-none absolute inset-x-3 bottom-3 top-0 z-20 w-auto border bg-background/95 shadow-sm backdrop-blur-sm"
        role="status"
      >
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <FilesIcon />
          </EmptyMedia>
          <EmptyTitle>
            {{ t("project.composer.dropAttachmentsTitle") }}
          </EmptyTitle>
          <EmptyDescription>
            {{ t("project.composer.dropAttachmentsDescription") }}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </div>
  </MessageScrollerProvider>
</template>

<style scoped>
.session-transcript-content {
  width: calc(
    100% - var(--session-composer-gutter) - var(--session-composer-gutter) -
      var(--session-input-padding-inline) - var(--session-input-padding-inline)
  );
  max-width: var(--session-content-max-width);
}
</style>
