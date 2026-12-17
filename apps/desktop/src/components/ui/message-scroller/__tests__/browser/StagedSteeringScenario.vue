<script setup lang="ts">
import { nextTick, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import ProjectSessionView from "@/components/project/ProjectSessionView.vue";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useSessionStore, type PineTranscriptMessage } from "@/stores/session";
import { SESSION, stagedQueue } from "./steeringStub";

/**
 * The real session view with messages staged while the agent runs. Each
 * action is done the way a user does it (typing and Enter, the Withdraw
 * button), and every painted frame records where things are on screen.
 */
interface Options {
  /** Staged before the recording starts. */
  staged: string[];
  /** Replies long enough to scroll follow the live end; a short one leaves
   * the turn held by its top. */
  reply: "long" | "short";
  /** The reader has scrolled up a little, so the view no longer follows. */
  scrolledUp?: boolean;
  actions: {
    type: "send" | "withdraw" | "deliver";
    text: string;
    /** Time to the next action. */
    wait: number;
  }[];
}

const router = useRouter();
const store = useSessionStore();
const tabs = useContentTabsStore();
const ready = ref(false);
const tabId = ref("");
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const all = (selector: string) => [
  ...document.querySelectorAll<HTMLElement>(selector),
];

function message(
  id: string,
  role: "assistant" | "user",
  text: string,
): PineTranscriptMessage {
  return {
    id,
    createdAt: SESSION.createdAt,
    role,
    status: "complete",
    blocks: [{ type: "text", text }],
  };
}

function sample(phase: string) {
  const list = document.querySelector<HTMLElement>(
    '[data-slot="staged-steering-messages"]',
  );
  const clip = list?.getBoundingClientRect();
  const rows = all('[data-slot="staged-steering-message"]').map((row) => {
    const rect = row.getBoundingClientRect();
    return {
      text: row.querySelector(".whitespace-pre-wrap")?.textContent?.trim(),
      top: rect.top,
      bottom: rect.bottom,
      opacity: Number(getComputedStyle(row).opacity),
      /** How much of the row the list cuts off. */
      clipped: clip
        ? Math.max(0, clip.top - rect.top, rect.bottom - clip.bottom)
        : 0,
    };
  });
  return {
    phase,
    at: Number(document.timeline.currentTime),
    rows,
    composer: document
      .querySelector('[data-slot="session-composer"]')!
      .getBoundingClientRect().top,
    reply: all("[data-message-id]").at(-1)!.getBoundingClientRect().bottom,
    listScroll: list?.scrollTop ?? 0,
  };
}

async function run(options: Options) {
  const state = store.stateFor(SESSION.id);
  ready.value = false;
  state.isRunning = false;
  state.messages = [];
  stagedQueue.messages = [];
  state.steeringMessages = [];
  await nextTick();
  ready.value = true;
  state.messages = [
    message("history", "assistant", "Earlier conversation.\n\n".repeat(25)),
  ];
  await sleep(300);
  state.isRunning = true;
  state.messages = [...state.messages, message("u", "user", "Look into it.")];
  await sleep(700);
  state.messages = [
    ...state.messages,
    message(
      "a",
      "assistant",
      options.reply === "long"
        ? "A line of the answer.\n\n".repeat(40)
        : "A short answer.",
    ),
  ];
  await sleep(300);
  stagedQueue.publish((stagedQueue.messages = [...options.staged]));
  await sleep(300);
  const viewport = document.querySelector<HTMLElement>(
    '[data-slot="message-scroller-viewport"]',
  )!;
  viewport.dispatchEvent(new WheelEvent("wheel", { deltaY: 1 }));
  if (options.reply === "long") {
    viewport.scrollTop = viewport.scrollHeight;
    await sleep(600);
  }
  if (options.scrolledUp) {
    viewport.dispatchEvent(
      new WheelEvent("wheel", { deltaY: -30, bubbles: true }),
    );
    viewport.scrollTop -= 30;
  }
  await sleep(700);

  const samples: ReturnType<typeof sample>[] = [];
  let phase = "before";
  let recording = true;
  requestAnimationFrame(function record() {
    if (!recording) return;
    // An observer made now reports last, after the layout work of this
    // frame's other observers and right before it is painted.
    const observer = new ResizeObserver(() => {
      observer.disconnect();
      samples.push(sample(phase));
    });
    observer.observe(document.body);
    requestAnimationFrame(record);
  });
  await sleep(60);
  for (const [index, action] of options.actions.entries()) {
    if (action.type === "send") {
      const input = document.querySelector<HTMLTextAreaElement>(
        "textarea.session-composer-input, .session-composer-input textarea",
      )!;
      input.value = action.text;
      input.dispatchEvent(new InputEvent("input", { bubbles: true }));
      await sleep(80);
      phase = `${index}:send`;
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          code: "Enter",
          bubbles: true,
          cancelable: true,
        }),
      );
    } else if (action.type === "withdraw") {
      phase = `${index}:withdraw`;
      all('[data-slot="staged-steering-message"]')
        .find((row) => row.textContent?.includes(action.text))!
        .querySelector("button")!
        .click();
    } else {
      phase = `${index}:deliver`;
      stagedQueue.messages = stagedQueue.messages.filter(
        (text) => text !== action.text,
      );
      stagedQueue.publish(stagedQueue.messages);
      state.messages = [
        ...state.messages,
        message(`sent-${index}`, "user", action.text),
      ];
    }
    await sleep(action.wait);
  }
  recording = false;
  return samples;
}

onMounted(async () => {
  await store.resume("p1", SESSION.id);
  stagedQueue.publish = (messages) => {
    store.stateFor(SESSION.id).steeringMessages = [...messages];
  };
  tabId.value = tabs.openSession(SESSION, "p1").id;
  tabs.setActiveTab(tabId.value);
  await router.replace({ query: { tab: tabId.value } });
  (
    window as Window & { pineSteeringFlipTest?: { run: typeof run } }
  ).pineSteeringFlipTest = { run };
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
