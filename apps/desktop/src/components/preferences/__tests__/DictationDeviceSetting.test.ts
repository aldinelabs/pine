import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { Select } from "@/components/ui/select";
import type { ConnectedInputDevice } from "@/shared/dictation";
import { DICTATION_INPUT_DEVICE_PREFERENCE_KEY } from "@/shared/preferenceStorage";
import DictationDeviceSetting from "../DictationDeviceSetting.vue";

const BUILT_IN = { id: "built-in", name: "Mac Microphone", isDefault: true };
const USB = { id: "usb-1", name: "Podcast Mic", isDefault: false };

let unmount: (() => void) | undefined;
afterEach(() => {
  unmount?.();
  unmount = undefined;
});

async function mountSetting(stored?: string) {
  const inputDevices = vi.fn<() => Promise<ConnectedInputDevice[]>>(() =>
    Promise.resolve([BUILT_IN, USB]),
  );
  const listeners = new Set<(key: string, value: string | null) => void>();
  const preferences = {
    snapshot: stored ? { [DICTATION_INPUT_DEVICE_PREFERENCE_KEY]: stored } : {},
    set: vi.fn(),
    remove: vi.fn(),
    onChange: (listener: (key: string, value: string | null) => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: { dictation: { inputDevices }, preferences },
  });
  const pinia = createPinia();
  setActivePinia(pinia);
  const wrapper = mount(DictationDeviceSetting, {
    global: {
      plugins: [pinia, createAppI18n("en-US")],
      // The list itself is a popper; its items are what matters here.
      stubs: {
        SelectContent: { template: "<div><slot /></div>" },
        SelectGroup: { template: "<div><slot /></div>" },
        SelectItem: {
          props: ["value"],
          template: '<div data-item :data-value="value"><slot /></div>',
        },
      },
    },
  });
  unmount = () => wrapper.unmount();
  await flushPromises();
  const select = () => wrapper.getComponent(Select);
  return {
    inputDevices,
    preferences,
    select,
    value: () => select().props("modelValue"),
    label: () =>
      wrapper.get('[data-testid="pine-dictation-device-select"]').text(),
    items: () =>
      wrapper
        .findAll("[data-item]")
        .map((item) => [item.attributes("data-value"), item.text()]),
    async choose(value: string) {
      select().vm.$emit("update:modelValue", value);
      await flushPromises();
    },
    async changeElsewhere(value: string | null) {
      for (const listener of listeners)
        listener(DICTATION_INPUT_DEVICE_PREFERENCE_KEY, value);
      await flushPromises();
    },
  };
}

it("follows the system until a microphone is chosen", async () => {
  const setting = await mountSetting();
  expect(setting.value()).toBe("system");
  expect(setting.label()).toBe("Follow system");
  expect(setting.items()).toEqual([
    ["system", "Follow system (Mac Microphone)"],
    ["device:built-in", "Mac Microphone"],
    ["device:usb-1", "Podcast Mic"],
  ]);

  await setting.choose("device:usb-1");
  expect(setting.value()).toBe("device:usb-1");
  expect(setting.preferences.set).toHaveBeenCalledWith(
    DICTATION_INPUT_DEVICE_PREFERENCE_KEY,
    JSON.stringify({ id: "usb-1", name: "Podcast Mic" }),
  );

  await setting.choose("system");
  expect(setting.value()).toBe("system");
  expect(setting.preferences.remove).toHaveBeenCalledWith(
    DICTATION_INPUT_DEVICE_PREFERENCE_KEY,
  );
});

it("keeps a chosen microphone that is not connected", async () => {
  const setting = await mountSetting('{"id":"desk","name":"Desk Mic"}');
  expect(setting.value()).toBe("device:desk");
  expect(setting.label()).toBe("Desk Mic (not connected)");
  expect(setting.items().at(-1)).toEqual([
    "device:desk",
    "Desk Mic (not connected)",
  ]);

  setting.inputDevices.mockResolvedValue([
    BUILT_IN,
    { id: "desk", name: "Desk Mic", isDefault: false },
  ]);
  setting.select().vm.$emit("update:open", true);
  await flushPromises();
  expect(setting.items().at(-1)).toEqual(["device:desk", "Desk Mic"]);
  expect(setting.label()).toBe("Desk Mic");
});

it("ignores a damaged choice and follows another window's", async () => {
  const setting = await mountSetting("{broken");
  expect(setting.value()).toBe("system");
  await setting.changeElsewhere('{"id":"usb-1","name":"Podcast Mic"}');
  expect(setting.value()).toBe("device:usb-1");
  await setting.changeElsewhere(null);
  expect(setting.value()).toBe("system");
});
