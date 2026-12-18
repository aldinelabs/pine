import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref, useTemplateRef } from "vue";
import { useFollowingPanel } from "../useFollowingPanel";

describe("useFollowingPanel", () => {
  let report: () => void;
  const original = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "animate",
  );
  const animate = vi.fn(() => {
    const animation = new EventTarget() as EventTarget & Partial<Animation>;
    return Object.assign(animation, {
      currentTime: 0,
      playState: "running" as const,
      cancel: vi.fn(),
    });
  });

  beforeEach(() => {
    animate.mockClear();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          report = callback;
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    Object.defineProperty(HTMLElement.prototype, "animate", {
      configurable: true,
      value: animate,
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    if (original)
      Object.defineProperty(HTMLElement.prototype, "animate", original);
    else Reflect.deleteProperty(HTMLElement.prototype, "animate");
  });

  it("glides as content grows, and keeps the end in place as it folds", async () => {
    let height = 300;
    const wrapper = mount(
      defineComponent(() => {
        const panel = useTemplateRef<HTMLElement>("panel");
        const body = useTemplateRef<HTMLElement>("body");
        useFollowingPanel({
          panel,
          body,
          expanded: ref(true),
          live: ref(true),
        });
        return () => h("div", { ref: "panel" }, [h("div", { ref: "body" })]);
      }),
    );
    const panel = wrapper.element as HTMLElement;
    Object.defineProperty(panel, "clientHeight", { value: 100 });
    Object.defineProperty(panel.firstElementChild!, "offsetHeight", {
      get: () => height,
    });
    panel.scrollTo = ((options: ScrollToOptions) => {
      panel.scrollTop = options.top!;
    }) as typeof panel.scrollTo;
    // The body is observed once its ref is set.
    await nextTick();
    report();
    expect(panel.scrollTop).toBe(200);
    expect(animate).toHaveBeenCalledTimes(1);
    // A fold reports a smaller size every frame: the running glide plays on.
    for (height = 280; height >= 200; height -= 40) {
      report();
      expect(panel.scrollTop).toBe(height - 100);
    }
    expect(animate).toHaveBeenCalledTimes(1);
    expect(animate.mock.results[0].value.cancel).not.toHaveBeenCalled();
    height = 260;
    report();
    expect(panel.scrollTop).toBe(160);
    expect(animate).toHaveBeenCalledTimes(2);
    wrapper.unmount();
  });
});
