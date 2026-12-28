import { flushPromises, mount } from "@vue/test-utils";
import { expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { DesktopSwitchState } from "@/shared/desktopSwitches";
import DesktopSwitchSetting from "../DesktopSwitchSetting.vue";

const name = "quickComposerCapture";

async function mountSetting(saved: boolean, disabled = false) {
  let push!: (state: DesktopSwitchState) => void;
  const stop = vi.fn();
  const set = vi.fn(({ enabled }: DesktopSwitchState) =>
    Promise.resolve(enabled),
  );
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      desktopSwitches: {
        get: () => Promise.resolve(saved),
        set,
        onChanged: (listener: typeof push) => {
          push = listener;
          return stop;
        },
      },
    },
  });
  const wrapper = mount(DesktopSwitchSetting, {
    props: { name, disabled },
    global: { plugins: [createAppI18n("en-US")] },
  });
  await flushPromises();
  const toggle = wrapper.get(`[data-testid="pine-${name}-toggle"]`);
  return {
    wrapper,
    toggle,
    set,
    stop,
    isOn: () => toggle.attributes("aria-checked") === "true",
    push: async (state: DesktopSwitchState) => {
      push(state);
      await flushPromises();
    },
  };
}

it("shows the saved value and saves a change", async () => {
  const { wrapper, toggle, set, isOn } = await mountSetting(true);
  expect(wrapper.text()).toContain("Quick composer captures the app in front");
  expect(isOn()).toBe(true);
  await toggle.trigger("click");
  await flushPromises();
  expect(set).toHaveBeenCalledWith({ name, enabled: false });
  expect(isOn()).toBe(false);
});

it("follows a change made in another window until it goes", async () => {
  const { wrapper, isOn, push, stop } = await mountSetting(false);
  expect(isOn()).toBe(false);
  await push({ name, enabled: true });
  expect(isOn()).toBe(true);
  wrapper.unmount();
  expect(stop).toHaveBeenCalledOnce();
});

it("cannot be changed while disabled", async () => {
  const { toggle, set } = await mountSetting(true, true);
  await toggle.trigger("click");
  expect(set).not.toHaveBeenCalled();
});
