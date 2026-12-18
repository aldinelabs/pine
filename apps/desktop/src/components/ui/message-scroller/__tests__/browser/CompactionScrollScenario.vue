<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import ProjectSessionView from "@/components/project/ProjectSessionView.vue";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAppearanceStore } from "@/stores/appearance";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useSessionStore, type PineTranscriptMessage } from "@/stores/session";
import { SESSION } from "./steeringStub";

/**
 * The real session view through a turn that compacts its context halfway and
 * then keeps calling tools; every painted frame records the scroll position.
 */
interface Options {
  /** Tool calls before and after the compaction. */
  before: number;
  after: number;
  mode: "standard" | "verbose";
  /** Compact the turn at all (the control run does not). */
  compact: boolean;
  /** Scroll up and back to the bottom by hand once the tools have run. */
  scrollBack?: boolean;
}

const router = useRouter();
const store = useSessionStore();
const tabs = useContentTabsStore();
const appearance = useAppearanceStore();
const ready = ref(false);
const tabId = ref("");
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
let serial = 0;

function message(
  id: string,
  role: "assistant" | "user",
  blocks: PineTranscriptMessage["blocks"],
  status: PineTranscriptMessage["status"] = "complete",
): PineTranscriptMessage {
  return { id, createdAt: SESSION.createdAt, role, status, blocks };
}
function text(value: string) {
  return { type: "text" as const, text: value };
}
function tool(status: "running" | "complete") {
  const id = `t${++serial}`;
  return (state = status) => ({
    type: "toolCall" as const,
    toolCall: {
      id,
      name: "bash",
      status: state,
      input: { command: `echo step ${id}` },
      ...(state === "complete" ? { output: `step ${id}\n` } : {}),
    },
  });
}

function sample(phase: string) {
  const viewport = document.querySelector<HTMLElement>(
    '[data-slot="message-scroller-viewport"]',
  )!;
  return {
    phase,
    at: Number(document.timeline.currentTime),
    top: viewport.scrollTop,
    end: viewport.scrollHeight - viewport.clientHeight,
    rows: viewport.querySelectorAll("[data-message-id]").length,
    /** Where the rows near the view are on screen, by message. */
    shown: Object.fromEntries(
      [
        ...viewport.querySelectorAll<HTMLElement>(
          '[data-slot="message-scroller-item"][data-message-id]',
        ),
      ]
        .map((row) => [row.dataset.messageId, row.getBoundingClientRect()])
        // Rows folded into a work block take no room; text growing above
        // them moves them without the view moving.
        .filter(([, rect]) => {
          const { top, height } = rect as DOMRect;
          return height > 0 && Math.abs(top) < 3_000;
        })
        .map(([id, rect]) => [id, (rect as DOMRect).top]),
    ),
    first:
      viewport.querySelector<HTMLElement>("[data-message-id]")?.dataset
        .messageId,
  };
}

async function run(options: Options) {
  const state = store.stateFor(SESSION.id);
  appearance.setTranscriptMode(options.mode);
  serial = 0;
  ready.value = false;
  state.isRunning = false;
  state.messages = [];
  await sleep(50);
  ready.value = true;
  state.messages = [
    message("history", "assistant", [
      text("Earlier conversation.\n\n".repeat(40)),
    ]),
  ];
  await sleep(300);
  state.isRunning = true;
  const put = (next: PineTranscriptMessage) => {
    const index = state.messages.findIndex(({ id }) => id === next.id);
    state.messages =
      index < 0
        ? [...state.messages, next]
        : state.messages.map((item, at) => (at === index ? next : item));
  };
  put(message("u", "user", [text("Look into it.")]));
  await sleep(700);
  let turn = 0;
  /** After the compaction the replies run long enough to fill the view. */
  let words = "";
  async function step(phase: string, wait = 250) {
    const id = `a${++turn}`;
    const call = tool("running");
    put(
      message(
        id,
        "assistant",
        [text(`Checking part ${turn}.${words}`), call()],
        "streaming",
      ),
    );
    await sleep(wait);
    put(
      message(id, "assistant", [
        text(`Checking part ${turn}.${words}`),
        call("complete"),
      ]),
    );
    await sleep(wait);
    void phase;
  }
  for (let index = 0; index < options.before; index++) await step("before", 30);
  await sleep(800);

  const samples: ReturnType<typeof sample>[] = [];
  let phase = "before";
  let recording = true;
  requestAnimationFrame(function record() {
    if (!recording) return;
    const observer = new ResizeObserver(() => {
      observer.disconnect();
      samples.push(sample(phase));
    });
    observer.observe(document.body);
    requestAnimationFrame(record);
  });
  if (options.compact) {
    phase = "compacting";
    const compaction = (status: "running" | "complete") =>
      message(
        "compaction-1",
        "assistant",
        [{ type: "compaction", compaction: { id: "1", status } }],
        status === "running" ? "streaming" : "complete",
      );
    put(compaction("running"));
    await sleep(600);
    put(compaction("complete"));
    await sleep(600);
  }
  words = `\n\n${"A longer note on what this step found. ".repeat(12)}`.repeat(
    2,
  );
  for (let index = 0; index < options.after; index++) {
    phase = `tool ${index}`;
    await step(phase);
  }
  if (options.scrollBack) {
    const viewport = document.querySelector<HTMLElement>(
      '[data-slot="message-scroller-viewport"]',
    )!;
    phase = "scroll up";
    for (let index = 0; index < 10; index++) {
      viewport.dispatchEvent(
        new WheelEvent("wheel", { deltaY: -60, bubbles: true }),
      );
      viewport.scrollTop -= 60;
      await sleep(16);
    }
    await sleep(300);
    phase = "scroll down";
    for (let index = 0; index < 14; index++) {
      viewport.dispatchEvent(
        new WheelEvent("wheel", { deltaY: 60, bubbles: true }),
      );
      viewport.scrollTop += 60;
      await sleep(16);
    }
    await sleep(300);
    phase = "after scroll";
    await step(phase);
    await sleep(600);
  }
  recording = false;
  return samples;
}

onMounted(async () => {
  await store.resume("p1", SESSION.id);
  tabId.value = tabs.openSession(SESSION, "p1").id;
  tabs.setActiveTab(tabId.value);
  await router.replace({ query: { tab: tabId.value } });
  (
    window as Window & { pineCompactionScrollTest?: { run: typeof run } }
  ).pineCompactionScrollTest = { run };
});
</script>

<template>
  <div
    style="width: 760px; height: 700px"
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
