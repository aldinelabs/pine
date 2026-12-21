<script setup lang="ts">
import { computed, toRef, useTemplateRef } from "vue";
import MarkdownContent from "@/components/markdown/MarkdownContent.vue";
import { useFollowingPanel } from "@/composables/useFollowingPanel";
import {
  thinkingFlowJoin,
  useThinkingBlockView,
} from "@/composables/useThinkingBlockView";

/**
 * The whole text of a thinking run while it is written, in a panel of limited
 * height that glides to its newest line, as the verbose transcript's thinking
 * panel does (ProjectThinkingMarker). It stays in blocks when the run ends,
 * so nothing is laid out again while its parent folds it away.
 */
const props = defineProps<{
  thinking: string;
  streaming: boolean;
  /** At its full height, for a panel around it to scroll. */
  full?: boolean;
}>();

const streaming = toRef(props, "streaming");
const { blockItems, start } = useThinkingBlockView(
  computed(() => [props.thinking]),
  streaming,
);
start();

const panel = useTemplateRef<HTMLElement>("panel");
const body = useTemplateRef<HTMLElement>("body");
const follow = useFollowingPanel({
  panel,
  body,
  expanded: streaming,
  live: streaming,
});
const scrollableAttr = follow.scrollableAttr;
</script>

<template>
  <!-- At its ends the wheel goes on to the steps' panel around it. -->
  <div
    ref="panel"
    data-slot="work-thinking-panel"
    :data-scrollable="scrollableAttr"
    class="text-sm text-muted-foreground"
    :class="
      !full && 'following-panel-fade no-scrollbar max-h-36 overflow-y-auto'
    "
    @scroll.passive="follow.handleScroll"
    @wheel.passive="follow.markUserIntent"
    @touchstart.passive="follow.markUserIntent"
    @pointerdown.passive="follow.markUserIntent"
    @keydown.passive="follow.markUserIntent"
  >
    <div ref="body">
      <MarkdownContent
        v-for="(item, index) in blockItems"
        :key="item.key"
        :source="item.source"
        :final="item.final"
        :flow-join="thinkingFlowJoin(index, blockItems.length)"
        compact
      />
    </div>
  </div>
</template>
