import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { useModelsStore } from "@/stores/models";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import OctavoSettings from "../OctavoSettings.vue";

const logoutProvider = vi.fn();
const KEY = '[data-testid="octavo-key"]';

function mountSettings(hasRetiredOctavoKey: boolean) {
  const pinia = createPinia();
  setActivePinia(pinia);
  useModelsStore().catalog = {
    providers: [],
    models: [],
    ...(hasRetiredOctavoKey ? { hasRetiredOctavoKey } : {}),
  };
  return mount(OctavoSettings, {
    attachTo: document.body,
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
}

beforeEach(() => {
  logoutProvider.mockReset().mockResolvedValue({ removed: true });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      logoutProvider,
      getModelCatalog: () => Promise.resolve({ providers: [], models: [] }),
    },
  });
});

it("has no key part for someone who never saved one", () => {
  const wrapper = mountSettings(false);
  expect(wrapper.find(KEY).exists()).toBe(false);
  wrapper.unmount();
});

it("removes an old key only once that is confirmed", async () => {
  const wrapper = mountSettings(true);
  expect(wrapper.get(KEY).text()).toContain("no longer uses this key");
  await wrapper.get('[data-testid="octavo-remove-key"]').trigger("click");
  await flushPromises();
  expect(logoutProvider).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain("This cannot be undone.");

  document
    .querySelector<HTMLElement>('[data-testid="octavo-confirm-remove-key"]')
    ?.click();
  await flushPromises();
  expect(logoutProvider.mock.calls[0]?.[0]).toMatchObject({
    providerId: "octavo",
  });
  expect(wrapper.find(KEY).exists()).toBe(false);
  wrapper.unmount();
});

it("offers to opt out of analytics data wherever accounts can be used", async () => {
  const toggle = '[data-testid="pine-connection-reports-toggle"]';
  Object.assign(window.pine, {
    getConnectionReports: () => Promise.resolve(true),
  });
  const wrapper = mountSettings(false);
  expect(wrapper.find(toggle).exists()).toBe(false);
  useAldineAccountStore().status = { state: "signed-out" };
  await flushPromises();
  expect(wrapper.get(toggle).attributes("aria-checked")).toBe("true");
  expect(wrapper.text()).toContain("Share anonymous analytics data");
  wrapper.unmount();
});

it("turns off Octavo's place in the model menu", async () => {
  Object.assign(window.pine, {
    getConnectionReports: () => Promise.resolve(true),
  });
  const wrapper = mountSettings(false);
  useAldineAccountStore().status = { state: "signed-out" };
  await flushPromises();
  const toggle = wrapper.get(
    '[data-testid="pine-octavo-in-model-menu-toggle"]',
  );
  expect(toggle.attributes("aria-checked")).toBe("true");
  await toggle.trigger("click");
  expect(useModelsStore().isOctavoInMenu).toBe(false);
  useModelsStore().setOctavoInMenu(true);
  wrapper.unmount();
});
