import { flushPromises, mount } from "@vue/test-utils";
import { defineComponent, h, ref } from "vue";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { serializeChoicesMessage } from "@/shared/choices";
import { createAppI18n } from "@/app/i18n";
import { serializeAttachmentMessage } from "@/shared/attachments";
import type { PineTranscriptMessage } from "@/stores/session";
import ProjectCompactionMarker from "../ProjectCompactionMarker.vue";
import ProjectErrorMarker from "../ProjectErrorMarker.vue";
import ProjectThinkingMarker from "../ProjectThinkingMarker.vue";
import ProjectWorkBlock from "../ProjectWorkBlock.vue";
import type { StandardItem } from "../standardTranscript";
import ProjectTranscriptMessage from "../ProjectTranscriptMessage.vue";
import ProjectToolCallGroup from "../ProjectToolCallGroup.vue";
import ProjectToolCallMarker from "../ProjectToolCallMarker.vue";
import { layoutStandardTurn } from "../standardTranscript";
import MarkdownContent from "@/components/markdown/MarkdownContent.vue";
import IntelligentUiBlock from "@/components/intelligent-ui/IntelligentUiBlock.vue";
import { parseContentBlocks } from "@/shared/sessions";
import { provideMessageScroller } from "@/components/ui/message-scroller/useMessageScroller";
import { assistantViewKey } from "@/components/assistant/context";
import { markWeChatMessage } from "@/shared/assistant";

function mountMessage(
  message: PineTranscriptMessage,
  props: {
    canRewrite?: boolean;
    retry?: () => void;
    rewriteMessage?: (messageId: string, message: string) => Promise<boolean>;
    deleteMessage?: (messageId: string) => Promise<void>;
    standardItems?: readonly StandardItem[];
    followsAssistant?: boolean;
  } = {},
) {
  return mount(ProjectTranscriptMessage, {
    props: { message, ...props },
    global: {
      plugins: [createAppI18n("zh-CN")],
    },
  });
}

describe("ProjectTranscriptMessage", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("shows where a message to the Assistant came from, without the WeChat mark", () => {
    const user = (id: string, text: string): PineTranscriptMessage => ({
      createdAt: "2026-11-24T00:00:00.000Z",
      id,
      role: "user",
      status: "complete",
      blocks: [{ type: "text", text }],
    });
    const mountInAssistant = (message: PineTranscriptMessage) =>
      mount(ProjectTranscriptMessage, {
        props: { message },
        global: {
          plugins: [createAppI18n("zh-CN")],
          provide: { [assistantViewKey as symbol]: true },
        },
      });

    const wechat = mountInAssistant(
      user("from-wechat", markWeChatMessage("导航那个好了没")),
    );
    const source = wechat.get('[data-testid="assistant-message-source"]');
    expect(source.attributes("data-source")).toBe("wechat");
    expect(source.text()).toBe("来自微信");
    expect(wechat.text()).toContain("导航那个好了没");
    expect(wechat.text()).not.toContain("[WeChat]");

    const desktop = mountInAssistant(user("from-desktop", "看看在跑什么"));
    expect(
      desktop
        .get('[data-testid="assistant-message-source"]')
        .attributes("data-source"),
    ).toBe("desktop");

    // The source heads the whole message, attachments included.
    const withFile = mountInAssistant({
      ...user("with-file", markWeChatMessage("转成 gif")),
      blocks: [
        {
          type: "attachments",
          attachments: [
            {
              extension: "mp4",
              kind: "file",
              modifiedAt: "2026-12-06T00:00:00.000Z",
              name: "video.mp4",
              path: "/tmp/video.mp4",
              size: 1024,
            },
          ],
        },
        { type: "text", text: markWeChatMessage("转成 gif") },
      ],
    });
    const html = withFile.html();
    expect(html.indexOf('data-testid="assistant-message-source"')).toBeLessThan(
      html.indexOf("video.mp4"),
    );

    // Outside the Assistant a message shows as written.
    const elsewhere = mountMessage(user("elsewhere", "看看在跑什么"));
    expect(
      elsewhere.find('[data-testid="assistant-message-source"]').exists(),
    ).toBe(false);
  });

  it("shows the Orchestrator's conversation as a chat of bubbles, without an avatar", () => {
    const message = (
      role: "user" | "assistant",
      text: string,
    ): PineTranscriptMessage => ({
      createdAt: "2026-11-26T00:00:00.000Z",
      id: role,
      role,
      status: "complete",
      blocks: [{ type: "text", text }],
    });
    const mountIn = (inAssistant: boolean, value: PineTranscriptMessage) =>
      mount(ProjectTranscriptMessage, {
        props: { message: value },
        global: {
          plugins: [createAppI18n("zh-CN")],
          provide: { [assistantViewKey as symbol]: inAssistant },
        },
      });

    const reply = mountIn(true, message("assistant", "好，结束了告诉你。"));
    expect(reply.find('[data-slot="message-avatar"]').exists()).toBe(false);
    const bubble = reply.get("[data-orchestrator-bubble]");
    expect(bubble.attributes("data-variant")).toBe("muted");
    expect(bubble.text()).toContain("好，结束了告诉你。");

    const own = mountIn(true, message("user", "博客弄好了跟我说一声"));
    expect(
      own
        .get('[data-slot="user-message-row"] [data-slot="bubble"]')
        .attributes("data-variant"),
    ).toBe("default");

    // Other sessions keep full-width replies and the secondary bubble.
    const elsewhere = mountIn(false, message("assistant", "Done."));
    expect(elsewhere.find("[data-orchestrator-bubble]").exists()).toBe(false);
    expect(
      mountIn(false, message("user", "Hi"))
        .get('[data-slot="user-message-row"] [data-slot="bubble"]')
        .attributes("data-variant"),
    ).toBe("secondary");
  });

  it("leaves out the Orchestrator's thinking, tool calls and the text still being typed", async () => {
    const message = ref<PineTranscriptMessage>({
      createdAt: "2026-11-30T00:00:00.000Z",
      id: "reply",
      role: "assistant",
      status: "streaming",
      blocks: [
        { type: "thinking", thinking: "先看看状态" },
        {
          type: "toolCall",
          toolCall: {
            id: "overview",
            name: "pine_overview",
            status: "complete",
            input: {},
          },
        },
        { type: "text", text: "好，我" },
      ],
    });
    const wrapper = mount(
      defineComponent({
        setup: () => () =>
          h(ProjectTranscriptMessage, { message: message.value }),
      }),
      {
        global: {
          plugins: [createAppI18n("zh-CN")],
          provide: { [assistantViewKey as symbol]: true },
        },
      },
    );

    expect(wrapper.findComponent(ProjectThinkingMarker).exists()).toBe(false);
    expect(wrapper.findComponent(ProjectToolCallMarker).exists()).toBe(false);
    expect(wrapper.find("[data-orchestrator-bubble]").exists()).toBe(false);
    expect(wrapper.findComponent(MarkdownContent).exists()).toBe(false);
    expect(wrapper.text()).not.toContain("好，我");

    message.value = {
      ...message.value,
      status: "complete",
      blocks: [
        ...message.value.blocks.slice(0, 2),
        { type: "text", text: "好，我去看看。" },
      ],
    };
    await flushPromises();
    expect(wrapper.get("[data-orchestrator-bubble]").text()).toContain(
      "好，我去看看。",
    );
    wrapper.unmount();
  });

  it.each(["text", "toolCall"] as const)(
    "folds live thinking when %s follows it",
    async (kind) => {
      const message = ref<PineTranscriptMessage>({
        id: "assistant",
        createdAt: "2000-01-01T00:00:00Z",
        role: "assistant",
        status: "streaming",
        thinkingStatus: "streaming",
        blocks: [
          { type: "text", text: "Earlier output." },
          { type: "thinking", thinking: "Check the next file." },
        ],
      });
      const wrapper = mount(
        defineComponent({
          setup() {
            provideMessageScroller({ autoScroll: true });
            return () =>
              h(ProjectTranscriptMessage, { message: message.value });
          },
        }),
        { global: { plugins: [createAppI18n("en-US")] } },
      );
      try {
        expect(
          wrapper
            .findComponent(ProjectThinkingMarker)
            .get("button")
            .attributes("aria-expanded"),
        ).toBe("true");
        message.value = {
          ...message.value,
          thinkingStatus: "complete",
          blocks: [
            ...message.value.blocks,
            kind === "text"
              ? { type: "text", text: "Here is the result." }
              : {
                  type: "toolCall",
                  toolCall: {
                    id: "read",
                    name: "read",
                    status: "complete",
                    input: { path: "/tmp/file.ts" },
                  },
                },
          ],
        };
        await flushPromises();
        expect(
          wrapper
            .findComponent(ProjectThinkingMarker)
            .get("button")
            .attributes("aria-expanded"),
        ).toBe("false");
      } finally {
        wrapper.unmount();
      }
    },
  );

  it("holds the message's top when its editor opens", async () => {
    const holdElementTop = vi.fn();
    const wrapper = mount(
      defineComponent({
        setup() {
          const engine = provideMessageScroller({ autoScroll: true });
          engine.context.holdElementTop = holdElementTop;
          return () =>
            h(ProjectTranscriptMessage, {
              message: {
                createdAt: "2026-10-02T00:00:00.000Z",
                id: "user-edit",
                role: "user",
                status: "complete",
                blocks: [{ type: "text", text: "Original" }],
              },
              canRewrite: true,
              rewriteMessage: () => Promise.resolve(true),
            });
        },
      }),
      { global: { plugins: [createAppI18n("zh-CN")] } },
    );
    await wrapper.get('[aria-label="编辑消息"]').trigger("click");
    expect(holdElementTop).toHaveBeenCalledTimes(1);
    expect(holdElementTop.mock.calls[0][0]).toBe(
      wrapper.get('[data-slot="message"]').element,
    );
    wrapper.unmount();
  });

  it("renders an interactive block inside a progress report", () => {
    const wrapper = mountMessage({
      id: "assistant",
      createdAt: "2000-01-01T00:00:00Z",
      role: "assistant",
      status: "complete",
      blocks: parseContentBlocks([
        {
          type: "toolCall",
          id: "call-report",
          name: "report_progress",
          arguments: {
            content:
              'Two options so far.\n```openui\nroot = Card([b], "Pick")\nb = Button("A")\n```',
          },
        },
        { type: "text", text: "Final answer." },
      ]),
    });
    const blocks = wrapper.findAllComponents(IntelligentUiBlock);
    expect(blocks).toHaveLength(1);
    expect(blocks[0].props("code")).toContain('Button("A")');
    wrapper.unmount();
  });

  it("renders streaming assistant output as Markdown too", () => {
    const wrapper = mountMessage({
      createdAt: "2026-08-26T00:00:00.000Z",
      id: "assistant-streaming",
      role: "assistant",
      status: "streaming",
      blocks: [{ type: "text", text: "**Still streaming**" }],
    });

    expect(wrapper.find('[data-slot="markdown-content"]').exists()).toBe(true);
    expect(wrapper.get('[data-slot="markdown-content"] strong').text()).toBe(
      "Still streaming",
    );
  });

  it("keeps user messages as plain text", () => {
    const wrapper = mountMessage({
      createdAt: "2026-08-26T00:00:00.000Z",
      id: "user-complete",
      role: "user",
      status: "complete",
      blocks: [{ type: "text", text: "**Literal prompt**" }],
    });

    expect(wrapper.find('[data-slot="markdown-content"]').exists()).toBe(false);
    expect(wrapper.text()).toContain("**Literal prompt**");
  });

  it("shows an automation run's opening message as a card", async () => {
    const wrapper = mountMessage({
      createdAt: "2026-11-04T01:13:22.823Z",
      id: "user-run",
      role: "user",
      status: "complete",
      blocks: [
        {
          type: "text",
          text: [
            '<automation_run name="自动化自检" trigger="manual" started="2026-11-04T01:13:22.823Z" events="1">',
            "You are carrying out an automation the user approved.",
            "",
            "## Instructions",
            "写一份自检报告。",
            "",
            "## How this run works",
            "- Finish by calling automation_report exactly once.",
            "</automation_run>",
          ].join("\n"),
        },
      ],
    });

    const card = wrapper.get('[data-slot="automation-run-message"]');
    expect(card.text()).toContain("自动化自检");
    expect(card.text()).toContain("手动");
    expect(wrapper.find('[data-slot="user-message-row"]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain("automation_run");
    expect(wrapper.text()).not.toContain("automation_report");
    await wrapper.get('[data-slot="collapsible-trigger"]').trigger("click");
    expect(
      wrapper.get('[data-slot="automation-run-instructions"]').text(),
    ).toBe("写一份自检报告。");
  });

  it("renders parsed attachments above the user bubble and opens them", async () => {
    const openAttachment = vi.fn().mockResolvedValue({ opened: true });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: { openAttachment },
    });
    const wrapper = mountMessage({
      createdAt: "2026-09-02T12:00:00.000Z",
      id: "user-attachment",
      role: "user",
      status: "complete",
      blocks: [
        {
          type: "attachments",
          attachments: [
            {
              extension: "md",
              modifiedAt: "2026-09-02T11:59:00.000Z",
              name: "notes.md",
              path: "/Users/example/notes.md",
              size: 1_024,
            },
          ],
        },
        { type: "text", text: "Review this." },
      ],
    });

    const content = wrapper.get('[data-slot="message-content"]');
    expect(content.element.children[0]?.getAttribute("data-slot")).toBe(
      "attachment-group",
    );
    expect(content.element.children[1]?.getAttribute("data-slot")).toBe(
      "user-message-row",
    );
    expect(content.element.children).toHaveLength(2);
    const trigger = wrapper.get('[data-slot="attachment-trigger"]');
    expect(trigger.attributes("aria-label")).toBe("打开附件 notes.md");
    await trigger.trigger("click");
    await flushPromises();
    expect(openAttachment).toHaveBeenCalledWith({
      path: "/Users/example/notes.md",
    });
    expect(wrapper.text()).toContain("notes.md");
    expect(wrapper.text()).toContain("Review this.");
    expect(wrapper.text()).not.toContain("pine_attachments");
    expect(wrapper.get('[data-slot="user-message-text"]').text()).toBe(
      "Review this.",
    );
  });

  it("combines consecutive thinking blocks into one marker with no duplicated text", async () => {
    const wrapper = mountMessage({
      createdAt: "2000-01-01T00:00:00.000Z",
      id: "reasoning",
      role: "assistant",
      status: "complete",
      thinkingStatus: "complete",
      thinkingDurationMs: 18_000,
      blocks: [
        { type: "thinking", thinking: "**First summary**" },
        { type: "thinking", thinking: "**Second summary**" },
        { type: "thinking", thinking: "" },
      ],
    });
    try {
      const markers = wrapper.findAllComponents(ProjectThinkingMarker);
      expect(markers).toHaveLength(1);
      expect(markers[0].text()).toContain("已思考 18 秒");
      await markers[0].get("button").trigger("click");
      expect(
        wrapper
          .findAll("[data-thinking-content] strong")
          .map((node) => node.text()),
      ).toEqual(["First summary", "Second summary"]);
    } finally {
      wrapper.unmount();
    }
  });

  it("hides empty reasoning-only payloads", () => {
    const wrapper = mountMessage({
      createdAt: "2000-01-01T00:00:00.000Z",
      id: "empty-reasoning",
      role: "assistant",
      status: "complete",
      blocks: [
        { type: "thinking", thinking: " \n " },
        { type: "text", text: "Answer" },
      ],
    });
    expect(wrapper.findComponent(ProjectThinkingMarker).exists()).toBe(false);
    wrapper.unmount();
  });

  it("isolates thinking runs around body text and opens the new streaming run", async () => {
    const now = Date.now();
    const wrapper = mountMessage({
      createdAt: "2000-01-01T00:00:00.000Z",
      id: "separate-reasoning",
      role: "assistant",
      status: "streaming",
      thinkingStatus: "streaming",
      thinkingBlocks: {
        0: { status: "complete", startedAt: now - 3_000, durationMs: 1_000 },
        2: { status: "streaming", startedAt: now },
      },
      blocks: [
        { type: "thinking", thinking: "First summary" },
        { type: "text", text: "Progress update" },
        { type: "thinking", thinking: "Second summary" },
      ],
    });
    try {
      const markers = wrapper.findAllComponents(ProjectThinkingMarker);
      expect(markers).toHaveLength(2);
      expect(markers[0].get("button").attributes("aria-expanded")).toBe(
        "false",
      );
      expect(markers[1].get("button").attributes("aria-expanded")).toBe("true");
      expect(markers[0].props("message").thinkingDurationMs).toBe(1_000);
      expect(markers[1].props("message").thinkingStatus).toBe("streaming");
      await markers[0].get("button").trigger("click");
      expect(markers[0].get("[data-thinking-content]").text()).toBe(
        "First summary",
      );
      expect(markers[1].get("[data-thinking-content]").text()).toBe(
        "Second summary",
      );
    } finally {
      wrapper.unmount();
    }
  });

  it("does not repeat a legacy message's total duration on separate runs", () => {
    const wrapper = mountMessage({
      createdAt: "2000-01-01T00:00:00.000Z",
      id: "history-reasoning",
      role: "assistant",
      status: "complete",
      thinkingStatus: "complete",
      thinkingDurationMs: 18_000,
      blocks: [
        { type: "thinking", thinking: "First summary" },
        { type: "text", text: "Progress update" },
        { type: "thinking", thinking: "Second summary" },
      ],
    });
    for (const marker of wrapper.findAllComponents(ProjectThinkingMarker)) {
      expect(marker.props("message").thinkingDurationMs).toBeUndefined();
    }
    wrapper.unmount();
  });

  it("keeps the same marker and user expansion state when the run grows", async () => {
    const wrapper = mountMessage({
      createdAt: "2000-01-01T00:00:00.000Z",
      id: "growing-reasoning",
      role: "assistant",
      status: "streaming",
      thinkingStatus: "streaming",
      thinkingStartedAt: Date.now(),
      blocks: [{ type: "thinking", thinking: "First summary" }],
    });
    try {
      const marker = wrapper.getComponent(ProjectThinkingMarker);
      await marker.get("button").trigger("click");
      expect(marker.get("button").attributes("aria-expanded")).toBe("false");
      await wrapper.setProps({
        message: {
          ...wrapper.props("message"),
          blocks: [
            { type: "thinking", thinking: "First summary" },
            { type: "thinking", thinking: "Second summary" },
          ],
        },
      });
      expect(wrapper.findAllComponents(ProjectThinkingMarker)).toHaveLength(1);
      expect(
        wrapper.getComponent(ProjectThinkingMarker).get("button").element,
      ).toBe(marker.get("button").element);
      expect(marker.get("button").attributes("aria-expanded")).toBe("false");
    } finally {
      wrapper.unmount();
    }
  });

  it("renders a single tool call in full instead of folding it", () => {
    const wrapper = mountMessage({
      createdAt: "2026-08-26T00:00:00.000Z",
      id: "assistant-single-tool",
      role: "assistant",
      status: "complete",
      blocks: [
        {
          type: "toolCall",
          toolCall: {
            id: "call-read",
            name: "read",
            status: "complete",
            input: { path: "/project/src/main.ts" },
          },
        },
      ],
    });

    expect(wrapper.findComponent(ProjectToolCallGroup).exists()).toBe(false);
    expect(wrapper.findComponent(ProjectToolCallMarker).exists()).toBe(true);
  });

  it("shows a dedicated MCP call marker with its tool target", () => {
    const wrapper = mountMessage({
      createdAt: "2026-09-25T00:00:00.000Z",
      id: "assistant-mcp-tool",
      role: "assistant",
      status: "complete",
      blocks: [
        {
          type: "toolCall",
          toolCall: {
            id: "call-mcp",
            name: "mcp",
            status: "complete",
            input: { server: "github", tool: "search_repositories", args: {} },
          },
        },
      ],
    });

    expect(wrapper.findComponent(ProjectToolCallMarker).exists()).toBe(true);
    expect(wrapper.text()).toContain(
      "已执行 MCP 工具调用 github.search_repositories",
    );
  });

  it("renders session errors as destructive markers", () => {
    const wrapper = mountMessage({
      createdAt: "2026-08-26T00:00:00.000Z",
      id: "assistant-error",
      role: "assistant",
      status: "complete",
      blocks: [
        {
          type: "error",
          error: { message: "Provider request failed" },
        },
      ],
    });

    const marker = wrapper.getComponent(ProjectErrorMarker);
    expect(marker.get('[data-slot="marker-content"]').text()).toBe(
      "错误: Provider request failed",
    );
    expect(wrapper.find("button").exists()).toBe(false);
  });

  it("offers a retry below an error that can be retried", async () => {
    const retry = vi.fn();
    const wrapper = mountMessage(
      {
        createdAt: "2026-08-26T00:00:00.000Z",
        id: "assistant-error",
        role: "assistant",
        status: "complete",
        blocks: [
          { type: "error", error: { message: "Failed", retryable: true } },
        ],
      },
      { retry },
    );
    const button = wrapper.get("button");
    expect(button.text()).toBe("重试");
    await button.trigger("click");
    expect(retry).toHaveBeenCalledOnce();
  });

  it("renders compaction markers in the assistant transcript", () => {
    const wrapper = mountMessage({
      createdAt: "2026-08-26T00:00:00.000Z",
      id: "assistant-compaction",
      role: "assistant",
      status: "streaming",
      blocks: [
        {
          type: "compaction",
          compaction: { id: "compaction-1", status: "running" },
        },
      ],
    });

    expect(wrapper.findComponent(ProjectCompactionMarker).exists()).toBe(true);
    expect(wrapper.text()).toContain("正在压缩上下文");
  });

  it("leaves a compaction out of the Orchestrator's chat, even beside a reply", () => {
    const wrapper = mount(ProjectTranscriptMessage, {
      props: {
        message: {
          createdAt: "2026-12-06T00:00:00.000Z",
          id: "reply-then-compaction",
          role: "assistant",
          status: "complete",
          blocks: [
            { type: "text", text: "去睡吧。" },
            {
              type: "compaction",
              compaction: { id: "compaction-1", status: "complete" },
            },
          ],
        },
      },
      global: {
        plugins: [createAppI18n("zh-CN")],
        provide: { [assistantViewKey as symbol]: true },
      },
    });

    expect(wrapper.text()).toContain("去睡吧。");
    expect(wrapper.findComponent(ProjectCompactionMarker).exists()).toBe(false);
  });

  it("shows reply text between tool calls as prose that splits the run", () => {
    const toolCall = (id: string, name: string) => ({
      type: "toolCall" as const,
      toolCall: { id, name, status: "complete" as const, input: {} },
    });
    const wrapper = mountMessage({
      createdAt: "2026-11-12T00:00:00.000Z",
      id: "assistant-report",
      role: "assistant",
      status: "complete",
      blocks: [
        toolCall("call-a", "read"),
        { type: "text", text: "Probably the cache." },
        toolCall("call-b", "read"),
        toolCall("call-c", "bash"),
      ],
    });

    const groups = wrapper.findAllComponents(ProjectToolCallGroup);
    expect(groups).toHaveLength(1);
    const grouped = groups[0].findAllComponents(ProjectToolCallMarker).length;
    expect(wrapper.findAllComponents(ProjectToolCallMarker)).toHaveLength(
      1 + grouped,
    );
    const prose = wrapper.findAll(".transcript-prose");
    expect(prose).toHaveLength(1);
    expect(prose[0].text()).toContain("Probably the cache.");
  });

  it("renders no bubble for a blank text block", () => {
    const wrapper = mountMessage({
      createdAt: "2026-11-12T00:00:00.000Z",
      id: "assistant-blank",
      role: "assistant",
      status: "streaming",
      blocks: [
        { type: "text", text: "" },
        { type: "text", text: " \n" },
      ],
    });

    expect(wrapper.find(".transcript-prose").exists()).toBe(false);
    expect(wrapper.find('[data-slot="bubble"]').exists()).toBe(false);
  });

  it("copies the user message text from the hover actions", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const wrapper = mountMessage({
      createdAt: "2026-10-02T00:00:00.000Z",
      id: "user-copy",
      role: "user",
      status: "complete",
      blocks: [{ type: "text", text: "Copy me" }],
    });

    await wrapper.get('[aria-label="复制消息"]').trigger("click");
    await flushPromises();

    expect(writeText).toHaveBeenCalledWith("Copy me");
    // Editing is offered only when the session view can rewrite history.
    expect(wrapper.find('[aria-label="编辑消息"]').exists()).toBe(false);
  });

  it("shows an interface block's answers as chips and keeps them on edit", async () => {
    const choices = {
      values: { plan: "pro", tent: false },
      shown: [{ label: "方案", text: "专业版" }, { text: "炉子" }],
    };
    const rewriteMessage = vi.fn().mockResolvedValue(true);
    const wrapper = mountMessage(
      {
        createdAt: "2026-12-06T00:00:00.000Z",
        id: "answered",
        role: "user",
        status: "complete",
        blocks: [
          { type: "choices", choices },
          { type: "text", text: "就这样" },
        ],
      },
      { canRewrite: true, rewriteMessage },
    );

    expect(
      wrapper.findAll('[data-slot="choice"]').map((chip) => chip.text()),
    ).toEqual(["方案 专业版", "炉子"]);
    expect(wrapper.text()).not.toMatch(/plan|tent/);

    await wrapper.get('[aria-label="编辑消息"]').trigger("click");
    const editor = wrapper.get('[data-slot="user-message-editor"]');
    expect((editor.element as HTMLTextAreaElement).value).toBe("就这样");
    await editor.setValue("改一下");
    await editor.trigger("keydown", { key: "Enter" });
    expect(rewriteMessage).toHaveBeenCalledWith(
      "answered",
      serializeChoicesMessage(choices, "改一下"),
    );
  });

  it("edits a user message in place and sends it with its attachments", async () => {
    const rewriteMessage = vi.fn().mockResolvedValue(true);
    const attachment = {
      extension: "md",
      modifiedAt: "2026-10-02T00:00:00.000Z",
      name: "notes.md",
      path: "/Users/example/notes.md",
      size: 10,
    };
    const wrapper = mountMessage(
      {
        createdAt: "2026-10-02T00:00:00.000Z",
        id: "user-edit",
        role: "user",
        status: "complete",
        blocks: [
          { type: "attachments", attachments: [attachment] },
          { type: "text", text: "Original" },
        ],
      },
      { canRewrite: true, rewriteMessage },
    );

    await wrapper.get('[aria-label="编辑消息"]').trigger("click");
    const editor = wrapper.get('[data-slot="user-message-editor"]');
    expect((editor.element as HTMLTextAreaElement).value).toBe("Original");

    await editor.setValue("Rewritten");
    await wrapper
      .findAll('[data-slot="user-message-edit-actions"] button')
      .find((button) => button.text() === "发送")
      ?.trigger("click");
    await flushPromises();

    expect(rewriteMessage).toHaveBeenCalledWith(
      "user-edit",
      serializeAttachmentMessage([attachment], "Rewritten"),
    );
    expect(wrapper.find('[data-slot="user-message-editor"]').exists()).toBe(
      false,
    );
  });

  it("cancels an in-place edit without sending", async () => {
    const rewriteMessage = vi.fn().mockResolvedValue(true);
    const wrapper = mountMessage(
      {
        createdAt: "2026-10-02T00:00:00.000Z",
        id: "user-cancel",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "Keep me" }],
      },
      { canRewrite: true, rewriteMessage },
    );

    await wrapper.get('[aria-label="编辑消息"]').trigger("click");
    await wrapper.get('[data-slot="user-message-editor"]').setValue("Changed");
    await wrapper
      .get('[data-slot="user-message-editor"]')
      .trigger("keydown", { key: "Escape" });

    expect(rewriteMessage).not.toHaveBeenCalled();
    expect(wrapper.get('[data-slot="user-message-text"]').text()).toBe(
      "Keep me",
    );
  });

  it("disables editing while the session is running", () => {
    const wrapper = mountMessage(
      {
        createdAt: "2026-10-02T00:00:00.000Z",
        id: "user-running",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "Busy" }],
      },
      { canRewrite: false, rewriteMessage: vi.fn() },
    );

    expect(
      wrapper.get('[aria-label="编辑消息"]').attributes("disabled"),
    ).toBeDefined();
  });

  describe("deleting a user message", () => {
    const mountDeletable = (canRewrite = true) => {
      const deleteMessage = vi.fn().mockResolvedValue(undefined);
      const wrapper = mountMessage(
        {
          createdAt: "2026-10-02T00:00:00.000Z",
          id: "user-delete",
          role: "user",
          status: "complete",
          blocks: [{ type: "text", text: "Delete me" }],
        },
        {
          canRewrite,
          rewriteMessage: vi.fn().mockResolvedValue(true),
          deleteMessage,
        },
      );
      const button = wrapper.get('[data-slot="user-message-delete"]');
      /** Clicks `ms` after the page opened. */
      const clickAt = async (ms: number) => {
        const event = new MouseEvent("click", { bubbles: true });
        Object.defineProperty(event, "timeStamp", { value: ms });
        button.element.dispatchEvent(event);
        await flushPromises();
      };
      return { button, clickAt, deleteMessage, wrapper };
    };

    it("asks in the leftmost button and deletes on the second click", async () => {
      const { button, clickAt, deleteMessage, wrapper } = mountDeletable();
      const actions = wrapper.get('[data-slot="user-message-actions"]');
      expect(actions.element.firstElementChild).toBe(button.element);
      expect(button.attributes("aria-label")).toBe("删除消息");

      await clickAt(1_000);
      expect(button.attributes("aria-label")).toBe("确认删除");
      expect(button.attributes("data-variant")).toBe("ghost");
      expect(button.classes()).toContain("text-destructive");
      expect(deleteMessage).not.toHaveBeenCalled();

      await clickAt(2_000);
      expect(deleteMessage).toHaveBeenCalledExactlyOnceWith("user-delete");
      expect(button.attributes("aria-label")).toBe("删除消息");
    });

    it("does not take a double click as the answer", async () => {
      const { clickAt, deleteMessage } = mountDeletable();
      await clickAt(1_000);
      await clickAt(1_120);
      expect(deleteMessage).not.toHaveBeenCalled();
    });

    it("withdraws the question when the pointer leaves or Esc is pressed", async () => {
      const { button, clickAt, deleteMessage, wrapper } = mountDeletable();
      await clickAt(1_000);
      await wrapper.get('[data-slot="user-message-row"]').trigger("mouseleave");
      expect(button.attributes("data-asks")).toBeUndefined();
      await clickAt(2_000);
      expect(button.attributes("data-asks")).toBeDefined();
      await button.trigger("keydown", { key: "Escape" });
      expect(button.attributes("data-asks")).toBeUndefined();
      expect(deleteMessage).not.toHaveBeenCalled();
    });

    it("is unavailable while the session is running", () => {
      const { button } = mountDeletable(false);
      expect(button.attributes("disabled")).toBeDefined();
    });
  });

  it("settles an ended text block once its last fade has played", async () => {
    vi.useFakeTimers();
    const base: PineTranscriptMessage = {
      createdAt: "2026-11-12T00:00:00.000Z",
      id: "assistant-settle",
      role: "assistant",
      status: "streaming",
      blocks: [
        { type: "text", text: "Ended before mount." },
        { type: "text", text: "Still streaming" },
      ],
    };
    const wrapper = mountMessage(base);
    try {
      const finals = () =>
        wrapper
          .findAllComponents(MarkdownContent)
          .map((markdown) => markdown.props("final"));
      // Already ended when the row mounts: nothing is fading, final at once.
      expect(finals()).toEqual([true, false]);

      await wrapper.setProps({
        message: {
          ...base,
          blocks: [
            base.blocks[0],
            { type: "text", text: "Still streaming, now ended." },
            {
              type: "toolCall",
              toolCall: { id: "read", name: "read", status: "pending" },
            },
          ],
        },
      });
      // Ended in front of the reader: its last fade keeps playing first.
      expect(finals()).toEqual([true, false]);
      await vi.advanceTimersByTimeAsync(1_000);
      expect(finals()).toEqual([true, true]);
    } finally {
      wrapper.unmount();
      vi.useRealTimers();
    }
  });

  it("renders a streaming reply block by block, re-rendering only the tail", async () => {
    const base: PineTranscriptMessage = {
      createdAt: "2026-11-13T00:00:00.000Z",
      id: "assistant-blocks",
      role: "assistant",
      status: "streaming",
      blocks: [{ type: "text", text: "One.\n\nTwo" }],
    };
    const wrapper = mountMessage(base);
    const renders = () => wrapper.findAllComponents(MarkdownContent);
    const shape = () =>
      renders().map((markdown) => [
        markdown.props("source"),
        markdown.props("final"),
        markdown.props("flowJoin"),
      ]);
    expect(shape()).toEqual([
      ["One.", false, "end"],
      ["Two", false, "start"],
    ]);
    const first = renders()[0].vm.$.uid;

    await wrapper.setProps({
      message: {
        ...base,
        blocks: [{ type: "text", text: "One.\n\nTwo.\n\nThree" }],
      },
    });
    expect(shape()).toEqual([
      ["One.", true, "end"],
      ["Two.", false, "both"],
      ["Three", false, "start"],
    ]);
    // A completed block keeps its render.
    expect(renders()[0].vm.$.uid).toBe(first);

    // Finishing keeps the blocks, so nothing is laid out again.
    await wrapper.setProps({
      message: {
        ...base,
        status: "complete",
        blocks: [{ type: "text", text: "One.\n\nTwo.\n\nThree." }],
      },
    });
    expect(shape()).toEqual([
      ["One.", true, "end"],
      ["Two.", true, "both"],
      ["Three.", true, "start"],
    ]);
    expect(renders()[0].vm.$.uid).toBe(first);
  });

  it("renders a reply already finished at mount in one piece", () => {
    const wrapper = mountMessage({
      createdAt: "2026-11-13T00:00:00.000Z",
      id: "assistant-finished",
      role: "assistant",
      status: "complete",
      blocks: [{ type: "text", text: "One.\n\nTwo.\n\nThree." }],
    });
    const renders = wrapper.findAllComponents(MarkdownContent);
    expect(renders).toHaveLength(1);
    expect(renders[0].props("source")).toBe("One.\n\nTwo.\n\nThree.");
    expect(renders[0].props("flowJoin")).toBeUndefined();
  });

  it("keeps interface blocks beside the streaming Markdown blocks", async () => {
    const base: PineTranscriptMessage = {
      createdAt: "2026-11-13T00:00:00.000Z",
      id: "assistant-interface",
      role: "assistant",
      status: "streaming",
      blocks: [{ type: "text", text: "Intro.\n\nMore" }],
    };
    const wrapper = mountMessage(base);
    await wrapper.setProps({
      message: {
        ...base,
        blocks: [
          {
            type: "text",
            text: 'Intro.\n\nMore.\n\n```openui\nroot = Text("Hi")\n```\n\nAfter',
          },
        ],
      },
    });
    const finals = wrapper
      .findAllComponents(MarkdownContent)
      .map((markdown) => [markdown.props("source"), markdown.props("final")]);
    // The segment before the interface has ended: every block in it is final.
    expect(finals).toEqual([
      ["Intro.", true],
      ["More.", true],
      ["After", false],
    ]);
    expect(wrapper.findComponent(IntelligentUiBlock).exists()).toBe(true);
  });

  it("keeps a streaming reply with web citations in blocks", async () => {
    const base: PineTranscriptMessage = {
      createdAt: "2026-11-13T00:00:00.000Z",
      id: "assistant-citations",
      role: "assistant",
      status: "streaming",
      blocks: [{ type: "text", text: "Intro.\n\nMore" }],
    };
    const wrapper = mountMessage(base);
    expect(wrapper.findAllComponents(MarkdownContent)).toHaveLength(2);
    const text =
      "Intro.\n\nMore, see this[^1].\n\n[^1]: https://example.com/a\n";
    await wrapper.setProps({
      message: { ...base, blocks: [{ type: "text", text }] },
    });
    // The citing block carries its source; the definitions are left out.
    const renders = wrapper.findAllComponents(MarkdownContent);
    expect(renders.map((render) => render.props("source"))).toEqual([
      "Intro.",
      "More, see this[^1].\n\n[^1]: https://example.com/a\n",
    ]);
    await flushPromises();
    expect(
      wrapper.get('[data-slot="inline-citation"]').attributes("href"),
    ).toBe("https://example.com/a");
  });

  it("unfolds a work block only above text that was already showing", async () => {
    const message: PineTranscriptMessage = {
      createdAt: "2026-12-15T00:00:00.000Z",
      id: "assistant-text-first",
      role: "assistant",
      status: "streaming",
      blocks: [{ type: "text", text: "Let me look." }],
    };
    const shown: StandardItem[] = [{ kind: "block", key: "text:0", index: 0 }];
    const key = `${message.id}:0`;
    const note = { kind: "text" as const, key, text: "Let me look." };
    const work: StandardItem[] = [
      {
        kind: "work",
        key,
        segment: {
          key,
          live: true,
          entries: [note],
          note,
          activity: { kind: "working", key: `${message.id}:1` },
        },
      },
    ];
    const live = mountMessage(message, {
      standardItems: shown,
      followsAssistant: true,
    });
    await live.setProps({ standardItems: work });
    expect(live.findComponent(ProjectWorkBlock).props("unfold")).toEqual({
      gap: true,
    });
    // Opening a conversation that is already working plays nothing.
    const opened = mountMessage(message, { standardItems: work });
    expect(
      opened.findComponent(ProjectWorkBlock).props("unfold"),
    ).toBeUndefined();
  });

  it("shows a tool's one-time hint below the work block once it is done", async () => {
    window.localStorage.clear();
    const message: PineTranscriptMessage = {
      createdAt: "2026-12-15T00:00:00.000Z",
      id: "assistant-hints",
      role: "assistant",
      status: "complete",
      blocks: [],
    };
    const key = `${message.id}:0`;
    const items = (status: "running" | "complete"): StandardItem[] => {
      const entry = {
        kind: "tool" as const,
        key,
        toolCall: { id: "save", name: "memory_save", status, input: {} },
      };
      return [
        {
          kind: "work",
          key,
          segment: { key, live: true, entries: [entry], activity: entry },
        },
      ];
    };
    const wrapper = mountMessage(message, { standardItems: items("running") });
    const hint = () => wrapper.find('[data-slot="first-use-hint"]');
    expect(hint().exists()).toBe(false);

    await wrapper.setProps({ standardItems: items("complete") });
    expect(hint().attributes("data-hint")).toBe("memory-saved");
    // Below the block, not among the steps it folds away.
    const block = wrapper.get('[data-slot="work-block"]').element;
    expect(block.contains(hint().element)).toBe(false);
    expect(
      block.compareDocumentPosition(hint().element) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    await wrapper
      .get('[data-testid="first-use-hint-dismiss"]')
      .trigger("click");
    await flushPromises();
    expect(hint().exists()).toBe(false);
    wrapper.unmount();
    const again = mountMessage(message, { standardItems: items("complete") });
    expect(again.find('[data-slot="first-use-hint"]').exists()).toBe(false);
    again.unmount();
    window.localStorage.clear();
  });

  it("lays out an answer written in front of the reader at its real height", async () => {
    const written: PineTranscriptMessage = {
      createdAt: "2026-12-15T00:00:00.000Z",
      id: "assistant-answer",
      role: "assistant",
      status: "complete",
      blocks: [{ type: "text", text: "The answer." }],
    };
    // The standard transcript shows the answer here only once it is written.
    const live = mountMessage(
      { ...written, status: "streaming" },
      {
        standardItems: [],
      },
    );
    expect(live.findComponent(MarkdownContent).exists()).toBe(false);
    await live.setProps({
      message: written,
      standardItems: [{ kind: "block", key: "text:0", index: 0 }],
    });
    expect(live.findComponent(MarkdownContent).props("measured")).toBe(true);
    // History keeps the estimate, so offscreen replies cost no layout.
    const history = mountMessage(written);
    expect(history.findComponent(MarkdownContent).props("measured")).toBe(
      false,
    );
  });

  it("keeps the thinking marker's message while later blocks stream", async () => {
    const thinking = { type: "thinking" as const, thinking: "Plan it." };
    const toolCall = {
      type: "toolCall" as const,
      toolCall: { id: "read", name: "read", status: "complete" as const },
    };
    const base: PineTranscriptMessage = {
      createdAt: "2026-11-12T00:00:00.000Z",
      id: "assistant-stable",
      role: "assistant",
      status: "streaming",
      thinkingStatus: "complete",
      thinkingDurationMs: 2_000,
      blocks: [thinking, toolCall, { type: "text", text: "A" }],
    };
    const wrapper = mountMessage(base);
    const marker = () => wrapper.findComponent(ProjectThinkingMarker);
    const tool = () => wrapper.findComponent(ProjectToolCallMarker);
    const firstMessage = marker().props("message");
    const firstContext = tool().props("contextToolCalls");

    await wrapper.setProps({
      message: {
        ...base,
        blocks: [thinking, toolCall, { type: "text", text: "AB" }],
      },
    });
    expect(marker().props("message")).toBe(firstMessage);
    expect(tool().props("contextToolCalls")).toBe(firstContext);

    // A finished tool call is a new block object: the list follows it.
    const finished = {
      type: "toolCall" as const,
      toolCall: { ...toolCall.toolCall, output: "done" },
    };
    await wrapper.setProps({
      message: {
        ...base,
        thinkingDurationMs: 3_000,
        blocks: [thinking, finished, { type: "text", text: "AB" }],
      },
    });
    expect(tool().props("contextToolCalls")).toEqual([finished.toolCall]);
    expect(marker().props("message")).not.toBe(firstMessage);
    expect(marker().props("message").thinkingDurationMs).toBe(3_000);
  });

  it("scrolls a user bubble only once it outgrows its max height", async () => {
    const heights = vi
      .spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockReturnValue(0);
    try {
      const short = mountMessage({
        createdAt: "2026-11-12T00:00:00.000Z",
        id: "user-short",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "Short" }],
      });
      expect(short.find('[data-slot="scroll-area"]').exists()).toBe(false);
      expect(short.get('[data-slot="user-message-text"]').text()).toBe("Short");

      heights.mockReturnValue(1_000);
      const long = mountMessage({
        createdAt: "2026-11-12T00:00:00.000Z",
        id: "user-long",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "Long\n".repeat(80) }],
      });
      await flushPromises();
      expect(long.find('[data-slot="scroll-area"]').exists()).toBe(true);
      expect(long.findAll('[data-slot="user-message-text"]')).toHaveLength(1);
    } finally {
      heights.mockRestore();
    }
  });

  it("folds the work into a work block in the standard transcript", () => {
    const message: PineTranscriptMessage = {
      createdAt: "2026-12-14T00:00:00.000Z",
      id: "assistant-standard",
      role: "assistant",
      status: "complete",
      blocks: [
        { type: "thinking", thinking: "Plan" },
        {
          type: "toolCall",
          toolCall: { id: "t1", name: "read", status: "complete" },
        },
        { type: "text", text: "The answer." },
      ],
    };
    const wrapper = mount(ProjectTranscriptMessage, {
      props: {
        message,
        standardItems: layoutStandardTurn([message], false).get(message.id),
      },
      global: { plugins: [createAppI18n("zh-CN")] },
    });
    expect(wrapper.findAllComponents(ProjectWorkBlock)).toHaveLength(1);
    expect(wrapper.findComponent(ProjectThinkingMarker).exists()).toBe(false);
    expect(wrapper.text()).toContain("The answer.");
  });

  it("keeps the full gap above a work block after a report", () => {
    const message: PineTranscriptMessage = {
      createdAt: "2026-12-14T00:00:00.000Z",
      id: "assistant-blocks",
      role: "assistant",
      status: "complete",
      blocks: [
        {
          type: "toolCall",
          toolCall: { id: "t1", name: "read", status: "complete" },
        },
        { type: "text", text: "Halfway.", report: true },
        {
          type: "toolCall",
          toolCall: { id: "t2", name: "read", status: "complete" },
        },
        { type: "text", text: "Done." },
      ],
    };
    const wrapper = mount(ProjectTranscriptMessage, {
      props: {
        message,
        standardItems: layoutStandardTurn([message], false).get(message.id),
      },
      global: { plugins: [createAppI18n("zh-CN")] },
    });
    const blocks = wrapper.findAllComponents(ProjectWorkBlock);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].classes()).not.toContain("mt-5");
    expect(blocks[1].classes()).toContain("mt-5");
  });

  it("marks a progress report's text", () => {
    expect(
      parseContentBlocks([
        {
          type: "toolCall",
          id: "r1",
          name: "report_progress",
          arguments: { content: "Halfway." },
        },
      ]),
    ).toEqual([{ type: "text", text: "Halfway.", report: true }]);
  });
});
