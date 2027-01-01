<script setup lang="ts">
import { isWebClient } from "@/lib/clientRuntime";
import type { Ref } from "vue";
import type { CacheLoss, CacheLossControl } from "@/composables/useCacheLoss";
import {
  ArrowRightIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CircleHelpIcon,
  CornerDownRightIcon,
  FileIcon,
  FolderIcon,
  FolderPlusIcon,
  HistoryIcon,
  LockIcon,
  PlusIcon,
  AtSignIcon,
  SearchIcon,
  SquareIcon,
} from "@lucide/vue";
import { refAutoReset, useEventListener, useMediaQuery } from "@vueuse/core";
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  shallowRef,
  useId,
  useTemplateRef,
  watch,
} from "vue";
import { useI18n } from "vue-i18n";
import { toast } from "vue-sonner";
import ModelCapabilities from "@/components/models/ModelCapabilities.vue";
import ModelTierBadge from "@/components/models/ModelTierBadge.vue";
import ModelPickerDialog from "@/components/models/ModelPickerDialog.vue";
import ProviderIcon from "@/components/models/ProviderIcon.vue";
import { Badge } from "@/components/ui/badge";
import ThinkingLevelSlider from "@/components/models/ThinkingLevelSlider.vue";
import ProjectComposerContext from "@/components/project/ProjectComposerContext.vue";
import ComposerFolderGrants from "./ComposerFolderGrants.vue";
import type { FolderAccessAnswer, FolderGrant } from "@/shared/folderAccess";
import ProjectComposerAuthoring from "@/components/project/ProjectComposerAuthoring.vue";
import ProjectComposerEasedHeight from "@/components/project/ProjectComposerEasedHeight.vue";
import ProjectComposerWorkingBorder from "@/components/project/ProjectComposerWorkingBorder.vue";
import type { PineAuthoringTarget } from "@/shared/sessionMutators";
import AutomationApprovalCard from "@/components/automations/AutomationApprovalCard.vue";
import ProjectApprovalCard from "@/components/project/ProjectApprovalCard.vue";
import ComposerEnvironmentItems from "@/components/project/ComposerEnvironmentItems.vue";
import MoveEndsTasksDialog from "@/components/project/MoveEndsTasksDialog.vue";
import ProjectQuestionnaireCard from "@/components/project/ProjectQuestionnaireCard.vue";
import ProjectAttachDialog from "@/components/project/ProjectAttachDialog.vue";
import ProjectAttachmentList from "@/components/project/ProjectAttachmentList.vue";
import ProjectQuoteList from "@/components/project/ProjectQuoteList.vue";
import {
  quoteImagePaths,
  serializeQuoteMessage,
  withoutQuoteImage,
  type PineQuote,
} from "@/shared/quotes";
import SessionSearchOverlay from "@/components/sessions/SessionSearchOverlay.vue";
import ContextUsageIndicator from "@/components/project/ContextUsageIndicator.vue";
import ProjectTargetPicker from "@/components/project/ProjectTargetPicker.vue";
import ProjectNameChooserList from "@/components/project/ProjectNameChooserList.vue";
import ProjectCommandMenu from "@/components/project/ProjectCommandMenu.vue";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
  approvalModeColorClasses,
  useApprovalModes,
} from "@/composables/useApprovalModes";
import {
  ATTACH_OPTION_ICONS,
  useComposerCommands,
  type CommandOptions,
} from "@/composables/useComposerCommands";
import type {
  ComposerCommandName,
  ComposerHostCommand,
  ComposerHostCommandName,
} from "@/lib/composerCommands";
import {
  environmentIcon,
  useEnvironments,
} from "@/composables/useEnvironments";
import { useModelMenu } from "@/composables/useModelMenu";
import { usePlanModels } from "@/composables/usePlanModels";
import { useModelNotices } from "@/composables/useModelNotices";
import type { SessionWheel } from "@/composables/useSessionWheels";
import { useDictation } from "@/composables/useDictation";
import { useHoldToTalk } from "@/composables/useHoldToTalk";
import { useCollapseTransition } from "@/composables/useCollapseTransition";
import { useModifierHold } from "@/composables/useModifierHold";
import ProjectComposerOptimizeButton from "@/components/project/ProjectComposerOptimizeButton.vue";
import ComposerDictationText from "@/components/project/ComposerDictationText.vue";
import ComposerVoicePill from "@/components/project/ComposerVoicePill.vue";
import ComposerKeycap from "@/components/project/ComposerKeycap.vue";
import { useShortcutHints } from "@/composables/useShortcutHints";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";
import { useDraftProjectOpener } from "@/composables/useDraftProjectOpener";
import { useProjectDisplayName } from "@/composables/useProjectDisplayName";
import { useProviderName } from "@/composables/useProviderName";
import { levelHeight } from "@/lib/liveContextWaveform";
import { prepareOctavo } from "@/lib/prepareOctavo";
import { projectIconComponent } from "@/lib/projectIcons";
import { projectNameMatches } from "@/lib/projectNameMatches";
import { withoutUnfilledExtraLine } from "@/lib/projectIndexPrompt";
import {
  TEMPORARY_WORKSPACE_PROJECT_ID,
  isTemporaryWorkspace,
  type PineProject,
} from "@/shared/projects";
import { ASSISTANT_COMPOSER_TARGET } from "@/shared/assistant";
import { useAppearanceStore } from "@/stores/appearance";
import { useProjectStore } from "@/stores/project";
import { isConversationFrame, tellWindow } from "@/lib/conversationFrame";
import { cn } from "@/lib/utils";
import type { WorkEnvironment } from "@/shared/sessionMoves";
import type { PineApprovalAction, PineApprovalMode } from "@/shared/agent";
import type { AutomationApprovalRequest } from "@/shared/automation";
import {
  projectAttachment,
  serializeAttachmentMessage,
  isPastedImageMimeType,
  shouldAttachPastedText,
  type PineAttachment,
  type PastedImageMimeType,
} from "@/shared/attachments";
import type { PineModelDescriptor, PineThinkingLevel } from "@/shared/models";
import {
  MAX_PROMPT_REWRITE_INPUT_LENGTH,
  PROMPT_REWRITE_LIMITS,
  PROMPT_REWRITE_PLACEHOLDER_PATTERN,
  promptRewriteConversation,
  type PromptRewriteContext,
} from "@/shared/promptRewrite";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "@/shared/octavo";
import { withoutRelayPrefix } from "@/shared/sessions";
import { onSessionEvent } from "@/client/sessionEvents";
import { useHelpStore } from "@/stores/help";
import { useSessionStore } from "@/stores/session";
import type { ProjectSessionSearchResult } from "@/shared/sessions";
import type {
  PinePendingApproval,
  PinePendingQuestionnaire,
} from "@/stores/session";
import type { AskUserQuestionSubmission } from "@pine/rpiv-ask-user-question";
import { pineModelKey, useModelsStore } from "@/stores/models";
import { useOctavoOfferStore } from "@/stores/octavoOffer";
import { useCacheLossConfirmationStore } from "@/stores/cacheLossConfirmation";
import { useYoloConfirmationStore } from "@/stores/yoloConfirmation";

const emit = defineEmits<{
  abort: [];
  /** One of `commands` was run from the slash command menu. */
  command: [name: ComposerHostCommandName, argument: string];
  /**
   * Backspace or \ in an empty message, or the context's remove button,
   * while there is context to drop.
   */
  dismissContext: [];
  /** The draft goes on in an environment that was chosen for it. */
  continueOn: [environment: WorkEnvironment];
  removeAuthoring: [target: PineAuthoringTarget];
  respond: [
    action: PineApprovalAction,
    guidance?: string,
    folderAccess?: FolderAccessAnswer,
  ];
  /** Closes a folder the user had opened for the conversation. */
  revokeFolder: [path: string];
  respondQuestionnaire: [submission: AskUserQuestionSubmission];
  /** Enter in the empty text box while messages are staged. */
  sendStaged: [];
  /** Scrolling over the Model control. */
  /** Scrolling over the control that a wheel of the session belongs to. */
  scrollWheel: [event: WheelEvent, wheel: SessionWheel];
  selectProject: [projectId: string];
  /**
   * `holdView`: sent with Option/Alt+Enter, the transcript stays where it
   * is instead of scrolling to the new turn.
   */
  submit: [
    message: string,
    options?: { holdView?: boolean; background?: boolean },
  ];
}>();

const props = withDefaults(
  defineProps<{
    isRunning?: boolean;
    /** Messages wait above the composer for the agent to take them. */
    hasStagedMessages?: boolean;
    /**
     * Taken from the app the user was in; shown on its own and dropped with
     * Backspace or \\ in an empty message. The parent sends it.
     */
    context?: readonly PineAttachment[];
    /**
     * The context is still being captured; a placeholder holds its place
     * and can be dropped the same way.
     */
    contextPending?: boolean;
    /** False to show or drop the context at once. */
    contextAnimates?: boolean;
    /**
     * False to resize at once for the quotes, attachments and authoring
     * rows, as when a hidden panel resets.
     */
    rowsAnimate?: boolean;
    /**
     * The floating composer: Control+Enter on macOS, Alt+Enter elsewhere,
     * sends in the background in place of sending without scrolling.
     */
    backgroundSend?: boolean;
    /** Authoring a "Create with Pine" draft turns on with its first message. */
    authoring?: readonly PineAuthoringTarget[];
    /** Folders outside the project that the user opened for this one. */
    folderGrants?: readonly FolderGrant[];
    /**
     * Holds the mode and model controls below the input further in, clear of
     * the floating composer's rounder card; they ease out when it turns off.
     */
    edgeInset?: boolean;
    /** The tab's project; pasted files are stored in its Pine data. */
    projectId: string;
    /** Absent for a draft, which can still choose its project. */
    sessionId?: string;
    /** What switching the session's model costs, asked about in the menu. */
    cacheLoss?: CacheLossControl;
    /** When set, the approval questionnaire replaces the message input. */
    isActive?: boolean;
    isResponding?: boolean;
    pendingApproval?: PinePendingApproval | null;
    /** When set, the structured question card replaces the message input. */
    pendingQuestionnaire?: PinePendingQuestionnaire | null;
    /** When set, the automation approval replaces the message input. */
    pendingAutomationApproval?: AutomationApprovalRequest | null;
    /**
     * The Assistant's conversation: no project to choose, @ mentions or
     * YOLO, and its own placeholder.
     */
    assistant?: boolean;
    /** The floating composer can send to the Assistant as well. */
    assistantTarget?: boolean;
    /** Slash commands the parent runs, besides the composer's own. */
    commands?: readonly ComposerHostCommand[];
  }>(),
  {
    context: () => [],
    contextPending: false,
    contextAnimates: true,
    rowsAnimate: true,
    authoring: () => [],
    folderGrants: () => [],
    commands: () => [],
    isRunning: false,
  },
);

const message = defineModel<string>({ default: "" });
const approvalMode = defineModel<PineApprovalMode>("approvalMode", {
  default: "auto-approve",
});
const { t, locale } = useI18n();
const providerName = useProviderName();
const showShortcutHints = useShortcutHints();
const isWeb = isWebClient();
const modelsStore = useModelsStore();
const selection = computed(() => modelsStore.selectionFor(props.sessionId));
const selectedModel = computed(() =>
  modelsStore.selectedModelFor(props.sessionId),
);
const planModels = usePlanModels();
const modelNotices = useModelNotices();
const octavoOffer = useOctavoOfferStore();
/** This session's model when the plan lacks it, named so that one can act. */
const lockedModel = computed(() => {
  const chosen = selection.value;
  return !selectedModel.value &&
    chosen?.providerId === OCTAVO_ACCOUNT_PROVIDER_ID
    ? planModels.lacked.value.find(({ id }) => id === chosen.modelId)
    : undefined;
});
/**
 * The Model control's accessible name: a narrow footer hides the reasoning
 * effort and then the model name, so they stay readable here.
 */
const modelTriggerLabel = computed(() => {
  const model = selectedModel.value;
  if (!model)
    return lockedModel.value
      ? [lockedModel.value.name, ...modelNotices(lockedModel.value)].join(" · ")
      : t("project.composer.selectModel");
  const level = selection.value?.thinkingLevel;
  return level
    ? `${model.name} · ${t(`models.thinkingLevels.${level}`)}`
    : model.name;
});
const messageId = useId();
const isModelPickerOpen = ref(false);
const isApprovalMenuOpen = ref(false);
const isModelMenuOpen = ref(false);
const isProjectMenuOpen = ref(false);
const isSessionPickerOpen = ref(false);
const isProjectAttachOpen = ref(false);
const isYoloConfirmationOpen = ref(false);
const yoloConfirmation = useYoloConfirmationStore();
const yoloDontShowAgain = ref(false);
const yoloDontShowAgainId = useId();
const attachments = defineModel<PineAttachment[]>("attachments", {
  default: () => [],
});
/** Passages quoted from the conversation, sent ahead of the prompt. */
const quotes = defineModel<PineQuote[]>("quotes", {
  default: () => [],
});
const hasMessage = computed(
  () =>
    message.value.trim().length > 0 ||
    attachments.value.length > 0 ||
    quotes.value.length > 0,
);
const isSteering = computed(() => props.isRunning && hasMessage.value);
const canSubmit = computed(
  () =>
    !isRewriting.value &&
    (props.isRunning ||
      (hasMessage.value &&
        selectedModel.value !== undefined &&
        !isMentioning.value)),
);
const hasPendingInterruption = computed(() =>
  Boolean(
    props.pendingQuestionnaire ||
    props.pendingApproval ||
    props.pendingAutomationApproval,
  ),
);
/**
 * The text box's border lights up while this tab's agent works, unless
 * Working glow is off in Appearance settings; background tabs stay still.
 * Approval and questionnaire cards replace the text box, so the border goes
 * with it. Turning the setting off mid-run takes the normal exit.
 */
const appearanceStore = useAppearanceStore();
const helpStore = useHelpStore();
const isRewriting = ref(false);
const workingBorderActive = computed(() =>
  Boolean(
    (props.isRunning || isRewriting.value) &&
    props.isActive &&
    appearanceStore.composerGlow,
  ),
);
/**
 * Where the files attached here are kept: a message for the Assistant,
 * from the floating composer, keeps them in No Project, as its own tab does.
 */
const storageProjectId = computed(() =>
  props.projectId === ASSISTANT_COMPOSER_TARGET
    ? TEMPORARY_WORKSPACE_PROJECT_ID
    : props.projectId,
);
const approvalModes = useApprovalModes(() => props.assistant);
const selectedApprovalMode = computed(
  () =>
    approvalModes.value.find((option) => option.value === approvalMode.value) ??
    approvalModes.value[1],
);
const thinkingLevels = computed(
  () => selectedModel.value?.supportedThinkingLevels ?? [],
);

/**
 * Where the conversation works, above the approval modes in the same menu.
 * The floating composer and the Assistant always work here.
 */
const environmentMenu = useEnvironments({
  projectId: () => props.projectId,
  sessionId: () => props.sessionId,
  isOpen: () => isApprovalMenuOpen.value,
  isRunning: () => props.isRunning,
  isAvailable: () =>
    !props.assistant && !props.backgroundSend && !props.assistantTarget,
  neverAsks: () => approvalMode.value === "YOLO",
  startOn: (chosen) => emit("continueOn", chosen),
  abort: () => emit("abort"),
});
const { current: environment, asksAboutTasks } = environmentMenu;
/** In a window of another device, which shows its own menu over this one. */
const isFrame = isConversationFrame();
const approvalTrigger =
  useTemplateRef<InstanceType<typeof Button>>("approvalTrigger");
/**
 * The window's menu takes the focus, and closes when it leaves. So it opens
 * only once this one is gone, which would otherwise take the focus back.
 */
let isWindowMenuNext = false;
function chooseWindowEnvironments(): void {
  isWindowMenuNext = true;
}
function onApprovalMenuClosed(event: Event): void {
  if (!isWindowMenuNext) return;
  isWindowMenuNext = false;
  event.preventDefault();
  openWindowEnvironments();
}
function openWindowEnvironments(): void {
  const button: unknown = approvalTrigger.value?.$el;
  if (!(button instanceof HTMLElement)) return;
  const { x, y, width, height } = button.getBoundingClientRect();
  tellWindow({
    type: "open-environments",
    anchor: { x, y, width, height },
    neverAsks: approvalMode.value === "YOLO",
  });
}

function selectApprovalMode(value: unknown): void {
  if (value === "YOLO") {
    if (approvalMode.value === "YOLO" || isYoloConfirmationOpen.value) return;
    if (yoloConfirmation.isNeeded) {
      yoloDontShowAgain.value = false;
      isYoloConfirmationOpen.value = true;
      yoloConfirmation.markShown();
    } else approvalMode.value = "YOLO";
    return;
  }
  if (
    value === "let-me-review" ||
    value === "auto-approve" ||
    value === "autonomous"
  ) {
    approvalMode.value = value;
  }
}

function confirmYoloMode(): void {
  if (yoloDontShowAgain.value) yoloConfirmation.turnOff();
  approvalMode.value = "YOLO";
  isYoloConfirmationOpen.value = false;
}

onMounted(() => void modelsStore.load());

function focus(): void {
  document.getElementById(messageId)?.focus({ preventScroll: true });
}

/** The window hides with its composer still mounted: stop listening. */
function cancelDictation(): void {
  dictation.cancel();
}

defineExpose({ focus, focusFirstBlank, cancelDictation });

// ⌘L / Ctrl+L jumps to the prompt from anywhere on the page.
useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (
    !props.isActive ||
    event.key.toLowerCase() !== "l" ||
    !(event.metaKey || event.ctrlKey) ||
    event.shiftKey ||
    event.altKey ||
    event.defaultPrevented
  )
    return;
  if (!(document.getElementById(messageId) instanceof HTMLTextAreaElement))
    return;
  event.preventDefault();
  focus();
});

// ⌘R / Ctrl+R opens the approval mode menu, ⌘I / Ctrl+I the model menu and
// ⌘. / Ctrl+. a draft's project menu.
// The main process keeps the menu's reload accelerator off plain ⌘R.
const menuShortcuts: Record<string, Ref<boolean>> = {
  r: isApprovalMenuOpen,
  i: isModelMenuOpen,
  ".": isProjectMenuOpen,
};
/** Text fields outside the composer keep ⌘R / ⌘I to themselves. */
function isOtherTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('[data-slot="session-composer"]')) return false;
  if (target instanceof HTMLInputElement)
    return !["button", "checkbox", "radio", "reset", "submit"].includes(
      target.type,
    );
  return (
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  );
}
// Holding Cmd/Ctrl makes room beside each menu's chevron for its shortcut.
const modifierHeld = useModifierHold();
const menuShortcutTransition = useCollapseTransition("width");
const modifierLabel =
  (window.pine?.platform ?? "darwin") === "darwin" ? "⌘" : "Ctrl";
const isMacPlatform = (window.pine?.platform ?? "darwin") === "darwin";
const altKeyLabel = isMacPlatform ? "⌥" : "Alt";
/** The key that, with Enter, sends from the floating composer in the background. */
const backgroundSendKeyLabel = isMacPlatform ? "⌃" : "Alt";
useEventListener(window, "keydown", (event: KeyboardEvent) => {
  const menu = menuShortcuts[event.key.toLowerCase()];
  if (
    !menu ||
    (event.key === "." && !showsProjectPicker.value) ||
    !props.isActive ||
    !(event.metaKey || event.ctrlKey) ||
    event.shiftKey ||
    event.altKey ||
    event.defaultPrevented ||
    isOtherTextField(event.target)
  )
    return;
  if (!(document.getElementById(messageId) instanceof HTMLTextAreaElement))
    return;
  event.preventDefault();
  if (event.repeat) return;
  menu.value = true;
});

/*
 * Choosing a project by name: typing "@" first in a draft's empty input
 * switches the input to a project name with live suggestions; the "@" shows
 * as the input's icon instead of as text. Choosing a project carries its
 * chip to the picker beside Send (a view transition) and returns to the
 * message input.
 */
const projectStore = useProjectStore();
const displayName = useProjectDisplayName();
const openForDraft = useDraftProjectOpener();
const isMentioning = ref(false);
const committingProject = ref<PineProject | null>(null);
const isMovingProject = ref(false);
const isInputFocused = ref(false);
const highlightedIndex = ref(0);
const chooserListId = `${messageId}-projects`;
/** Only the composer whose chip is moving carries the name, so it is unique. */
const PROJECT_MOVE_TRANSITION_NAME = "pine-draft-project";
const canMention = computed(
  () =>
    !props.assistant &&
    !props.sessionId &&
    !props.isRunning &&
    !hasPendingInterruption.value,
);
/** A draft chooses its project beside Send, except while naming one. */
const showsProjectPicker = computed(
  () =>
    !props.assistant &&
    !props.sessionId &&
    !props.isRunning &&
    !isMentioning.value &&
    !committingProject.value,
);
const projectMatches = computed(() =>
  projectNameMatches(
    projectStore.projects,
    isMentioning.value ? message.value : "",
    displayName,
  ),
);
const highlightedProject = computed(
  () => projectMatches.value[highlightedIndex.value] ?? null,
);
const isChooserOpen = computed(
  () =>
    isMentioning.value &&
    !committingProject.value &&
    isInputFocused.value &&
    props.isActive,
);
const chooserInputAttrs = computed(() =>
  isMentioning.value
    ? {
        role: "combobox",
        "aria-autocomplete": "list" as const,
        "aria-expanded": isChooserOpen.value,
        "aria-controls": chooserListId,
        "aria-activedescendant": highlightedProject.value
          ? `${chooserListId}-${highlightedIndex.value}`
          : undefined,
      }
    : {},
);

// The textarea's model ignores a value that changes back within the same
// tick, so the "@" is removed one tick later, still before the next paint.
watch(message, (value) => {
  if (
    isMentioning.value ||
    isDictating.value ||
    !canMention.value ||
    !value.startsWith("@")
  )
    return;
  isMentioning.value = true;
  void nextTick(() => {
    if (message.value.startsWith("@")) message.value = message.value.slice(1);
  });
});

watch(canMention, (allowed) => {
  if (!allowed) isMentioning.value = false;
});

watch(projectMatches, () => {
  highlightedIndex.value = 0;
});

/** Let the browser carry the chip from the input to the picker. */
async function moveChosenProject(update: () => void): Promise<void> {
  const reduceMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (!document.startViewTransition || reduceMotion) {
    update();
    return;
  }
  isMovingProject.value = true;
  await nextTick();
  // Only the chip animates; the rest of the page stays live rather than
  // being snapshotted and cross-faded.
  const root = document.documentElement;
  root.dataset.movingDraftProject = "";
  const transition = document.startViewTransition(async () => {
    update();
    await nextTick();
  });
  try {
    await transition.finished;
  } finally {
    delete root.dataset.movingDraftProject;
    isMovingProject.value = false;
  }
}

/**
 * Resolve once a project switch has rendered and painted, and the window
 * has had a moment for the work it started, so the move animates smoothly.
 */
function afterProjectSwitch(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (typeof window.requestIdleCallback === "function")
          window.requestIdleCallback(() => resolve(), { timeout: 300 });
        else resolve();
      }),
    );
  });
}

async function chooseProject(project: PineProject): Promise<void> {
  if (committingProject.value) return;
  const query = message.value;
  committingProject.value = project;
  isMentioning.value = false;
  message.value = "";
  try {
    if (!(await openForDraft(project.id))) {
      message.value = query;
      isMentioning.value = true;
      return;
    }
    // Switch first, while the chip still shows the project in the input and
    // the picker stays hidden; animate only once the switch has painted.
    emit("selectProject", project.id);
    await nextTick();
    await afterProjectSwitch();
    // Even the current project moves, so choosing always lands visibly. The
    // chip leaves in the same update: two elements sharing the transition's
    // name would abort it.
    await moveChosenProject(() => {
      committingProject.value = null;
    });
  } finally {
    committingProject.value = null;
  }
}

function handleChooserKeydown(event: KeyboardEvent): void {
  if (event.isComposing) return;
  const count = projectMatches.value.length;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (!count) return;
    const step = event.key === "ArrowDown" ? 1 : -1;
    highlightedIndex.value = (highlightedIndex.value + step + count) % count;
    document
      .getElementById(`${chooserListId}-${highlightedIndex.value}`)
      ?.scrollIntoView({ block: "nearest" });
    return;
  }
  // A project name is one line, and is never sent as a message.
  if (event.key === "Enter") {
    event.preventDefault();
    if (!event.shiftKey && highlightedProject.value)
      void chooseProject(highlightedProject.value);
    return;
  }
  // Leaving the project name keeps what was typed as the message.
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    isMentioning.value = false;
    return;
  }
  if (event.key === "Backspace" && message.value === "") {
    event.preventDefault();
    isMentioning.value = false;
  }
}

/*
 * Optimize prompt (⌘/Ctrl+Enter): the prompt rewrite model rewrites what was
 * typed, leaving [[blanks]] for what only the user knows. The input is
 * disabled meanwhile and the working border runs in colour; Escape cancels.
 */
let rewriteRun = 0;
/** What was typed before the last rewrite; Undo takes Optimize's place. */
const promptBeforeRewrite = ref<string | null>(null);
watch(message, (value) => {
  if (!value) promptBeforeRewrite.value = null;
});

function undoRewrite(): void {
  if (promptBeforeRewrite.value === null) return;
  message.value = promptBeforeRewrite.value;
  promptBeforeRewrite.value = null;
  void nextTick(focus);
}
const canRewrite = computed(
  () =>
    message.value.trim().length > 0 &&
    message.value.length <= MAX_PROMPT_REWRITE_INPUT_LENGTH &&
    !isRewriting.value &&
    !isMentioning.value &&
    !committingProject.value &&
    !hasPendingInterruption.value,
);

const messageInput = ref<{ $el?: unknown } | null>(null);

/**
 * Replace the whole message as an edit of the text box, so Cmd/Ctrl+Z in the
 * box also brings back what was typed; falls back to setting it directly.
 */
function replaceMessageUndoably(text: string): void {
  const textarea = messageInput.value?.$el;
  if (textarea instanceof HTMLTextAreaElement) {
    textarea.focus({ preventScroll: true });
    textarea.select();
    try {
      document.execCommand("insertText", false, text);
    } catch {
      // Not supported here; set the value below.
    }
  }
  if (message.value !== text) message.value = text;
}

/** Select the first blank to fill in, or put the caret at the end. */
function focusFirstBlank(): void {
  const textarea = messageInput.value?.$el;
  if (!(textarea instanceof HTMLTextAreaElement)) return;
  textarea.focus({ preventScroll: true });
  const blank = PROMPT_REWRITE_PLACEHOLDER_PATTERN.exec(textarea.value);
  if (blank) {
    textarea.setSelectionRange(blank.index, blank.index + blank[0].length);
    // A blank at the end of a long message is below what the box shows.
    if (blank.index + blank[0].length === textarea.value.length)
      textarea.scrollTop = textarea.scrollHeight;
  } else {
    const end = textarea.value.length;
    textarea.setSelectionRange(end, end);
  }
}

function clipText(text: string, length: number): string {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

/**
 * What the rewriter is told besides the draft: the project, the
 * conversation's opening request and latest messages (trimmed as
 * `promptRewriteConversation` decides), and what is attached or quoted.
 */
/** The project and the conversation so far, trimmed to whole turns. */
function conversationContext(): PromptRewriteContext {
  const context: PromptRewriteContext = {};
  const project = projectStore.projectById(props.projectId);
  if (project) {
    context.project = {
      name: clipText(displayName(project), PROMPT_REWRITE_LIMITS.nameLength),
      folders: project.folders
        .slice(0, PROMPT_REWRITE_LIMITS.folders)
        .map((folder) =>
          clipText(folder.path, PROMPT_REWRITE_LIMITS.pathLength),
        ),
    };
  }
  if (props.sessionId) {
    const state = useSessionStore().stateFor(props.sessionId);
    const { conversation, trimmed } = promptRewriteConversation(
      state.messages.map((item) => {
        const text = item.blocks
          .flatMap((block) => (block.type === "text" ? [block.text] : []))
          .join("\n");
        return {
          role: item.role,
          text: item.role === "user" ? withoutRelayPrefix(text) : text,
        };
      }),
    );
    if (conversation.length > 0) {
      context.conversation = conversation;
      context.conversationTrimmed = trimmed || state.hasEarlierMessages;
    }
  }
  return context;
}

function rewriteContext(): PromptRewriteContext {
  const context = conversationContext();
  // A draft typed while the agent works steers that turn.
  if (props.isRunning) context.steering = true;
  const attached = [...props.context, ...attachments.value];
  if (attached.length > 0) {
    context.attachments = attached
      .slice(0, PROMPT_REWRITE_LIMITS.attachments)
      .map((attachment) => ({
        name: clipText(attachment.name, PROMPT_REWRITE_LIMITS.nameLength),
        path: clipText(attachment.path, PROMPT_REWRITE_LIMITS.pathLength),
        ...(attachment.kind ? { kind: attachment.kind } : {}),
      }));
  }
  if (quotes.value.length > 0) {
    context.quotes = quotes.value
      .slice(0, PROMPT_REWRITE_LIMITS.quotes)
      .map((quote) => ({
        text: clipText(quote.text, PROMPT_REWRITE_LIMITS.quoteLength),
        ...(quote.file
          ? { file: clipText(quote.file, PROMPT_REWRITE_LIMITS.pathLength) }
          : {}),
        ...(quote.lines ? { lines: quote.lines.slice(0, 32) } : {}),
      }));
  }
  return context;
}

async function rewritePrompt(): Promise<void> {
  if (finishDictationThen(() => void rewritePrompt())) return;
  if (!canRewrite.value) return;
  const original = message.value;
  const run = ++rewriteRun;
  promptBeforeRewrite.value = null;
  isRewriting.value = true;
  try {
    const result = await window.pine.rewritePrompt({
      prompt: original,
      context: rewriteContext(),
    });
    if (run !== rewriteRun) return;
    isRewriting.value = false;
    await nextTick();
    replaceMessageUndoably(result.prompt);
    promptBeforeRewrite.value = original;
    await nextTick();
    focusFirstBlank();
  } catch {
    if (run !== rewriteRun) return;
    isRewriting.value = false;
    toast.error(t("project.composer.optimizePromptFailed"), {
      description: t("project.composer.optimizePromptFailedDescription"),
    });
    await nextTick();
    focus();
  }
}

/*
 * Dictation (⌘D): where this Mac can transcribe speech, the microphone takes
 * the place of Send and Steer, which stay on Enter; Stop keeps its place
 * while there is nothing to send. Words appear in the text box as they are
 * transcribed; ⌘D again or Escape stops, and Enter sends once the last words
 * are in.
 */
const isComposingText = ref(false);
function messageTextarea(): HTMLTextAreaElement | undefined {
  const textarea = messageInput.value?.$el;
  return textarea instanceof HTMLTextAreaElement ? textarea : undefined;
}
const dictation = useDictation({
  message,
  textarea: messageTextarea,
  isComposing: isComposingText,
  locale,
  onError: showDictationError,
});
const dictationPhase = dictation.phase;
const isDictating = dictation.isActive;
/**
 * Words that may still change, drawn grey over the text box. While an input
 * method composes, only the text box knows its text, so it shows plainly.
 */
const dictationDraft = computed(() =>
  isComposingText.value ? null : dictation.draft.value,
);
const canDictate = computed(
  () =>
    dictation.available.value &&
    !isRewriting.value &&
    !isMentioning.value &&
    !committingProject.value &&
    !hasPendingInterruption.value,
);
/** What the button at the end of the text box does now. */
const primaryAction = computed(() =>
  isDictating.value
    ? "stop-dictation"
    : props.isRunning && !hasMessage.value
      ? "stop"
      : dictation.available.value
        ? "dictate"
        : isSteering.value
          ? "steer"
          : "send",
);
/** The pill stays until it has closed, also where Stop takes its place. */
const VOICE_PILL_CLOSE_MS = 500;
const isVoicePillClosing = refAutoReset(false, VOICE_PILL_CLOSE_MS);
const showsVoicePill = computed(
  () =>
    ["dictate", "stop-dictation"].includes(primaryAction.value) ||
    isVoicePillClosing.value,
);
const primaryActionDisabled = computed(() =>
  primaryAction.value === "stop-dictation"
    ? dictationPhase.value === "finishing"
    : primaryAction.value === "dictate"
      ? !canDictate.value
      : !canSubmit.value,
);
const dictationStatus = computed(() => {
  switch (dictationPhase.value) {
    case "preparing":
      return t("project.composer.dictationPreparing");
    case "downloading":
      return `${t("project.workbench.liveContext.state.downloading")} ${Math.round(
        dictation.downloadProgress.value * 100,
      )}%`;
    case "finishing":
      return t("project.composer.dictationFinishing");
    default:
      return t("project.composer.dictationListening");
  }
});
/** Getting ready, or writing the last words. */
const dictationIsWaiting = computed(
  () => isDictating.value && dictationPhase.value !== "listening",
);
/** The microphone opens into a pill while it gets ready and listens. */
const isVoicePillOpen = computed(
  () => isDictating.value && dictationPhase.value !== "finishing",
);
watch(isVoicePillOpen, (open) => (isVoicePillClosing.value = !open), {
  flush: "sync",
});
/** The pill's waveform follows the voice. */
const dictationLevel = computed(() => levelHeight(dictation.level.value));
const primaryActionLabel = computed(() => {
  switch (primaryAction.value) {
    case "stop-dictation":
      return t("project.composer.stopDictation");
    case "dictate":
      return t("project.composer.dictate");
    case "stop":
      return t("project.composer.stop");
    case "steer":
      return t("project.composer.steer");
    default:
      return t("project.composer.send");
  }
});

function showDictationError(code: string): void {
  const error = "project.workbench.liveContext.error";
  if (code === "permission_denied") {
    toast.error(t(`${error}.permission.mic.title`), {
      description: t(`${error}.permission.mic.description`),
      action: {
        label: t("project.workbench.liveContext.openSettings"),
        onClick: () => void window.pine.dictation?.openSettings(),
      },
    });
    return;
  }
  toast.error(
    code === "assets_failed"
      ? t(`${error}.assets_failed`)
      : t("project.composer.dictationFailed"),
  );
}

/**
 * Stops listening and runs `then` with the last words in the message,
 * unless dictation was dropped or failed meanwhile. Returns false when
 * nothing is being dictated.
 */
let afterDictation = false;
function finishDictationThen(then: () => void): boolean {
  if (!isDictating.value) return false;
  if (afterDictation) return true;
  afterDictation = true;
  void dictation
    .finish()
    .then(async (completed) => {
      // The parent hands the last words back with its next render.
      await nextTick();
      if (completed) then();
    })
    .finally(() => (afterDictation = false));
  return true;
}

let messageBeforeDictation = "";
function startDictation(): void {
  messageBeforeDictation = message.value;
  void dictation.start();
}

function toggleDictation(): void {
  if (isDictating.value) void dictation.finish();
  else if (canDictate.value) startDictation();
}

const holdToTalk = useHoldToTalk({
  isActive: isDictating,
  canStart: computed(
    () => primaryAction.value === "dictate" && canDictate.value,
  ),
  start: startDictation,
  stop: () => void dictation.finish(),
  discard() {
    dictation.cancel();
    message.value = messageBeforeDictation;
  },
});
const voicePillSlide = holdToTalk.slide;

useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (
    event.key.toLowerCase() !== "d" ||
    !dictation.available.value ||
    !props.isActive ||
    !(isMacPlatform ? event.metaKey && !event.ctrlKey : event.ctrlKey) ||
    event.shiftKey ||
    event.altKey ||
    event.defaultPrevented ||
    isOtherTextField(event.target)
  )
    return;
  if (!(document.getElementById(messageId) instanceof HTMLTextAreaElement))
    return;
  event.preventDefault();
  if (!event.repeat) toggleDictation();
});
// Ahead of what else Escape does in a window, such as stopping the agent or
// hiding the floating composer; open menus and dialogs keep it.
useEventListener(
  window,
  "keydown",
  (event: KeyboardEvent) => {
    if (
      event.key !== "Escape" ||
      !isDictating.value ||
      event.isComposing ||
      event.defaultPrevented ||
      (event.target instanceof Element &&
        event.target.closest(
          '[role="menu"], [role="dialog"], [role="alertdialog"], [role="listbox"]',
        ))
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    void dictation.finish();
  },
  { capture: true },
);
// Never listening out of sight, nor into another conversation.
watch(
  () => props.isActive,
  (active) => {
    if (!active) dictation.cancel();
  },
);
watch(() => props.sessionId, dictation.cancel);
// An approval or a question takes the text box's place.
watch(hasPendingInterruption, (pending) => {
  if (pending) void dictation.finish();
});

/*
 * Reply suggestion: once the agent finishes answering, the prompt rewrite
 * model guesses the user's next message. It takes the placeholder's place
 * while the text box is empty and nothing is being typed, and Tab or → fills
 * it in and uses it up. Typing hides it without using it up, so emptying the
 * box shows it again until the next run.
 *
 * Only a suggestion that arrives over a visible placeholder fades: the
 * placeholder fades out, then the suggestion fades in. When it comes back
 * after typing, the placeholder was hidden by the text, so the suggestion
 * returns at once and the placeholder never shows in between.
 */
const replySuggestion = ref("");
let suggestionRun = 0;
// v-model holds back the text while an input method composes it, so the
// composition itself has to hide the suggestion.
const showsReplySuggestion = computed(
  () =>
    replySuggestion.value.length > 0 &&
    message.value === "" &&
    !isComposingText.value &&
    !isDictating.value &&
    !props.isRunning &&
    !isRewriting.value &&
    !isMentioning.value &&
    !committingProject.value,
);
const composerPlaceholder = computed(() =>
  committingProject.value
    ? ""
    : isMentioning.value
      ? t("project.composer.chooseProjectPlaceholder")
      : isDictating.value
        ? dictationStatus.value
        : props.isRunning
          ? t("project.composer.steeringPlaceholder")
          : props.assistant
            ? t("assistant.placeholder")
            : props.sessionId
              ? t("project.composer.placeholder")
              : t("project.composer.draftPlaceholder"),
);
const replySuggestionId = `${messageId}-suggestion`;
// Without a keyboard at hand, a button takes the suggestion instead of Tab.
const isTouchDevice = useMediaQuery("(hover: none) and (pointer: coarse)");
const replySuggestionFades = ref(false);
watch(replySuggestion, (suggestion, previous) => {
  if (previous) return;
  replySuggestionFades.value =
    suggestion.length > 0 && message.value === "" && !isComposingText.value;
});
watch(showsReplySuggestion, (shows) => {
  if (!shows) replySuggestionFades.value = false;
});

/*
 * The unused suggestion is kept with the session, tied to the assistant
 * message it answers, so reopening the session shows it again without
 * asking the model. Sending, a newer turn, a rewind or a compaction makes
 * the kept one stale on its own; Tab and turning suggestions off drop it.
 * Only the first kept value after the session opens is restored: once this
 * composer has asked for, used or dropped one, it decides.
 */
const keptReplySuggestion = computed(() =>
  props.sessionId && appearanceStore.replySuggestions
    ? useSessionStore().replySuggestionFor(props.sessionId)
    : undefined,
);
let replySuggestionSettled = false;
/**
 * Bumped when a kept suggestion is restored, so it shows anew rather than
 * animating from the one shown before (switching conversations in the same
 * tab clears and restores at once).
 */
const replySuggestionSet = ref(0);

function restoreReplySuggestion(): void {
  const kept = keptReplySuggestion.value;
  if (
    replySuggestionSettled ||
    props.isRunning ||
    replySuggestion.value ||
    !kept?.alternatives.length
  )
    return;
  replySuggestionSettled = true;
  replySuggestionSet.value++;
  replySuggestionFades.value = false;
  // Sessions from versions that offered several keep the one last shown.
  replySuggestion.value =
    kept.alternatives[kept.index] ?? kept.alternatives[0] ?? "";
}

function keepReplySuggestion(drop = false): void {
  const sessionId = props.sessionId;
  if (!sessionId) return;
  const suggestion =
    drop || !replySuggestion.value
      ? null
      : { alternatives: [replySuggestion.value], index: 0 };
  useSessionStore()
    .setReplySuggestion(sessionId, suggestion)
    .catch(() => {
      // Keeping it is a convenience; the suggestion still shows here.
    });
}

/** The request still streaming the suggestion, so it can be stopped. */
let streamingRequestId: string | undefined;

function stopReplySuggestionStream(): void {
  const requestId = streamingRequestId;
  streamingRequestId = undefined;
  if (requestId)
    window.pine.cancelReplySuggestion?.({ requestId }).catch(() => {
      // It ends on its own soon after.
    });
}

async function requestReplySuggestion(): Promise<void> {
  stopReplySuggestionStream();
  const run = ++suggestionRun;
  replySuggestionSettled = true;
  replySuggestion.value = "";
  const sessionId = props.sessionId;
  if (!sessionId || !appearanceStore.replySuggestions) return;
  const context = conversationContext();
  if (!context.conversation?.length || !window.pine.suggestReply) return;
  const requestId = `${Math.random().toString(36).slice(2)}-${run}`;
  const current = () => run === suggestionRun && !props.isRunning;
  streamingRequestId = requestId;
  const stopListening = onSessionEvent((event) => {
    if (
      event.type === "reply-suggestions" &&
      event.requestId === requestId &&
      current() &&
      event.suggestions[0]
    )
      replySuggestion.value = event.suggestions[0];
  });
  try {
    const { suggestions } = await window.pine.suggestReply({
      context,
      sessionId,
      requestId,
      ...(appearanceStore.replySuggestionStyle ? { matchStyle: true } : {}),
    });
    if (current() && suggestions[0]) replySuggestion.value = suggestions[0];
  } catch {
    // A suggestion is optional; one that streamed in already stays.
  } finally {
    stopListening();
    if (streamingRequestId === requestId) streamingRequestId = undefined;
    if (run === suggestionRun && replySuggestion.value && !props.isRunning)
      keepReplySuggestion();
  }
}

function clearReplySuggestion(): void {
  stopReplySuggestionStream();
  suggestionRun++;
  replySuggestion.value = "";
}

// Typing stops the stream; a suggestion already in stays for an emptied box.
watch(message, (text) => {
  if (text) prepareOctavo(selectedModel.value?.providerId);
});
watch(message, (text) => {
  if (text) stopReplySuggestionStream();
});
watch(
  () => props.isRunning,
  (running, wasRunning) => {
    if (running) clearReplySuggestion();
    else if (wasRunning) void requestReplySuggestion();
  },
);
watch(
  () => props.sessionId,
  () => {
    clearReplySuggestion();
    replySuggestionSettled = false;
    restoreReplySuggestion();
  },
);
watch(keptReplySuggestion, restoreReplySuggestion, { immediate: true });
watch(
  () => appearanceStore.replySuggestions,
  (enabled) => {
    if (enabled) return;
    clearReplySuggestion();
    replySuggestionSettled = true;
    keepReplySuggestion(true);
  },
);
onBeforeUnmount(() => {
  stopReplySuggestionStream();
});

function acceptReplySuggestion(): void {
  const suggestion = replySuggestion.value;
  clearReplySuggestion();
  keepReplySuggestion(true);
  message.value = suggestion;
  void nextTick(() => {
    const textarea = messageInput.value?.$el;
    if (!(textarea instanceof HTMLTextAreaElement)) return;
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(suggestion.length, suggestion.length);
  });
}

function cancelRewrite(): void {
  rewriteRun++;
  isRewriting.value = false;
  void nextTick(focus);
}

// The disabled input cannot hear Escape, so the window does.
useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (!isRewriting.value || event.key !== "Escape" || event.defaultPrevented)
    return;
  event.preventDefault();
  cancelRewrite();
});

function submitMessage(options?: {
  holdView?: boolean;
  background?: boolean;
}): void {
  if (isRewriting.value) return;
  if (finishDictationThen(() => submitMessage(options))) return;
  if (slashCommands.takeSubmit()) {
    focus();
    return;
  }
  const normalizedMessage = withoutUnfilledExtraLine(
    message.value,
    t("projects.index.extraLine"),
  ).trim();
  if (
    !normalizedMessage &&
    attachments.value.length === 0 &&
    quotes.value.length === 0
  )
    return;

  const serialized = serializeAttachmentMessage(
    attachments.value,
    serializeQuoteMessage(quotes.value, normalizedMessage),
  );
  if (options?.background) emit("submit", serialized, { background: true });
  else if (options?.holdView) emit("submit", serialized, { holdView: true });
  else emit("submit", serialized);
  attachments.value = [];
  quotes.value = [];
}

function removeQuote(index: number): void {
  const removed = quotes.value[index];
  const kept = quotes.value.filter((_, position) => position !== index);
  quotes.value = kept;
  // Images made for this comment alone go with it.
  const needed = new Set(kept.flatMap(quoteImagePaths));
  const unused = removed
    ? quoteImagePaths(removed).filter((path) => !needed.has(path))
    : [];
  if (unused.length)
    attachments.value = attachments.value.filter(
      ({ path }) => !unused.includes(path),
    );
}

function handlePrimaryAction(): void {
  switch (primaryAction.value) {
    case "dictate":
    case "stop-dictation":
      toggleDictation();
      return;
    case "stop":
      emit("abort");
      return;
    default:
      submitMessage();
  }
}

function handlePrimaryClick(event: MouseEvent): void {
  if (!holdToTalk.endsPress(event)) handlePrimaryAction();
}

/** Clicking the microphone leaves the caret where dictation goes. */
function keepCaretForDictation(event: MouseEvent): void {
  if (["dictate", "stop-dictation"].includes(primaryAction.value))
    event.preventDefault();
}

function mergeAttachments(selected: readonly PineAttachment[]): void {
  const byPath = new Map(
    attachments.value.map((attachment) => [attachment.path, attachment]),
  );
  for (const attachment of selected) {
    byPath.set(attachment.path, attachment);
  }
  attachments.value = [...byPath.values()];
}

async function pickAttachments(kind: "directory" | "file"): Promise<void> {
  try {
    const result = isWeb
      ? await window.pine.pickAttachments(storageProjectId.value)
      : kind === "directory"
        ? await window.pine.pickAttachmentFolders()
        : await window.pine.pickAttachments();
    mergeAttachments(result.attachments);
  } catch {
    toast.error(t("project.composer.attachmentPickerFailed"));
  }
}

function openSessionPicker(): void {
  window.setTimeout(() => {
    isSessionPickerOpen.value = true;
  });
}

function openProjectAttach(): void {
  // Let the menu finish closing before the dialog takes focus.
  window.setTimeout(() => {
    isProjectAttachOpen.value = true;
  });
}

/** Every project but this one, those attached already and No Project. */
const attachableProjects = computed(() => {
  const taken = new Set(
    attachments.value.flatMap(({ project }) =>
      project ? [project.projectId] : [],
    ),
  );
  return projectStore.projects.filter(
    ({ id }) =>
      id !== props.projectId && !isTemporaryWorkspace(id) && !taken.has(id),
  );
});

function attachProject(project: PineProject): void {
  mergeAttachments([projectAttachment(project)]);
}

async function attachSession(
  session: ProjectSessionSearchResult,
): Promise<void> {
  try {
    // The palette lists sessions of every project.
    const result = await window.pine.attachSession({
      projectId: session.projectId,
      sessionId: session.id,
    });
    mergeAttachments([result.attachment]);
  } catch {
    toast.error(t("project.composer.sessionAttachmentFailed"));
  }
}

interface PastedImage {
  bytes: Uint8Array;
  mimeType: PastedImageMimeType;
  name?: string;
}

/**
 * Paste handling: clipboard files that map to a real filesystem path (files
 * copied from the shell) reuse the existing inspect flow. Pathless images and
 * large plain-text payloads are copied into the project's Pine-managed
 * attachment storage by the main process; ordinary text keeps native paste.
 */
async function handlePaste(event: ClipboardEvent): Promise<void> {
  const files = Array.from(event.clipboardData?.files ?? []);
  if (files.length > 0 && isWeb && window.pine.uploadAttachments) {
    event.preventDefault();
    try {
      const result = await window.pine.uploadAttachments(
        files,
        storageProjectId.value,
      );
      mergeAttachments(result.attachments);
    } catch {
      toast.error(t("project.composer.attachmentPasteFailed"));
    }
    return;
  }
  if (files.length > 0) {
    const paths: string[] = [];
    const pastedImages: PastedImage[] = [];
    for (const file of files) {
      let filePath = "";
      try {
        filePath = window.pine.getPathForFile(file);
      } catch {
        filePath = "";
      }
      if (filePath) {
        paths.push(filePath);
        continue;
      }
      if (isPastedImageMimeType(file.type)) {
        pastedImages.push({
          bytes: new Uint8Array(await file.arrayBuffer()),
          mimeType: file.type,
          name: file.name || undefined,
        });
      }
    }
    // Nothing we can handle — let the browser's default paste proceed.
    if (paths.length === 0 && pastedImages.length === 0) return;
    event.preventDefault();

    try {
      const merged: PineAttachment[] = [];
      if (paths.length > 0) {
        const result = await window.pine.inspectAttachments({ paths });
        merged.push(...result.attachments);
      }
      for (const image of pastedImages) {
        const result = await window.pine.savePastedAttachment({
          ...image,
          projectId: storageProjectId.value,
        });
        merged.push(result.attachment);
      }
      mergeAttachments(merged);
    } catch {
      toast.error(t("project.composer.attachmentPasteFailed"));
    }
    return;
  }

  const pastedText = event.clipboardData?.getData?.("text/plain") ?? "";
  if (!shouldAttachPastedText(pastedText)) return;

  const textarea = event.currentTarget as HTMLTextAreaElement | null;
  const selectionStart = textarea?.selectionStart ?? message.value.length;
  const selectionEnd = textarea?.selectionEnd ?? selectionStart;
  event.preventDefault();

  try {
    const result = await window.pine.savePastedAttachment({
      mimeType: "text/plain",
      projectId: storageProjectId.value,
      name: "pasted-text.txt",
      text: pastedText,
    });
    mergeAttachments([result.attachment]);
  } catch {
    message.value = `${message.value.slice(0, selectionStart)}${pastedText}${message.value.slice(selectionEnd)}`;
    toast.error(t("project.composer.attachmentPasteFailed"));
  }
}

function removeAttachment(path: string): void {
  attachments.value = attachments.value.filter(
    (attachment) => attachment.path !== path,
  );
  if (quotes.value.some((quote) => quoteImagePaths(quote).includes(path)))
    quotes.value = quotes.value.map((quote) => withoutQuoteImage(quote, path));
}

const hasContext = computed(
  () => props.context.length > 0 || props.contextPending,
);

/** The strip's own button; the message keeps the caret. */
function removeContext(): void {
  emit("dismissContext");
  focus();
}

/** Whether the caret sits at the end of the text box with nothing selected. */
function caretAtEnd(event: KeyboardEvent): boolean {
  const textarea = event.target;
  if (!(textarea instanceof HTMLTextAreaElement)) return message.value === "";
  const end = textarea.value.length;
  return textarea.selectionStart === end && textarea.selectionEnd === end;
}

/**
 * Control+Enter on macOS, where ⌘+Enter keeps optimizing the prompt;
 * elsewhere Ctrl+Enter is that shortcut, so Alt+Enter, which the floating
 * composer has no transcript to hold for.
 */
function isBackgroundSendChord(event: KeyboardEvent): boolean {
  if (event.shiftKey || event.metaKey) return false;
  return isMacPlatform
    ? event.ctrlKey && !event.altKey
    : event.altKey && !event.ctrlKey;
}

function handleKeydown(event: KeyboardEvent): void {
  if (isMentioning.value) {
    handleChooserKeydown(event);
    return;
  }
  if (isCommandMenuOpen.value && handleCommandKeydown(event)) return;
  if (
    hasContext.value &&
    message.value === "" &&
    (event.key === "Backspace" || event.key === "\\") &&
    !event.isComposing &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey
  ) {
    event.preventDefault();
    emit("dismissContext");
    return;
  }
  // Tab or → takes the suggestion; → only from the end of the text, so it
  // never takes over moving the caret.
  if (
    (event.key === "Tab" ||
      (event.key === "ArrowRight" && caretAtEnd(event))) &&
    showsReplySuggestion.value &&
    !event.shiftKey &&
    !event.altKey &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.isComposing
  ) {
    event.preventDefault();
    acceptReplySuggestion();
    return;
  }
  if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;

  event.preventDefault();
  if (props.backgroundSend && isBackgroundSendChord(event)) {
    submitMessage({ background: true });
    return;
  }
  // Enter sends and scrolls to the new turn; Option/Alt+Enter sends without
  // moving the transcript; Cmd/Ctrl+Enter optimizes the prompt instead.
  if (event.metaKey || event.ctrlKey) {
    if (!event.altKey) void rewritePrompt();
    return;
  }
  // Holding Enter to send a message must not also send it on from the queue.
  if (
    props.hasStagedMessages &&
    !hasMessage.value &&
    !isDictating.value &&
    !isRewriting.value &&
    !event.altKey &&
    !event.repeat
  ) {
    emit("sendStaged");
    return;
  }
  submitMessage({ holdView: event.altKey });
}

function updateThinkingLevel(level: PineThinkingLevel): void {
  void modelsStore.setThinkingLevel(level, props.sessionId);
}

function thinkingLevelTextClass(
  level: PineThinkingLevel | undefined,
): string | undefined {
  if (level === "max") return "text-thinking-max!";
  if (level === "off") return "text-destructive!";
  return undefined;
}

const { groups: modelMenuGroups } = useModelMenu(() => props.sessionId);

function selectFeaturedModel(value: unknown): void {
  if (typeof value !== "string") return;
  selectModelByKey(value);
}

function selectModelByKey(key: string): void {
  const model = modelsStore.availableModels.find(
    (candidate) => pineModelKey(candidate) === key,
  );
  if (!model) return;
  void confirmModel(model).then((confirmed) => {
    if (confirmed) void modelsStore.select(model, undefined, props.sessionId);
  });
}

/** The switch the dialog asks about; its content stays while it closes. */
const askedLoss = shallowRef<CacheLoss>();
const isCacheLossOpen = ref(false);
const cacheLossConfirmation = useCacheLossConfirmationStore();
const cacheLossDontShowAgain = ref(false);
const cacheLossDontShowAgainId = useId();
let answerCacheLoss: ((confirmed: boolean) => void) | undefined;

/** Asks first when switching to `model` loses a long conversation's cache. */
function confirmModel(model: PineModelDescriptor): Promise<boolean> {
  const loss =
    pineModelKey(model) !==
    (selectedModel.value && pineModelKey(selectedModel.value))
      ? props.cacheLoss?.lossOf(model)
      : undefined;
  if (!loss) return Promise.resolve(true);
  askedLoss.value = loss;
  cacheLossDontShowAgain.value = false;
  isCacheLossOpen.value = true;
  return new Promise((resolve) => {
    answerCacheLoss = (confirmed) => {
      answerCacheLoss = undefined;
      if (confirmed) {
        if (cacheLossDontShowAgain.value) cacheLossConfirmation.turnOff();
        // Said already, so no hint about it.
        props.cacheLoss?.note(model);
      }
      resolve(confirmed);
    };
  });
}
watch(isCacheLossOpen, (open) => {
  if (!open) answerCacheLoss?.(false);
});

function openModelPicker(): void {
  window.setTimeout(() => {
    isModelPickerOpen.value = true;
  });
}

/*
 * Slash commands: a message starting with "/" lists them over the text box.
 * Those about the message are run here; the parent runs the ones it passed
 * in `commands`.
 */
const commandListId = `${messageId}-commands`;
const commandMenu = useTemplateRef("commandMenu");
const highlightedCommandId = ref<string>();
const BROWSE_MODELS = "browse-models";
const modelOption = (model: PineModelDescriptor) => ({
  value: pineModelKey(model),
  label: model.name,
  description: providerName(model.providerId, model.providerName),
  checked:
    selectedModel.value !== undefined &&
    pineModelKey(model) === pineModelKey(selectedModel.value),
});

function commandOptions(name: ComposerCommandName): CommandOptions {
  switch (name) {
    case "model":
      return {
        items: modelMenuGroups.value
          .flatMap((group) => group.models)
          .map(modelOption),
        searchable: modelsStore.availableModels.map(modelOption),
        last: {
          value: BROWSE_MODELS,
          label: t("models.picker.browse"),
          icon: SearchIcon,
        },
      };
    case "effort":
      return {
        items: thinkingLevels.value.map((level) => ({
          value: level,
          label: t(`models.thinkingLevels.${level}`),
          colorClass: thinkingLevelTextClass(level),
          checked: level === selection.value?.thinkingLevel,
        })),
      };
    case "mode":
      return {
        items: approvalModes.value.map((mode) => ({
          ...mode,
          colorClass: approvalModeColorClasses[mode.value],
          checked: mode.value === approvalMode.value,
        })),
      };
    case "attach":
      return {
        items: [
          {
            value: "file",
            label: t("project.composer.addFile"),
            icon: ATTACH_OPTION_ICONS.file,
          },
          ...(isWeb
            ? []
            : [
                {
                  value: "folder",
                  label: t("project.composer.addFolder"),
                  icon: ATTACH_OPTION_ICONS.folder,
                },
              ]),
          {
            value: "session",
            label: t("project.composer.addSession"),
            icon: ATTACH_OPTION_ICONS.session,
          },
          {
            value: "project",
            label: t("project.composer.addProject"),
            icon: ATTACH_OPTION_ICONS.project,
          },
        ],
      };
    default:
      return { items: [] };
  }
}

function runCommand(name: ComposerCommandName, argument: string): void {
  switch (name) {
    case "model":
      if (argument === BROWSE_MODELS) openModelPicker();
      else selectModelByKey(argument);
      return;
    case "effort": {
      const level = thinkingLevels.value.find((item) => item === argument);
      if (level) updateThinkingLevel(level);
      return;
    }
    case "mode":
      selectApprovalMode(argument);
      return;
    case "attach":
      if (argument === "session") openSessionPicker();
      else if (argument === "project") openProjectAttach();
      else void pickAttachments(argument === "folder" ? "directory" : "file");
      return;
    default:
      emit("command", name, argument);
  }
}

const slashCommands = useComposerCommands({
  message,
  enabled: () =>
    !isMentioning.value &&
    !committingProject.value &&
    !isDictating.value &&
    !isRewriting.value,
  hostCommands: () => props.commands,
  unavailable: (name) =>
    name === "effort" && thinkingLevels.value.length < 2
      ? t("project.composer.commands.noEffort")
      : undefined,
  optionsFor: commandOptions,
  run: runCommand,
});
const isCommandMenuOpen = computed(
  () =>
    slashCommands.menu.value !== undefined &&
    isInputFocused.value &&
    Boolean(props.isActive),
);
/** The popover over the text box keeps its last list while it closes. */
const showsCommandMenu = ref(false);
watch([isCommandMenuOpen, isChooserOpen], ([commands, chooser]) => {
  if (commands || chooser) showsCommandMenu.value = commands;
});
const listInputAttrs = computed(() =>
  isCommandMenuOpen.value
    ? {
        role: "combobox",
        "aria-autocomplete": "list" as const,
        "aria-expanded": true,
        "aria-controls": commandListId,
        "aria-activedescendant": highlightedCommandId.value,
      }
    : chooserInputAttrs.value,
);

function chooseCommand(value: string): void {
  slashCommands.choose(value);
  focus();
}

/** The menu's keys; false leaves the key to the text box. */
function handleCommandKeydown(event: KeyboardEvent): boolean {
  if (event.isComposing) return false;
  const isPlain =
    !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey;
  switch (event.key) {
    case "ArrowDown":
    case "ArrowUp":
      if (!isPlain) return false;
      commandMenu.value?.navigate(event);
      break;
    case "Enter": {
      // Shift+Enter still starts a new line, which makes it a message.
      if (event.shiftKey) return false;
      const value = commandMenu.value?.highlighted();
      if (value && !event.repeat) chooseCommand(value);
      break;
    }
    case "Tab": {
      if (!isPlain) return false;
      const value = commandMenu.value?.highlighted();
      if (value) slashCommands.complete(value);
      break;
    }
    case "Escape":
      slashCommands.dismiss();
      break;
    default:
      return false;
  }
  event.preventDefault();
  event.stopPropagation();
  return true;
}

function handleRootSubmit(event: Event): void {
  if (event.target !== event.currentTarget) return;
  event.preventDefault();
  submitMessage();
}
</script>

<template>
  <component
    :is="hasPendingInterruption ? 'div' : 'form'"
    data-slot="session-composer"
    :class="
      cn(
        '@container/composer relative isolate mx-auto w-full max-w-[var(--session-composer-max-width)] px-[var(--session-composer-gutter)]',
        hasPendingInterruption ? 'pb-4' : 'pb-3',
      )
    "
    @submit="handleRootSubmit"
  >
    <!-- The root is positioned and isolated so the working border's layers
         (z-index 1-2 inside the text box) stay within the composer. -->
    <label class="sr-only" :for="messageId">
      {{ t("project.composer.label") }}
    </label>

    <ProjectQuestionnaireCard
      v-if="props.pendingQuestionnaire"
      :key="props.pendingQuestionnaire.requestId"
      :questionnaire="props.pendingQuestionnaire"
      @respond="(submission) => emit('respondQuestionnaire', submission)"
    />
    <ProjectApprovalCard
      v-else-if="props.pendingApproval"
      :key="props.pendingApproval.requestId"
      :is-active="props.isActive"
      :is-responding="props.isResponding"
      :approval="props.pendingApproval"
      @respond="(...answer) => emit('respond', ...answer)"
    />
    <AutomationApprovalCard
      v-else-if="props.pendingAutomationApproval"
      :key="props.pendingAutomationApproval.requestId"
      :is-active="props.isActive"
      :approval="props.pendingAutomationApproval"
    />
    <template v-else>
      <Popover :open="isChooserOpen || isCommandMenuOpen">
        <PopoverAnchor as-child>
          <InputGroup
            class="session-composer-control flex-col items-stretch min-h-[var(--session-composer-control-height)] rounded-[var(--session-composer-control-radius)] has-[textarea]:rounded-[var(--session-composer-control-radius)]"
          >
            <ProjectComposerWorkingBorder
              :active="workingBorderActive"
              :variant="isRewriting ? 'spectrum' : 'accent'"
            />
            <!-- It opens and closes its row on the app's curve; leaving, it
                 keeps what it showed. -->
            <Transition :css="contextAnimates" name="session-composer-context">
              <div
                v-if="hasContext"
                data-slot="session-composer-context"
                class="session-composer-context grid w-full"
              >
                <div class="min-h-0 overflow-hidden">
                  <ProjectComposerContext
                    class="mx-[var(--session-composer-control-inset)] mt-[var(--session-composer-control-inset)]"
                    :context="context"
                    :pending="contextPending && context.length === 0"
                    @remove="removeContext"
                  />
                </div>
              </div>
            </Transition>
            <!-- Rows that come, go or wrap ease the input along with them,
                 as the smart context does. -->
            <ProjectComposerEasedHeight :animates="rowsAnimate">
              <ProjectComposerAuthoring
                v-if="authoring.length > 0"
                class="mx-[var(--session-composer-control-inset)] mt-[var(--session-composer-control-inset)]"
                :targets="authoring"
                @remove="emit('removeAuthoring', $event)"
              />
              <ComposerFolderGrants
                v-if="folderGrants.length > 0"
                class="mx-[var(--session-composer-control-inset)] mt-[var(--session-composer-control-inset)]"
                :folders="folderGrants"
                @revoke="emit('revokeFolder', $event)"
              />
              <ProjectAttachmentList
                v-if="attachments.length > 0"
                class="session-composer-attachments shrink-0 w-full px-[var(--session-composer-control-inset)] pt-[var(--session-composer-control-inset)] pb-0"
                :attachments="attachments"
                removable
                surface="composer"
                @remove="removeAttachment"
              />
              <ProjectQuoteList
                v-if="quotes.length > 0"
                class="session-composer-quotes shrink-0 w-full px-[var(--session-composer-control-inset)] pt-[var(--session-composer-control-inset)] pb-0"
                :quotes="quotes"
                removable
                surface="composer"
                @remove="removeQuote"
              />
            </ProjectComposerEasedHeight>

            <div class="session-composer-row flex w-full items-center">
              <!-- Addons default to an I-beam for click-to-focus, but theirs
                   focuses only an <input>, never this textarea, and a
                   disabled button lets the pointer through to it. -->
              <InputGroupAddon
                class="cursor-default self-end py-1.5 pl-2.5"
                align="inline-start"
              >
                <span
                  v-if="isMentioning || committingProject"
                  data-slot="project-chooser-chip"
                  class="-ml-1 flex h-[var(--session-composer-action-size)] min-w-[var(--session-composer-action-size)] max-w-48 items-center justify-center gap-2 rounded-full bg-secondary text-secondary-foreground [&>svg]:size-4 [&>svg]:shrink-0"
                  :class="committingProject ? 'px-3' : 'px-0'"
                  :style="
                    isMovingProject
                      ? { viewTransitionName: PROJECT_MOVE_TRANSITION_NAME }
                      : undefined
                  "
                  aria-hidden="true"
                >
                  <component
                    :is="
                      committingProject
                        ? projectIconComponent(committingProject)
                        : AtSignIcon
                    "
                  />
                  <span v-if="committingProject" class="truncate text-sm">
                    {{ displayName(committingProject) }}
                  </span>
                </span>
                <DropdownMenu v-else>
                  <DropdownMenuTrigger as-child>
                    <InputGroupButton
                      data-slot="attachment-menu-trigger"
                      class="size-[var(--session-composer-action-size)] shrink-0 rounded-full"
                      size="icon-sm"
                      type="button"
                      variant="secondary"
                      :disabled="isRewriting"
                      :aria-label="t('project.composer.addAttachment')"
                    >
                      <PlusIcon />
                    </InputGroupButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" side="top">
                    <DropdownMenuGroup>
                      <DropdownMenuItem @select="pickAttachments('file')">
                        <FileIcon />
                        {{ t("project.composer.addFile") }}
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        v-if="!isWeb"
                        @select="pickAttachments('directory')"
                      >
                        <FolderIcon />
                        {{ t("project.composer.addFolder") }}
                      </DropdownMenuItem>
                      <DropdownMenuItem @select="openSessionPicker">
                        <HistoryIcon />
                        {{ t("project.composer.addSession") }}
                      </DropdownMenuItem>
                      <DropdownMenuItem @select="openProjectAttach">
                        <FolderPlusIcon />
                        {{ t("project.composer.addProject") }}
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              </InputGroupAddon>

              <div
                class="session-composer-input-wrap relative flex min-w-0 flex-1"
              >
                <InputGroupTextarea
                  :id="messageId"
                  ref="messageInput"
                  v-model="message"
                  v-bind="listInputAttrs"
                  :disabled="isRewriting"
                  :aria-busy="isRewriting || undefined"
                  :class="{
                    'session-composer-input--dictating':
                      dictationDraft !== null,
                    'session-composer-input--suggesting': showsReplySuggestion,
                    'session-composer-input--suggestion-fades':
                      showsReplySuggestion && replySuggestionFades,
                  }"
                  :aria-describedby="
                    showsReplySuggestion ? replySuggestionId : undefined
                  "
                  class="session-composer-input w-full min-w-0 scroll-fade-y max-h-48 min-h-[var(--session-composer-control-height)] overflow-y-auto contain-scroll pt-3.5 pb-3.5 text-sm leading-5"
                  :placeholder="composerPlaceholder"
                  @focus="isInputFocused = true"
                  @blur="isInputFocused = false"
                  @keydown="handleKeydown"
                  @paste="handlePaste"
                  @compositionstart="isComposingText = true"
                  @compositionend="isComposingText = false"
                />
                <ComposerDictationText
                  v-if="dictationDraft"
                  class="session-composer-input min-h-[var(--session-composer-control-height)] pt-3.5 pb-3.5"
                  :text="message"
                  :draft="dictationDraft"
                  :textarea="messageTextarea"
                />
                <!-- Arriving over the placeholder, it fades in once the
                     placeholder has faded out; coming back after typing, it
                     shows at once. Same place, same colour. -->
                <Transition
                  name="session-composer-suggestion"
                  :css="replySuggestionFades"
                >
                  <div
                    v-if="showsReplySuggestion"
                    :key="replySuggestionSet"
                    data-slot="reply-suggestion"
                    class="session-composer-suggestion pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 text-sm leading-5 text-muted-foreground"
                    :class="
                      isTouchDevice
                        ? 'session-composer-suggestion--touch h-[var(--session-composer-control-height)]'
                        : 'pt-3.5'
                    "
                  >
                    <span class="min-w-0 truncate" aria-hidden="true">{{
                      replySuggestion
                    }}</span>
                    <!-- As tall as the row allows inside the composer's
                         round corner; a tap anywhere in the row's end hits.
                         White on the light surface, like the key cap. -->
                    <Button
                      v-if="isTouchDevice"
                      data-slot="reply-suggestion-accept"
                      class="pointer-events-auto relative ms-auto h-[var(--session-composer-action-size)] w-12 shrink-0 rounded-full bg-background ring-1 ring-foreground/10 after:absolute after:-inset-[var(--session-composer-control-inset)] dark:bg-secondary dark:ring-0"
                      size="icon-sm"
                      type="button"
                      variant="secondary"
                      :aria-label="t('project.composer.useReplySuggestion')"
                      @click="acceptReplySuggestion"
                    >
                      <ArrowRightIcon />
                    </Button>
                    <ComposerKeycap v-else data-slot="reply-suggestion-key">
                      <kbd class="font-sans">Tab</kbd>
                      <ArrowRightIcon class="size-3" />
                    </ComposerKeycap>
                    <span :id="replySuggestionId" class="sr-only">
                      {{ replySuggestion }}
                      <template v-if="!isTouchDevice">
                        — {{ t("project.composer.acceptReplySuggestion") }}
                      </template>
                    </span>
                  </div>
                </Transition>
              </div>

              <InputGroupAddon
                class="max-w-[50%] cursor-default self-end py-1.5 pr-2.5"
                align="inline-end"
              >
                <!-- The voice pill opens over these: they fade out and
                     leave it at least the room it needs. -->
                <div
                  data-slot="composer-action-neighbours"
                  class="composer-action-neighbours flex min-w-0 items-center justify-end"
                  :class="!props.sessionId && !showsProjectPicker && '-me-2'"
                  :data-hidden="isVoicePillOpen || undefined"
                  :inert="isVoicePillOpen"
                >
                  <!-- In a session, Optimize prompt sits beside Send (or Stop
                     and Steer while the agent works, for steering drafts); a
                     draft has it below, next to the approval mode. -->
                  <ProjectComposerOptimizeButton
                    v-if="props.sessionId"
                    placement="inline"
                    :can-rewrite="canRewrite"
                    :is-rewriting="isRewriting"
                    :can-undo="promptBeforeRewrite !== null"
                    @optimize="rewritePrompt"
                    @undo="undoRewrite"
                  />
                  <!-- A draft still chooses its project right beside Send. -->
                  <ProjectTargetPicker
                    v-if="showsProjectPicker"
                    v-model:open="isProjectMenuOpen"
                    :project-id="props.projectId"
                    :allow-assistant="props.assistantTarget"
                    :transition-name="
                      isMovingProject ? PROJECT_MOVE_TRANSITION_NAME : undefined
                    "
                    @select="emit('selectProject', $event)"
                  >
                    <template #shortcut>
                      <Transition
                        :css="false"
                        @enter="menuShortcutTransition.onEnter"
                        @leave="menuShortcutTransition.onLeave"
                      >
                        <KbdGroup
                          v-if="modifierHeld"
                          data-slot="project-menu-shortcut"
                          class="shrink-0"
                          aria-hidden="true"
                        >
                          <Kbd>{{ modifierLabel }}</Kbd>
                          <Kbd>.</Kbd>
                        </KbdGroup>
                      </Transition>
                    </template>
                  </ProjectTargetPicker>
                </div>
                <!-- Holding Cmd slides Dictate's shortcut in beside it. -->
                <Transition
                  :css="false"
                  @enter="menuShortcutTransition.onEnter"
                  @leave="menuShortcutTransition.onLeave"
                >
                  <KbdGroup
                    v-if="modifierHeld && primaryAction === 'dictate'"
                    data-slot="dictation-shortcut"
                    class="shrink-0"
                    aria-hidden="true"
                  >
                    <Kbd>{{ modifierLabel }}</Kbd>
                    <Kbd>D</Kbd>
                  </KbdGroup>
                </Transition>
                <Tooltip>
                  <TooltipTrigger as-child>
                    <InputGroupButton
                      data-slot="composer-primary-action"
                      class="size-[var(--session-composer-action-size)] shrink-0 rounded-full"
                      :class="
                        showsVoicePill && [
                          'relative isolate z-[1] bg-transparent hover:bg-transparent',
                          // Writing the last words disables it as the pill closes.
                          isDictating && 'disabled:opacity-100',
                        ]
                      "
                      size="icon-sm"
                      variant="default"
                      :data-action="primaryAction"
                      :disabled="primaryActionDisabled"
                      :aria-label="primaryActionLabel"
                      :aria-busy="dictationIsWaiting || undefined"
                      v-on="holdToTalk.listeners"
                      @mousedown="keepCaretForDictation"
                      @click="handlePrimaryClick"
                    >
                      <ComposerVoicePill
                        v-if="showsVoicePill"
                        :open="isVoicePillOpen"
                        :waiting="dictationIsWaiting"
                        :level="dictationLevel"
                        :slide="voicePillSlide"
                        :cancel-distance="holdToTalk.cancelDistance"
                      >
                        <SquareIcon v-if="primaryAction === 'stop'" />
                      </ComposerVoicePill>
                      <CornerDownRightIcon
                        v-else-if="primaryAction === 'steer'"
                      />
                      <SquareIcon v-else-if="primaryAction === 'stop'" />
                      <ArrowUpIcon v-else />
                    </InputGroupButton>
                  </TooltipTrigger>
                  <TooltipContent side="top">
                    <template v-if="primaryAction === 'stop-dictation'">
                      {{
                        dictationPhase === "listening"
                          ? primaryActionLabel
                          : dictationStatus
                      }}
                      <KbdGroup v-if="showShortcutHints" aria-hidden="true">
                        <Kbd>{{ modifierLabel }}</Kbd>
                        <Kbd>D</Kbd>
                      </KbdGroup>
                    </template>
                    <!-- Sending or steering also has Option/Alt+Enter, which
                         leaves the conversation where it is. The microphone
                         lists them too, in place of Send. -->
                    <span
                      v-else-if="showShortcutHints && primaryAction !== 'stop'"
                      data-slot="send-shortcut-hints"
                      class="grid grid-cols-[auto_auto] items-center gap-x-3 gap-y-1"
                    >
                      <template v-if="primaryAction === 'dictate'">
                        <span>{{ primaryActionLabel }}</span>
                        <KbdGroup class="justify-self-end" aria-hidden="true">
                          <Kbd>{{ modifierLabel }}</Kbd>
                          <Kbd>D</Kbd>
                        </KbdGroup>
                      </template>
                      <span
                        :class="primaryAction === 'dictate' && 'opacity-70'"
                        >{{
                          isSteering
                            ? t("project.composer.steer")
                            : t("project.composer.send")
                        }}</span
                      >
                      <Kbd class="justify-self-end" aria-hidden="true">↵</Kbd>
                      <template v-if="backgroundSend">
                        <span class="opacity-70">{{
                          t("project.composer.sendInBackground")
                        }}</span>
                        <KbdGroup class="justify-self-end" aria-hidden="true">
                          <Kbd>{{ backgroundSendKeyLabel }}</Kbd>
                          <Kbd>↵</Kbd>
                        </KbdGroup>
                      </template>
                      <template v-else>
                        <span class="opacity-70">{{
                          isSteering
                            ? t("project.composer.steerWithoutScrolling")
                            : t("project.composer.sendWithoutScrolling")
                        }}</span>
                        <KbdGroup class="justify-self-end" aria-hidden="true">
                          <Kbd>{{ altKeyLabel }}</Kbd>
                          <Kbd>↵</Kbd>
                        </KbdGroup>
                      </template>
                    </span>
                    <template v-else>
                      {{ primaryActionLabel }}
                      <Kbd
                        v-if="showShortcutHints && primaryAction === 'stop'"
                        aria-hidden="true"
                        >esc</Kbd
                      >
                    </template>
                  </TooltipContent>
                </Tooltip>
              </InputGroupAddon>
            </div>
          </InputGroup>
        </PopoverAnchor>
        <PopoverContent
          side="top"
          align="start"
          :side-offset="8"
          :class="
            showsCommandMenu
              ? 'w-(--reka-popover-trigger-width) gap-0 p-0'
              : 'w-72 p-1.5'
          "
          @open-auto-focus.prevent
          @close-auto-focus.prevent
        >
          <ProjectCommandMenu
            v-if="showsCommandMenu"
            ref="commandMenu"
            :list-id="commandListId"
            :groups="slashCommands.shownMenu.value.groups"
            :start="slashCommands.shownMenu.value.start"
            :completes="slashCommands.shownMenu.value.completes"
            :empty-text="t('project.composer.commands.noOptions')"
            @highlight="highlightedCommandId = $event"
            @select="chooseCommand"
          />
          <ProjectNameChooserList
            v-else
            :list-id="chooserListId"
            :matches="projectMatches"
            :highlighted="highlightedIndex"
            @highlight="highlightedIndex = $event"
            @select="chooseProject"
          />
        </PopoverContent>
      </Popover>
    </template>

    <SessionSearchOverlay
      v-model:open="isSessionPickerOpen"
      purpose="attach"
      @select="attachSession"
    />
    <ProjectAttachDialog
      v-model:open="isProjectAttachOpen"
      :projects="attachableProjects"
      @select="attachProject"
    />

    <!-- While a user decision is pending the card owns the composer area:
         the mode selector, context ring, and model picker are all moot
         until the decision is made. -->
    <div
      v-if="!hasPendingInterruption"
      data-slot="session-composer-footer"
      :class="edgeInset && 'session-composer-footer--edge-inset'"
      class="session-composer-footer @container/composer-footer flex min-w-0 items-center justify-between gap-3 pt-2"
    >
      <!-- The left group keeps its size; the Model control gives way first,
           and the container queries below compact both as the footer
           narrows. -->
      <div class="flex shrink-0 items-center gap-1">
        <DropdownMenu v-model:open="isApprovalMenuOpen">
          <DropdownMenuTrigger as-child>
            <Button
              ref="approvalTrigger"
              data-slot="approval-mode-trigger"
              class="min-w-0"
              :aria-label="
                environment
                  ? `${environmentMenu.shortNameOf(environment)}, ${selectedApprovalMode.label}`
                  : selectedApprovalMode.label
              "
              type="button"
              variant="ghost"
              size="sm"
              @wheel="emit('scrollWheel', $event, 'approval')"
            >
              <!-- One icon: where the conversation works, in the color of the
                   approval mode, which is all that is left when narrow. -->
              <component
                :is="
                  environment
                    ? environmentIcon(environment)
                    : selectedApprovalMode.icon
                "
                :class="approvalModeColorClasses[selectedApprovalMode.value]"
                :data-slot="environment ? 'environment-icon' : undefined"
                data-icon="inline-start"
              />
              <span
                :class="
                  cn(
                    'session-composer-approval-label flex min-w-0',
                    approvalModeColorClasses[selectedApprovalMode.value],
                  )
                "
              >
                <span
                  v-if="environment"
                  class="session-composer-environment-label flex min-w-0"
                >
                  <span class="max-w-32 truncate">{{
                    environmentMenu.shortNameOf(environment)
                  }}</span>
                  <span class="whitespace-pre"> · </span>
                </span>
                <span class="truncate">{{ selectedApprovalMode.label }}</span>
              </span>
              <Transition
                :css="false"
                @enter="menuShortcutTransition.onEnter"
                @leave="menuShortcutTransition.onLeave"
              >
                <KbdGroup
                  v-if="modifierHeld"
                  data-slot="approval-menu-shortcut"
                  class="shrink-0"
                  aria-hidden="true"
                >
                  <Kbd>{{ modifierLabel }}</Kbd>
                  <Kbd>R</Kbd>
                </KbdGroup>
              </Transition>
              <ChevronDownIcon data-icon="inline-end" />
            </Button>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            side="top"
            align="start"
            class="w-72"
            @close-auto-focus="onApprovalMenuClosed"
          >
            <!-- Guide first: the menu opens upwards, so it stays out of the
                 way between the button and the modes. -->
            <template v-if="appearanceStore.helpGuides">
              <DropdownMenuItem
                data-testid="approval-modes-guide"
                @select="helpStore.openTopic('approval-modes')"
              >
                <CircleHelpIcon />
                {{ t("help.approvalModesGuide") }}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </template>
            <template v-if="environment && isFrame">
              <DropdownMenuItem
                data-slot="window-environments"
                @select="chooseWindowEnvironments"
              >
                <component :is="environmentIcon(environment)" />
                <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span>{{ t("environments.title") }}</span>
                  <span
                    class="truncate text-xs font-normal text-muted-foreground"
                  >
                    {{ environmentMenu.nameOf(environment) }}
                  </span>
                </span>
                <ChevronRightIcon aria-hidden="true" />
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>
                {{ t("environments.approvalMode") }}
              </DropdownMenuLabel>
            </template>
            <ComposerEnvironmentItems
              v-else-if="environment"
              has-approval-modes
              :environments="environmentMenu"
              :is-draft="!props.sessionId"
            />
            <DropdownMenuRadioGroup
              :model-value="approvalMode"
              @update:model-value="selectApprovalMode"
            >
              <DropdownMenuRadioItem
                v-for="option in approvalModes"
                :key="option.value"
                :value="option.value"
              >
                <component
                  :is="option.icon"
                  :class="approvalModeColorClasses[option.value]"
                />
                <span class="flex min-w-0 flex-col gap-0.5">
                  <span :class="approvalModeColorClasses[option.value]">
                    {{ option.label }}
                  </span>
                  <span
                    class="whitespace-normal text-xs font-normal text-muted-foreground"
                  >
                    {{ option.description }}
                  </span>
                </span>
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>

        <!-- A new session has used no context yet, so it shows the
             Optimize prompt shortcut instead; it works in a session too. -->
        <ProjectComposerOptimizeButton
          v-if="!props.sessionId && !props.isRunning"
          :can-rewrite="canRewrite"
          :is-rewriting="isRewriting"
          :can-undo="promptBeforeRewrite !== null"
          @optimize="rewritePrompt"
          @undo="undoRewrite"
        />
        <ContextUsageIndicator v-else class="shrink-0" />
      </div>

      <DropdownMenu v-model:open="isModelMenuOpen">
        <DropdownMenuTrigger as-child>
          <Button
            data-slot="model-selector-trigger"
            class="min-w-0 shrink"
            :aria-label="modelTriggerLabel"
            type="button"
            variant="ghost"
            size="sm"
            @wheel="emit('scrollWheel', $event, 'model')"
          >
            <ProviderIcon
              v-if="selectedModel"
              mono
              data-icon="inline-start"
              :provider-id="selectedModel.providerId"
              :provider-name="selectedModel.providerName"
            />
            <LockIcon v-else-if="lockedModel" data-icon="inline-start" />
            <span
              data-slot="model-selector-name"
              class="session-composer-model-name min-w-0 truncate"
            >
              {{
                selectedModel?.name ??
                lockedModel?.name ??
                t("project.composer.selectModel")
              }}
            </span>
            <span
              v-if="selectedModel && selection"
              data-slot="model-selector-thinking-level"
              :class="
                cn(
                  'session-composer-thinking-level shrink-0 text-muted-foreground',
                  thinkingLevelTextClass(selection.thinkingLevel),
                )
              "
            >
              · {{ t(`models.thinkingLevels.${selection.thinkingLevel}`) }}
            </span>
            <Transition
              :css="false"
              @enter="menuShortcutTransition.onEnter"
              @leave="menuShortcutTransition.onLeave"
            >
              <KbdGroup
                v-if="modifierHeld"
                data-slot="model-menu-shortcut"
                class="shrink-0"
                aria-hidden="true"
              >
                <Kbd>{{ modifierLabel }}</Kbd>
                <Kbd>I</Kbd>
              </KbdGroup>
            </Transition>
            <ChevronDownIcon data-icon="inline-end" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent side="top" align="end" class="w-72">
          <!-- Guides first: the menu opens upwards, so they stay out of the
               way between the button and the models. -->
          <template v-if="appearanceStore.helpGuides">
            <DropdownMenuGroup>
              <DropdownMenuItem
                data-testid="models-guide"
                @select="helpStore.openTopic('models')"
              >
                <CircleHelpIcon />
                {{ t("help.modelsGuide") }}
              </DropdownMenuItem>
              <DropdownMenuItem
                v-if="selectedModel && thinkingLevels.length > 1"
                data-testid="reasoning-effort-guide"
                @select="helpStore.openTopic('reasoning-effort')"
              >
                <CircleHelpIcon />
                {{ t("help.reasoningEffortGuide") }}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </template>
          <template v-if="lockedModel">
            <DropdownMenuGroup>
              <DropdownMenuItem
                data-testid="locked-model"
                @select="octavoOffer.shown = lockedModel.minPlan"
              >
                <LockIcon />
                <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span class="truncate">{{ lockedModel.name }}</span>
                  <span
                    v-for="notice in modelNotices(lockedModel)"
                    :key="notice"
                    class="text-xs text-muted-foreground"
                  >
                    {{ notice }}
                  </span>
                </span>
                <Badge variant="secondary">
                  {{ planModels.planName(lockedModel.minPlan) }}
                </Badge>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </template>
          <template v-if="modelMenuGroups.length > 0">
            <DropdownMenuRadioGroup
              :model-value="selectedModel ? pineModelKey(selectedModel) : ''"
              @update:model-value="selectFeaturedModel"
            >
              <template v-for="group in modelMenuGroups" :key="group.id">
                <DropdownMenuLabel v-if="group.heading">
                  {{ group.heading }}
                </DropdownMenuLabel>
                <div
                  :data-featured="group.isOctavo || undefined"
                  :class="
                    group.isOctavo &&
                    'my-1 rounded-[calc(var(--radius-2xl)+0.25rem)] border border-primary/50 p-1'
                  "
                >
                  <DropdownMenuRadioItem
                    v-for="model in group.models"
                    :key="pineModelKey(model)"
                    data-slot="model-option"
                    :value="pineModelKey(model)"
                  >
                    <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span class="flex min-w-0 items-center gap-1.5">
                        <span class="truncate">{{ model.name }}</span>
                        <ModelTierBadge
                          :tier="model.tier"
                          :is-test="model.isTest"
                        />
                      </span>
                      <span
                        class="flex min-w-0 items-center gap-1 text-xs text-muted-foreground"
                      >
                        <ProviderIcon
                          :provider-id="model.providerId"
                          :provider-name="model.providerName"
                        />
                        <span class="truncate">{{
                          providerName(model.providerId, model.providerName)
                        }}</span>
                        <ModelCapabilities class="ml-1" :model="model" />
                      </span>
                    </span>
                  </DropdownMenuRadioItem>
                </div>
              </template>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
          </template>

          <DropdownMenuGroup>
            <DropdownMenuItem @select="openModelPicker">
              <SearchIcon />
              {{ t("models.picker.browse") }}
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <template v-if="selectedModel && thinkingLevels.length > 1">
            <DropdownMenuSeparator />
            <ThinkingLevelSlider
              data-slot="reasoning-effort-control"
              :levels="thinkingLevels"
              :value="selection?.thinkingLevel"
              @change="updateThinkingLevel"
            />
          </template>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>

    <MoveEndsTasksDialog
      v-model:open="asksAboutTasks"
      @confirm="environmentMenu.confirmMove"
    />
    <AlertDialog v-model:open="isYoloConfirmationOpen">
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{ t("project.composer.approval.yoloConfirmTitle") }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ t("project.composer.approval.yoloConfirmDescription") }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter class="sm:flex-wrap sm:items-center">
          <div class="flex items-center gap-2 max-sm:py-2 sm:me-auto">
            <Checkbox
              :id="yoloDontShowAgainId"
              v-model="yoloDontShowAgain"
              data-slot="yolo-dont-show-again"
            />
            <Label
              :for="yoloDontShowAgainId"
              class="font-normal text-muted-foreground"
            >
              {{ t("project.composer.approval.yoloDontShowAgain") }}
            </Label>
          </div>
          <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
          <AlertDialogAction
            data-slot="yolo-confirm-action"
            variant="destructive"
            @click="confirmYoloMode"
          >
            {{ t("project.composer.approval.yoloConfirmAction") }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <ModelPickerDialog
      v-model:open="isModelPickerOpen"
      :session-id="props.sessionId"
      :confirm="confirmModel"
    />
    <AlertDialog v-model:open="isCacheLossOpen">
      <AlertDialogContent v-if="askedLoss" data-slot="cache-loss-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {{
              t("project.cacheLoss.confirmTitle", { model: askedLoss.model })
            }}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {{ t(`project.cacheLoss.${askedLoss.kind}`) }}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter class="sm:flex-wrap sm:items-center">
          <div class="flex items-center gap-2 max-sm:py-2 sm:me-auto">
            <Checkbox
              :id="cacheLossDontShowAgainId"
              v-model="cacheLossDontShowAgain"
              data-slot="cache-loss-dont-show-again"
            />
            <Label
              :for="cacheLossDontShowAgainId"
              class="font-normal text-muted-foreground"
            >
              {{ t("project.composer.approval.yoloDontShowAgain") }}
            </Label>
          </div>
          <AlertDialogCancel>{{ t("common.cancel") }}</AlertDialogCancel>
          <AlertDialogAction
            data-slot="cache-loss-confirm"
            @click="answerCacheLoss?.(true)"
          >
            {{ t("project.cacheLoss.confirmAction") }}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </component>
</template>

<style scoped>
.session-composer-control {
  /* Override the InputGroup base `h-9` fixed height. The base auto-sizes via
     `has-[>textarea]:h-auto`, but the composer's textarea is wrapped in a
     sibling div, so that direct-child selector never fires and the fixed
     height would flex-shrink the attachment row to nothing. */
  height: auto;
  --session-composer-control-height: 3rem;
  --session-composer-control-radius: calc(
    var(--session-composer-control-height) / 2
  );
  --session-composer-control-inset: 0.375rem;
  /* How far the open voice pill reaches left of the action button. */
  --voice-pill-extra: 7rem;
  --session-composer-attachment-radius: calc(
    var(--session-composer-control-radius) -
      var(--session-composer-control-inset)
  );
  --session-composer-action-size: calc(
    var(--session-composer-control-height) - 2 *
      var(--session-composer-control-inset)
  );
}

.composer-action-neighbours {
  min-inline-size: 0;
  /* The room is given back once the pill has closed. Easing it would lay
     out the text box again on every frame. */
  transition:
    min-inline-size 0s 500ms,
    opacity 200ms ease,
    filter 200ms ease;
}

/* The gap before the button is part of the pill's room. */
.composer-action-neighbours[data-hidden] {
  min-inline-size: calc(var(--voice-pill-extra) - 0.5rem);
  transition-delay: 0s;
  opacity: 0;
  filter: blur(2px);
}

@media (prefers-reduced-motion: reduce) {
  .composer-action-neighbours {
    transition: opacity 200ms ease;
  }
}

.session-composer-context {
  grid-template-rows: 1fr;
}

.session-composer-context-enter-active,
.session-composer-context-leave-active {
  transition-property: grid-template-rows, opacity;
  transition-duration: 500ms;
  transition-timing-function: var(--ease-out-expo);
}

.session-composer-context-enter-from,
.session-composer-context-leave-to {
  grid-template-rows: 0fr;
  opacity: 0;
}

.session-composer-footer {
  transition-property: padding;
  transition-duration: 500ms;
  transition-timing-function: var(--ease-out-expo);
}

/* Clear of the floating composer's rounder card corners: as wide as the
   transcript's column in a window. It sets in at once, as the composer
   shows again, and only eases out. */
.session-composer-footer--edge-inset {
  padding-inline: max(0px, calc((100% - var(--session-content-max-width)) / 2));
  transition: none;
}

.session-composer-input {
  padding-inline-start: var(--session-composer-control-inset);
  padding-inline-end: var(--session-input-padding-inline, 1rem);
}

/* Drawn by ComposerDictationText instead, down to the line breaks; the
   caret and the selection stay the text box's. */
.session-composer-input--dictating {
  color: transparent;
  caret-color: var(--foreground);
}

.session-composer-input--suggestion-fades::placeholder {
  transition: color 300ms ease-out;
}

.session-composer-input--suggesting::placeholder {
  color: transparent;
}

.session-composer-suggestion {
  padding-inline-start: var(--session-composer-control-inset);
  padding-inline-end: var(--session-input-padding-inline, 1rem);
}

/* The placeholder fades out first, then the suggestion fades in. Leaving
   has no transition: any input replaces the suggestion at once. */
.session-composer-suggestion-enter-active {
  transition: opacity 300ms ease-out 300ms;
}

.session-composer-suggestion-enter-from {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .session-composer-input--suggestion-fades::placeholder,
  .session-composer-suggestion-enter-active {
    transition: none;
  }
}

/* At phone width the message takes the whole first row; its actions move to
   a row below, and the approval mode shows only its icon. */
@container composer (width < 28rem) {
  .session-composer-row {
    flex-wrap: wrap;
  }

  .session-composer-row > .session-composer-input-wrap {
    order: 0;
    flex-basis: 100%;
  }

  .session-composer-input {
    padding-inline: var(--session-input-padding-inline, 1rem);
    padding-bottom: 0.25rem;
  }

  .session-composer-suggestion {
    padding-inline: var(--session-input-padding-inline, 1rem);
  }

  /* The button sits in the composer's corner, as Send does below it. */
  .session-composer-suggestion--touch {
    padding-inline-end: var(--session-composer-control-inset);
  }

  .session-composer-row > [data-align="inline-start"] {
    order: 1;
  }

  .session-composer-row > [data-align="inline-end"] {
    order: 2;
    max-width: none;
    margin-inline-start: auto;
  }

  .session-composer-approval-label,
  .session-composer-row :deep(.composer-optimize-label),
  .session-composer-row :deep(.composer-optimize-rest-kbd) {
    display: none;
  }

  /* With only its icon, Optimize prompt is an even icon button. */
  .session-composer-row :deep(.composer-optimize-inline),
  .session-composer-row :deep(.composer-optimize-sizer) {
    padding-inline-end: 0.625rem;
  }
}

/* A narrow footer (a phone, a split or narrow window) compacts its controls
   step by step: the session cost goes first, then the reasoning effort, then
   the context percentage, and at the narrowest the Model control keeps only
   its provider icon. In between, the model name truncates. Everything hidden
   stays in the controls' accessible names and their menus. */
@container composer-footer (width < 34rem) {
  .session-composer-environment-label {
    display: none;
  }
}

@container composer-footer (width < 26rem) {
  .session-composer-footer :deep([data-slot="context-usage-cost"]),
  .session-composer-footer :deep([data-slot="context-usage-cache"]) {
    display: none;
  }
}

@container composer-footer (width < 24rem) {
  .session-composer-thinking-level {
    display: none;
  }
}

@container composer-footer (width < 19rem) {
  .session-composer-footer :deep([data-slot="context-usage-percent"]) {
    display: none;
  }

  /* With only its ring, the button is round. */
  .session-composer-footer :deep([data-slot="context-usage-trigger"]) {
    padding-inline-end: 5px;
  }
}

@container composer-footer (width < 15rem) {
  [data-icon="inline-start"] + .session-composer-model-name {
    display: none;
  }
}
</style>
