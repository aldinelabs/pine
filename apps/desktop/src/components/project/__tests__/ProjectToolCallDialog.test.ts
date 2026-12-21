import { flushPromises, mount } from "@vue/test-utils";
import {
  AlertCircleIcon,
  GlobeIcon,
  SearchIcon,
  ShieldBanIcon,
} from "@lucide/vue";
import { describe, expect, it, vi } from "vitest";
import { createPinia } from "pinia";
import { createAppI18n } from "@/app/i18n";
import { DialogContent } from "@/components/ui/dialog";
import { useHelpStore } from "@/stores/help";
import ProjectToolCallMarker from "../ProjectToolCallMarker.vue";

function mountMarker(decidedBy: "judge" | "user" | "sandbox" | null = "judge") {
  return mount(ProjectToolCallMarker, {
    attachTo: document.body,
    props: {
      toolCall: {
        id: "call-bash-1",
        name: "bash",
        status: "error",
        approval: decidedBy
          ? {
              state: "denied",
              decidedBy,
              reason: "请改用不会覆盖现有文件的命令。",
            }
          : undefined,
        input: {
          command: "dangerous-command",
          description: "覆盖现有文件",
        },
        output: [
          {
            type: "text",
            text: "First paragraph\n\nSecond paragraph",
          },
        ],
        durationMs: 1_250,
      },
    },
    global: {
      plugins: [createPinia(), createAppI18n("zh-CN")],
    },
  });
}

describe("ProjectToolCallDialog", () => {
  it.each([
    ["judge", "approval-modes"],
    ["sandbox", "project-folders"],
  ] as const)(
    "explains a call the %s blocked with a guide",
    async (decidedBy, topic) => {
      const wrapper = mountMarker(decidedBy);
      await wrapper.get('button[data-slot="marker"]').trigger("click");
      await flushPromises();
      const button = document.body.querySelector<HTMLElement>(
        '[data-testid="tool-denial-guide"]',
      );
      expect(button?.textContent).toContain("为什么被拦下？");
      button?.click();
      await flushPromises();
      expect(useHelpStore().topicId).toBe(topic);
      expect(useHelpStore().step).toBe(1);
      wrapper.unmount();
    },
  );

  it("offers no guide for a call the user rejected", async () => {
    const wrapper = mountMarker("user");
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    await flushPromises();
    expect(
      document.body.querySelector('[data-testid="tool-denial-guide"]'),
    ).toBeNull();
    wrapper.unmount();
  });

  it("mounts the dialog content only once it has been opened", async () => {
    const wrapper = mountMarker();
    expect(wrapper.findComponent(DialogContent).exists()).toBe(false);
    const trigger = wrapper.get('button[data-slot="marker"]');
    (trigger.element as HTMLElement).focus();
    await trigger.trigger("click");
    await flushPromises();
    const content = document.body.querySelector<HTMLElement>(
      '[data-slot="dialog-content"]',
    );
    expect(content?.getAttribute("data-state")).toBe("open");
    expect(content?.contains(document.activeElement)).toBe(true);

    content?.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await flushPromises();
    expect(
      document.body.querySelector('[data-slot="dialog-content"]'),
    ).toBeNull();
    // The tree stays mounted after the first open; reopening works.
    expect(wrapper.findComponent(DialogContent).exists()).toBe(true);
    await trigger.trigger("click");
    await flushPromises();
    expect(
      document.body
        .querySelector('[data-slot="dialog-content"]')
        ?.getAttribute("data-state"),
    ).toBe("open");
    wrapper.unmount();
  });

  it.each(["awaiting-user", "approved"] as const)(
    "shows the actual reviewers and failures after handoff: %s",
    async (state) => {
      const wrapper = mountMarker("user");
      await wrapper.setProps({
        toolCall: {
          ...wrapper.props("toolCall"),
          approval: {
            state,
            decidedBy: state === "approved" ? "user" : undefined,
            reviews: [
              {
                kind: "decisions",
                providerId: "openrouter",
                modelId: "typesafe/jev-1.13",
                outcome: "error",
                reason: "HTTP 503",
              },
              {
                kind: "model",
                providerId: "custom-provider",
                modelId: "actual-model-id",
                modelName: "Actual reviewer",
                outcome: "error",
                reason: "Provider timed out",
              },
            ],
          },
        },
      });
      await wrapper.get('button[data-slot="marker"]').trigger("click");
      const history = document.body.querySelector("[data-approval-reviews]");
      expect(history?.textContent).toContain("typesafe/jev-1.13");
      expect(history?.textContent).toContain("Actual reviewer");
      expect(history?.textContent).toContain(
        "custom-provider / actual-model-id",
      );
      expect(history?.textContent).toContain("HTTP 503");
      expect(history?.textContent).toContain("Provider timed out");
      expect(document.body.textContent).toContain(
        state === "approved" ? "用户已批准" : "等待用户审批",
      );
      wrapper.unmount();
    },
  );

  it("localizes Pine-authored review reasons but keeps reviewer prose", async () => {
    const wrapper = mountMarker("user");
    await wrapper.setProps({
      toolCall: {
        ...wrapper.props("toolCall"),
        approval: {
          state: "approved",
          decidedBy: "judge",
          reviews: [
            {
              kind: "decisions",
              outcome: "fallback",
              reason: "Decisions requested detailed model review.",
              reasonCode: "decisionsModelReview",
            },
            {
              // Saved before reasons carried a code.
              kind: "decisions",
              outcome: "error",
              reason: "Decisions returned no valid answer for this tool call.",
            },
            {
              kind: "model",
              outcome: "allow",
              reason: "Concrete rationale from the review model",
            },
          ],
        },
      },
    });
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    const reasons = [
      ...document.body.querySelectorAll<HTMLElement>("[data-review-reason]"),
    ].map((node) => node.textContent?.trim());
    expect(reasons).toEqual([
      "Decisions 请求由大模型进行详细审核。",
      "Decisions 未对此工具调用给出有效答复。",
      "Concrete rationale from the review model",
    ]);
    wrapper.unmount();
  });

  it.each([
    [
      {
        reason: "Auto-review unavailable: No approval model is configured.",
        reasonCode: "autoReviewUnavailable" as const,
        reasonDetail: "No approval model is configured.",
      },
      "自动审查不可用：未配置审批模型。",
    ],
    [
      // Saved before reasons carried a code; a provider error stays as written.
      { reason: "Auto-review unavailable: HTTP 429: quota exceeded" },
      "自动审查不可用：HTTP 429: quota exceeded",
    ],
    [
      { reason: "The auto-reviewer denied this call." },
      "自动审查拒绝了这次调用。",
    ],
    [
      { reason: "请改用不会覆盖现有文件的命令。" },
      "请改用不会覆盖现有文件的命令。",
    ],
  ])("localizes Pine-authored denial reasons %#", async (why, expected) => {
    const wrapper = mountMarker("judge");
    await wrapper.setProps({
      toolCall: {
        ...wrapper.props("toolCall"),
        approval: {
          state: "denied",
          decidedBy: "judge",
          ...why,
          reviews: [
            {
              kind: "model",
              outcome: "error",
              reason: "The reviewer did not submit a ruling.",
            },
          ],
        },
      },
    });
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    expect(
      document.body
        .querySelector("[data-rejection-reason]")
        ?.textContent?.trim(),
    ).toBe(expected);
    expect(
      document.body.querySelector("[data-review-reason]")?.textContent?.trim(),
    ).toBe("审查模型没有提交裁决。");
    wrapper.unmount();
  });

  it("emphasises each review outcome with its own tone and icon", async () => {
    const wrapper = mountMarker("user");
    const outcomes = [
      "fallback",
      "allow",
      "deny",
      "needs_user",
      "error",
    ] as const;
    await wrapper.setProps({
      toolCall: {
        ...wrapper.props("toolCall"),
        approval: {
          state: "approved",
          decidedBy: "judge",
          reviews: outcomes.map((outcome) => ({
            kind: outcome === "fallback" ? "decisions" : "model",
            modelId: "reviewer",
            outcome,
          })),
        },
      },
    });
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    const rendered = [
      ...document.body.querySelectorAll<HTMLElement>("[data-review-outcome]"),
    ];
    expect(rendered.map((node) => node.dataset.reviewOutcome)).toEqual([
      ...outcomes,
    ]);
    const tones = rendered.map((node) => node.className);
    expect(tones[1]).toContain("text-emerald-600");
    expect(tones[2]).toContain("text-warning");
    expect(tones[3]).toContain("text-info");
    expect(tones[4]).toContain("text-destructive");
    for (const node of rendered) {
      expect(node.className).toContain("font-semibold");
      expect(node.querySelector("svg")).not.toBeNull();
    }
    wrapper.unmount();
  });

  it.each([
    ["read", "src/main.ts", undefined],
    ["write", "src/main.ts", undefined],
    [
      "ui_present_file",
      "/work/pine/src/main.ts",
      { details: { path: "/work/pine/src/main.ts" } },
    ],
  ] as const)(
    "opens a completed %s in Pine",
    async (name, expectedPath, output) => {
      const openFile = vi.fn(() => true);
      const wrapper = mount(ProjectToolCallMarker, {
        attachTo: document.body,
        props: {
          toolCall: {
            id: `${name}-1`,
            name,
            status: "complete",
            input: { path: "src/main.ts" },
            output,
          },
          openFile,
        },
        global: { plugins: [createAppI18n("zh-CN")] },
      });
      await wrapper.get('button[data-slot="marker"]').trigger("click");
      expect(openFile).toHaveBeenCalledWith(
        expectedPath,
        expect.objectContaining({ id: `${name}-1`, name }),
      );
      expect(
        document.body.querySelector('[data-slot="dialog-content"]'),
      ).toBeNull();
      wrapper.unmount();
    },
  );

  it("does not replace a missing presented file with a details dialog", async () => {
    const openFile = vi.fn().mockResolvedValue(false);
    const wrapper = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "old-present-call",
          name: "ui_present_file",
          status: "complete",
          input: { path: "/Pine/projects/project/tmp/tool_probe.txt" },
        },
        openFile,
      },
      global: { plugins: [createAppI18n("zh-CN")] },
    });
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    await flushPromises();
    expect(openFile).toHaveBeenCalledOnce();
    expect(
      document.body.querySelector('[data-slot="dialog-content"]'),
    ).toBeNull();
    wrapper.unmount();
  });

  it("shows search results in a result table", async () => {
    const wrapper = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "search-1",
          name: "web_search",
          status: "complete",
          input: { query: "Pine", domain_type: "news" },
          output: {
            content: [
              {
                type: "text",
                text: '<tinyfish_web_data>\n{"results":[{"title":"First","url":"https://example.com/1","snippet":"One"},{"title":"Second","url":"https://example.com/2","snippet":"Two"}]}\n</tinyfish_web_data>',
              },
            ],
          },
        },
      },
      global: { plugins: [createAppI18n("zh-CN")] },
    });
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    expect(
      document.body.querySelectorAll("[data-web-results] tbody tr"),
    ).toHaveLength(2);
    expect(document.body.textContent).toContain("Second");
    wrapper.unmount();
  });

  it("renders edit replacements as a Shiki diff block", async () => {
    const wrapper = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "edit-1",
          name: "edit",
          status: "complete",
          input: {
            path: "src/main.ts",
            edits: [
              { oldText: "const value = 1;", newText: "const value = 2;" },
            ],
          },
        },
      },
      global: { plugins: [createPinia(), createAppI18n("zh-CN")] },
    });
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    const code = document.body.querySelector('[data-slot="code-block"]');
    expect(code?.textContent).toContain("-const value = 1;");
    expect(code?.textContent).toContain("+const value = 2;");
    wrapper.unmount();
  });

  it("renders shell output as text and questionnaire answers by question", async () => {
    const shell = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "bash-2",
          name: "bash",
          status: "complete",
          input: { command: "pwd" },
          output: { content: [{ type: "text", text: "/work/pine\n" }] },
        },
      },
      global: { plugins: [createPinia(), createAppI18n("zh-CN")] },
    });
    await shell.get('button[data-slot="marker"]').trigger("click");
    expect(
      document.body.querySelector('[data-slot="code-block"]')?.textContent,
    ).toContain("pwd");
    expect(document.body.textContent).toContain("/work/pine");
    shell.unmount();

    const question = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "question-1",
          name: "ask_user_question",
          status: "complete",
          input: {
            questions: [
              {
                question: "Which format?",
                options: [{ label: "PDF" }, { label: "DOCX" }],
              },
            ],
          },
          output: {
            details: {
              answers: [{ question: "Which format?", answer: "PDF" }],
              cancelled: false,
            },
          },
        },
      },
      global: { plugins: [createAppI18n("zh-CN")] },
    });
    await question.get('button[data-slot="marker"]').trigger("click");
    expect(document.body.textContent).toContain("Which format?");
    expect(document.body.textContent).toContain("PDF");
    expect(
      document.body.querySelectorAll('[data-slot="dialog-content"] ol li'),
    ).toHaveLength(2);
    expect(
      document.body.querySelectorAll(
        '[data-slot="dialog-content"] [data-slot="badge"]',
      ),
    ).toHaveLength(1);
    // The desktop width is fixed rather than fitted to the details.
    const content = document.body.querySelector('[data-slot="dialog-content"]');
    expect(content?.classList.contains("sm:w-2xl")).toBe(true);
    expect(content?.classList.contains("sm:max-w-[calc(100vw-2rem)]")).toBe(
      true,
    );
    expect(content?.classList.contains("w-fit")).toBe(false);
    question.unmount();
  });

  it("shows generated files and computer-use images without raw data tables", async () => {
    const media = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "image-1",
          name: "generate_image",
          status: "complete",
          input: {
            prompt: "Pine tree",
            input_references: ["data:image/png;base64,aGVsbG8="],
          },
          output: {
            details: {
              files: [{ path: "/work/pine/tree.png", mimeType: "image/png" }],
              model: "image-model",
            },
          },
        },
      },
      global: { plugins: [createAppI18n("zh-CN")] },
    });
    await media.get('button[data-slot="marker"]').trigger("click");
    expect(document.body.textContent).toContain("/work/pine/tree.png");
    expect(document.body.textContent).toContain("Pine tree");
    expect(document.body.textContent).toContain("内嵌图片");
    expect(document.body.textContent).not.toContain("aGVsbG8=");
    media.unmount();

    const computer = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "screenshot-1",
          name: "screenshot",
          status: "complete",
          input: {},
          output: {
            content: [
              { type: "image", mimeType: "image/png", data: "aGVsbG8=" },
            ],
          },
        },
      },
      global: { plugins: [createAppI18n("zh-CN")] },
    });
    await computer.get('button[data-slot="marker"]').trigger("click");
    expect(
      document.body
        .querySelector('[data-slot="dialog-content"] img')
        ?.getAttribute("src"),
    ).toBe("data:image/png;base64,aGVsbG8=");
    expect(document.body.querySelector("[data-tool-json-value]")).toBeNull();
    computer.unmount();
  });

  it("shows fetched page text and Skill resources by their structure", async () => {
    const fetch = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "fetch-1",
          name: "web_fetch",
          status: "complete",
          input: { urls: ["https://example.com"] },
          output: {
            content: [
              {
                type: "text",
                text: '<tinyfish_web_data>{"results":[{"title":"Example","url":"https://example.com","text":"Page body"}]}</tinyfish_web_data>',
              },
            ],
          },
        },
      },
      global: { plugins: [createAppI18n("zh-CN")] },
    });
    await fetch.get('button[data-slot="marker"]').trigger("click");
    expect(
      document.body.querySelector("[data-web-results] pre")?.textContent,
    ).toBe("Page body");
    fetch.unmount();

    const skill = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "skill-1",
          name: "list_skill_resources",
          status: "complete",
          input: { name: "example" },
          output: {
            details: {
              resources: [
                { path: "references/guide.md", kind: "file", size: 120 },
              ],
            },
          },
        },
      },
      global: { plugins: [createAppI18n("zh-CN")] },
    });
    await skill.get('button[data-slot="marker"]').trigger("click");
    expect(document.body.textContent).toContain("references/guide.md");
    expect(document.body.textContent).toContain("120 B");
    skill.unmount();
  });

  it.each(["reviewing", "awaiting-user"] as const)(
    "shows a call stopped while %s as stopped",
    async (state) => {
      const wrapper = mountMarker("judge");
      await wrapper.setProps({
        toolCall: {
          ...wrapper.props("toolCall"),
          status: "error",
          stopped: true,
          approval: { state },
        },
      });
      await wrapper.get('button[data-slot="marker"]').trigger("click");
      const badge = document.body.querySelector(
        '[data-slot="dialog-content"] [data-slot="badge"]',
      );
      expect(badge?.textContent?.trim()).toBe("已停止");
      wrapper.unmount();
    },
  );

  it.each(["judge", "user"] as const)(
    "distinguishes %s denials from execution failures",
    async (decidedBy) => {
      const wrapper = mountMarker(decidedBy);
      expect(wrapper.findComponent(ShieldBanIcon).exists()).toBe(true);
      expect(wrapper.findComponent(AlertCircleIcon).exists()).toBe(false);
      expect(wrapper.text()).toContain("已拒绝");
      await wrapper.setProps({
        reviewing: true,
        toolCall: { ...wrapper.props("toolCall"), status: "running" },
      });
      expect(wrapper.text()).toContain("已拒绝");
      expect(wrapper.text()).not.toContain("正在审核");
      await wrapper.get('button[data-slot="marker"]').trigger("click");
      const badges = document.body.querySelectorAll(
        '[data-slot="dialog-content"] [data-slot="badge"]',
      );
      expect(badges).toHaveLength(2);
      expect(document.body.textContent).toContain(
        decidedBy === "judge" ? "自动审批驳回" : "用户已拒绝",
      );
      wrapper.unmount();
    },
  );

  it("labels sandbox denials as sandbox-rejected warnings", async () => {
    const wrapper = mountMarker("sandbox");
    expect(wrapper.findComponent(ShieldBanIcon).exists()).toBe(true);
    expect(wrapper.findComponent(AlertCircleIcon).exists()).toBe(false);
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    expect(document.body.textContent).toContain("沙箱拒绝");
    wrapper.unmount();
  });

  it("keeps execution failures destructive", async () => {
    const wrapper = mountMarker(null);
    expect(wrapper.findComponent(AlertCircleIcon).exists()).toBe(true);
    expect(wrapper.findComponent(ShieldBanIcon).exists()).toBe(false);
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    wrapper.unmount();
  });

  it("shows status, parameters, result, and auto-review rejection reason", async () => {
    const wrapper = mountMarker();
    await wrapper.get('button[data-slot="marker"]').trigger("click");

    const dialogText = document.body.textContent ?? "";
    expect(dialogText).toContain("工具调用详情");
    expect(dialogText).toContain("自动审批驳回");
    expect(dialogText).toContain("请改用不会覆盖现有文件的命令。");
    const jsonBlocks = document.body.querySelectorAll("[data-tool-json-value]");
    expect(jsonBlocks).toHaveLength(1);
    expect(jsonBlocks[0]?.textContent).toContain(
      '{\n  "description": "覆盖现有文件"\n}',
    );
    expect(dialogText).toContain("dangerous-command");
    expect(dialogText).not.toContain("[0].type");
    expect(dialogText).not.toContain("[0].text");
    expect(dialogText).toContain("First paragraph\n\nSecond paragraph");
    expect(dialogText).not.toContain("\\n\\n");
    expect(dialogText).toContain("1.3 秒");
    wrapper.unmount();
  });

  it("shows a live line count for an in-progress write", async () => {
    const wrapper = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "call-write-1",
          name: "write",
          status: "running",
          input: {
            path: "src/main.ts",
            content: "line1\nline2\nline3",
          },
        },
      },
      global: {
        plugins: [createAppI18n("zh-CN")],
      },
    });
    const count = wrapper.get("[data-write-lines]");
    expect(count.text()).toBe("（3 行）");
    // The content argument grows as the model streams it.
    await wrapper.setProps({
      toolCall: {
        ...wrapper.props("toolCall"),
        input: {
          path: "src/main.ts",
          content: "line1\nline2\nline3\nline4",
        },
      },
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.get("[data-write-lines]").text()).toBe("（4 行）");
    wrapper.unmount();
  });

  it("shows a search's queries, sites and objective", async () => {
    const wrapper = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "call-web-search-0",
          name: "web_search",
          status: "running",
          input: {
            objective: "查找 Pine 的最新版本",
            search_queries: ["Pine latest release", "Pine 更新日志"],
            include_domains: ["example.com"],
          },
        },
      },
      global: { plugins: [createAppI18n("zh-CN")] },
    });

    expect(wrapper.findComponent(SearchIcon).exists()).toBe(true);
    const content = wrapper.get('[data-slot="marker-content"]').text();
    expect(content).toContain("Pine latest release / Pine 更新日志");
    expect(content).toContain("站点 example.com");
    expect(wrapper.get("[data-tool-purpose]").text()).toBe(
      "查找 Pine 的最新版本",
    );
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    expect(
      [...document.body.querySelectorAll('[data-slot="badge"]')].map((badge) =>
        badge.textContent?.trim(),
      ),
    ).toEqual(expect.arrayContaining(["Pine latest release", "Pine 更新日志"]));
    wrapper.unmount();
  });

  it("shows the search parameters of earlier versions", () => {
    const wrapper = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "call-web-search-1",
          name: "web_search",
          status: "running",
          input: {
            query: "latest Pine release",
            purpose: "用于补充页面信息",
            domain_type: "news",
            recency_minutes: 1_501,
            include_domains: ["example.com", "docs.example.com"],
            page: 2,
          },
        },
      },
      global: {
        plugins: [createAppI18n("zh-CN")],
      },
    });

    expect(wrapper.findComponent(SearchIcon).exists()).toBe(true);
    const content = wrapper.get('[data-slot="marker-content"]');
    expect(content.text()).toContain("正在搜索");
    expect(content.text()).toContain(
      "近 1 天 1 小时 1 分钟 latest Pine release 的新闻",
    );
    const purpose = wrapper.get("[data-tool-purpose]");
    expect(purpose.text()).toBe("用于补充页面信息");
    expect(content.text()).toContain("站点 example.com");
    expect(content.text()).toContain("另 1 个站点");
    expect(content.text()).toContain("第 2 页");
    wrapper.unmount();
  });

  it("shows the fetch parameters of earlier versions", () => {
    const wrapper = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "call-web-fetch-1",
          name: "web_fetch",
          status: "running",
          input: {
            urls: ["https://example.com/docs", "https://example.com/faq"],
            purpose: "查看苹果官网首页展示的最新产品信息",
            highlights: {
              query: "pricing and limits",
            },
          },
        },
      },
      global: {
        plugins: [createAppI18n("zh-CN")],
      },
    });

    expect(wrapper.findComponent(GlobeIcon).exists()).toBe(true);
    const content = wrapper.get('[data-slot="marker-content"]');
    expect(content.text()).toContain("正在抓取");
    expect(content.text()).toContain("https://example.com/docs");
    expect(content.text()).toContain("以及另 1 个网页");
    expect(content.text()).not.toContain("格式");
    expect(content.text()).toContain("重点：pricing and limits");
    const purpose = wrapper.get("[data-tool-purpose]");
    expect(purpose.text()).toBe("查看苹果官网首页展示的最新产品信息");
    wrapper.unmount();
  });

  it("uses the returned page title and favicon after a fetch completes", () => {
    const wrapper = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "call-web-fetch-title-1",
          name: "web_fetch",
          status: "complete",
          input: {
            urls: [
              "https://deploymentsafety.openai.com/gpt-6-astra",
              "https://example.com",
            ],
            purpose: "查看 GPT-6 Astra 页面信息",
          },
          output: {
            details: {
              pageTitle:
                "GPT-6 Astra System Card - OpenAI Deployment Safety Hub",
              faviconDataUrl: "data:image/png;base64,iVBORw==",
            },
          },
        },
      },
      global: {
        plugins: [createAppI18n("zh-CN")],
      },
    });

    const content = wrapper.get('[data-slot="marker-content"]');
    expect(content.text()).toContain(
      "GPT-6 Astra System Card - OpenAI Deployment Safety Hub",
    );
    expect(content.text()).not.toContain(
      "https://deploymentsafety.openai.com/gpt-6-astra",
    );
    expect(content.text()).toContain("以及另 1 个网页");
    expect(wrapper.get("[data-tool-favicon]").attributes("src")).toBe(
      "data:image/png;base64,iVBORw==",
    );
    wrapper.unmount();
  });

  it("extracts a title from an earlier envelope when details are absent", () => {
    const wrapper = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "call-web-fetch-envelope-1",
          name: "web_fetch",
          status: "complete",
          input: {
            urls: ["https://deploymentsafety.openai.com/gpt-6-astra"],
          },
          output: {
            content: [
              {
                type: "text",
                text: `<tinyfish_web_data>\n{
  "results": [
    {
      "url": "[https://deploymentsafety.openai.com/gpt-6-astra](https://deploymentsafety.openai.com/gpt-6-astra)",
      "title": "GPT-6 Astra System Card - OpenAI Deployment Safety Hub",
`,
              },
            ],
          },
        },
      },
      global: {
        plugins: [createAppI18n("zh-CN")],
      },
    });

    const content = wrapper.get('[data-slot="marker-content"]');
    expect(content.text()).toContain(
      "GPT-6 Astra System Card - OpenAI Deployment Safety Hub",
    );
    expect(content.text()).not.toContain("https://deploymentsafety.openai.com");
    wrapper.unmount();
  });

  it("lists a submission's files and opens the one picked", async () => {
    const openFile = vi.fn().mockResolvedValue(true);
    const files = [
      {
        path: "/work/out/report.md",
        requestedPath: "report.md",
        title: "Report",
        description: "Adds the summary",
      },
      { path: "/work/out/data.csv", requestedPath: "data.csv" },
    ];
    const wrapper = mount(ProjectToolCallMarker, {
      attachTo: document.body,
      props: {
        toolCall: {
          id: "submit-1",
          name: "ui_submit_artifact",
          status: "complete",
          input: {
            files: files.map(({ requestedPath }) => ({ path: requestedPath })),
          },
          output: { details: { files, rejected: [] } },
        },
        openFile,
      },
      global: { plugins: [createPinia(), createAppI18n("en-US")] },
    });
    await wrapper.get('button[data-slot="marker"]').trigger("click");
    await flushPromises();
    expect(openFile).not.toHaveBeenCalled();
    const list = document.body.querySelector(
      '[data-testid="submitted-artifacts"]',
    );
    const buttons = [...list!.querySelectorAll("button")];
    expect(buttons.map((button) => button.textContent?.trim())).toEqual([
      expect.stringContaining("Adds the summary"),
      "data.csv",
    ]);

    buttons[1].click();
    await flushPromises();
    expect(openFile).toHaveBeenCalledWith(
      "/work/out/data.csv",
      expect.objectContaining({ id: "submit-1" }),
    );
    expect(
      document.body
        .querySelector('[data-slot="dialog-content"]')
        ?.getAttribute("data-state"),
    ).not.toBe("open");
    wrapper.unmount();
  });
});
