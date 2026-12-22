import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import PixelSnow from "@/components/vue-bits/PixelSnow.vue";
import ProjectSessionBackground from "../ProjectSessionBackground.vue";

afterEach(() => vi.useRealTimers());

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
});
