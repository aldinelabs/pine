import { flushPromises, mount } from "@vue/test-utils";
import {
  BrainIcon,
  CheckIcon,
  FileTextIcon,
  MessageSquareTextIcon,
  ShieldBanIcon,
  WorkflowIcon,
} from "@lucide/vue";
import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { BackgroundTaskSnapshot } from "@pine/pi-background-tasks";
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

function mountBlock(segment: WorkSegment) {
  return mount(ProjectWorkBlock, {
    props: { segment },
    global: { plugins: [createAppI18n("en-US"), createPinia()] },
    attachTo: document.body,
  });
}

describe("ProjectWorkBlock", () => {
  afterEach(() => vi.useRealTimers());

  it("shows the latest step and the latest text while live", () => {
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

  it("counts ended background processes in and lists them", async () => {
    const entry = {
      kind: "task" as const,
      key: "n1:0",
      task: {
        id: "b1",
        name: "Watch build",
        status: "completed",
      } as BackgroundTaskSnapshot,
    };
    const wrapper = mountBlock({
      key: "a1:0",
      live: true,
      entries: [entry],
      activity: entry,
    });
    const label = () => wrapper.get('[data-slot="work-block-label"]').text();
    expect(label()).toBe("Background process Watch build completed");
    await wrapper.setProps({
      segment: { key: "a1:0", live: false, entries: [entry] },
    });
    expect(label()).toBe("Background process Watch build completed");
    await wrapper.setProps({
      segment: {
        key: "a1:0",
        live: false,
        entries: [{ kind: "tool", key: "a1:0", toolCall: read }, entry],
      },
    });
    expect(label()).toBe("Read 1 files, 1 background processes ended");
    await wrapper.get('[data-slot="work-block-header"]').trigger("click");
    await flushPromises();
    const row = wrapper.get('[data-testid="project-background-task-marker"]');
    expect(row.text()).toBe("Background process Watch build completed");
    expect(row.findComponent(WorkflowIcon).exists()).toBe(true);
    expect(row.findComponent(CheckIcon).exists()).toBe(false);
    wrapper.unmount();
  });

  it("lists the text written between steps behind a message icon", async () => {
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
    expect(text.findComponent(MessageSquareTextIcon).exists()).toBe(true);
    expect(text.text()).toBe("Looking.");
    wrapper.unmount();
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
