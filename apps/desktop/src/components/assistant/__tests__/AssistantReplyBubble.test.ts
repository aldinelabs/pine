import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AssistantReplyBubble from "../AssistantReplyBubble.vue";

const EASING = { duration: 500, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };

let notify: () => void = () => {};
let size = { width: 56, height: 40 };

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        notify = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
  size = { width: 56, height: 40 };
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(
    () => size.width,
  );
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
    () => size.height,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function animation(progress: number | null = null): Animation {
  return Object.assign(new EventTarget(), {
    cancel: vi.fn(),
    finished: Promise.resolve(),
    effect: { getComputedTiming: () => ({ progress }) },
  }) as unknown as Animation;
}

function mountBubble(grow: boolean) {
  return mount(AssistantReplyBubble, {
    props: { grow },
    slots: { default: "好，结束了告诉你。" },
  });
}

describe("AssistantReplyBubble", () => {
  it("rises and grows out of the typing dots, following the reply as it renders", async () => {
    const animate = vi.fn(() => animation(0.5));
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(animate);
    const wrapper = mountBubble(true);
    await flushPromises();
    expect(wrapper.find(".assistant-typing-dot").exists()).toBe(false);
    expect(wrapper.text()).toContain("好，结束了告诉你。");

    size = { width: 120, height: 40 };
    notify();
    expect(animate).toHaveBeenCalledWith(
      [
        { clipPath: "inset(0 64px 0px 0 round 1.5rem)" },
        { clipPath: "inset(0 0px 0px 0 round 1.5rem)" },
      ],
      EASING,
    );
    expect(animate).toHaveBeenCalledWith(
      [{ opacity: 0 }, { opacity: 1 }],
      EASING,
    );
    expect(animate).toHaveBeenCalledWith(
      [{ transform: "translateY(24px)" }, { transform: "none" }],
      EASING,
    );

    // The markdown fills in: the glide carries on from the size on screen.
    size = { width: 220, height: 64 };
    notify();
    expect(animate).toHaveBeenLastCalledWith(
      [
        { clipPath: "inset(0 132px 24px 0 round 1.5rem)" },
        { clipPath: "inset(0 0px 0px 0 round 1.5rem)" },
      ],
      EASING,
    );
    wrapper.unmount();
  });

  it("shows a reply already written without growing it", async () => {
    const animate = vi.fn();
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(animate);
    const wrapper = mountBubble(false);
    await flushPromises();
    notify();

    expect(wrapper.text()).toContain("好，结束了告诉你。");
    expect(animate).not.toHaveBeenCalled();
  });
});
