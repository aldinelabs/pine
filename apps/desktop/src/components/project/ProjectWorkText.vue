<script setup lang="ts">
import { computed } from "vue";
import IntelligentUiBlock from "@/components/intelligent-ui/IntelligentUiBlock.vue";
import { splitTranscriptText } from "@/components/intelligent-ui/segments";
import MarkdownContent from "@/components/markdown/MarkdownContent.vue";
import {
  createMarkdownBlockView,
  hasDocumentLevelDefinitions,
  markdownFlowJoin,
  type MarkdownBlockView,
} from "@/lib/markdownBlockView";

/**
 * Text the model wrote in a work block, rendered as the reply renders it:
 * interactive blocks beside the Markdown, live while they stream, and the
 * Markdown block by block, so a flush re-renders only the block being
 * written.
 */
const props = defineProps<{
  text: string;
  /** Still being written, or settling after it was. */
  streaming: boolean;
  messageId?: string;
  /** Laid out at its real height even while offscreen (see MarkdownContent). */
  measured?: boolean;
}>();

const segments = computed(() => splitTranscriptText(props.text));

/** One view per Markdown segment, kept while this text is shown. */
const views = new Map<number, MarkdownBlockView | null>();
function blocks(index: number, text: string) {
  let view = views.get(index);
  // Footnotes other than web sources, and link definitions, resolve across
  // blocks: from the moment a segment has them, it renders in one piece.
  if (view !== null && hasDocumentLevelDefinitions(text)) view = null;
  else if (view === undefined) view = createMarkdownBlockView();
  views.set(index, view);
  return view ? view(text, !props.streaming) : undefined;
}
const rendered = computed(() =>
  segments.value.map((segment, index) =>
    segment.kind === "markdown"
      ? { segment, blocks: blocks(index, segment.text) }
      : { segment, blocks: undefined },
  ),
);
</script>

<template>
  <template v-for="(item, index) in rendered" :key="index">
    <template v-if="item.segment.kind === 'markdown'">
      <template v-if="item.blocks">
        <MarkdownContent
          v-for="(block, blockIndex) in item.blocks"
          :key="block.key"
          :source="block.source"
          :final="block.final"
          :measured="measured"
          :flow-join="markdownFlowJoin(blockIndex, item.blocks.length)"
        />
      </template>
      <MarkdownContent
        v-else
        :source="item.segment.text"
        :final="!streaming"
        :measured="measured"
      />
    </template>
    <IntelligentUiBlock
      v-else
      :code="item.segment.code"
      :streaming="!item.segment.closed && streaming"
      :message-id="messageId"
    />
  </template>
</template>
