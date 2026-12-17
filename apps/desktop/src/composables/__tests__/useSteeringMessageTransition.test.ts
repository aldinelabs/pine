import { flushPromises, mount } from "@vue/test-utils";
import {
  computed,
  defineComponent,
  effectScope,
  nextTick,
  ref,
  type Ref,
} from "vue";
import { createPinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  historyReads,
  resetHistoryReads,
  seedHistory,
} from "@/__tests__/perf/streamHarness";
import { createAppI18n } from "@/app/i18n";
import ProjectStagedSteering from "@/components/project/ProjectStagedSteering.vue";
import ProjectTranscriptMessage from "@/components/project/ProjectTranscriptMessage.vue";
import {
  serializeAttachmentMessage,
  type PineAttachment,
} from "@/shared/attachments";
import { serializeQuoteMessage } from "@/shared/quotes";
import type { PineTranscriptMessage } from "@/stores/session";
import { useSteeringMessageTransition } from "../useSteeringMessageTransition";

const wrappers: ReturnType<typeof mount>[] = [];
const attachment: PineAttachment = {
  name: "notes.md",
  path: "/tmp/notes.md",
  extension: "md",
  modifiedAt: "2000-01-01T00:00:00.000Z",
  size: 1024,
};
let frames: Map<number, FrameRequestCallback>;
let reduced = false;
/** The staged previews animate on the compositor; records what they play. */
interface Played {
  element: HTMLElement;
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  cancelled: boolean;
  finish: () => void;
}
let played: Played[];
let observers: Set<() => void>;
/** Runs the resize observers, as the browser does before it paints. */
async function layout() {
  await flushPromises();
  for (const report of [...observers]) report();
}
const running = (element: HTMLElement, property: "opacity" | "transform") =>
  played.filter(
    (animation) =>
      animation.element === element &&
      !animation.cancelled &&
      property in animation.keyframes[0],
  );
/** How far from its place each running glide starts, by the preview's text. */
const glides = () =>
  Object.fromEntries(
    [
      ...document.querySelectorAll<HTMLElement>(
        '[data-slot="staged-steering-message"]',
      ),
    ].flatMap((row) =>
      running(row, "transform").map((animation) => [
        row.querySelector(".whitespace-pre-wrap")!.textContent.trim(),
        animation.keyframes[0].transform,
      ]),
    ),
  );
function message(id: string, text: string): PineTranscriptMessage {
  return {
    id,
    createdAt: "2000-01-01T00:00:00.000Z",
    role: "user",
    status: "complete",
    blocks: [{ type: "text", text }],
  };
}
function setup(queueValues = ["Queued message"]) {
  const queue = ref(queueValues);
  const messages: Ref<PineTranscriptMessage[]> = ref([]);
  const active = ref(true);
  const sessionId = ref<string | undefined>("session");
  let transition!: ReturnType<typeof useSteeringMessageTransition>;
  const wrapper = mount(
    defineComponent({
      components: { ProjectStagedSteering, ProjectTranscriptMessage },
      setup() {
        const container = ref<HTMLElement | null>(null);
        transition = useSteeringMessageTransition({
          container,
          queue,
          messages,
          // What the store's structure version tracks: the ids in order.
          structureVersion: computed(() =>
            messages.value.map((message) => message.id).join("\n"),
          ),
          userMessages: computed(() =>
            messages.value.filter((message) => message.role === "user"),
          ),
          active,
          sessionId,
        });
        return { container, queue, messages };
      },
      template: `<div ref="container"><ProjectStagedSteering :steering-messages="queue" /><div v-for="message in messages" :key="message.id" :data-message-id="message.id"><ProjectTranscriptMessage :message="message" /></div><div data-slot="session-composer" /></div>`,
    }),
    {
      attachTo: document.body,
      global: { plugins: [createPinia(), createAppI18n("en-US")] },
    },
  );
  wrappers.push(wrapper);
  return { wrapper, queue, messages, active, sessionId, transition };
}
function frame(time: number) {
  const pending = [...frames.values()];
  frames.clear();
  pending.forEach((callback) => callback(time));
}

beforeEach(() => {
  frames = new Map();
  reduced = false;
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  played = [];
  observers = new Set();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      private readonly report: () => void;
      constructor(callback: () => void) {
        this.report = () => callback();
      }
      observe() {
        observers.add(this.report);
      }
      unobserve() {}
      disconnect() {
        observers.delete(this.report);
      }
    },
  );
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value(
      this: HTMLElement,
      keyframes: Keyframe[],
      options: KeyframeAnimationOptions,
    ) {
      const target = new EventTarget();
      const entry: Played = {
        element: this,
        keyframes,
        options,
        cancelled: false,
        finish: () => target.dispatchEvent(new Event("finish")),
      };
      played.push(entry);
      return Object.assign(target, {
        cancel: () => {
          entry.cancelled = true;
        },
      });
    },
  });
  vi.stubGlobal("matchMedia", () => ({ matches: reduced }));
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      // Previews and the composer sit at the bottom; messages sit above them.
      const atTail =
        !!this.closest('[data-slot="staged-steering-message"]') ||
        this.matches('[data-slot="session-composer"]');
      return new DOMRect(200, atTail ? 600 : 300, 100, 40);
    },
  );
});
afterEach(() => {
  wrappers.splice(0).forEach((wrapper) => wrapper.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

it("flies a consumed queue bubble into its destination across separate IPC batches", async () => {
  const { wrapper, queue, messages } = setup();
  queue.value = [];
  await flushPromises();
  messages.value = [message("user-1", "Queued message")];
  await flushPromises();
  const target = wrapper.get<HTMLElement>(
    '[data-message-id="user-1"] [data-slot="message-content"]',
  );
  const flight = document.querySelector<HTMLElement>(
    '[data-slot="steering-message-flight"]',
  )!;
  expect(flight.querySelector('[data-slot="bubble"]')?.textContent).toContain(
    "Queued message",
  );
  expect(flight.style.position).toBe("fixed");
  expect(flight.style.transform).toContain("200px, 600px");
  expect(flight.getAttribute("aria-hidden")).toBe("true");
  // The dashed source and the real message trade opacity on one curve. The
  // message that takes over stays visible and only transparent: hiding its
  // visibility would make the hand-over fade invisible and pop in at the end.
  expect(flight.style.opacity).toBe("1");
  expect(target.element.style.opacity).toBe("0");
  expect(target.element.style.visibility).not.toBe("hidden");
  frame(0);
  frame(250);
  expect(Number(flight.style.opacity)).toBeLessThan(1);
  expect(Number(target.element.style.opacity)).toBeGreaterThan(0);
  expect(
    Number(flight.style.opacity) + Number(target.element.style.opacity),
  ).toBeCloseTo(1);
  frame(500);
  expect(
    document.querySelector('[data-slot="steering-message-flight"]'),
  ).toBeNull();
  expect(target.element.style.opacity).toBe("");
  expect(target.element.style.transform).toBe("");
});

it.each(["Review this", ""])(
  "flies the complete queued content without stretching, with prompt %j",
  async (prompt) => {
    const quotes = [{ text: "Earlier context" }];
    const queued = serializeAttachmentMessage(
      [attachment],
      serializeQuoteMessage(quotes, prompt),
    );
    const { wrapper, queue, messages } = setup([queued]);
    queue.value = [];
    messages.value = [
      {
        ...message("sent", prompt),
        blocks: [
          { type: "attachments", attachments: [attachment] },
          { type: "quotes", quotes },
          ...(prompt ? [{ type: "text" as const, text: prompt }] : []),
        ],
      },
    ];
    await flushPromises();
    const target = wrapper.get<HTMLElement>(
      '[data-message-id="sent"] [data-slot="message-content"]',
    ).element;
    const flight = document.querySelector<HTMLElement>(
      '[data-slot="steering-message-flight"]',
    )!;
    expect(
      flight.querySelector('[data-slot="attachment-group"]'),
    ).not.toBeNull();
    expect(flight.querySelector('[data-slot="quote-list"]')).not.toBeNull();
    expect(
      flight.querySelector('[data-slot="staged-steering-actions"]'),
    ).toBeNull();
    expect(target.style.opacity).toBe("0");
    // Even if a preview or destination settles to a different size, no
    // non-uniform scale may be applied to either copy of the content.
    let top = 300;
    vi.spyOn(target, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(100, top, 240, 180),
    );
    frame(0);
    frame(250);
    top = 180;
    frame(350);
    expect(flight.style.transform).not.toContain("scale");
    expect(target.style.transform).not.toContain("scale");
    expect(flight.style.width).toBe("100px");
    frame(500);
    expect(target.style.opacity).toBe("");
    expect(target.style.transform).toBe("");
    expect(flight.isConnected).toBe(false);
  },
);

it("flies a queued attachment without a text bubble", async () => {
  const { wrapper, queue, messages } = setup([
    serializeAttachmentMessage([attachment], ""),
  ]);
  queue.value = [];
  messages.value = [
    {
      ...message("file", ""),
      blocks: [{ type: "attachments", attachments: [attachment] }],
    },
  ];
  await flushPromises();
  const flight = document.querySelector<HTMLElement>(
    '[data-slot="steering-message-flight"]',
  )!;
  expect(flight.querySelector('[data-slot="bubble"]')).toBeNull();
  expect(flight.textContent).toContain("notes.md");
  frame(0);
  frame(250);
  const target = wrapper.get<HTMLElement>(
    '[data-slot="message-content"]',
  ).element;
  expect(target.style.transform).not.toContain("scale");
  frame(500);
  expect(target.style.transform).toBe("");
});

it("reveals attachments and text together and releases them on user scrolling", async () => {
  const { wrapper, messages } = setup([]);
  messages.value = [
    {
      ...message("mixed", "Review this"),
      blocks: [
        { type: "attachments", attachments: [attachment] },
        { type: "text", text: "Review this" },
      ],
    },
  ];
  await flushPromises();
  const target = wrapper.get<HTMLElement>(
    '[data-slot="message-content"]',
  ).element;
  expect(target.querySelector('[data-slot="attachment-group"]')).not.toBeNull();
  expect(
    target.querySelector('[data-slot="user-message-text"]'),
  ).not.toBeNull();
  expect(target.style.opacity).toBe("0");
  frame(0);
  frame(100);
  expect(target.style.transform).toContain("translate");
  window.dispatchEvent(new Event("wheel"));
  expect(target.style.opacity).toBe("");
  expect(target.style.transform).toBe("");
});

it("keeps flying when the message row is replaced mid-flight", async () => {
  const { wrapper, queue, messages } = setup();
  queue.value = [];
  await flushPromises();
  messages.value = [message("user-1", "Queued message")];
  await flushPromises();
  frame(0);
  frame(100);
  // A re-render can swap the row for a fresh node without inline styles.
  const row = wrapper.get<HTMLElement>('[data-message-id="user-1"]');
  const replacement = row.element.cloneNode(true) as HTMLElement;
  const bubble = replacement.querySelector<HTMLElement>(
    '[data-slot="message-content"]',
  )!;
  bubble.removeAttribute("style");
  row.element.replaceWith(replacement);
  expect(
    document.querySelector('[data-slot="steering-message-flight"]'),
  ).not.toBeNull();
  frame(200);
  // The hand-over continues on the new node instead of being dropped.
  expect(bubble.style.opacity).not.toBe("");
  expect(Number(bubble.style.opacity)).toBeGreaterThan(0);
  frame(500);
  expect(
    document.querySelector('[data-slot="steering-message-flight"]'),
  ).toBeNull();
  expect(bubble.style.opacity).toBe("");
});

it("does not animate the message of an edited turn", async () => {
  const { wrapper, messages } = setup([]);
  await flushPromises();
  messages.value = [
    message("old", "Earlier"),
    message("user-1", "Original"),
    { ...message("reply", "Reply"), role: "assistant" as const },
  ];
  await flushPromises();
  // Editing removes the turn from the tail, then the rewrite comes back.
  messages.value = [message("old", "Earlier")];
  await flushPromises();
  messages.value = [message("old", "Earlier"), message("user-2", "Edited")];
  await flushPromises();
  const target = wrapper.get<HTMLElement>(
    '[data-message-id="user-2"] [data-slot="message-content"]',
  );
  expect(target.element.style.opacity).toBe("");
  expect(target.element.style.transform).toBe("");
  // The next ordinary send still animates.
  messages.value = [...messages.value, message("user-3", "After the edit")];
  await flushPromises();
  expect(
    wrapper.get<HTMLElement>(
      '[data-message-id="user-3"] [data-slot="message-content"]',
    ).element.style.opacity,
  ).toBe("0");
});

it("does not animate a withdrawn message or an unrelated new message", async () => {
  const { queue, messages } = setup();
  queue.value = [];
  await flushPromises();
  messages.value = [message("other", "Unrelated")];
  await flushPromises();
  expect(
    document.querySelector('[data-slot="steering-message-flight"]'),
  ).toBeNull();
});

it("respects reduced motion", async () => {
  reduced = true;
  const { queue, messages } = setup();
  queue.value = [];
  messages.value = [message("user-1", "Queued message")];
  await flushPromises();
  expect(
    document.querySelector('[data-slot="steering-message-flight"]'),
  ).toBeNull();
});

it("cancels safely when the tab becomes inactive", async () => {
  const { wrapper, queue, messages, active } = setup();
  queue.value = [];
  messages.value = [message("user-1", "Queued message")];
  await flushPromises();
  expect(
    document.querySelector('[data-slot="steering-message-flight"]'),
  ).not.toBeNull();
  active.value = false;
  expect(
    document.querySelector('[data-slot="steering-message-flight"]'),
  ).toBeNull();
  expect(
    wrapper.get<HTMLElement>('[data-slot="message-content"]').element.style
      .opacity,
  ).toBe("");
});

it("reveals a normally sent message from the composer, without a flight overlay", async () => {
  const { wrapper, messages } = setup([]);
  await flushPromises();
  // A transcript that already shows an earlier turn, then a normal send.
  messages.value = [message("old", "Earlier")];
  await flushPromises();
  messages.value = [message("old", "Earlier"), message("user-1", "Sent")];
  await flushPromises();
  expect(
    document.querySelector('[data-slot="steering-message-flight"]'),
  ).toBeNull();
  const target = wrapper.get<HTMLElement>(
    '[data-message-id="user-1"] [data-slot="message-content"]',
  );
  expect(target.element.style.opacity).toBe("0");
  // It leaves from the composer and rises into place, so a plain send moves.
  expect(target.element.style.transform).toContain("300px");
  frame(0);
  frame(250);
  expect(Number(target.element.style.opacity)).toBeGreaterThan(0);
  frame(500);
  expect(target.element.style.opacity).toBe("");
  expect(target.element.style.transform).toBe("");
});

const PREVIEW = '[data-slot="staged-steering-message"]';
const LIST = '[data-slot="staged-steering-messages"]';

/**
 * Lays the previews out above a composer at 700, 80px each, bottom-aligned
 * as the transcript's tail holds them; `shown` adds what is still gliding.
 */
function stackPreviews() {
  const shown = new Map<Element, number>();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const rows = [...document.querySelectorAll(PREVIEW)];
      if (this.matches(LIST))
        return new DOMRect(200, 600 - rows.length * 80, 100, rows.length * 80);
      const index = rows.indexOf(this);
      return index < 0
        ? new DOMRect(200, 700, 100, 40)
        : new DOMRect(
            200,
            600 - (rows.length - index) * 80 + (shown.get(this) ?? 0),
            100,
            80,
          );
    },
  );
  return shown;
}

it("raises a message sent while the agent runs from the composer into the staged previews", async () => {
  stackPreviews();
  const { wrapper, queue } = setup([]);
  await flushPromises();
  queue.value = ["Steer this way"];
  await layout();
  // The bubble and its actions rise together, from the composer's top.
  const preview = wrapper.get<HTMLElement>(PREVIEW);
  expect(preview.find('[data-slot="staged-steering-actions"]').exists()).toBe(
    true,
  );
  expect(glides()).toEqual({ "Steer this way": "translateY(180px)" });
  expect(running(preview.element, "opacity")).toHaveLength(1);
});

it("glides the staged previews out of the way of a new one", async () => {
  stackPreviews();
  const { wrapper, queue } = setup(["Alpha"]);
  await flushPromises();
  const alpha = wrapper.get(PREVIEW).element;
  queue.value = ["Alpha", "Beta"];
  await layout();
  expect(wrapper.findAll(PREVIEW)[0].element).toBe(alpha);
  expect(glides()).toEqual({
    Alpha: "translateY(80px)",
    Beta: "translateY(180px)",
  });
});

it("glides the previews that stay together when one is withdrawn", async () => {
  stackPreviews();
  const { wrapper, queue } = setup(["Alpha", "Beta", "Gamma"]);
  await flushPromises();
  const [alpha, , gamma] = wrapper.findAll(PREVIEW).map((row) => row.element);
  queue.value = ["Alpha", "Gamma"];
  await layout();
  expect(wrapper.findAll(PREVIEW).map((row) => row.element)).toEqual([
    alpha,
    gamma,
  ]);
  // The last one holds its place above the composer, so only the first moves.
  expect(glides()).toEqual({ Alpha: "translateY(-80px)" });
  expect(played.some(({ keyframes }) => "opacity" in keyframes[0])).toBe(false);

  // The list shrank under it: its clip reaches back over the way it takes.
  const list = wrapper.get<HTMLElement>(LIST).element;
  expect(list.style.paddingTop).toBe("80px");
  expect(list.style.marginTop).toBe("-80px");
  played.at(-1)!.finish();
  expect(list.style.paddingTop).toBe("");
  expect(list.style.marginTop).toBe("");
});

it("carries a glide on from the place on screen when the queue changes again", async () => {
  const shown = stackPreviews();
  const { wrapper, queue } = setup(["Alpha"]);
  await flushPromises();
  queue.value = ["Alpha", "Beta"];
  await layout();
  // Alpha still has 30px of its way to go when Beta is withdrawn.
  const alpha = wrapper.get<HTMLElement>(PREVIEW).element;
  shown.set(alpha, 30);
  queue.value = ["Alpha"];
  await flushPromises();
  shown.clear();
  await layout();
  expect(running(alpha, "transform")).toHaveLength(1);
  expect(glides()).toEqual({ Alpha: "translateY(-50px)" });
});

it("holds the previews while the composer shrinks ahead of the new message", async () => {
  const shown = stackPreviews();
  const { wrapper, queue, transition } = setup(["Alpha"]);
  await flushPromises();
  const alpha = wrapper.get<HTMLElement>(PREVIEW).element;
  // Before: everything 60px higher, above a taller composer.
  shown.set(alpha, -60);
  transition.glideStaged({ hold: true });
  shown.clear();
  await layout();
  expect(glides()).toEqual({ Alpha: "translateY(-60px)" });
  const [held] = running(alpha, "transform");
  expect(held.options.delay).toBeGreaterThan(0);
  expect(held.options.fill).toBe("backwards");

  shown.set(alpha, -60);
  queue.value = ["Alpha", "Beta"];
  await flushPromises();
  shown.clear();
  await layout();
  expect(glides().Alpha).toBe("translateY(20px)");
  expect(running(alpha, "transform")[0].options.delay).toBe(0);
});

it("moves the previews at once with reduced motion", async () => {
  reduced = true;
  stackPreviews();
  const { queue } = setup(["Alpha"]);
  await flushPromises();
  queue.value = ["Alpha", "Beta"];
  await layout();
  expect(played).toEqual([]);
});

it("does not raise previews that were already queued when a session opens or returns", async () => {
  const { active, sessionId, queue } = setup(["Already queued"]);
  await layout();
  expect(played).toEqual([]);

  active.value = false;
  await flushPromises();
  active.value = true;
  await layout();
  expect(played).toEqual([]);

  sessionId.value = "other";
  queue.value = ["Another session's queue"];
  await layout();
  expect(played).toEqual([]);
});

it("flies a preview consumed while it is still rising without its arrival styles", async () => {
  const { wrapper, queue, messages } = setup([]);
  await flushPromises();
  queue.value = ["Quick steer"];
  await layout();
  expect(
    running(wrapper.get<HTMLElement>(PREVIEW).element, "opacity"),
  ).toHaveLength(1);
  queue.value = [];
  messages.value = [message("user-1", "Quick steer")];
  await flushPromises();
  const flight = document.querySelector<HTMLElement>(
    '[data-slot="steering-message-flight"] [data-steering-content]',
  )!;
  expect(flight.style.opacity).toBe("");
  expect(flight.style.transform).toBe("");
});

it("does not reveal history loads, prepends or assistant messages", async () => {
  const { wrapper, messages } = setup([]);
  await flushPromises();
  // First fill is a history load.
  messages.value = [
    message("a", "A"),
    { ...message("b", "B"), role: "assistant" as const },
  ];
  await flushPromises();
  for (const id of ["a", "b"]) {
    expect(
      wrapper.get<HTMLElement>(
        `[data-message-id="${id}"] [data-slot="message-content"]`,
      ).element.style.opacity,
    ).toBe("");
  }
  // Loading earlier messages prepends new ids.
  messages.value = [message("old", "Old"), ...messages.value];
  await flushPromises();
  expect(
    wrapper.get<HTMLElement>(
      '[data-message-id="old"] [data-slot="message-content"]',
    ).element.style.opacity,
  ).toBe("");
  // A plain assistant append is not a sent user message.
  messages.value = [
    ...messages.value,
    { ...message("c", "C"), role: "assistant" as const },
  ];
  await flushPromises();
  expect(
    wrapper.get<HTMLElement>(
      '[data-message-id="c"] [data-slot="message-content"]',
    ).element.style.opacity,
  ).toBe("");
});

it("handles two identical queued messages without sharing destinations", async () => {
  const { queue, messages } = setup(["Same", "Same"]);
  queue.value = [];
  messages.value = [message("user-1", "Same"), message("user-2", "Same")];
  await flushPromises();
  expect(
    document.querySelectorAll('[data-slot="steering-message-flight"]'),
  ).toHaveLength(2);
  frame(0);
  frame(500);
  expect(
    document.querySelectorAll('[data-slot="steering-message-flight"]'),
  ).toHaveLength(0);
});

it("expires unmatched snapshots so later messages do not fly from stale positions", async () => {
  vi.useFakeTimers();
  const { queue, messages } = setup();
  queue.value = [];
  await flushPromises();
  await vi.advanceTimersByTimeAsync(5_001);
  messages.value = [message("later", "Queued message")];
  await flushPromises();
  expect(
    document.querySelector('[data-slot="steering-message-flight"]'),
  ).toBeNull();
});

it("is not woken by a streaming update that replaces a message in place", async () => {
  const list = ref([message("user-1", "Hello")]);
  const version = ref(1);
  let reads = 0;
  const messages = {
    get value() {
      reads += 1;
      return list.value;
    },
  } as Ref<PineTranscriptMessage[]>;
  const scope = effectScope();
  scope.run(() =>
    useSteeringMessageTransition({
      container: ref(null),
      queue: ref([]),
      messages,
      structureVersion: version,
      userMessages: computed(() => list.value),
      active: ref(true),
      sessionId: ref("session"),
    }),
  );
  expect(reads).toBe(1);

  // Same ids in the same order: the store keeps its structure version.
  list.value = [message("user-1", "Hello, again")];
  await nextTick();
  expect(reads).toBe(1);

  list.value = [...list.value, message("user-2", "Next")];
  version.value += 1;
  await nextTick();
  expect(reads).toBe(2);
  scope.stop();
});

it("reads only the appended messages when the transcript grows", async () => {
  /** History reads of appending an assistant row, then a user message. */
  async function appendReads(count: number) {
    const list = ref<PineTranscriptMessage[]>(seedHistory(count));
    const users = ref<readonly PineTranscriptMessage[]>(
      list.value.filter((entry) => entry.role === "user"),
    );
    const version = ref(0);
    const scope = effectScope();
    scope.run(() =>
      useSteeringMessageTransition({
        container: ref(null),
        queue: ref([]),
        messages: list,
        structureVersion: version,
        userMessages: users,
        active: ref(true),
        sessionId: ref("session"),
      }),
    );
    await nextTick();
    resetHistoryReads();
    const assistant: PineTranscriptMessage = {
      ...message("assistant-new", "Working on it."),
      role: "assistant",
    };
    list.value = [...list.value, assistant];
    version.value += 1;
    await nextTick();
    const user = message("user-new", "Next");
    list.value = [...list.value, user];
    users.value = [...users.value, user];
    version.value += 1;
    await nextTick();
    const reads = historyReads();
    scope.stop();
    return reads;
  }

  const short = await appendReads(130);
  const long = await appendReads(2050);
  expect(long).toBe(short);
});
