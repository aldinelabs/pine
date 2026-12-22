<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  shallowRef,
  useTemplateRef,
  watch,
} from "vue";
import { useFollowingPanel } from "@/composables/useFollowingPanel";
import { prefersReducedMotion } from "@/lib/animateScroll";
import { DURATION_MS, EASE_OUT_EXPO } from "@/lib/motion";
import type { PineToolCall } from "@/shared/sessions";
import ProjectToolCallMarker from "./ProjectToolCallMarker.vue";
import type { ToolEntry } from "./standardTranscript";

/**
 * The tool calls the model made along with the one a work block's first line
 * names, one row each above that line. The room they take grows and folds
 * smoothly while the rows stay in place, so the line below slides down and
 * uncovers each new one. Past a few rows the list scrolls, gliding to the
 * newest.
 */
const props = defineProps<{
  calls: readonly ToolEntry[];
  contextToolCalls?: readonly PineToolCall[];
  reviewingToolCallIds?: ReadonlySet<string>;
  awaitingApprovalToolCallIds?: ReadonlySet<string>;
  openFile?: (
    path: string,
    toolCall: PineToolCall,
  ) => boolean | Promise<boolean>;
}>();

const clip = useTemplateRef<HTMLElement>("clip");
const panel = useTemplateRef<HTMLElement>("panel");
const body = useTemplateRef<HTMLElement>("body");

/** The rows folding away once there are none to show. */
const folding = shallowRef<readonly ToolEntry[]>([]);
const rows = computed(() =>
  props.calls.length > 0 ? props.calls : folding.value,
);
const isOpen = computed(() => props.calls.length > 0);
const follow = useFollowingPanel({
  panel,
  body,
  expanded: isOpen,
  live: ref(true),
});
const scrollableAttr = follow.scrollableAttr;

let motion: Animation | undefined;
/** Ends the motion where its rows are laid out. */
function settle(): void {
  motion?.cancel();
  motion = undefined;
}

async function foldAway(height: number): Promise<void> {
  const element = clip.value;
  if (
    !element ||
    !height ||
    prefersReducedMotion() ||
    typeof element.animate !== "function"
  ) {
    folding.value = [];
    settle();
    return;
  }
  settle();
  const animation = element.animate(
    [
      { height: `${height}px`, opacity: 1 },
      { height: "0px", opacity: 0 },
    ],
    { duration: DURATION_MS, easing: EASE_OUT_EXPO, fill: "forwards" },
  );
  motion = animation;
  try {
    await animation.finished;
  } catch {
    return;
  }
  // Held folded until the rows are gone.
  folding.value = [];
  await nextTick();
  if (motion === animation) settle();
}

function grow(height: number, known: ReadonlySet<string>): void {
  settle();
  const element = clip.value;
  if (
    !element ||
    prefersReducedMotion() ||
    typeof element.animate !== "function"
  )
    return;
  const timing = { duration: DURATION_MS, easing: EASE_OUT_EXPO };
  const full = element.offsetHeight;
  if (full !== height)
    motion = element.animate(
      [{ height: `${height}px` }, { height: `${full}px` }],
      timing,
    );
  for (const row of element.querySelectorAll<HTMLElement>("[data-call]"))
    if (!known.has(row.dataset.call!))
      row.animate([{ opacity: 0 }, { opacity: 1 }], timing);
}

// Before the update, while the height that shows can still be read.
watch(
  () => props.calls,
  async (calls, previous) => {
    const known = new Set(previous.map(({ key }) => key));
    if (
      calls.length === previous.length &&
      calls.every(({ key }) => known.has(key))
    )
      return;
    const height = clip.value?.getBoundingClientRect().height ?? 0;
    if (calls.length === 0) {
      folding.value = previous;
      await nextTick();
      if (!isOpen.value) void foldAway(height);
      return;
    }
    folding.value = [];
    if (previous.length === 0) follow.resume();
    await nextTick();
    if (isOpen.value) grow(height, known);
  },
);
onBeforeUnmount(settle);
</script>

<template>
  <div
    v-if="rows.length > 0"
    ref="clip"
    data-slot="work-block-parallel"
    class="-mx-1.5 overflow-hidden"
    :inert="!isOpen"
  >
    <div
      ref="panel"
      :data-scrollable="scrollableAttr"
      class="following-panel-fade max-h-44 overflow-y-auto contain-scroll-state px-1.5"
      @scroll.passive="follow.handleScroll"
      @wheel.passive="follow.markUserIntent"
      @touchstart.passive="follow.markUserIntent"
      @pointerdown.passive="follow.markUserIntent"
      @keydown.passive="follow.markUserIntent"
    >
      <!-- The gap, and the padding a row has that the line below has not. -->
      <div ref="body" class="flex flex-col gap-1 pb-2">
        <div v-for="call in rows" :key="call.key" :data-call="call.key">
          <ProjectToolCallMarker
            :tool-call="call.toolCall"
            :context-tool-calls="contextToolCalls"
            nested
            kind-icon
            :reviewing="reviewingToolCallIds?.has(call.toolCall.id) ?? false"
            :awaiting-approval="
              awaitingApprovalToolCallIds?.has(call.toolCall.id) ?? false
            "
            :open-file="openFile"
          />
        </div>
      </div>
    </div>
  </div>
</template>
