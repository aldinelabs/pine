import {
  DOMWrapper,
  enableAutoUnmount,
  flushPromises,
  mount,
} from "@vue/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineNetworkProxySettings } from "@/shared/networkProxy";
import NetworkProxySettings from "../NetworkProxySettings.vue";

enableAutoUnmount(afterEach);
const page = new DOMWrapper(document.body);

async function mountSettings(stored: PineNetworkProxySettings) {
  // Electron refuses reactive data ("An object could not be cloned."), as
  // structuredClone does.
  const setNetworkProxy = vi.fn(async (request: PineNetworkProxySettings) =>
    Promise.resolve(structuredClone(request)),
  );
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      getNetworkProxy: vi.fn().mockResolvedValue(stored),
      setNetworkProxy,
    },
  });
  const wrapper = mount(NetworkProxySettings, {
    attachTo: document.body,
    global: { plugins: [createAppI18n("en-US")] },
  });
  await flushPromises();
  const open = async () => {
    await wrapper
      .get('[data-testid="pine-network-proxy-open"]')
      .trigger("click");
    await flushPromises();
  };
  await open();
  return {
    setNetworkProxy,
    open,
    state: () => wrapper.get('[data-testid="pine-network-proxy-state"]').text(),
    toggle: page.get('[data-testid="pine-network-proxy-toggle"]'),
  };
}

it("takes a first address on Save", async () => {
  const { setNetworkProxy, open, state, toggle } = await mountSettings({
    enabled: false,
    url: "",
    bypass: [],
  });
  expect(state()).toBe("Off");
  expect(
    page.get("#pine-network-proxy-address").attributes("disabled"),
  ).toBeDefined();
  await toggle.trigger("click");
  expect(setNetworkProxy).not.toHaveBeenCalled();

  const address = page.get("#pine-network-proxy-address");
  const bypass = page.get("#pine-network-proxy-bypass");
  expect(address.attributes("disabled")).toBeUndefined();
  await address.setValue("socks5://127.0.0.1:1080");
  await bypass.setValue("10.0.0.0/8");
  await page.get("form").trigger("submit");
  expect(page.text()).toContain("Only HTTP and HTTPS proxies");
  expect(page.text()).toContain("Not a valid host: 10.0.0.0/8");
  expect(setNetworkProxy).not.toHaveBeenCalled();

  await address.setValue("127.0.0.1:7890");
  await bypass.setValue("*.example.com nas");
  await page.get("form").trigger("submit");
  await flushPromises();
  expect(setNetworkProxy).toHaveBeenCalledExactlyOnceWith({
    enabled: true,
    url: "http://127.0.0.1:7890",
    bypass: ["example.com", "nas"],
  });
  expect(page.find("form").exists()).toBe(false);
  expect(state()).toBe("http://127.0.0.1:7890");
  await open();
  expect(
    page.get<HTMLInputElement>("#pine-network-proxy-bypass").element.value,
  ).toBe("example.com, nas");
});

it("switches a saved proxy at once and keeps its address", async () => {
  const stored = {
    enabled: true,
    url: "http://127.0.0.1:7890",
    bypass: ["nas"],
  };
  const { setNetworkProxy, state, toggle } = await mountSettings(stored);
  await toggle.trigger("click");
  await flushPromises();
  expect(setNetworkProxy).toHaveBeenLastCalledWith({
    ...stored,
    enabled: false,
  });
  expect(state()).toBe("Off");
  await toggle.trigger("click");
  await flushPromises();
  expect(setNetworkProxy).toHaveBeenLastCalledWith(stored);

  setNetworkProxy.mockRejectedValueOnce(new Error("failed"));
  await toggle.trigger("click");
  await flushPromises();
  expect(toggle.attributes("aria-checked")).toBe("true");
});
