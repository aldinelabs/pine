<script setup lang="ts">
import {
  computed,
  defineComponent,
  nextTick,
  onMounted,
  ref,
  shallowRef,
} from "vue";
import ProjectTranscriptMessage from "@/components/project/ProjectTranscriptMessage.vue";
import { createStandardTranscriptLayout } from "@/components/project/standardTranscript";
import {
  EMPTY_MESSAGE_MARGIN_CLASS,
  TOOL_CALL_TURN_MARGIN_CLASS,
} from "@/components/project/transcriptLayout";
import {
  MessageScroller,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import {
  useMessageScrollerContext,
  type MessageScrollerContext,
} from "../../useMessageScroller";
import type { PineTranscriptMessage } from "@/stores/session";

/**
 * A turn that calls a tool and then writes a long answer, as the standard or
 * verbose transcript shows it: samples the scroll position on every frame
 * around the end of the answer.
 */
interface Options {
  standard: boolean;
  /** Scroll to the live end first, instead of growing into it. */
  follow: boolean;
  /** Paragraphs of the answer. */
  paragraphs: number;
  /** The answer is in the tool call's message, not one of its own. */
  sameMessage?: boolean;
  code?: boolean;
  /** The turn starts with the text and then calls a tool, instead of ending:
   * the text becomes the second line of a work block that appears above it. */
  toolAfter?: boolean;
  /** After that call, a text of this many paragraphs takes the other's place. */
  nextParagraphs?: number;
}

const standard = ref(true);
const running = ref(false);
const messages = shallowRef<PineTranscriptMessage[]>([]);
const layout = createStandardTranscriptLayout();
const rows = computed(() =>
  standard.value ? layout(messages.value, running.value) : undefined,
);
function itemClass(message: PineTranscriptMessage): string | undefined {
  const row = rows.value?.get(message);
  if (!row) return undefined;
  if (row.items.length === 0) return EMPTY_MESSAGE_MARGIN_CLASS;
  return row.items[0].kind !== "work" && row.followsAssistant
    ? TOOL_CALL_TURN_MARGIN_CLASS
    : undefined;
}

let scroller: MessageScrollerContext;
const ScrollerProbe = defineComponent({
  setup() {
    scroller = useMessageScrollerContext();
    return () => null;
  },
});
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function message(
  id: string,
  role: "assistant" | "user",
  blocks: PineTranscriptMessage["blocks"],
  status: PineTranscriptMessage["status"] = "complete",
): PineTranscriptMessage {
  return { id, createdAt: "2000-01-01T00:00:00Z", role, status, blocks };
}
function put(next: PineTranscriptMessage): void {
  const index = messages.value.findIndex(({ id }) => id === next.id);
  messages.value =
    index === -1
      ? [...messages.value, next]
      : messages.value.map((item, at) => (at === index ? next : item));
}

function sample(phase: string) {
  const viewport = document.querySelector<HTMLElement>(
    '[data-slot="message-scroller-viewport"]',
  )!;
  return {
    phase,
    at: performance.now(),
    top: viewport.scrollTop,
    height: viewport.scrollHeight,
    distanceToEnd:
      viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop,
    following: scroller.followingBottom.value,
    header:
      document
        .querySelector('[data-slot="work-block-header"]')
        ?.getBoundingClientRect().height ?? 0,
  };
}

async function run(options: Options) {
  standard.value = options.standard;
  running.value = false;
  messages.value = [
    message("history", "assistant", [
      { type: "text", text: "Earlier conversation.\n\n".repeat(25) },
    ]),
  ];
  await nextTick();
  await sleep(300);
  running.value = true;
  put(message("u", "user", [{ type: "text", text: "Look into it." }]));
  await sleep(650);
  const tool = {
    type: "toolCall" as const,
    toolCall: {
      id: "t1",
      name: "read",
      status: "complete" as const,
      input: { path: "/tmp/file.ts" },
    },
  };
  const id = options.sameMessage || options.toolAfter ? "a1" : "a2";
  const before = options.sameMessage ? [tool] : [];
  if (!options.toolAfter)
    put(
      message(
        "a1",
        "assistant",
        [tool],
        options.sameMessage ? "streaming" : "complete",
      ),
    );
  await sleep(200);
  if (options.follow) scroller.scrollToEnd();

  const samples: ReturnType<typeof sample>[] = [];
  let phase = "writing";
  let frame = requestAnimationFrame(function record() {
    // While a text is replaced, what was painted: before the paint, the
    // scroller has not answered this frame's resize yet.
    if (phase === "replaced")
      setTimeout(() => samples.push(sample("replaced")));
    else samples.push(sample(phase));
    frame = requestAnimationFrame(record);
  });
  const answer = Array.from(
    { length: options.paragraphs },
    (_, index) =>
      `Paragraph ${index + 1}. ${"Some words of the answer. ".repeat(12)}` +
      (options.code && index % 4 === 3
        ? "\n\n```ts\nconst a = 1;\nconst b = 2;\nconsole.log(a + b);\n```"
        : ""),
  ).join("\n\n");
  for (let end = 60; end < answer.length + 60; end += 60) {
    put(
      message(
        id,
        "assistant",
        [...before, { type: "text", text: answer.slice(0, end) }],
        "streaming",
      ),
    );
    await sleep(16);
  }
  await sleep(700);
  phase = "ended";
  const text = { type: "text" as const, text: answer };
  if (options.toolAfter) {
    put(message(id, "assistant", [text, tool], "streaming"));
    await sleep(1_200);
    if (options.nextParagraphs !== undefined) {
      phase = "replaced";
      const next = "A few words of the next text. "
        .repeat(8)
        .concat("\n\n")
        .repeat(options.nextParagraphs);
      for (let end = 40; end < next.length + 40; end += 40) {
        put(
          message(
            "a2",
            "assistant",
            [{ type: "text", text: next.slice(0, end) }],
            "streaming",
          ),
        );
        await sleep(16);
      }
      await sleep(1_500);
    }
    cancelAnimationFrame(frame);
    return samples;
  }
  put(message(id, "assistant", [...before, text]));
  await sleep(30);
  phase = "idle";
  running.value = false;
  await sleep(1_800);
  cancelAnimationFrame(frame);
  return samples;
}

onMounted(() => {
  (
    window as Window & { pineReplyFinishTest?: { run: typeof run } }
  ).pineReplyFinishTest = { run };
});
</script>

<template>
  <div
    style="width: 760px; height: 650px; margin: 20px auto"
    class="flex flex-col bg-background text-foreground"
  >
    <MessageScrollerProvider
      auto-scroll
      :follow-animated="running"
      default-scroll-position="last-anchor"
    >
      <ScrollerProbe />
      <MessageScroller>
        <MessageScrollerViewport>
          <MessageScrollerContent class="p-8" spacer-class="h-16">
            <MessageScrollerItem
              v-for="item in messages"
              :key="item.id"
              :message-id="item.id"
              :scroll-anchor="item.role === 'user'"
              :class="itemClass(item)"
            >
              <ProjectTranscriptMessage
                :message="item"
                :standard-items="rows?.get(item)?.items"
                :follows-assistant="rows?.get(item)?.followsAssistant"
              />
            </MessageScrollerItem>
          </MessageScrollerContent>
        </MessageScrollerViewport>
      </MessageScroller>
    </MessageScrollerProvider>
  </div>
</template>
