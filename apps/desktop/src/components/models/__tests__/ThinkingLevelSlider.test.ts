import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineThinkingLevel } from "@/shared/models";
import ThinkingLevelSlider from "../ThinkingLevelSlider.vue";

const LEVELS: PineThinkingLevel[] = ["off", "low", "medium", "high", "max"];

function mountSlider(value: PineThinkingLevel) {
  const wrapper = mount(ThinkingLevelSlider, {
    attachTo: document.body,
    global: {
      plugins: [createAppI18n("en-US")],
      stubs: {
        Tooltip: { template: "<div><slot /></div>" },
        TooltipContent: { template: "<div><slot /></div>" },
        TooltipTrigger: { template: "<div><slot /></div>" },
      },
    },
    props: { levels: LEVELS, value },
  });
  const track = wrapper.get<HTMLElement>('[role="slider"]');
  // Stops sit 11px in from both ends: at 11, 61, 111, 161 and 211.
  vi.spyOn(track.element, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 222, 22),
  );
  return { track, wrapper };
}

describe("ThinkingLevelSlider", () => {
  it("follows the pointer and reports one change when it is released", async () => {
    const { track, wrapper } = mountSlider("low");

    await track.trigger("pointerdown", { button: 0, clientX: 65 });
    await track.trigger("pointermove", { clientX: 115 });
    await track.trigger("pointermove", { clientX: 158 });
    expect(track.attributes("aria-valuetext")).toBe("High");
    expect(wrapper.get('[data-slot="thinking-level-name"]').text()).toBe(
      "High",
    );
    expect(wrapper.emitted("change")).toBeUndefined();

    await track.trigger("pointerup");
    expect(wrapper.emitted("change")).toEqual([["high"]]);

    // It stays there while the choice is being saved.
    expect(track.attributes("aria-valuenow")).toBe("3");
    await wrapper.setProps({ value: "high" });
    await wrapper.setProps({ value: "medium" });
    expect(track.attributes("aria-valuenow")).toBe("2");
    wrapper.unmount();
  });

  it("reports nothing for a drag that ends where it began or is cancelled", async () => {
    const { track, wrapper } = mountSlider("low");

    await track.trigger("pointerdown", { button: 0, clientX: 61 });
    await track.trigger("pointermove", { clientX: 211 });
    await track.trigger("pointermove", { clientX: 61 });
    await track.trigger("pointerup");
    await track.trigger("pointerdown", { button: 0, clientX: 211 });
    await track.trigger("pointercancel");

    expect(track.attributes("aria-valuetext")).toBe("Low");
    expect(wrapper.emitted("change")).toBeUndefined();
    wrapper.unmount();
  });

  it("moves with the keyboard, keeping those keys from the menu", async () => {
    const { track, wrapper } = mountSlider("medium");
    const outer = vi.fn();
    document.body.addEventListener("keydown", outer);

    await track.trigger("keydown", { key: "ArrowRight" });
    await track.trigger("keydown", { key: "End" });
    await track.trigger("keydown", { key: "ArrowRight" });
    await track.trigger("keydown", { key: "Home" });
    expect(wrapper.emitted("change")).toEqual([["high"], ["max"], ["off"]]);
    expect(outer).not.toHaveBeenCalled();

    await track.trigger("keydown", { key: "Escape" });
    expect(outer).toHaveBeenCalledOnce();
    document.body.removeEventListener("keydown", outer);
    wrapper.unmount();
  });

  it("accents and explains Off and Maximum only", async () => {
    const { wrapper } = mountSlider("medium");
    const tooltip = () =>
      wrapper.find('[data-slot="reasoning-effort-tooltip"]');
    expect(wrapper.attributes("data-accent")).toBeUndefined();
    expect(tooltip().exists()).toBe(false);

    for (const level of ["off", "max"] as const) {
      await wrapper.setProps({ value: level });
      expect(wrapper.attributes("data-accent")).toBe(level);
      expect(tooltip().text()).not.toBe("");
    }
    wrapper.unmount();
  });
});
