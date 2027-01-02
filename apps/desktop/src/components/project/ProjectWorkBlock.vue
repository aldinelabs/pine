<script setup lang="ts">
import { createReusableTemplate } from "@vueuse/core";
import { useFollowingPanel } from "@/composables/useFollowingPanel";
import { useFitsWidth } from "@/composables/useFitsWidth";
import { useLineSwap } from "@/composables/useLineSwap";
import { useMountedWhileOpen } from "@/composables/useMountedWhileOpen";
import { usePhoneLayout } from "@/composables/usePhoneLayout";
import {
  BrainIcon,
  CheckIcon,
  ChevronRightIcon,
  PenLineIcon,
  RotateCwIcon,
  ShieldBanIcon,
  WifiSyncIcon,
} from "@lucide/vue";
import {
  computed,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  useId,
  useTemplateRef,
  watch,
  type Component,
  type ComponentPublicInstance,
} from "vue";
import { useI18n } from "vue-i18n";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import { Badge } from "@/components/ui/badge";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Spinner } from "@/components/ui/spinner";
import { nestedScrollerTakes } from "@/components/ui/message-scroller/nestedScroll";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { scaledPx } from "@/lib/fontScale";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import { useRetryingText } from "@/composables/useRetryingText";
import { isNetworkError } from "@/lib/networkErrors";
import { onTextRevealed } from "@/composables/useTranscriptJump";
import { useThinkingDuration } from "@/composables/useThinkingDuration";
import { markdownFileLinkOpener } from "@/components/markdown/fileLink";
import type { PineToolCall } from "@/shared/sessions";
import ProjectThinkingLine from "./ProjectThinkingLine.vue";
import ProjectToolCallMarker from "./ProjectToolCallMarker.vue";
import ProjectToolIcons from "./ProjectToolIcons.vue";
import ProjectWorkText from "./ProjectWorkText.vue";
import ProjectWorkThinkingLabel from "./ProjectWorkThinkingLabel.vue";
import ProjectWorkParallelCalls from "./ProjectWorkParallelCalls.vue";
import type { ToolEntry, WorkEntry, WorkSegment } from "./standardTranscript";
import {
  countToolKinds,
  isDeniedTool,
  isRunningTool,
  TOOL_KIND_ORDER,
  toolIconForName,
  toolIcons,
} from "./toolKinds";

/**
 * The standard transcript's work block (see standardTranscript.ts): while
 * the turn works, one line naming its latest step (under a row for each other
 * tool call made along with it) and one with the latest text it wrote
 * between steps; once it is done, a summary of its steps (and
 * still that text, when a steering message or a notice cut the work off). It opens into every step in order, in a panel of its own height that scrolls;
 * on a phone, in a drawer over the conversation.
 */
const props = defineProps<{
  segment: WorkSegment;
  /**
   * The block takes in text that was already showing as a reply: its first
   * line then unfolds above that text instead of pushing it down at once.
   * `gap` is the extra room the block has above it, which the text had not.
   * Read when the block mounts.
   */
  unfold?: { gap: boolean };
  /** Tool calls held by the auto-reviewer (auto-approve mode). */
  reviewingToolCallIds?: ReadonlySet<string>;
  /** Tool calls waiting for the user's decision (Let Me Review mode). */
  awaitingApprovalToolCallIds?: ReadonlySet<string>;
  openFile?: (
    path: string,
    toolCall: PineToolCall,
  ) => boolean | Promise<boolean>;
}>();
const { locale, t } = useI18n();
const contentId = useId();
const isExpanded = ref(false);
/** A phone shows the steps in a drawer, and the block itself stays as it is. */
const usesDrawer = usePhoneLayout();
const isUnfolded = computed(() => isExpanded.value && !usesDrawer.value);
/** Matches the 500ms grid-rows collapse transition below. */
const isContentMounted = useMountedWhileOpen(isUnfolded, 500);

/** A file opens in a tab of its own, which the drawer would cover. */
async function uncovered(
  opening: boolean | Promise<boolean>,
): Promise<boolean> {
  const opened = await opening;
  if (opened && usesDrawer.value) isExpanded.value = false;
  return opened;
}
const openStepFile = computed(() => {
  const { openFile } = props;
  return (
    openFile &&
    ((path: string, toolCall: PineToolCall) =>
      uncovered(openFile(path, toolCall)))
  );
});
const openFileLink = inject(markdownFileLinkOpener, undefined);
if (openFileLink)
  provide(markdownFileLinkOpener, (path) => uncovered(openFileLink(path)));

const toolCalls = computed(() =>
  props.segment.entries.flatMap((entry) =>
    entry.kind === "tool" ? [entry.toolCall] : [],
  ),
);

/** The summary's icons. */
const summaryIcons = computed(() =>
  toolIcons(
    toolCalls.value.map((toolCall) => ({
      name: toolCall.name,
      denied: isDeniedTool(toolCall),
    })),
  ),
);

/** Its steps by kind, as a folded tool group names them. */
const summaryParts = computed(() => {
  const counts = countToolKinds(toolCalls.value);
  return TOOL_KIND_ORDER.flatMap((kind): string[] => {
    const count = counts.get(kind);
    if (!count) return [];
    return [t(`project.transcript.toolSteps.${kind}.complete`, { count })];
  });
});
const summaryLabel = computed(() => {
  const parts = summaryParts.value;
  if (parts.length > 0)
    return parts.join(locale.value.startsWith("zh") ? "，" : ", ");
  if (thoughtOnly.value) {
    const duration = formatDuration(thoughtMs.value);
    return duration
      ? t("project.transcript.thinkingComplete", { duration })
      : t("project.transcript.thinkingCompleteWithoutDuration");
  }
  return t("project.transcript.workBlock.done");
});
/** The block only thought (and wrote): its summary is how long. */
const thoughtOnly = computed(
  () =>
    toolCalls.value.length === 0 &&
    props.segment.entries.some((entry) => entry.kind === "thinking"),
);
/** Its thinking time, when any run of it was timed. */
const thoughtMs = computed(() => {
  let total: number | undefined;
  for (const entry of props.segment.entries)
    if (entry.kind === "thinking" && entry.durationMs !== undefined)
      total = (total ?? 0) + entry.durationMs;
  return total;
});
const { formatDuration } = useThinkingDuration();
const retryingText = useRetryingText();

/** The summary names no tool and no thinking: it only says it is done. */
const summaryIsDone = computed(() =>
  props.segment.entries.every((entry) => entry.kind === "text"),
);

const activity = computed(() =>
  props.segment.live ? props.segment.activity : undefined,
);
const NO_CALLS: readonly ToolEntry[] = [];
/** The calls made along with the latest; the open panel lists them itself. */
const parallelCalls = computed(() =>
  isUnfolded.value ? NO_CALLS : (props.segment.parallel ?? NO_CALLS),
);

/**
 * A summary of several kinds of steps that does not fit on one line only
 * says how many steps there were. An unseen copy of the full line, at its
 * natural width, tells whether it fits.
 */
const canCompact = computed(
  () => !activity.value && summaryParts.value.length > 1,
);
const summaryRoom = useTemplateRef<HTMLElement>("summaryRoom");
const fullSummary = useTemplateRef<HTMLElement>("fullSummary");
const summaryFits = useFitsWidth(
  summaryRoom,
  fullSummary,
  () => `${summaryIcons.value.length}:${summaryLabel.value}`,
);
const shownSummary = computed(() =>
  canCompact.value && !summaryFits.value
    ? t("project.transcript.workBlock.steps", { count: toolCalls.value.length })
    : summaryLabel.value,
);
/** The latest step is a tool call that failed (not denied or stopped). */
const activityFailed = computed(() => {
  const toolCall = activityToolCall.value;
  return (
    !!toolCall &&
    toolCall.status === "error" &&
    !toolCall.stopped &&
    !isDeniedTool(toolCall)
  );
});

const activityToolCall = computed(() =>
  activity.value?.kind === "tool" ? activity.value.toolCall : undefined,
);
const activityIcon = computed(() => {
  const current = activity.value;
  if (!current) return undefined;
  if (current.kind === "tool")
    return isDeniedTool(current.toolCall)
      ? ShieldBanIcon
      : toolIconForName(current.toolCall.name, current.toolCall.input);
  if (current.kind === "thinking") return BrainIcon;
  if (current.kind === "writing") return PenLineIcon;
  if (current.kind === "retrying")
    return isNetworkError(current.error.message) ? WifiSyncIcon : RotateCwIcon;
  return undefined;
});

/**
 * The latest finished paragraph of the thinking being written, on one line
 * after the first line's timer: it keeps one paragraph behind and never
 * shows one still being written.
 */
const thinkingText = computed(() => {
  const current = props.segment.live ? props.segment.activity : undefined;
  if (current?.kind !== "thinking" || !current.active || !current.text)
    return undefined;
  const paragraphs = current.text.split(/\n\s*\n/);
  // The last part is the paragraph still being written.
  for (let index = paragraphs.length - 2; index >= 0; index -= 1)
    if (paragraphs[index].trim())
      return paragraphs[index]
        .replace(/[*_`#>~]+/g, "")
        .replace(/\s+/g, " ")
        .trim();
  return undefined;
});

/**
 * The second line: the text being written, or else the latest note. A block
 * a steering message or a notice cut off keeps its note; any other ended
 * block has none.
 */
const line = computed(() => {
  const text = props.segment.draft ?? props.segment.note;
  if (!text) return undefined;
  return {
    key: text.key,
    text: text.text,
    messageId: text.messageId,
    streaming: !!props.segment.draft,
  };
});
/**
 * Text that stops streaming in front of the reader keeps its streaming
 * render until its last fade has played, as the verbose transcript's text
 * does: switching at once re-lays it out while the transcript follows the
 * bottom. Text that was a note from the start renders as final at once.
 */
const SETTLE_AFTER_END_MS = 1_000;
const settlingKey = ref<string>();
let settleTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => [line.value?.key, line.value?.streaming] as const,
  ([key, streaming], [previousKey, wasStreaming]) => {
    if (!key || streaming || !wasStreaming || key !== previousKey) return;
    clearTimeout(settleTimer);
    settlingKey.value = key;
    settleTimer = setTimeout(() => {
      settlingKey.value = undefined;
    }, SETTLE_AFTER_END_MS);
  },
);
onBeforeUnmount(() => clearTimeout(settleTimer));

/** Whether the second line renders as still being written. */
const lineStreaming = computed(
  () =>
    !!line.value &&
    (line.value.streaming || settlingKey.value === line.value.key),
);

/**
 * How the second line goes. While the block works, it fades out for the
 * next text, which closes the height it left (see `keepRoom`). When the final answer ends the block, it goes at once: the
 * answer takes its place. When a progress report ends it, the report is
 * already right below, so the line fades out as its height closes and the
 * report moves up into its place.
 *
 * Going at once still means after the update under way, and before it is
 * painted: `out-in` renders the next text as soon as this one is gone, and
 * Vue cannot render it inside the update that takes this one away. That threw,
 * and left the rest of the window half updated.
 */
function leaveLine(element: Element, done: () => void): void {
  const node = element as HTMLElement;
  roomLeft = props.segment.live ? node.offsetHeight : 0;
  if (prefersReducedMotion() || typeof node.animate !== "function") {
    roomLeft = 0;
    queueMicrotask(done);
    return;
  }
  if (props.segment.live && line.value) {
    node
      .animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: DURATION_MS,
        easing: EASE_OUT_EXPO,
      })
      .finished.then(done, done);
    return;
  }
  if (!props.segment.live && !props.segment.closedByReport) {
    queueMicrotask(done);
    return;
  }
  const { marginTop } = getComputedStyle(node);
  const height = node.offsetHeight;
  roomGlide?.cancel();
  node.style.overflow = "hidden";
  node
    .animate(
      [
        { opacity: 1, height: `${height}px`, marginTop },
        { opacity: 0, height: "0px", marginTop: "0px" },
      ],
      { duration: DURATION_MS, easing: EASE_OUT_EXPO },
    )
    .finished.then(done, done);
}

/** The height of the text that just went, for the one that takes its place. */
let roomLeft = 0;
let roomGlide: Animation | undefined;

/**
 * A new text starts with the room the last one had and closes what it does
 * not need. Without that the transcript loses the difference in one frame,
 * and the browser jumps to the new end. The room is there before the text is
 * inserted, so nothing can lay the transcript out in between.
 */
function keepRoom(element: Element): void {
  if (roomLeft > 0) (element as HTMLElement).style.minHeight = `${roomLeft}px`;
}
function closeRoom(element: Element): void {
  const node = element as HTMLElement;
  const from = roomLeft;
  roomLeft = 0;
  // Read inside the room: measured without it, the transcript would already
  // have jumped.
  const to = (node.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
  if (from <= to || typeof node.animate !== "function") {
    node.style.minHeight = "";
    return;
  }
  // Down to the text's own height, not to nothing: that would pass it early
  // and cut the glide short. Only the minimum moves, so text that is written
  // meanwhile still counts.
  roomGlide = node.animate(
    [{ minHeight: `${from}px` }, { minHeight: `${to}px` }],
    {
      duration: DURATION_MS,
      easing: EASE_OUT_EXPO,
    },
  );
  node.style.minHeight = "";
}

const root = useTemplateRef<HTMLElement>("root");
/** The room above a block that follows other content (see the transcript). */
const BLOCK_GAP_PX = 20;

/**
 * Unfolds the first line above text that was already showing, as one-time
 * hints unfold: its height and the gaps around it grow while it fades in, so
 * the text glides down to its place.
 */
onMounted(() => {
  const block = root.value;
  const header = block?.querySelector<HTMLElement>(
    '[data-slot="work-block-header"]',
  );
  if (!props.unfold || !block || !header) return;
  if (prefersReducedMotion() || typeof header.animate !== "function") return;
  const note = block.querySelector<HTMLElement>(
    '[data-slot="work-block-note"]',
  );
  // Every value is read before the animations start: one layout.
  const height = header.offsetHeight;
  const noteGap = note
    ? Number.parseFloat(getComputedStyle(note).marginTop)
    : 0;
  const blockGap = Number.parseFloat(getComputedStyle(block).marginTop) || 0;
  const timing = { duration: DURATION_MS, easing: EASE_OUT_EXPO };
  header.animate(
    [
      {
        height: "0px",
        minHeight: "0px",
        marginBottom: `${-(noteGap || 0)}px`,
        opacity: 0,
        overflow: "hidden",
      },
      {
        height: `${height}px`,
        minHeight: "0px",
        marginBottom: "0px",
        opacity: 1,
        overflow: "hidden",
      },
    ],
    timing,
  );
  if (props.unfold.gap)
    block.animate(
      [
        { marginTop: `${blockGap - scaledPx(BLOCK_GAP_PX)}px` },
        { marginTop: `${blockGap}px` },
      ],
      timing,
    );
});

const panel = useTemplateRef<HTMLElement>("panel");
const panelBody = useTemplateRef<HTMLElement>("panelBody");
const isLive = computed(() => props.segment.live);
/** While the block works, the open panel glides to its newest step. */
const follow = useFollowingPanel({
  panel,
  body: panelBody,
  expanded: isExpanded,
  live: isLive,
});
const scrollableAttr = follow.scrollableAttr;

/**
 * The panel's steps: the finished ones, then the thinking being written. It
 * has the key it keeps as an entry, so its row stays the same component when
 * it ends and can fold into one line.
 */
const steps = computed<(WorkEntry & { live?: boolean; startedAt?: number })[]>(
  () => {
    const current = activity.value;
    if (current?.kind !== "thinking" || !current.active)
      return [...props.segment.entries];
    return [
      ...props.segment.entries,
      {
        kind: "thinking",
        key: current.key,
        thinking: current.text ?? "",
        startedAt: current.startedAt,
        live: true,
      },
    ];
  },
);

/**
 * The reader scrolls the panel, unless the wheel is taken by the thinking
 * being written, which scrolls on its own: the panel then keeps following.
 */
function handlePanelWheel(event: WheelEvent): void {
  const element = panel.value;
  if (
    element &&
    event.deltaY !== 0 &&
    nestedScrollerTakes(
      event.target,
      element,
      event.deltaY < 0 ? "start" : "end",
    )
  )
    return;
  follow.markUserIntent();
}

/**
 * The block has only thought so far. Its panel then shows the whole text as
 * the verbose transcript does, as there are no other steps to list.
 */
const showsThinkingInFull = computed(
  () =>
    steps.value.length > 0 &&
    steps.value.every((entry) => entry.kind === "thinking") &&
    activity.value?.kind !== "preparing",
);

/**
 * What the panel's last row says is going on now. Thinking being written and
 * a running tool call are already the last step, so they need no such row,
 * unless the next call is being written; between steps the row stays as
 * "Working", so the list does not shrink and grow again.
 */
const currentStep = computed(() => {
  const current = activity.value;
  if (current?.kind === "preparing" || current?.kind === "retrying")
    return current.kind;
  if (!current || toolCalls.value.some(isRunningTool)) return undefined;
  if (current.kind === "writing") return "writing";
  return current.kind === "thinking" && current.active ? undefined : "working";
});

/**
 * Every step shows at once, however fast they come: its icon, and its label
 * with the chevron after it, crossfade with the last one's. An icon two steps
 * share stays. A new thinking paragraph crossfades alone, with the chevron
 * only if it moves.
 */
const header = useTemplateRef<ComponentPublicInstance>("header");
const headerLine = computed(
  () => (header.value?.$el as HTMLElement | undefined) ?? null,
);
const swap = useLineSwap({ line: headerLine, active: isLive });
/**
 * Changes with the step and with whatever else rewords its label, which would
 * otherwise move the chevron in one jump; a running timer and the thinking
 * paragraphs do not.
 */
const labelKey = computed(() => {
  const current = activity.value;
  if (!current) return "summary";
  let wording = "";
  if (current.kind === "tool")
    wording = isRunningTool(current.toolCall)
      ? "running"
      : isDeniedTool(current.toolCall)
        ? "denied"
        : current.toolCall.status;
  else if (current.kind === "thinking")
    wording = current.active ? "active" : "ended";
  else if (current.kind === "retrying")
    wording = String(current.error.retrying?.attempt ?? "");
  // The same words for one step after another: nothing to crossfade.
  else return current.kind;
  return `${current.kind}:${current.key}:${wording}`;
});
const iconKeys = new Map<Component | undefined, number>();
const iconKey = computed(() => {
  const icon = activityIcon.value;
  if (!iconKeys.has(icon)) iconKeys.set(icon, iconKeys.size);
  return iconKeys.get(icon);
});

function toggleExpanded(): void {
  isExpanded.value = !isExpanded.value;
  if (isExpanded.value && isLive.value) follow.openAtEnd();
}
// A search goes to text written between the steps, which the panel holds.
onTextRevealed((key) => {
  if (isExpanded.value || line.value?.key === key) return;
  if (!props.segment.entries.some((entry) => entry.key === key)) return;
  isExpanded.value = true;
  follow.markUserIntent();
});

/** The drawer itself takes the focus, not the first step in it. */
function focusDrawer(event: Event): void {
  event.preventDefault();
  (event.currentTarget as HTMLElement).focus({ preventScroll: true });
}
const [DefineCurrentLabel, ReuseCurrentLabel] = createReusableTemplate();
const [DefineSteps, ReuseSteps] = createReusableTemplate<{
  panelClass: string;
}>();
</script>

<template>
  <div
    ref="root"
    data-slot="work-block"
    :data-live="segment.live ? 'true' : undefined"
    class="group/work-block flex flex-col"
  >
    <!-- What goes on now, other than a tool call: the first line and the open
       panel's last row both say it. -->
    <DefineCurrentLabel>
      <template v-if="activity?.kind === 'thinking'">
        <ProjectWorkThinkingLabel
          :active="activity.active"
          :started-at="activity.startedAt"
          :duration-ms="activity.durationMs"
        />
        <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
          <span
            v-if="thinkingText"
            :key="thinkingText"
            data-slot="work-thinking-paragraph"
            data-swap="thinking"
            class="min-w-0 truncate"
            >{{ thinkingText }}</span
          >
        </Transition>
      </template>
      <span v-else-if="activity?.kind === 'writing'" class="shimmer">{{
        t("project.transcript.workBlock.writing")
      }}</span>
      <span v-else-if="activity?.kind === 'preparing'" class="shimmer">{{
        t("project.transcript.workBlock.preparing")
      }}</span>
      <span
        v-else-if="activity?.kind === 'retrying'"
        class="shimmer"
        role="status"
        >{{ retryingText(activity.error) }}</span
      >
      <span v-else-if="activity" class="shimmer">{{
        t("project.transcript.workBlock.working")
      }}</span>
    </DefineCurrentLabel>
    <!-- Every step in order: in the block, or in the drawer. -->
    <DefineSteps v-slot="{ panelClass }">
      <div
        ref="panel"
        data-slot="work-block-panel"
        :data-scrollable="scrollableAttr"
        class="following-panel-fade overflow-y-auto contain-scroll-state"
        :class="panelClass"
        @scroll.passive="follow.handleScroll"
        @wheel.passive="handlePanelWheel"
        @touchstart.passive="follow.markUserIntent"
        @pointerdown.passive="follow.markUserIntent"
        @keydown.passive="follow.markUserIntent"
      >
        <div ref="panelBody" class="flex flex-col gap-1">
          <template v-for="entry in steps" :key="entry.key">
            <ProjectToolCallMarker
              v-if="entry.kind === 'tool'"
              :tool-call="entry.toolCall"
              :context-tool-calls="toolCalls"
              nested
              kind-icon
              :reviewing="reviewingToolCallIds?.has(entry.toolCall.id) ?? false"
              :awaiting-approval="
                awaitingApprovalToolCallIds?.has(entry.toolCall.id) ?? false
              "
              :open-file="openStepFile"
            />
            <ProjectThinkingLine
              v-else-if="entry.kind === 'thinking'"
              :thinking="entry.thinking"
              :streaming="entry.live"
              :started-at="entry.startedAt"
              :full="showsThinkingInFull"
            />
            <!-- Reads as the reply does, from the edge of the list: no icon
               and no grey, which the steps around it have. -->
            <div
              v-else
              data-slot="work-block-text"
              class="transcript-prose min-w-0 py-1"
              :data-text-key="entry.key"
            >
              <ProjectWorkText
                :text="entry.text"
                :streaming="false"
                :message-id="entry.messageId"
              />
            </div>
          </template>
          <!-- In the steps' columns. -->
          <Marker
            v-if="currentStep && !showsThinkingInFull"
            data-slot="work-block-current"
            class="py-1"
          >
            <MarkerIcon>
              <PenLineIcon v-if="currentStep === 'writing'" />
              <component
                :is="activityIcon"
                v-else-if="currentStep === 'retrying'"
              />
              <Spinner v-else />
            </MarkerIcon>
            <MarkerContent class="truncate tabular-nums">
              <span v-if="currentStep === 'working'" class="shimmer">{{
                t("project.transcript.workBlock.working")
              }}</span>
              <ReuseCurrentLabel v-else />
            </MarkerContent>
          </Marker>
        </div>
      </div>
    </DefineSteps>
    <!-- The full summary line as the header below lays it out (icons, label,
         chevron), only to measure it. -->
    <div
      v-if="canCompact"
      ref="summaryRoom"
      class="invisible relative h-0 overflow-hidden"
      aria-hidden="true"
    >
      <span
        ref="fullSummary"
        class="absolute flex w-max items-center gap-2 text-sm"
      >
        <span class="flex gap-1">
          <span v-for="icon in summaryIcons" :key="icon.key" class="size-4" />
        </span>
        <span>{{ summaryLabel }}</span>
        <span class="size-4" />
      </span>
    </div>
    <ProjectWorkParallelCalls
      :calls="parallelCalls"
      :context-tool-calls="toolCalls"
      :reviewing-tool-call-ids="reviewingToolCallIds"
      :awaiting-approval-tool-call-ids="awaitingApprovalToolCallIds"
      :open-file="openFile"
    />
    <Marker
      ref="header"
      as="button"
      type="button"
      data-slot="work-block-header"
      class="w-fit max-w-full flex-wrap gap-y-1 cursor-pointer rounded-sm select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      :aria-controls="usesDrawer ? undefined : contentId"
      :aria-haspopup="usesDrawer ? 'dialog' : undefined"
      :aria-expanded="isExpanded"
      @click="toggleExpanded"
    >
      <!-- Once done, the icons of its tool calls lead the summary, as a
           folded tool group's do. When even the compact label is too long
           for one line, the label and its chevron wrap below the icons first
           (a wrapping row measures them at full width), and only then cut
           the label off at the end. -->
      <Transition :css="false" @enter="swap.onEnter">
        <ProjectToolIcons
          v-if="!activity && summaryIcons.length > 0"
          :icons="summaryIcons"
        />
      </Transition>
      <span class="flex max-w-full min-w-0 items-center gap-2">
        <MarkerIcon v-if="!activity && summaryIsDone">
          <CheckIcon />
        </MarkerIcon>
        <MarkerIcon v-else-if="!activity && thoughtOnly">
          <BrainIcon />
        </MarkerIcon>
        <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
          <MarkerIcon v-if="activity" :key="iconKey" data-swap="icon">
            <component
              :is="activityIcon"
              v-if="activityIcon"
              :class="
                activityToolCall &&
                isDeniedTool(activityToolCall) &&
                'text-warning'
              "
            />
            <Spinner v-else />
          </MarkerIcon>
        </Transition>
        <Transition :css="false" @enter="swap.onEnter" @leave="swap.onLeave">
          <span
            :key="labelKey"
            class="flex min-w-0 items-center gap-2"
            data-swap="label"
          >
            <MarkerContent
              class="truncate tabular-nums"
              :class="activity?.kind === 'thinking' && 'flex gap-2'"
              data-slot="work-block-label"
            >
              <ProjectToolCallMarker
                v-if="activityToolCall"
                label-only
                styled
                :tool-call="activityToolCall"
                :reviewing="
                  reviewingToolCallIds?.has(activityToolCall.id) ?? false
                "
                :awaiting-approval="
                  awaitingApprovalToolCallIds?.has(activityToolCall.id) ?? false
                "
              />
              <ReuseCurrentLabel v-else-if="activity" />
              <template v-else>{{ shownSummary }}</template>
            </MarkerContent>
            <Badge
              v-if="activityFailed"
              variant="destructive"
              data-slot="work-block-failed"
              >{{ t("project.transcript.workBlock.failed") }}</Badge
            >
            <Transition
              :css="false"
              @enter="swap.onEnterIfMoved"
              @leave="swap.onLeave"
            >
              <MarkerIcon :key="thinkingText" data-swap="chevron">
                <ChevronRightIcon
                  class="transition-transform duration-500 ease-out motion-reduce:transition-none"
                  :class="isUnfolded && 'rotate-90'"
                />
              </MarkerIcon>
            </Transition>
          </span>
        </Transition>
      </span>
    </Marker>

    <div
      v-if="!usesDrawer"
      :id="contentId"
      data-slot="work-block-steps"
      class="grid transition-[grid-template-rows,opacity] duration-500 ease-out-expo motion-reduce:transition-none"
      :class="
        isUnfolded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      "
      :aria-hidden="!isUnfolded"
    >
      <div class="min-h-0 overflow-hidden">
        <ReuseSteps
          v-if="isContentMounted"
          panel-class="mt-2 max-h-72 pr-1.5 pl-6"
        />
      </div>
    </div>

    <Drawer v-else v-model:open="isExpanded">
      <DrawerContent
        class="pb-[calc(--spacing(7)+var(--safe-area-bottom))] outline-none"
        :aria-describedby="undefined"
        :final-focus="headerLine"
        data-testid="work-block-drawer"
        @open-auto-focus="focusDrawer"
      >
        <DrawerHeader class="shrink-0">
          <DrawerTitle>{{
            segment.live
              ? t("project.transcript.workBlock.working")
              : summaryLabel
          }}</DrawerTitle>
        </DrawerHeader>
        <ReuseSteps panel-class="min-h-0 flex-1 px-4" />
      </DrawerContent>
    </Drawer>

    <!-- What the model last wrote between steps, read as a reply. Text
         still being written streams here; once the model works on, it stays
         where it is. A newer text fades in as the older one fades out (see
         leaveLine for how the line goes when the block ends). -->
    <Transition
      mode="out-in"
      enter-active-class="transition-opacity duration-500 ease-out-expo motion-reduce:transition-none"
      enter-from-class="opacity-0"
      @before-enter="keepRoom"
      @enter="closeRoom"
      @leave="leaveLine"
    >
      <Bubble
        v-if="line"
        :key="line.key"
        data-slot="work-block-note"
        class="mt-3 w-full"
        variant="ghost"
      >
        <BubbleContent
          class="transcript-prose -mx-px w-[calc(100%+2px)] max-w-none px-px! flow-root overflow-clip [overflow-clip-margin:4px]"
          :data-text-key="line.key"
        >
          <ProjectWorkText
            :text="line.text"
            :streaming="lineStreaming"
            measured
            :message-id="line.messageId"
          />
        </BubbleContent>
      </Bubble>
    </Transition>
  </div>
</template>
