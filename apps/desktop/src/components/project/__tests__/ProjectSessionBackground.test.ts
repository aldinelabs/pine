import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import PixelSnow from "@/components/vue-bits/PixelSnow.vue";
import * as slowFrames from "@/lib/slowFrames";
import ProjectSessionBackground from "../ProjectSessionBackground.vue";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe("ProjectSessionBackground", () => {
  it("moves only in the tab shown, while its window has the focus", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-15T12:00") });
    const wrapper = mount(ProjectSessionBackground, {
      global: {
        plugins: [createPinia()],
        stubs: { GradientASCII: true, PixelSnow: true },
      },
    });
    const paused = () => wrapper.getComponent(PixelSnow).props("paused");
    window.dispatchEvent(new Event("focus"));
    await nextTick();
    expect(paused()).toBe(false);

    window.dispatchEvent(new Event("blur"));
    await nextTick();
    expect(paused()).toBe(true);

    window.dispatchEvent(new Event("focus"));
    await wrapper.setProps({ active: false });
    expect(paused()).toBe(true);
    wrapper.unmount();
  });

  it("gives its canvases up in a tab left in the background", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-15T12:00") });
    const wrapper = mount(ProjectSessionBackground, {
      props: { active: true },
      global: {
        plugins: [createPinia()],
        stubs: { GradientASCII: true, PixelSnow: true },
      },
    });
    const snow = () => wrapper.findComponent(PixelSnow);
    expect(snow().props("intro")).toBe(true);

    await wrapper.setProps({ active: false });
    vi.advanceTimersByTime(10_000);
    await wrapper.setProps({ active: true });
    vi.advanceTimersByTime(60_000);
    await nextTick();
    expect(snow().exists()).toBe(true);

    await wrapper.setProps({ active: false });
    vi.advanceTimersByTime(30_000);
    await nextTick();
    expect(snow().exists()).toBe(false);

    await wrapper.setProps({ active: true });
    expect(snow().props("intro")).toBe(false);
    wrapper.unmount();
  });

  it.each([
    ["win32", 1],
    ["darwin", 0],
  ])(
    "on %s, holds its frames %i time(s) for a key typed",
    async (platform, times) => {
      vi.stubGlobal("pine", { platform });
      const hold = vi.spyOn(slowFrames, "holdSlowFrames");
      const wrapper = mount(ProjectSessionBackground, {
        global: {
          plugins: [createPinia()],
          stubs: { GradientASCII: true, PixelSnow: true },
        },
      });
      const press = (target: Element) =>
        target.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true }));
      const input = document.body.appendChild(
        document.createElement("textarea"),
      );
      press(document.body);
      expect(hold).not.toHaveBeenCalled();
      press(input);
      expect(hold).toHaveBeenCalledTimes(times);

      await wrapper.setProps({ active: false });
      press(input);
      expect(hold).toHaveBeenCalledTimes(times);
      wrapper.unmount();
      press(input);
      expect(hold).toHaveBeenCalledTimes(times);
    },
  );
});
