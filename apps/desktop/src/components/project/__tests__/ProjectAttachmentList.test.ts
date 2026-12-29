import { flushPromises, mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import {
  projectAttachment,
  sessionAttachment,
  type PineAttachment,
} from "@/shared/attachments";
import ProjectAttachmentList from "../ProjectAttachmentList.vue";

beforeEach(() => {
  setActivePinia(createPinia());
});

const imageAttachment: PineAttachment = {
  extension: "png",
  kind: "file",
  modifiedAt: "2026-09-02T12:02:00.000Z",
  name: "screenshot.png",
  path: "/pine/projects/p1/attachments/uuid.png",
  size: 2_048,
};

const fileAttachment: PineAttachment = {
  extension: "md",
  kind: "file",
  modifiedAt: "2026-09-02T12:00:00.000Z",
  name: "notes.md",
  path: "/Users/example/notes.md",
  size: 1_024,
};

function mountList(props: {
  attachments: readonly PineAttachment[];
  removable?: boolean;
  surface: "composer" | "message";
}) {
  return mount(ProjectAttachmentList, {
    props,
    global: {
      plugins: [createAppI18n("zh-CN")],
    },
  });
}

describe("ProjectAttachmentList", () => {
  it("shows the end of the composer's list and glides there", async () => {
    const wrapper = mountList({
      attachments: [fileAttachment],
      surface: "composer",
    });
    const row = wrapper.element as HTMLElement;
    Object.defineProperty(row, "scrollWidth", { value: 900 });
    let finish = () => undefined as void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    // Each card is 100 wide, and the row is cut off at 50 once scrolled.
    const animate = vi.fn<(frames: Keyframe[]) => object>(() => ({
      cancel: vi.fn(),
      finished,
    }));
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        const at = [...row.children].indexOf(this);
        return { left: at * 100 - (row.scrollLeft ? 50 : 0) } as DOMRect;
      },
    );
    HTMLElement.prototype.animate = animate as never;
    await wrapper.setProps({ attachments: [fileAttachment, imageAttachment] });
    await nextTick();
    expect(row.scrollLeft).toBe(900);
    const slides = animate.mock.calls.filter(([[first]]) => first?.transform);
    // The card that was there, and the new one along with it.
    expect(slides.map(([[first]]) => first?.transform)).toEqual([
      "translateX(50px)",
      "translateX(50px)",
    ]);

    // Snapping would follow the moving cards.
    expect(row.style.scrollSnapType).toBe("none");
    finish();
    await flushPromises();
    expect(row.style.scrollSnapType).toBe("");

    // Removing one leaves the list where it is, and the others close up.
    row.scrollLeft = 10;
    animate.mockClear();
    await wrapper.setProps({ attachments: [imageAttachment] });
    await nextTick();
    expect(row.scrollLeft).toBe(10);
    expect(animate.mock.calls.map(([[first]]) => first)).toEqual([
      { transform: "translateX(100px)" },
    ]);
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLElement.prototype, "animate");
  });

  it("leaves a sent message's list alone", async () => {
    const wrapper = mountList({
      attachments: [fileAttachment],
      surface: "message",
    });
    Object.defineProperty(wrapper.element, "scrollWidth", { value: 900 });
    await wrapper.setProps({ attachments: [fileAttachment, imageAttachment] });
    await nextTick();
    expect(wrapper.element.scrollLeft).toBe(0);
  });

  it.each(["composer", "message"] as const)(
    "shows source line ranges on the %s card",
    (surface) => {
      const wrapper = mountList({
        attachments: [
          {
            ...fileAttachment,
            selection: { startLine: 3, endLine: 12, text: "selected" },
          },
        ],
        surface,
      });
      expect(wrapper.get('[data-slot="attachment-description"]').text()).toBe(
        "第 3–12 行",
      );
      expect(wrapper.text()).not.toContain("MD ·");
    },
  );

  it("shows an attached conversation by its title and project", () => {
    const session = sessionAttachment({
      projectId: "p1",
      sessionId: "s1",
      projectName: "Pine",
      title: "",
      updatedAt: "2026-09-02T12:00:00.000Z",
    });
    const wrapper = mountList({ attachments: [session], surface: "composer" });
    expect(wrapper.get('[data-slot="attachment-title"]').text()).toBe(
      "未命名会话",
    );
    expect(wrapper.get('[data-slot="attachment-description"]').text()).toBe(
      "Pine",
    );
  });

  it("names an attached project, with nothing to open in a sent message", () => {
    const project = projectAttachment({
      id: "p2",
      name: "Library",
      updatedAt: "2026-12-29T00:00:00.000Z",
      folders: [],
    });
    const wrapper = mountList({ attachments: [project], surface: "message" });
    expect(wrapper.get('[data-slot="attachment-title"]').text()).toBe(
      "Library",
    );
    expect(wrapper.get('[data-slot="attachment-description"]').text()).toBe(
      "项目",
    );
    expect(wrapper.find('[data-slot="attachment-trigger"]').exists()).toBe(
      false,
    );
  });

  it("shows a rendered-document location instead of source lines", () => {
    const wrapper = mountList({
      attachments: [
        {
          ...fileAttachment,
          selection: {
            startLine: 1,
            endLine: 2,
            label: "选中内容 · Sheet1!A1:B2",
            text: "名称\t值",
          },
        },
      ],
      surface: "composer",
    });

    expect(wrapper.get('[data-slot="attachment-description"]').text()).toBe(
      "选中内容 · Sheet1!A1:B2",
    );
  });

  it("opens a message attachment through a real button", async () => {
    const wrapper = mountList({
      attachments: [fileAttachment],
      surface: "message",
    });
    const trigger = wrapper.get('button[data-slot="attachment-trigger"]');
    expect(trigger.attributes("aria-label")).toContain("notes.md");
    await trigger.trigger("click");
    expect(wrapper.emitted("open")).toEqual([[fileAttachment]]);
  });

  it("falls back to the icon variant when the preview fails to load", async () => {
    const wrapper = mountList({
      attachments: [imageAttachment],
      surface: "message",
    });

    await wrapper.get("img").trigger("error");

    const media = wrapper.get('[data-slot="attachment-media"]');
    expect(media.attributes("data-variant")).toBeUndefined();
    expect(wrapper.find("img").exists()).toBe(false);
  });
});
