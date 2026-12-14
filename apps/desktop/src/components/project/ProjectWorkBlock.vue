<script setup lang="ts">
import { useMountedWhileOpen } from "@/composables/useMountedWhileOpen";
import {
  BrainIcon,
  ChevronRightIcon,
  PenLineIcon,
  ShieldBanIcon,
} from "@lucide/vue";
import { computed, nextTick, ref, useId, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import MarkdownContent from "@/components/markdown/MarkdownContent.vue";
import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import { Spinner } from "@/components/ui/spinner";
import type { PineToolCall } from "@/shared/sessions";
import ProjectThinkingLine from "./ProjectThinkingLine.vue";
import ProjectToolCallMarker from "./ProjectToolCallMarker.vue";
import type { WorkSegment } from "./standardTranscript";
import {
  countToolKinds,
  isDeniedTool,
  TOOL_KIND_ORDER,
  toolIconForName,
} from "./toolKinds";

/**
 * The standard transcript's work block (see standardTranscript.ts): while
 * the turn works, one line naming its latest step and one with the latest
 * text it wrote between steps; once it is done, a summary of its steps. It
 * opens into every step in order, in a panel of its own height that scrolls.
 */
const props = defineProps<{
  segment: WorkSegment;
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
/** Matches the 500ms grid-rows collapse transition below. */
const isContentMounted = useMountedWhileOpen(isExpanded, 500);

const toolCalls = computed(() =>
  props.segment.entries.flatMap((entry) =>
    entry.kind === "tool" ? [entry.toolCall] : [],
  ),
);

/** Its steps by kind, as a folded tool group names them. */
const summaryLabel = computed(() => {
  const counts = countToolKinds(toolCalls.value);
  const parts = TOOL_KIND_ORDER.flatMap((kind): string[] => {
    const count = counts.get(kind);
    if (!count) return [];
    return [t(`project.transcript.toolSteps.${kind}.complete`, { count })];
  });
  if (parts.length > 0)
    return parts.join(locale.value.startsWith("zh") ? "，" : ", ");
  if (props.segment.entries.some((entry) => entry.kind === "thinking"))
    return t("project.transcript.thinkingCompleteWithoutDuration");
  return t("project.transcript.workBlock.done");
});

const activity = computed(() =>
  props.segment.live ? props.segment.activity : undefined,
);
const activityToolCall = computed(() =>
  activity.value?.kind === "tool" ? activity.value.toolCall : undefined,
);
const activityIcon = computed(() => {
  const current = activity.value;
  if (!current) return undefined;
  if (current.kind === "tool")
    return isDeniedTool(current.toolCall)
      ? ShieldBanIcon
      : toolIconForName(current.toolCall.name);
  if (current.kind === "thinking") return BrainIcon;
  if (current.kind === "writing") return PenLineIcon;
  return undefined;
});

const panel = useTemplateRef<HTMLElement>("panel");
/** The panel follows new steps while the reader is at its end. */
let followsEnd = true;
function handlePanelScroll(): void {
  const element = panel.value;
  if (!element) return;
  followsEnd =
    element.scrollHeight - element.scrollTop - element.clientHeight < 4;
}
async function scrollPanelToEnd(): Promise<void> {
  await nextTick();
  const element = panel.value;
  if (element) element.scrollTop = element.scrollHeight;
}
watch(
  () => props.segment.entries.length,
  () => {
    if (isExpanded.value && props.segment.live && followsEnd)
      void scrollPanelToEnd();
  },
);
watch(isExpanded, (expanded) => {
  if (expanded && props.segment.live) {
    followsEnd = true;
    void scrollPanelToEnd();
  }
});

function toggleExpanded(): void {
  isExpanded.value = !isExpanded.value;
}
</script>

<template>
  <div
    data-slot="work-block"
    :data-live="segment.live ? 'true' : undefined"
    class="group/work-block flex flex-col"
  >
    <Marker
      as="button"
      type="button"
      data-slot="work-block-header"
      class="w-fit max-w-full cursor-pointer rounded-sm select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
      :aria-controls="contentId"
      :aria-expanded="isExpanded"
      @click="toggleExpanded"
    >
      <!-- The latest step takes the line's place as it comes. -->
      <Transition
        mode="out-in"
        enter-active-class="transition-opacity duration-200 ease-out motion-reduce:transition-none"
        leave-active-class="transition-opacity duration-150 ease-out motion-reduce:transition-none"
        enter-from-class="opacity-0"
        leave-to-class="opacity-0"
      >
        <span
          :key="activity?.key ?? 'summary'"
          class="flex min-w-0 items-center gap-2"
        >
          <MarkerIcon v-if="activity">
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
          <MarkerContent class="truncate" data-slot="work-block-label">
            <ProjectToolCallMarker
              v-if="activityToolCall"
              label-only
              :tool-call="activityToolCall"
              :reviewing="
                reviewingToolCallIds?.has(activityToolCall.id) ?? false
              "
              :awaiting-approval="
                awaitingApprovalToolCallIds?.has(activityToolCall.id) ?? false
              "
            />
            <span v-else-if="activity?.kind === 'thinking'" class="shimmer">{{
              t("project.transcript.workBlock.thinking")
            }}</span>
            <span v-else-if="activity?.kind === 'writing'" class="shimmer">{{
              t("project.transcript.workBlock.writing")
            }}</span>
            <span v-else-if="activity" class="shimmer">{{
              t("project.transcript.workBlock.working")
            }}</span>
            <template v-else>{{ summaryLabel }}</template>
          </MarkerContent>
        </span>
      </Transition>

      <MarkerIcon>
        <ChevronRightIcon
          class="transition-transform duration-500 ease-out motion-reduce:transition-none"
          :class="isExpanded && 'rotate-90'"
        />
      </MarkerIcon>
    </Marker>

    <div
      :id="contentId"
      data-slot="work-block-steps"
      class="grid transition-[grid-template-rows,opacity] duration-500 ease-out-expo motion-reduce:transition-none"
      :class="
        isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
      "
      :aria-hidden="!isExpanded"
    >
      <div class="min-h-0 overflow-hidden">
        <!-- Rows keep their height and the panel scrolls: markers set a
             min height, so a flex row would otherwise shrink to fit. -->
        <div
          v-if="isContentMounted"
          ref="panel"
          class="scroll-fade-y mt-2 flex max-h-72 flex-col gap-1 overflow-y-auto overscroll-contain pr-1.5 pl-6 *:shrink-0"
          @scroll.passive="handlePanelScroll"
        >
          <template v-for="entry in segment.entries" :key="entry.key">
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
              :open-file="openFile"
            />
            <ProjectThinkingLine
              v-else-if="entry.kind === 'thinking'"
              :thinking="entry.thinking"
            />
            <div
              v-else
              data-slot="work-block-text"
              class="py-1 text-sm text-muted-foreground"
            >
              <MarkdownContent :source="entry.text" final compact />
            </div>
          </template>
        </div>
      </div>
    </div>

    <!-- What the model last wrote between steps; a newer text fades in as
         the older one fades out. -->
    <Transition
      mode="out-in"
      enter-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none"
      leave-active-class="transition-opacity duration-300 ease-out motion-reduce:transition-none"
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
    >
      <div
        v-if="segment.live && segment.note"
        :key="segment.note.key"
        data-slot="work-block-note"
        class="mt-3 max-h-24 overflow-hidden text-sm text-muted-foreground"
      >
        <MarkdownContent :source="segment.note.text" final compact />
      </div>
    </Transition>
  </div>
</template>
