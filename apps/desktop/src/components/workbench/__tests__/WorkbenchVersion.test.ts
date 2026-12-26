import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { useUpdaterStore } from "@/stores/updater";
import WorkbenchVersion from "../WorkbenchVersion.vue";

beforeEach(() => {
  setActivePinia(createPinia());
  window.pine = {
    getAppVersion: vi.fn().mockResolvedValue("0.1.0"),
    openExternalUrl: vi.fn().mockResolvedValue(undefined),
  } as unknown as typeof window.pine;
});

function mountVersion() {
  return mount(WorkbenchVersion, {
    global: { plugins: [createAppI18n("zh-CN")] },
  });
}

it("shows the version and asks for About with an update check on click", async () => {
  const updater = useUpdaterStore();
  const wrapper = mountVersion();
  await flushPromises();
  const version = wrapper.get('[data-testid="pine-version"]');
  expect(version.text()).toBe("版本 0.1.0");
  await version.trigger("click");
  expect(wrapper.emitted("openAbout")).toHaveLength(1);
  expect(updater.isAboutCheckRequested).toBe(true);
  expect(window.pine.openExternalUrl).not.toHaveBeenCalled();
  wrapper.unmount();
});

it("hides when the version lookup fails", async () => {
  vi.mocked(window.pine.getAppVersion).mockRejectedValue(new Error("nope"));
  const wrapper = mountVersion();
  await flushPromises();
  expect(wrapper.find('[data-testid="pine-version"]').exists()).toBe(false);
  wrapper.unmount();
});

it("still shows only the version while an update is ready", async () => {
  useUpdaterStore().state = {
    automatic: true,
    phase: "ready",
    update: {
      changelog: "Changes",
      internalVersion: "2.0.0",
      publishedAt: "2026-09-15",
      version: "2.0.0",
    },
  };
  const wrapper = mountVersion();
  await flushPromises();
  const version = wrapper.get('[data-testid="pine-version"]');
  expect(version.text()).toBe("版本 0.1.0");
  await version.trigger("click");
  expect(wrapper.emitted("openAbout")).toHaveLength(1);
  expect(useUpdaterStore().isDialogOpen).toBe(false);
  wrapper.unmount();
});
