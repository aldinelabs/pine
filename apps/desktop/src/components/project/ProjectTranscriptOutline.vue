<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount } from "vue";
import { useI18n } from "vue-i18n";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  useMessageScroller,
  useMessageScrollerVisibility,
} from "@/components/ui/message-scroller";
import { useMessageScrollerContext } from "@/components/ui/message-scroller/useMessageScroller";
import { cn } from "@/lib/utils";
import type { PineTranscriptMessage } from "@/stores/session";
import ProjectTranscriptOutlineList from "./ProjectTranscriptOutlineList.vue";
import type { TurnOutline } from "./transcriptOutline";

type EnsureMessageLoaded = (messageId: string) => Promise<void> | void;

const props = defineProps<{
  ensureMessageLoaded?: EnsureMessageLoaded;
  turns: PineTranscriptMessage[];
  /** What came of each turn; called only while the list is open. */
  readOutlines: () => ReadonlyMap<string, TurnOutline>;
}>();
const emit = defineEmits<{
  navigationStateChange: [active: boolean];
}>();

const minimumTurnCount = 3;
const maximumMarkerCount = 9;
const { t } = useI18n();
const { scrollToMessage, setProgrammaticScroll } = useMessageScroller();
const { userScrollRevision } = useMessageScrollerContext();
const visibility = useMessageScrollerVisibility();
let navigationRequest = 0;
onBeforeUnmount(() => {
  navigationRequest += 1;
});
const markerCount = computed(() =>
  Math.min(props.turns.length, maximumMarkerCount),
);
const activeTurnIndex = computed(() =>
  props.turns.findIndex(
    (message) => message.id === visibility.value.currentAnchorId,
  ),
);
const activeMarkerIndex = computed(() => {
  if (activeTurnIndex.value < 0 || markerCount.value <= 1) {
    return activeTurnIndex.value;
  }

  return Math.round(
    (activeTurnIndex.value / (props.turns.length - 1)) *
      (markerCount.value - 1),
  );
});

async function scrollToTurn(messageId: string): Promise<void> {
  const request = ++navigationRequest;
  const userRevision = userScrollRevision.value;
  emit("navigationStateChange", true);
  setProgrammaticScroll(true);
  try {
    await props.ensureMessageLoaded?.(messageId);
    await nextTick();
    if (
      request !== navigationRequest ||
      userRevision !== userScrollRevision.value
    )
      return;
    if (!scrollToMessage(messageId, { align: "start", behavior: "smooth" })) {
      setProgrammaticScroll(false);
      emit("navigationStateChange", false);
    }
  } catch {
    if (request !== navigationRequest) return;
    setProgrammaticScroll(false);
    emit("navigationStateChange", false);
  }
}
</script>

<template>
  <div
    v-if="props.turns.length >= minimumTurnCount"
    class="absolute right-0 top-1/2 z-10 hidden -translate-y-1/2 sm:block"
  >
    <HoverCard :open-delay="120" :close-delay="120">
      <HoverCardTrigger as-child>
        <Button
          variant="ghost"
          size="icon-sm"
          class="h-auto min-h-12 flex-col gap-1 rounded-l-md rounded-r-none px-2 py-3"
          :aria-label="t('project.transcript.outline')"
        >
          <span
            v-for="markerIndex in markerCount"
            :key="markerIndex"
            :class="
              cn(
                'h-0.5 w-3 rounded-full bg-muted-foreground/35',
                markerIndex - 1 === activeMarkerIndex && 'bg-foreground',
              )
            "
          />
        </Button>
      </HoverCardTrigger>

      <HoverCardContent
        side="left"
        align="center"
        :side-offset="8"
        class="w-80 p-1.5"
      >
        <ProjectTranscriptOutlineList
          :turns="props.turns"
          :read-outlines="props.readOutlines"
          :active-id="visibility.currentAnchorId"
          @select="scrollToTurn"
        />
      </HoverCardContent>
    </HoverCard>
  </div>
</template>
