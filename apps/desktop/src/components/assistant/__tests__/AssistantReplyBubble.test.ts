import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import AssistantReplyBubble from "../AssistantReplyBubble.vue";

const EASING = { duration: 500, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };

afterEach(() => vi.restoreAllMocks());

function mountBubble(grow: boolean) {
  return mount(AssistantReplyBubble, {
    props: { grow },
    slots: { default: "好，结束了告诉你。" },
  });
}

describe("AssistantReplyBubble", () => {
  it("grows out of the typing dots with the app's curve", async () => {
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
    await flushPromises();

    expect(wrapper.find(".assistant-typing-dot").exists()).toBe(false);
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

  it("shows a reply already written without growing it", async () => {
    const animate = vi.fn();
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(animate);
    const wrapper = mountBubble(false);
    await flushPromises();

    expect(wrapper.text()).toContain("好，结束了告诉你。");
    expect(animate).not.toHaveBeenCalled();
  });
});
