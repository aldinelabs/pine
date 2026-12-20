import { mount } from "@vue/test-utils";
import {
  AlertCircleIcon,
  CircleStopIcon,
  FileHeadphoneIcon,
  FilePlayIcon,
  FileVideoCameraIcon,
} from "@lucide/vue";
import { createPinia } from "pinia";
import { describe, expect, it } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineToolCall } from "@/shared/sessions";
import ProjectToolCallGroup from "../ProjectToolCallGroup.vue";
import ProjectToolCallMarker from "../ProjectToolCallMarker.vue";
import ProjectToolFirstPartyValue from "../ProjectToolFirstPartyValue.vue";
import { toolViewAdapter } from "../toolViewAdapter";

const agentLine =
  'pine-native-media {"kind":"video","path":"/project/clip.mp4","mimeType":"video/mp4","sha256":"0","bytes":9}';

function call(overrides: Partial<PineToolCall> = {}): PineToolCall {
  return {
    id: "call",
    name: "read_media",
    input: { path: "media/clip.mp4", start_seconds: 154, end_seconds: 179 },
    status: "complete",
    output: {
      content: [
        {
          type: "text",
          text: `Attached clip.mp4 (video). 25 frames follow.\n${agentLine}`,
        },
      ],
      details: {
        kind: "video",
        path: "/project/media/clip.mp4",
        bytes: 9,
        frames: 25,
        startSeconds: 154,
        endSeconds: 179,
        audio: true,
      },
    },
    ...overrides,
  };
}

function global(locale: "en-US" | "zh-CN" = "en-US") {
  return {
    plugins: [createAppI18n(locale), createPinia()],
    stubs: {
      ProjectToolCallDialog: {
        template: '<div><slot :open="() => undefined" /></div>',
      },
    },
  };
}

function marker(toolCall: PineToolCall, locale?: "en-US" | "zh-CN") {
  return mount(ProjectToolCallMarker, {
    props: { toolCall },
    global: global(locale),
  });
}

describe("read_media markers", () => {
  it("names the video, the stretch read and its frames", () => {
    const wrapper = marker(call());
    expect(wrapper.text()).toBe("Read video clip.mp4 2:34–2:59 · 25 frames");
    expect(wrapper.findComponent(FileVideoCameraIcon).exists()).toBe(true);
    expect(marker(call(), "zh-CN").text()).toBe(
      "已读取视频 clip.mp4 2:34–2:59 · 25 帧",
    );
  });

  it("names audio on its own", () => {
    const wrapper = marker(
      call({
        input: { path: "bridge.wav" },
        output: { details: { kind: "audio", path: "/p/bridge.wav", bytes: 9 } },
      }),
    );
    expect(wrapper.text()).toBe("Read audio bridge.wav");
    expect(wrapper.findComponent(FileHeadphoneIcon).exists()).toBe(true);
  });

  it("says what is happening while it runs, fails or is stopped", () => {
    const running = marker(
      call({
        status: "running",
        output: undefined,
        input: { path: "clip.mp4", start_seconds: 154 },
      }),
    );
    expect(running.text()).toBe("Reading video clip.mp4 2:34–");

    const failed = marker(
      call({ status: "error", input: { path: "clip.mp4" }, output: "No" }),
    );
    expect(failed.text()).toBe("Couldn’t read video clip.mp4");
    expect(failed.findComponent(AlertCircleIcon).exists()).toBe(true);

    const stopped = marker(
      call({
        status: "error",
        stopped: true,
        input: { path: "clip.mp4" },
        output: "aborted",
      }),
    );
    expect(stopped.text()).toContain("Reading video clip.mp4");
    expect(stopped.text()).toContain("Stopped");
    expect(stopped.findComponent(CircleStopIcon).exists()).toBe(true);
  });

  it("picks its icon once the path has been written", async () => {
    const wrapper = marker(
      call({ status: "pending", input: {}, output: undefined }),
    );
    expect(wrapper.text()).toBe("Reading media");
    expect(wrapper.findComponent(FilePlayIcon).exists()).toBe(true);
    await wrapper.setProps({ toolCall: call() });
    expect(wrapper.findComponent(FileVideoCameraIcon).exists()).toBe(true);
  });

  it("counts media apart from other tools in a folded run", () => {
    const wrapper = mount(ProjectToolCallGroup, {
      props: {
        message: {
          blocks: [],
          createdAt: "2026-12-20T00:00:00.000Z",
          id: "assistant",
          role: "assistant",
          status: "complete",
        },
        toolCalls: [
          call({ id: "a" }),
          call({ id: "b", input: { path: "a.mp3" } }),
        ],
      },
      global: global(),
    });
    expect(wrapper.text()).toContain("Read 2 media files");
    expect(wrapper.findComponent(FileVideoCameraIcon).exists()).toBe(true);
    expect(wrapper.findComponent(FileHeadphoneIcon).exists()).toBe(true);
  });

  it("opens the file, and keeps the agent's line out of the details", () => {
    expect(toolViewAdapter(call())).toEqual({
      detail: "file",
      filePath: "media/clip.mp4",
    });
    const result = mount(ProjectToolFirstPartyValue, {
      props: { toolCall: call(), section: "result", view: "file" },
      global: global(),
    });
    expect(result.text()).toContain("25 frames follow.");
    expect(result.text()).not.toContain("pine-native-media");
  });
});
