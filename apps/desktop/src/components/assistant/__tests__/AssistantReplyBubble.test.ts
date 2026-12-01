import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import AssistantReplyBubble from "../AssistantReplyBubble.vue";

const EASING = { duration: 500, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };

afterEach(() => vi.restoreAllMocks());

function mountBubble(typing: boolean) {
  return mount(AssistantReplyBubble, {
    props: { typing },
    slots: { default: "好，结束了告诉你。" },
    global: { plugins: [createAppI18n("zh-CN")] },
  });
}

describe("AssistantReplyBubble", () => {
  it("shows three dots instead of a reply still being written", () => {
    const wrapper = mountBubble(true);

    const typing = wrapper.get('[data-testid="assistant-typing"]');
    expect(typing.attributes("role")).toBe("status");
    expect(typing.findAll(".assistant-typing-dot")).toHaveLength(3);
    expect(wrapper.text()).not.toContain("好，结束了告诉你。");
  });

  it("grows from the dots to the written reply with the app's curve", async () => {
    const sizes = [
      { width: 56, height: 40 },
      { width: 220, height: 64 },
      { width: 192, height: 44 },
    ];
    let measured = 0;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      () => ({ ...sizes[Math.min(measured++, 2)] }) as DOMRect,
    );
    const animate = vi.fn(
      () =>
        Object.assign(new EventTarget(), {
          cancel: vi.fn(),
        }) as unknown as Animation,
    );
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(animate);
    const wrapper = mountBubble(true);

    await wrapper.setProps({ typing: false });
    await flushPromises();

    expect(wrapper.find('[data-testid="assistant-typing"]').exists()).toBe(
      false,
    );
    expect(wrapper.text()).toContain("好，结束了告诉你。");
    expect(animate).toHaveBeenCalledWith(
      [
        { width: "56px", height: "40px" },
        { width: "220px", height: "64px" },
      ],
      EASING,
    );
    expect(animate).toHaveBeenCalledWith(
      [{ opacity: 0 }, { opacity: 1 }],
      EASING,
    );
    wrapper.unmount();
  });

  it("shows a reply already written without growing it", () => {
    const animate = vi.fn();
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(animate);
    const wrapper = mountBubble(false);

    expect(wrapper.text()).toContain("好，结束了告诉你。");
    expect(animate).not.toHaveBeenCalled();
  });
});
