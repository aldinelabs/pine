import { flushPromises, mount } from "@vue/test-utils";
import {
  BookOpenIcon,
  EyeIcon,
  FolderInputIcon,
  FolderSearchIcon,
  ShieldBanIcon,
  WandSparklesIcon,
} from "@lucide/vue";
import { describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineToolCall } from "@/shared/sessions";
import type { PineTranscriptMessage } from "@/stores/session";
import ProjectToolCallGroup from "../ProjectToolCallGroup.vue";
import ProjectToolCallMarker from "../ProjectToolCallMarker.vue";

const message: PineTranscriptMessage = {
  createdAt: "2026-08-26T00:00:00.000Z",
  id: "assistant-1",
  role: "assistant",
  status: "complete",
  blocks: [],
};

const toolCalls: PineToolCall[] = [
  {
    id: "tool-1",
    input: { command: "bun run check" },
    name: "bash",
    status: "complete",
  },
  {
    id: "tool-2",
    input: { path: "/project/src/main.ts" },
    name: "read",
    status: "complete",
  },
];

function mountGroup(
  overrides: Partial<{
    message: PineTranscriptMessage;
    toolCalls: PineToolCall[];
    expanded: boolean;
    openFile: (
      path: string,
      toolCall: PineToolCall,
    ) => boolean | Promise<boolean>;
  }> = {},
) {
  return mount(ProjectToolCallGroup, {
    props: {
      message,
      toolCalls,
      ...overrides,
    },
    global: {
      plugins: [createAppI18n("zh-CN")],
    },
  });
}

describe("ProjectToolCallGroup", () => {
  it("marks denied calls in the folded header and does not leave them running", () => {
    const wrapper = mountGroup({
      toolCalls: [
        {
          ...toolCalls[0],
          status: "running",
          approval: { state: "denied", decidedBy: "user" },
        },
      ],
    });
    const icon = wrapper.get("[data-tool-icons]").findComponent(ShieldBanIcon);
    expect(icon.exists()).toBe(true);
    expect(wrapper.find('[data-slot="spinner"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("collapses by default and expands on click", async () => {
    const wrapper = mountGroup();

    const trigger = wrapper.get('button[data-slot="marker"]');
    expect(trigger.attributes("aria-expanded")).toBe("false");
    expect(trigger.text()).toContain("读取了 1 个文件，运行了 1 条命令");

    const content = wrapper.get("[data-tool-calls-content]");
    expect(content.attributes("aria-hidden")).toBe("true");

    await trigger.trigger("click");
    expect(trigger.attributes("aria-expanded")).toBe("true");
    expect(content.attributes("aria-hidden")).toBe("false");
    expect(wrapper.findAllComponents(ProjectToolCallMarker)).toHaveLength(2);
  });

  it("folds when the run drops out of the window or the response ends", async () => {
    const wrapper = mountGroup({ expanded: true });
    expect(
      wrapper.get('button[data-slot="marker"]').attributes("aria-expanded"),
    ).toBe("true");

    await wrapper.setProps({ expanded: false });
    expect(
      wrapper.get('button[data-slot="marker"]').attributes("aria-expanded"),
    ).toBe("false");
  });

  it("shows the running summary and spinner while a tool is in flight", () => {
    const running: PineToolCall = {
      ...toolCalls[0],
      status: "running",
    };
    const wrapper = mountGroup({ toolCalls: [running] });
    expect(wrapper.get('button[data-slot="marker"]').text()).toContain(
      "正在运行 1 条命令",
    );
    expect(
      wrapper.get('[data-slot="marker"]').findComponent({ name: "Spinner" }),
    ).not.toBeUndefined();
  });

  it("summarizes presented files with the dedicated icon and copy", () => {
    const wrapper = mountGroup({
      toolCalls: [
        {
          id: "t-present-1",
          input: { path: "/tmp/report.md" },
          name: "ui_present_file",
          status: "complete",
        },
        {
          id: "t-present-2",
          input: { path: "/tmp/summary.pdf" },
          name: "ui_present_file",
          status: "complete",
        },
      ],
    });

    const trigger = wrapper.get('button[data-slot="marker"]');
    expect(trigger.text()).toContain("打开了 2 个文件");
    expect(wrapper.findAllComponents(EyeIcon)).toHaveLength(2);
    wrapper.unmount();
  });

  it("describes searching and starting sessions", () => {
    const wrapper = mountGroup({
      expanded: true,
      toolCalls: [
        {
          id: "t-recent",
          input: { query: "*" },
          name: "ui_session_search",
          status: "complete",
        },
        {
          id: "t-search",
          input: { query: "changelog" },
          name: "ui_session_search",
          status: "complete",
        },
        {
          id: "t-new",
          input: { message: "Fix the build" },
          name: "ui_session_new",
          status: "complete",
          output: {
            details: { started: true, projectId: "p-x", projectName: "Pine" },
          },
        },
        {
          id: "t-declined",
          input: { message: "Write it", model: "anthropic/small" },
          name: "ui_session_new",
          status: "complete",
          output: { details: { started: false } },
        },
        {
          id: "t-model",
          input: { message: "Count files", model: "anthropic/small" },
          name: "ui_session_new",
          status: "complete",
          output: {
            details: {
              started: true,
              projectId: "p-x",
              projectName: "Notes",
              model: { modelId: "small", name: "Small" },
            },
          },
        },
      ],
    });

    const text = wrapper.text();
    expect(text).toContain("处理了 5 次会话操作");
    expect(text).toContain("已新建会话，项目 Notes，使用 Small");
    expect(text).not.toContain("未新建会话，使用");
    expect(text).toContain("已列出最近的会话");
    expect(text).toContain("已搜索会话 changelog");
    expect(text).toContain("已新建会话，项目 Pine");
    expect(text).toContain("未新建会话");
    expect(text).not.toContain("ui_session");
    wrapper.unmount();
  });

  it("calls a session untitled only when Pine found it", () => {
    const wrapper = mountGroup({
      expanded: true,
      toolCalls: [
        {
          id: "t-missing",
          input: { sessionId: "s1" },
          name: "ui_session_read",
          status: "error",
          output: { details: {} },
        },
        {
          id: "t-untitled",
          input: { sessionId: "s2" },
          name: "ui_session_read",
          status: "complete",
          output: { details: { sessionId: "s2" } },
        },
      ],
    });

    const text = wrapper.text();
    expect(text).toContain("无法读取会话");
    expect(text).not.toMatch(/无法读取会话\s*未命名/u);
    expect(text).toMatch(/已读取会话\s*未命名/u);
    wrapper.unmount();
  });

  it("describes stopping sessions", () => {
    const wrapper = mountGroup({
      expanded: true,
      toolCalls: [
        {
          id: "t-stopped",
          input: { sessionId: "s1" },
          name: "ui_session_stop",
          status: "complete",
          output: {
            details: { sessionId: "s1", title: "Docs pass", stopped: true },
          },
        },
        {
          id: "t-idle",
          input: { sessionId: "s2" },
          name: "ui_session_stop",
          status: "complete",
          output: {
            details: {
              sessionId: "s2",
              title: "Notes",
              stopped: false,
              idle: true,
            },
          },
        },
        {
          id: "t-declined",
          input: { sessionId: "s3" },
          name: "ui_session_stop",
          status: "complete",
          output: {
            details: {
              sessionId: "s3",
              title: "Plan",
              stopped: false,
              declined: true,
            },
          },
        },
      ],
    });

    const text = wrapper.text();
    expect(text).toContain("已停止会话 Docs pass");
    expect(text).toContain("会话未在运行，无需停止：Notes");
    expect(text).toContain("未停止会话 Plan");
    expect(text).not.toContain("ui_session");
    wrapper.unmount();
  });

  it("describes managing projects and session folders", () => {
    const wrapper = mountGroup({
      expanded: true,
      toolCalls: [
        {
          id: "t-create",
          input: { name: "Site", folders: [{ path: "/code/site" }] },
          name: "ui_project_create",
          status: "complete",
          output: { details: { done: true, projectName: "Site" } },
        },
        {
          id: "t-delete-project",
          input: { projectId: "p-gone" },
          name: "ui_project_delete",
          status: "complete",
          output: { details: { done: false } },
        },
        {
          id: "t-tree",
          input: {},
          name: "ui_session_tree",
          status: "complete",
          output: { details: { tree: { projectName: "Notes" } } },
        },
        {
          id: "t-delete-session",
          input: { projectId: "p-x", sessionId: "s" },
          name: "ui_session_delete",
          status: "complete",
          output: { details: { done: true, title: "Old draft" } },
        },
      ],
    });

    const text = wrapper.text();
    expect(text).toContain("已创建项目 Site");
    expect(text).toContain("未删除项目");
    expect(text).toContain("已读取会话文件夹：Notes");
    expect(text).toContain("已删除会话 Old draft");
    expect(text).not.toContain("ui_");
    wrapper.unmount();
  });

  it("describes listing projects and moving the session", () => {
    const wrapper = mountGroup({
      expanded: true,
      toolCalls: [
        {
          id: "t-list",
          input: {},
          name: "ui_project_list",
          status: "complete",
        },
        {
          id: "t-move",
          input: { projectId: "p-courses" },
          name: "ui_teleport",
          status: "complete",
          output: {
            details: {
              moved: true,
              projectId: "p-courses",
              projectName: "Courses",
            },
          },
        },
        {
          id: "t-declined",
          input: { projectId: "p-pine" },
          name: "ui_teleport",
          status: "complete",
          output: {
            details: { moved: false, projectId: "p-pine", projectName: "Pine" },
          },
        },
      ],
    });

    const text = wrapper.text();
    expect(text).toContain("处理了 3 次项目操作");
    expect(text).toContain("已查看项目列表");
    expect(text).toContain("已移动到项目 Courses");
    expect(text).toContain("未移动到项目 Pine");
    expect(text).not.toContain("ui_teleport");
    expect(wrapper.findAllComponents(FolderSearchIcon)).toHaveLength(1);
    expect(wrapper.findAllComponents(FolderInputIcon).length).toBeGreaterThan(
      0,
    );
    wrapper.unmount();
  });

  it("opens a presented file from a nested marker without a dialog", async () => {
    const openFile = vi.fn().mockResolvedValue(true);
    const wrapper = mountGroup({
      expanded: true,
      openFile,
      toolCalls: [
        {
          id: "present-in-group",
          input: { path: "report.md" },
          name: "ui_present_file",
          status: "complete",
          output: { details: { path: "/canonical/project/report.md" } },
        },
      ],
    });

    await wrapper
      .findComponent(ProjectToolCallMarker)
      .get("button")
      .trigger("click");
    await flushPromises();
    expect(openFile).toHaveBeenCalledWith(
      "/canonical/project/report.md",
      expect.objectContaining({ id: "present-in-group" }),
    );
    expect(
      document.body.querySelector('[data-slot="dialog-content"]'),
    ).toBeNull();
    wrapper.unmount();
  });

  it("summarizes Skill operations and keeps their operation icons", () => {
    const wrapper = mountGroup({
      toolCalls: [
        {
          id: "t-skill-authoring",
          input: {},
          name: "activate_skill_authoring",
          status: "complete",
        },
        {
          id: "t-skill-invoke",
          input: { name: "release-notes" },
          name: "invoke_skill",
          status: "complete",
        },
      ],
    });

    const trigger = wrapper.get('button[data-slot="marker"]');
    expect(trigger.text()).toContain("处理了 2 项工作技能");
    expect(wrapper.findComponent(WandSparklesIcon).exists()).toBe(true);
    expect(wrapper.findComponent(BookOpenIcon).exists()).toBe(true);
    wrapper.unmount();
  });
});
