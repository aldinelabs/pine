import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import Aurora from "@/components/vue-bits/Aurora.vue";
import ProjectSessionAurora from "../ProjectSessionAurora.vue";

const STOPS = ["red", "orange", "green", "blue", "violet"];

afterEach(() => document.documentElement.removeAttribute("style"));

describe("ProjectSessionAurora", () => {
  it("draws Pine's spectrum only while active, and moves only with the window's focus", async () => {
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      getPropertyValue: (name: string) => ` ${STOPS[+name.slice(-1) - 1]}`,
    } as unknown as CSSStyleDeclaration);
    const wrapper = mount(ProjectSessionAurora, {
      props: { active: false },
      global: { plugins: [createPinia()], stubs: { Aurora: true } },
    });
    const aurora = () => wrapper.findComponent(Aurora);
    await nextTick();
    expect(aurora().exists()).toBe(false);

    window.dispatchEvent(new Event("focus"));
    await wrapper.setProps({ active: true });
    expect(aurora().props()).toMatchObject({
      colorStops: STOPS,
      direction: "bottom",
      height: 0.5,
      paused: false,
    });

    window.dispatchEvent(new Event("blur"));
    await nextTick();
    expect(aurora().props("paused")).toBe(true);

    await wrapper.setProps({ active: false });
    expect(aurora().exists()).toBe(false);
    wrapper.unmount();
    vi.restoreAllMocks();
  });
});
