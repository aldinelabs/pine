<script setup lang="ts">
import { useVirtualizer } from "@tanstack/vue-virtual";
import { computed, nextTick, onMounted, useTemplateRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import { scaledPx } from "@/lib/fontScale";
import type { PineTranscriptMessage } from "@/stores/session";
import ProjectToolIcons from "./ProjectToolIcons.vue";
import { toolIcons, type ToolIcon } from "./toolKinds";
import type { TurnOutline } from "./transcriptOutline";

/**
 * The open conversation outline. An item has up to three lines: the user's
 * message, the icons of the tools the turn used and the start of its last
 * reply. A line with nothing to show is left out. Only the items in view are
 * mounted, so a long conversation opens as fast as a short one.
 */
const props = defineProps<{
  turns: readonly PineTranscriptMessage[];
  readOutlines: () => ReadonlyMap<string, TurnOutline>;
  activeId: string | null;
}>();
const emit = defineEmits<{ select: [messageId: string] }>();
const { t } = useI18n();

/**
 * The lines' heights below, with the 4px above the second and third, at the
 * default font size.
 */
const PROMPT_HEIGHT = 20;
const TOOLS_HEIGHT = 20;
const REPLY_HEIGHT = 20;
const ITEM_PADDING = 12;
const ITEM_GAP = 2;

interface OutlineItem {
  message: PineTranscriptMessage;
  outline: TurnOutline | undefined;
  height: number;
  prompt: string;
  icons: ToolIcon[];
  reply?: string;
  /** The turn runs and has written nothing yet. */
  working: boolean;
}

/** An unchanged turn keeps its item, so a streaming reply reads only its own. */
const items = computed((previous?: OutlineItem[]): OutlineItem[] => {
  const outlines = props.readOutlines();
  const before = new Map(previous?.map((item) => [item.message.id, item]));
  return props.turns.map((message) => {
    const outline = outlines.get(message.id);
    const last = before.get(message.id);
    return last && last.message === message && last.outline === outline
      ? last
      : describe(message, outline);
  });
});

function describe(
  message: PineTranscriptMessage,
  outline: TurnOutline | undefined,
): OutlineItem {
  const icons = toolIcons(outline?.tools ?? []);
  const reply = outline?.interactive
    ? t("project.transcript.outlineInteractive")
    : outline?.reply;
  const working = !reply && outline?.live === true;
  return {
    message,
    outline,
    prompt: messageExcerpt(message),
    icons,
    reply,
    working,
    height: scaledPx(
      ITEM_PADDING +
        PROMPT_HEIGHT +
        (icons.length > 0 ? TOOLS_HEIGHT : 0) +
        (reply || working ? REPLY_HEIGHT : 0),
    ),
  };
}

/** One line; a pasted file's worth of text is not needed for it. */
function excerpt(text: string): string {
  return text.trimStart().slice(0, 500).replace(/\s+/g, " ").trim();
}

function messageExcerpt(message: PineTranscriptMessage): string {
  const text = excerpt(
    message.blocks
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("\n"),
  );
  if (text) return text;
  const quote = message.blocks.find((block) => block.type === "quotes");
  if (quote?.type === "quotes") return excerpt(quote.quotes[0]?.text ?? "");
  return message.blocks.some((block) => block.type === "attachments")
    ? t("project.transcript.outlineAttachments")
    : "";
}

const menu = useTemplateRef<HTMLElement>("menu");
const virtualizer = useVirtualizer(
  computed(() => ({
    count: items.value.length,
    estimateSize: (index: number) => items.value[index]?.height ?? 0,
    gap: ITEM_GAP,
    getItemKey: (index: number) => items.value[index]?.message.id ?? index,
    getScrollElement: () => menu.value,
    overscan: 4,
  })),
);
const visibleItems = computed(() =>
  virtualizer.value.getVirtualItems().flatMap(({ index, size, start }) => {
    const item = items.value[index];
    return item ? [{ item, size, start }] : [];
  }),
);
// The virtualizer keeps the heights it has read until told otherwise.
watch(
  () => items.value.map((item) => item.height).join(),
  () => virtualizer.value.measure(),
  { flush: "post" },
);

// Opens with the turn being read in the middle. The virtualizer takes the
// menu over a tick after it mounts, and scrolls it to the top as it does.
onMounted(async () => {
  await nextTick();
  const element = menu.value;
  const index = items.value.findIndex(
    (item) => item.message.id === props.activeId,
  );
  if (!element || index < 0) return;
  const start = items.value
    .slice(0, index)
    .reduce((top, item) => top + item.height + ITEM_GAP, 0);
  element.scrollTop =
    start - (element.clientHeight - items.value[index].height) / 2;
});
</script>

<template>
  <nav
    ref="menu"
    data-slot="project-transcript-outline-menu"
    class="scroll-fade no-scrollbar max-h-[min(28rem,var(--reka-hover-card-content-available-height,28rem))] overflow-y-auto [overflow-anchor:none]"
    :aria-label="t('project.transcript.outline')"
  >
    <div
      class="relative w-full"
      :style="{ height: `${virtualizer.getTotalSize()}px` }"
    >
      <Button
        v-for="{ item, size, start } in visibleItems"
        :key="item.message.id"
        class="absolute inset-x-0 top-0 min-w-0 flex-col items-stretch justify-start gap-1 rounded-[calc(var(--radius-3xl)-0.375rem)] px-3 py-1.5 text-left transition-colors active:not-aria-[haspopup]:translate-y-0"
        :style="{ height: `${size}px`, top: `${start}px` }"
        :variant="activeId === item.message.id ? 'secondary' : 'ghost'"
        :aria-current="activeId === item.message.id ? 'location' : undefined"
        @click="emit('select', item.message.id)"
      >
        <span class="block h-5 truncate leading-5" data-slot="outline-prompt">{{
          item.prompt
        }}</span>
        <!-- Icons that do not fit wrap out of sight whole. -->
        <ProjectToolIcons
          v-if="item.icons.length > 0"
          :icons="item.icons"
          class="h-4 flex-wrap overflow-hidden text-muted-foreground"
        />
        <span
          v-if="item.reply || item.working"
          class="block h-4 truncate text-xs/4 font-normal text-muted-foreground"
          data-slot="outline-reply"
          ><span v-if="item.working" class="shimmer">{{
            t("project.transcript.workBlock.working")
          }}</span
          ><template v-else>{{ item.reply }}</template></span
        >
      </Button>
    </div>
  </nav>
</template>
