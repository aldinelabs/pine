import { flushPromises, mount } from "@vue/test-utils";
import { BrainIcon, CheckIcon, FileTextIcon, ShieldBanIcon } from "@lucide/vue";
import { createPinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, inject } from "vue";
import { createAppI18n } from "@/app/i18n";
import { markdownFileLinkOpener } from "@/components/markdown/fileLink";
import type { PineToolCall } from "@/shared/sessions";
import IntelligentUiBlock from "@/components/intelligent-ui/IntelligentUiBlock.vue";
import ProjectWorkBlock from "../ProjectWorkBlock.vue";
import type { WorkSegment } from "../standardTranscript";

const read: PineToolCall = {
  id: "t1",
  name: "read",
  status: "complete",
  input: { path: "/project/src/main.ts" },
};

function stubMedia(matches: (query: string) => boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: matches(query),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

/** Text whose click opens a file link; with Alt, one that does not exist. */
const LinkOpener = defineComponent({
  setup() {
    const open = inject(markdownFileLinkOpener);
    return () =>
      h("a", {
        onClick: (event: MouseEvent) =>
          open?.(event.altKey ? "missing.md" : "notes.md"),
      });
  },
});

function mountBlock(
  segment: WorkSegment,
  global: { stubs?: Record<string, boolean> } = {},
) {
  return mount(ProjectWorkBlock, {
    props: { segment },
    global: { plugins: [createAppI18n("en-US"), createPinia()], ...global },
    attachTo: document.body,
  });
}

describe("ProjectWorkBlock", () => {
  afterEach(() => vi.useRealTimers());

  it("shows the latest step and the latest text while live", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [{ kind: "tool", key: "a1:0", toolCall: read }],
      activity: {
        kind: "thinking",
        key: "a1:1",
        active: true,
        startedAt: Date.now() - 2_500,
      },
      note: { kind: "text", key: "a1:2", text: "Checking the entry point." },
    });
    expect(wrapper.get('[data-slot="work-block-label"]').text()).toBe(
      "Thinking (2.5s)",
    );
    expect(wrapper.get('[data-slot="work-block-note"]').text()).toContain(
      "Checking the entry point.",
    );
    wrapper.unmount();
  });

  it("says on its line, and in the open list, that Pine tries again", async () => {
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [{ kind: "tool", key: "a1:0", toolCall: read }],
      activity: {
        kind: "retrying",
        key: "a2:0",
        error: {
          message: "Connection error.",
          retrying: { attempt: 1, maxAttempts: 3 },
        },
      },
    });
    const text = "Network problem. Retrying (attempt 1 of 3)…";
    expect(wrapper.get('[data-slot="work-block-label"]').text()).toBe(text);
    await wrapper.get('[data-slot="work-block-header"]').trigger("click");
    expect(wrapper.get('[data-slot="work-block-current"]').text()).toBe(text);
    wrapper.unmount();
  });

  it("summarizes its steps once done and lists them with their icons", async () => {
    const wrapper = mountBlock({
      key: "a1:0",
      live: false,
      entries: [
        { kind: "thinking", key: "a1:0", thinking: "**Plan** the read" },
        { kind: "tool", key: "a1:1", toolCall: read },
        { kind: "tool", key: "a1:2", toolCall: { ...read, id: "t2" } },
      ],
    });
    expect(wrapper.find('[data-slot="work-block-note"]').exists()).toBe(false);
    expect(wrapper.get('[data-slot="work-block-label"]').text()).toBe(
      "Read 2 files",
    );
    // Two reads show the read icon once.
    expect(
      wrapper
        .get('[data-slot="work-block-header"] [data-tool-icons]')
        .findAllComponents(FileTextIcon),
    ).toHaveLength(1);
    await wrapper.get('[data-slot="work-block-header"]').trigger("click");
    await flushPromises();
    const steps = wrapper.get('[data-slot="work-block-steps"]');
    expect(steps.findComponent(FileTextIcon).exists()).toBe(true);
    expect(steps.findComponent(CheckIcon).exists()).toBe(false);
    const thinking = steps.get('[data-slot="work-thinking-line"]');
    // No icon, so thoughts read apart from the tool rows' kind icons, but an
    // empty slot keeps the text in line with theirs.
    expect(thinking.find("svg").exists()).toBe(false);
    expect(
      thinking.get('[data-slot="work-thinking-icon-slot"]').element.children,
    ).toHaveLength(0);
    expect(thinking.text()).toBe("Plan the read");
    await thinking.trigger("click");
    await flushPromises();
    expect(
      document.body.querySelector('[data-testid="work-thinking-dialog"]'),
    ).not.toBeNull();
    wrapper.unmount();
  });

  it("only counts its steps when the summary does not fit on one line", async () => {
    let room = 100;
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        return {
          width: this.classList.contains("w-max") ? 300 : room,
        } as DOMRect;
      });
    const rects = vi
      .spyOn(HTMLElement.prototype, "getClientRects")
      .mockReturnValue([{}] as unknown as DOMRectList);
    const entries = [
      { kind: "tool" as const, key: "a1:0", toolCall: read },
      {
        kind: "tool" as const,
        key: "a1:1",
        toolCall: { ...read, id: "t2", name: "bash", input: { command: "ls" } },
      },
    ];
    const wrapper = mountBlock({ key: "a1:0", live: false, entries });
    await flushPromises();
    const label = () => wrapper.get('[data-slot="work-block-label"]').text();
    expect(label()).toBe("Took 2 steps");
    // With room for the full summary, it comes back.
    room = 400;
    await wrapper.setProps({
      segment: {
        key: "a1:0",
        live: false,
        entries: [
          ...entries,
          { kind: "tool", key: "a1:2", toolCall: { ...read, id: "t3" } },
        ],
      },
    });
    await flushPromises();
    expect(label()).toBe("Read 2 files, Ran 1 commands");
    rect.mockRestore();
    rects.mockRestore();
    wrapper.unmount();
  });

  it("lists the text written between steps as reply text, without an icon", async () => {
    const wrapper = mountBlock({
      key: "a1:0",
      live: false,
      entries: [
        { kind: "text", key: "a1:0", text: "Looking." },
        { kind: "tool", key: "a1:1", toolCall: read },
      ],
    });
    await wrapper.get('[data-slot="work-block-header"]').trigger("click");
    await flushPromises();
    const text = wrapper.get('[data-slot="work-block-text"]');
    expect(text.find("svg").exists()).toBe(false);
    expect(text.classes()).not.toContain("text-muted-foreground");
    expect(text.attributes("data-text-key")).toBe("a1:0");
    expect(text.text()).toBe("Looking.");
    wrapper.unmount();
  });

  describe("on a phone", () => {
    const drawer = () =>
      document.body.querySelector<HTMLElement>(
        '[data-testid="work-block-drawer"]',
      );
    const note = { kind: "text" as const, key: "a1:0", text: "Looking." };
    const step = { kind: "tool" as const, key: "a1:1", toolCall: read };

    beforeEach(() => {
      stubMedia((query) => query === "(width < 40rem)");
    });
    afterEach(() => vi.unstubAllGlobals());

    it("opens the steps in a drawer and leaves the block as it is", async () => {
      const wrapper = mountBlock({
        key: "a1:0",
        live: false,
        entries: [note, step],
      });
      const header = wrapper.get('[data-slot="work-block-header"]');
      expect(header.attributes("aria-haspopup")).toBe("dialog");
      await header.trigger("click");
      await flushPromises();
      expect(wrapper.find('[data-slot="work-block-steps"]').exists()).toBe(
        false,
      );
      expect(wrapper.find('[data-slot="work-block-panel"]').exists()).toBe(
        false,
      );
      expect(header.find(".rotate-90").exists()).toBe(false);
      expect(
        drawer()?.querySelector('[data-slot="drawer-title"]')?.textContent,
      ).toBe("Read 1 files");
      expect(
        drawer()?.querySelector('[data-slot="work-block-text"]')?.textContent,
      ).toContain("Looking.");
      document.activeElement?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
      await flushPromises();
      expect(header.attributes("aria-expanded")).toBe("false");
      expect(drawer()).toBeNull();
      wrapper.unmount();
    });

    it("goes on in the open drawer while the block works", async () => {
      const wrapper = mountBlock({
        key: "a1:0",
        live: true,
        entries: [note],
        activity: { kind: "working", key: "a1:1" },
      });
      await wrapper.get('[data-slot="work-block-header"]').trigger("click");
      await flushPromises();
      const opened = drawer();
      const title = () =>
        drawer()?.querySelector('[data-slot="drawer-title"]')?.textContent;
      expect(title()).toBe("Working");
      const entries = [
        note,
        step,
        { kind: "text" as const, key: "a1:2", text: "Found it." },
      ];
      await wrapper.setProps({
        segment: {
          key: "a1:0",
          live: true,
          entries,
          activity: { kind: "writing", key: "a1:3" },
        },
      });
      await flushPromises();
      expect(drawer()).toBe(opened);
      expect(drawer()?.textContent).toContain("Found it.");
      expect(
        drawer()?.querySelector('[data-slot="work-block-current"]')
          ?.textContent,
      ).toContain("Writing");
      await wrapper.setProps({
        segment: { key: "a1:0", live: false, entries },
      });
      expect(drawer()).toBe(opened);
      expect(title()).toBe("Read 1 files");
      wrapper.unmount();
    });

    it("closes the drawer for a file a link in it opens", async () => {
      const openLink = vi.fn((path: string) => path !== "missing.md");
      const wrapper = mount(ProjectWorkBlock, {
        props: { segment: { key: "a1:0", live: false, entries: [note, step] } },
        global: {
          plugins: [createAppI18n("en-US"), createPinia()],
          provide: { [markdownFileLinkOpener as symbol]: openLink },
          stubs: { ProjectWorkText: LinkOpener },
        },
        attachTo: document.body,
      });
      const header = wrapper.get('[data-slot="work-block-header"]');
      await header.trigger("click");
      await flushPromises();
      const text = wrapper.getComponent(LinkOpener);
      await text.trigger("click", { altKey: true });
      await flushPromises();
      expect(openLink).toHaveBeenLastCalledWith("missing.md");
      expect(header.attributes("aria-expanded")).toBe("true");
      await text.trigger("click");
      await flushPromises();
      expect(openLink).toHaveBeenLastCalledWith("notes.md");
      expect(header.attributes("aria-expanded")).toBe("false");
      wrapper.unmount();
    });
  });

  it("unfolds its first line above text that was already showing", () => {
    const animate = vi.fn();
    stubMedia(() => false);
    // The test DOM may lack it, so it is defined rather than spied on.
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "animate",
    );
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value: animate,
    });
    const note = { kind: "text" as const, key: "a1:0", text: "Looking." };
    const segment: WorkSegment = {
      key: "a1:0",
      live: true,
      entries: [note],
      note,
      activity: { kind: "working", key: "a1:1" },
    };
    mountBlock(segment).unmount();
    expect(animate).not.toHaveBeenCalled();
    const wrapper = mount(ProjectWorkBlock, {
      props: { segment, unfold: { gap: true } },
      global: { plugins: [createAppI18n("en-US"), createPinia()] },
      attachTo: document.body,
    });
    // The line itself, and the gap above the block.
    expect(animate.mock.contexts).toEqual([
      wrapper.get('[data-slot="work-block-header"]').element,
      wrapper.get('[data-slot="work-block"]').element,
    ]);
    expect(animate.mock.calls[0][0][0]).toMatchObject({
      height: "0px",
      opacity: 0,
    });
    wrapper.unmount();
    if (original)
      Object.defineProperty(HTMLElement.prototype, "animate", original);
    else Reflect.deleteProperty(HTMLElement.prototype, "animate");
    vi.unstubAllGlobals();
  });

  it("ends the open panel with what is going on while it works", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const step = { kind: "tool" as const, key: "a1:0", toolCall: read };
    const running = {
      ...step,
      key: "a1:1",
      toolCall: { ...read, id: "t2", status: "running" as const },
    };
    const segment = (
      entries: WorkSegment["entries"],
      activity?: WorkSegment["activity"],
    ): { segment: WorkSegment } => ({
      segment: { key: "a1:0", live: !!activity, entries, activity },
    });
    const wrapper = mountBlock(segment([step], step).segment);
    await wrapper.get('[data-slot="work-block-header"]').trigger("click");
    await flushPromises();
    const current = () =>
      wrapper.find(
        '[data-slot="work-block-panel"] [data-slot="work-block-current"]',
      );
    // Between steps.
    expect(current().text()).toBe("Working");
    await wrapper.setProps(
      segment([step], {
        kind: "thinking",
        key: "a1:1",
        active: true,
        text: "Read it first.\n\nThen",
        startedAt: Date.now() - 2_500,
      }),
    );
    // Thinking being written is itself the last step.
    expect(current().exists()).toBe(false);
    expect(wrapper.get('[data-slot="work-thinking-timer"]').text()).toBe(
      "Thinking (2.5s)",
    );
    await wrapper.setProps(segment([step], { kind: "writing", key: "a1:1" }));
    expect(current().text()).toBe("Writing");
    // Also while an earlier call of the same message waits to run.
    await wrapper.setProps(
      segment([step, running], { kind: "preparing", key: "a1:2" }),
    );
    expect(current().text()).toBe("Preparing a tool call");
    expect(wrapper.get('[data-slot="work-block-label"]').text()).toBe(
      "Preparing a tool call",
    );
    // A running tool call is itself the last step.
    await wrapper.setProps(segment([step, running], running));
    expect(current().exists()).toBe(false);
    await wrapper.setProps(segment([step]));
    expect(current().exists()).toBe(false);
    wrapper.unmount();
  });

  it("streams the thinking being written whole, then folds it into its line", async () => {
    vi.useFakeTimers();
    const step = { kind: "tool" as const, key: "a1:0", toolCall: read };
    const thinking = (text: string): WorkSegment => ({
      key: "a1:0",
      live: true,
      entries: [step],
      activity: {
        kind: "thinking",
        key: "a1:1",
        active: true,
        text,
        startedAt: Date.now(),
      },
    });
    const wrapper = mountBlock(thinking("Read it first."));
    await wrapper.get('[data-slot="work-block-header"]').trigger("click");
    const panel = () => wrapper.find('[data-slot="work-thinking-panel"]');
    expect(panel().text()).toContain("Read it first.");
    expect(wrapper.find('[data-slot="work-thinking-line"]').exists()).toBe(
      false,
    );
    await wrapper.setProps({
      segment: thinking("Read it first.\n\nThen the tests"),
    });
    await vi.advanceTimersByTimeAsync(200);
    // The paragraph still being written shows too.
    expect(panel().text()).toContain("Read it first.");
    expect(panel().text()).toContain("Then the tests");

    const row = wrapper.get('[data-slot="work-thinking"]').element;
    const body = panel().element;
    await wrapper.setProps({
      segment: {
        key: "a1:0",
        live: true,
        entries: [
          step,
          {
            kind: "thinking",
            key: "a1:1",
            thinking: "Read it first.\n\nThen the tests.",
          },
        ],
        activity: { kind: "preparing", key: "a1:2" },
      },
    });
    // The same row goes on: its panel folds while the line takes its place.
    expect(wrapper.get('[data-slot="work-thinking"]').element).toBe(row);
    expect(panel().element).toBe(body);
    expect(wrapper.get('[data-slot="work-thinking-fold"]').classes()).toContain(
      "grid-rows-[0fr]",
    );
    expect(wrapper.get('[data-slot="work-thinking-line"]').text()).toBe(
      "Read it first. Then the tests.",
    );
    await vi.advanceTimersByTimeAsync(500);
    expect(panel().exists()).toBe(false);
    wrapper.unmount();
  });

  it("shows thinking in full until a tool call follows", async () => {
    const thought = {
      kind: "thinking" as const,
      key: "a1:0",
      thinking: "First idea.\n\nSecond idea.",
    };
    const wrapper = mountBlock({
      key: "a1:0",
      live: false,
      entries: [thought],
    });
    await wrapper.get('[data-slot="work-block-header"]').trigger("click");
    const line = () => wrapper.find('[data-slot="work-thinking-line"]');
    const fold = () =>
      wrapper.get('[data-slot="work-thinking-fold"]').classes();
    expect(line().exists()).toBe(false);
    expect(fold()).toContain("grid-rows-[1fr]");
    expect(fold()).not.toContain("pl-6");
    expect(wrapper.get('[data-slot="work-thinking-panel"]').text()).toContain(
      "Second idea.",
    );

    await wrapper.setProps({
      segment: {
        key: "a1:0",
        live: true,
        entries: [thought],
        activity: { kind: "preparing", key: "a1:1" },
      },
    });
    expect(line().text()).toBe("First idea. Second idea.");
    expect(fold()).toContain("grid-rows-[0fr]");
    expect(wrapper.find('[data-slot="work-block-current"]').exists()).toBe(
      true,
    );
    wrapper.unmount();
  });

  it("shows a row for each other call made along with the latest", async () => {
    const entry = (n: number) => ({
      kind: "tool" as const,
      key: `a1:${n}`,
      toolCall: { ...read, id: `t${n}`, input: { path: `/p/${n}.ts` } },
    });
    const all = [entry(0), entry(1), entry(2)];
    const live = (count: number): { segment: WorkSegment } => ({
      segment: {
        key: "a1:0",
        live: true,
        entries: all.slice(0, count),
        activity: all[count - 1],
        ...(count > 1 ? { parallel: all.slice(0, count - 1) } : {}),
      },
    });
    const wrapper = mountBlock(live(1).segment);
    const rows = () =>
      wrapper
        .findAll('[data-slot="work-block-parallel"] [data-call]')
        .map((row) => row.text());
    const label = () => wrapper.get('[data-slot="work-block-label"]').text();
    expect(rows()).toEqual([]);
    await wrapper.setProps(live(3));
    await flushPromises();
    expect(rows()).toEqual(["Read 0.ts", "Read 1.ts"]);
    expect(label()).toBe("Read 2.ts");

    // The open panel lists them itself.
    const header = wrapper.get('[data-slot="work-block-header"]');
    await header.trigger("click");
    await flushPromises();
    expect(rows()).toEqual([]);
    await header.trigger("click");
    await flushPromises();
    expect(rows()).toHaveLength(2);

    // Done: one summary line.
    await wrapper.setProps({
      segment: { key: "a1:0", live: false, entries: all },
    });
    await flushPromises();
    expect(rows()).toEqual([]);
    expect(label()).toBe("Read 3 files");
    wrapper.unmount();
  });

  it("slides the rows in, and folds them before they go", async () => {
    let end = () => {};
    const animate = vi.fn<(keyframes: Keyframe[]) => object>(() => ({
      finished: new Promise<void>((resolve) => (end = resolve)),
      cancel() {},
      playState: "running",
    }));
    const define = (name: string, descriptor: PropertyDescriptor) =>
      Object.defineProperty(HTMLElement.prototype, name, {
        configurable: true,
        ...descriptor,
      });
    define("animate", { value: animate });
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({ height: 36 } as DOMRect);
    const height = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetHeight",
    )!;
    define("offsetHeight", { get: () => 36 });
    const first = { kind: "tool" as const, key: "a1:0", toolCall: read };
    const second = { ...first, key: "a1:1", toolCall: { ...read, id: "t2" } };
    const segment: WorkSegment = {
      key: "a1:0",
      live: true,
      entries: [first],
      activity: first,
    };
    const wrapper = mountBlock(segment);
    const list = () => wrapper.find('[data-slot="work-block-parallel"]');
    const onList = () =>
      animate.mock.calls
        .filter((_, index) => animate.mock.contexts[index] === list().element)
        .map(([keyframes]) => keyframes);
    await wrapper.setProps({
      segment: {
        ...segment,
        entries: [first, second],
        activity: second,
        parallel: [first],
      },
    });
    await flushPromises();
    expect(onList()).toEqual([[{ height: "0px" }, { height: "36px" }]]);

    await wrapper.setProps({
      segment: {
        ...segment,
        entries: [first, second],
        activity: { kind: "thinking", key: "a2:0", active: true },
      },
    });
    await flushPromises();
    expect(onList().at(-1)).toEqual([
      { height: "36px", opacity: 1 },
      { height: "0px", opacity: 0 },
    ]);
    expect(list().findAll("[data-call]")).toHaveLength(1);
    end();
    await flushPromises();
    expect(list().exists()).toBe(false);

    wrapper.unmount();
    rect.mockRestore();
    define("offsetHeight", height);
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
  });

  it("starts a new text with the last one's room, and closes it", async () => {
    let end = () => {};
    const animate = vi.fn<(keyframes: Keyframe[]) => object>(() => ({
      finished: new Promise<void>((resolve) => (end = resolve)),
      cancel() {},
    }));
    const define = (name: string, descriptor: PropertyDescriptor) =>
      Object.defineProperty(HTMLElement.prototype, name, {
        configurable: true,
        ...descriptor,
      });
    const height = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetHeight",
    )!;
    define("animate", { value: animate });
    define("offsetHeight", {
      get(this: HTMLElement) {
        return this.textContent.includes("Long") ? 600 : 24;
      },
    });
    const first = { kind: "text" as const, key: "a1:0", text: "Long text." };
    const step = { kind: "tool" as const, key: "a1:1", toolCall: read };
    const segment: WorkSegment = {
      key: "a1:0",
      live: true,
      entries: [first, step],
      activity: step,
      note: first,
    };
    // The real transition: only its hooks are under test.
    const wrapper = mountBlock(segment, { stubs: { transition: false } });
    const note = () => wrapper.get('[data-slot="work-block-note"]');
    const onNote = () =>
      animate.mock.calls
        .filter((_, index) => animate.mock.contexts[index] === note().element)
        .map(([keyframes]) => keyframes);
    await wrapper.setProps({
      segment: { ...segment, note: { ...first, key: "a2:0", text: "Short." } },
    });
    await flushPromises();
    expect(onNote()).toEqual([[{ opacity: 1 }, { opacity: 0 }]]);
    end();
    await flushPromises();
    expect(note().text()).toContain("Short.");
    expect(onNote()).toEqual([[{ minHeight: "600px" }, { minHeight: "24px" }]]);
    wrapper.unmount();
    define("offsetHeight", height);
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
  });

  it("keeps its second line in place when a steering message cuts in", async () => {
    const note = { kind: "text" as const, key: "a1:0", text: "Looking." };
    const step = { kind: "tool" as const, key: "a1:1", toolCall: read };
    const entries = [note, step];
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries,
      activity: step,
      note,
    });
    const line = wrapper.get('[data-slot="work-block-note"]').element;
    await wrapper.setProps({
      segment: { key: "a1:0", live: false, entries, note },
    });
    await flushPromises();
    expect(wrapper.get('[data-slot="work-block-note"]').element).toBe(line);
    expect(line.textContent).toContain("Looking.");
    // The first line is the summary now.
    expect(
      wrapper.get('[data-slot="work-block"]').attributes("data-live"),
    ).toBeUndefined();
    wrapper.unmount();
  });

  it("takes the text of an ended block over from one it never showed", async () => {
    // The window was hidden while the run went on to another text and was cut
    // off there, so the block goes from the one text to the other in one step.
    const note = (index: number, text: string) => ({
      kind: "text" as const,
      key: `a${index}:0`,
      text,
    });
    const [first, last] = [note(1, "Looking."), note(2, "Now the tests.")];
    const step = { kind: "tool" as const, key: "a1:1", toolCall: read };
    // The real transition; the test utilities replace it by default.
    const wrapper = mount(ProjectWorkBlock, {
      props: {
        segment: {
          key: "a1:0",
          live: true,
          entries: [first, step],
          activity: step,
          note: first,
        },
      },
      global: {
        plugins: [createAppI18n("en-US"), createPinia()],
        stubs: { transition: false },
      },
      attachTo: document.body,
    });
    await wrapper.setProps({
      segment: {
        key: "a1:0",
        live: false,
        entries: [first, step, last],
        note: last,
      },
    });
    await flushPromises();
    const notes = wrapper.findAll('[data-slot="work-block-note"]');
    expect(notes.map((element) => element.text())).toEqual(["Now the tests."]);
    wrapper.unmount();
  });

  it("keeps the text being written in place once the model works on", async () => {
    vi.useFakeTimers();
    const draft = { kind: "text" as const, key: "a1:1", text: "Maybe" };
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [{ kind: "tool", key: "a1:0", toolCall: read }],
      activity: { kind: "writing", key: "a1:1" },
      draft,
    });
    const note = wrapper.get('[data-slot="work-block-note"]');
    await wrapper.setProps({
      segment: {
        key: "a1:0",
        live: true,
        entries: [
          { kind: "tool", key: "a1:0", toolCall: read },
          { ...draft, text: "Maybe not." },
        ],
        activity: { kind: "tool", key: "a1:2", toolCall: read },
        note: { ...draft, text: "Maybe not." },
      },
    });
    const muted = wrapper.get('[data-slot="work-block-note"]');
    expect(muted.element).toBe(note.element);
    // It keeps its streaming render until its last fade has played.
    expect(
      muted.find('.markdown-content[data-streaming="true"]').exists(),
    ).toBe(true);
    vi.advanceTimersByTime(1_000);
    await flushPromises();
    expect(
      wrapper
        .get('[data-slot="work-block-note"]')
        .find('.markdown-content[data-streaming="true"]')
        .exists(),
    ).toBe(false);
    wrapper.unmount();
  });

  it("marks a block that only wrote text as done with a check", () => {
    const wrapper = mountBlock({
      key: "a1:0",
      live: false,
      entries: [{ kind: "text", key: "a1:0", text: "Looking." }],
    });
    const header = wrapper.get('[data-slot="work-block-header"]');
    expect(header.text()).toContain("Worked");
    expect(header.findComponent(CheckIcon).exists()).toBe(true);
    wrapper.unmount();
  });

  it("shows the latest finished thinking paragraph after the timer", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [{ kind: "tool", key: "a1:0", toolCall: read }],
      activity: {
        kind: "thinking",
        key: "a1:2",
        active: true,
        startedAt: Date.now() - 2_500,
        text: "**Plan**\n\nFinished   paragraph\nhere\n\nStill writ",
      },
      note: { kind: "text", key: "a1:1", text: "Checking." },
    });
    const label = wrapper.get('[data-slot="work-block-label"]');
    expect(label.get('[data-slot="work-thinking-label"]').text()).toBe(
      "Thinking (2.5s)",
    );
    expect(label.get('[data-slot="work-thinking-paragraph"]').text()).toBe(
      "Finished paragraph here",
    );
    expect(wrapper.get('[data-slot="work-block-note"]').text()).toContain(
      "Checking.",
    );
    wrapper.unmount();
  });

  it("swaps only the thinking paragraph when a new one is finished", async () => {
    const segment = (text: string): WorkSegment => ({
      key: "a1:0",
      live: true,
      entries: [],
      activity: { kind: "thinking", key: "a1:0", active: true, text },
    });
    const wrapper = mountBlock(segment("First\n\nx"));
    const timer = wrapper.get('[data-slot="work-thinking-label"]').element;
    const paragraph = () =>
      wrapper.get('[data-slot="work-thinking-paragraph"]');
    const first = paragraph().element;

    await wrapper.setProps({ segment: segment("First\n\nSecond\n\nx") });

    expect(paragraph().text()).toBe("Second");
    expect(paragraph().element).not.toBe(first);
    expect(wrapper.get('[data-slot="work-thinking-label"]').element).toBe(
      timer,
    );
    wrapper.unmount();
  });

  it("shows no paragraph until one is finished", () => {
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [{ kind: "tool", key: "a1:0", toolCall: read }],
      activity: {
        kind: "thinking",
        key: "a1:2",
        active: true,
        text: "Still writing the first",
      },
    });
    expect(wrapper.find('[data-slot="work-thinking-paragraph"]').exists()).toBe(
      false,
    );
    wrapper.unmount();
  });

  it("times thinking under a second in tenths", () => {
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [{ kind: "thinking", key: "a1:0", thinking: "Quick" }],
      activity: {
        kind: "thinking",
        key: "a1:0",
        active: false,
        startedAt: 0,
        durationMs: 400,
      },
    });
    expect(wrapper.get('[data-slot="work-thinking-label"]').text()).toBe(
      "Thought for 0.4s",
    );
    wrapper.unmount();
  });

  it("sums a thinking-only block's time behind a brain icon", () => {
    const wrapper = mountBlock({
      key: "a1:0",
      live: false,
      entries: [
        { kind: "thinking", key: "a1:0", thinking: "One", durationMs: 1_200 },
        { kind: "text", key: "a1:1", text: "Hm." },
        { kind: "thinking", key: "a1:2", thinking: "Two", durationMs: 800 },
      ],
    });
    const header = wrapper.get('[data-slot="work-block-header"]');
    expect(header.get('[data-slot="work-block-label"]').text()).toBe(
      "Thought for 2.0s",
    );
    expect(header.findComponent(BrainIcon).exists()).toBe(true);
    wrapper.unmount();
  });

  it("styles the latest tool call's label as its marker does", () => {
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [{ kind: "tool", key: "a1:0", toolCall: read }],
      activity: { kind: "tool", key: "a1:0", toolCall: read },
    });
    const label = wrapper.get('[data-slot="work-block-label"]');
    expect(label.find("code").exists()).toBe(true);
    expect(label.get("code").text()).toContain("main.ts");
    wrapper.unmount();
  });

  it("shimmers the line in the gate's tone while a call is held", () => {
    const wrapper = mount(ProjectWorkBlock, {
      props: {
        segment: {
          key: "a1:0",
          live: true,
          entries: [{ kind: "tool", key: "a1:0", toolCall: read }],
          activity: { kind: "tool", key: "a1:0", toolCall: read },
        },
        awaitingApprovalToolCallIds: new Set(["t1"]),
      },
      global: { plugins: [createAppI18n("en-US"), createPinia()] },
    });
    expect(wrapper.get('[data-slot="tool-call-label"]').classes()).toContain(
      "shimmer-color-warning",
    );
    wrapper.unmount();
  });

  it("marks a denied call with the warning icon and tone", () => {
    const denied: PineToolCall = {
      ...read,
      status: "error",
      approval: { state: "denied", decidedBy: "user" },
    };
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [{ kind: "tool", key: "a1:0", toolCall: denied }],
      activity: { kind: "tool", key: "a1:0", toolCall: denied },
    });
    const header = wrapper.get('[data-slot="work-block-header"]');
    expect(header.findComponent(ShieldBanIcon).exists()).toBe(true);
    expect(header.get('[data-slot="tool-call-label"]').classes()).toContain(
      "text-warning",
    );
    wrapper.unmount();
  });

  it("renders an interface block in the text being written", () => {
    const draft = {
      kind: "text" as const,
      key: "a1:1",
      messageId: "a1",
      text: 'Here:\n\n```openui\nroot = Text("Hi")\n',
    };
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [{ kind: "tool", key: "a1:0", toolCall: read }],
      activity: { kind: "writing", key: "a1:1" },
      draft,
    });
    const block = wrapper
      .get('[data-slot="work-block-note"]')
      .findComponent(IntelligentUiBlock);
    expect(block.exists()).toBe(true);
    expect(block.props()).toMatchObject({ streaming: true, messageId: "a1" });
    wrapper.unmount();
  });

  it("marks a failed call with a badge instead of a red label", () => {
    const failed: PineToolCall = { ...read, status: "error" };
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [{ kind: "tool", key: "a1:0", toolCall: failed }],
      activity: { kind: "tool", key: "a1:0", toolCall: failed },
    });
    const header = wrapper.get('[data-slot="work-block-header"]');
    expect(header.get('[data-slot="work-block-failed"]').text()).toBe("Failed");
    expect(header.get('[data-slot="tool-call-label"]').classes()).not.toContain(
      "text-destructive",
    );
    wrapper.unmount();
  });
});
