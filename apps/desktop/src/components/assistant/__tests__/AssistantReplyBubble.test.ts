import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AssistantReplyBubble from "../AssistantReplyBubble.vue";
import { rememberTypingSize } from "../typingHandoff";

const EASING = { duration: 500, easing: "cubic-bezier(0.16, 1, 0.3, 1)" };

let notify: () => void = () => {};
let size = { width: 56, height: 40 };
let frames: FrameRequestCallback[] = [];
const nextFrame = () => {
  const due = frames;
  frames = [];
  for (const step of due) step(performance.now());
};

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
  frames = [];
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((step) => {
    frames.push(step);
    return frames.length;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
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
  it("grows out of the typing dots once the reply's size holds", async () => {
    const animate = vi.fn(() => animation(0.5));
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(animate);
    const wrapper = mountBubble(true);
    await flushPromises();
    expect(wrapper.find(".assistant-typing-dot").exists()).toBe(false);
    expect(wrapper.text()).toContain("好，结束了告诉你。");

    // The markdown's first layout is not its last: the dots hold meanwhile.
    size = { width: 300, height: 400 };
    notify();
    const content = wrapper.find('[data-slot="bubble-content"]')
      .element as HTMLElement;
    expect(content.style.clipPath).toBe("inset(0 244px 360px 0 round 1.5rem)");
    size = { width: 120, height: 40 };
    notify();
    expect(animate).not.toHaveBeenCalled();

    nextFrame();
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

    // Later rendering carries on from the size on screen.
    size = { width: 220, height: 64 };
    notify();
    nextFrame();
    expect(animate).toHaveBeenLastCalledWith(
      [
        { clipPath: "inset(0 132px 24px 0 round 1.5rem)" },
        { clipPath: "inset(0 0px 0px 0 round 1.5rem)" },
      ],
      EASING,
    );
    wrapper.unmount();
  });

  it("grows from the typing bubble it replaces, note and all", async () => {
    const animate = vi.fn(() => animation(0.5));
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(animate);
    rememberTypingSize({ width: 150, height: 40 });
    const wrapper = mountBubble(true);
    await flushPromises();
    size = { width: 300, height: 64 };
    notify();
    nextFrame();
    expect(animate).toHaveBeenCalledWith(
      [
        { clipPath: "inset(0 150px 24px 0 round 1.5rem)" },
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
