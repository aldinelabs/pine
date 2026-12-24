<script setup lang="ts">
import { nextTick, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import ProjectSessionView from "@/components/project/ProjectSessionView.vue";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useSessionStore, type PineTranscriptMessage } from "@/stores/session";
import { SESSION } from "./steeringStub";

/**
 * The real session view with a finished conversation. The script deletes a
 * turn with the mouse while every painted frame records where the messages
 * are on screen.
 */
export interface DemoTurn {
  id: string;
  question: string;
  answer: string;
}

const router = useRouter();
const store = useSessionStore();
const tabs = useContentTabsStore();
const width = ref(760);
const ready = ref(false);
const tabId = ref("");
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function message(
  id: string,
  role: "assistant" | "user",
  blocks: PineTranscriptMessage["blocks"],
): PineTranscriptMessage {
  return {
    id,
    createdAt: SESSION.createdAt,
    role,
    status: "complete",
    blocks,
  };
}

async function show(options: { turns: DemoTurn[]; width: number }) {
  const state = store.stateFor(SESSION.id);
  ready.value = false;
  await nextTick();
  width.value = options.width;
  state.messages = options.turns.flatMap(({ id, question, answer }) => [
    message(id, "user", [{ type: "text", text: question }]),
    message(`${id}-work`, "assistant", [
      {
        type: "toolCall",
        toolCall: {
          id: `${id}-call`,
          name: "read",
          input: { path: `/demo/${id}.ts` },
          status: "complete",
        },
      },
    ]),
    message(`${id}-reply`, "assistant", [{ type: "text", text: answer }]),
  ]);
  ready.value = true;
  await sleep(700);
}

interface Sample {
  at: number;
  rows: Record<string, { top: number; bottom: number; opacity: number }>;
}
let samples: Sample[] = [];
let recording = false;

function record(): void {
  samples = [];
  recording = true;
  requestAnimationFrame(function frame() {
    if (!recording) return;
    // An observer made now reports last, right before this frame is painted.
    const observer = new ResizeObserver(() => {
      observer.disconnect();
      const rows: Sample["rows"] = {};
      for (const row of document.querySelectorAll<HTMLElement>(
        "[data-message-id]",
      )) {
        const { top, bottom } = row.getBoundingClientRect();
        rows[row.dataset.messageId!] = {
          top,
          bottom,
          opacity: Number(getComputedStyle(row).opacity),
        };
      }
      samples.push({ at: Number(document.timeline.currentTime), rows });
    });
    observer.observe(document.body);
    requestAnimationFrame(frame);
  });
}

function stop(): Sample[] {
  recording = false;
  return samples;
}

export interface DeleteTurnTest {
  show: typeof show;
  record: typeof record;
  stop: typeof stop;
}

onMounted(async () => {
  await store.resume("p1", SESSION.id);
  tabId.value = tabs.openSession(SESSION, "p1").id;
  tabs.setActiveTab(tabId.value);
  await router.replace({ query: { tab: tabId.value } });
  (
    window as Window & { pineDeleteTurnTest?: DeleteTurnTest }
  ).pineDeleteTurnTest = { show, record, stop };
});
</script>

<template>
  <div
    :style="{ width: `${width}px`, height: '700px' }"
    class="bg-background text-foreground"
  >
    <TooltipProvider>
      <ProjectSessionView
        v-if="ready"
        project-id="p1"
        :tab-id="tabId"
        :session-id="SESSION.id"
      />
    </TooltipProvider>
  </div>
</template>
