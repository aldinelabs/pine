import { flushPromises, mount } from "@vue/test-utils";
import { expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineNetworkProxySettings } from "@/shared/networkProxy";
import NetworkProxySettings from "../NetworkProxySettings.vue";

async function mountSettings(stored: PineNetworkProxySettings) {
  const setNetworkProxy = vi.fn((request: PineNetworkProxySettings) =>
    Promise.resolve(request),
  );
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      getNetworkProxy: vi.fn().mockResolvedValue(stored),
      setNetworkProxy,
    },
  });
  const wrapper = mount(NetworkProxySettings, {
    global: { plugins: [createAppI18n("en-US")] },
  });
  await flushPromises();
  return {
    setNetworkProxy,
    wrapper,
    toggle: wrapper.get('[data-testid="pine-network-proxy-toggle"]'),
  };
}

it("takes a first address on Save", async () => {
  const { setNetworkProxy, wrapper, toggle } = await mountSettings({
    enabled: false,
    url: "",
    bypass: [],
  });
  expect(wrapper.find("form").exists()).toBe(false);
  await toggle.trigger("click");
  expect(setNetworkProxy).not.toHaveBeenCalled();

  const address = wrapper.get("#pine-network-proxy-address");
  const bypass = wrapper.get("#pine-network-proxy-bypass");
  await address.setValue("socks5://127.0.0.1:1080");
  await bypass.setValue("10.0.0.0/8");
  await wrapper.get("form").trigger("submit");
  expect(wrapper.text()).toContain("Only HTTP and HTTPS proxies");
  expect(wrapper.text()).toContain("Not a valid host: 10.0.0.0/8");
  expect(setNetworkProxy).not.toHaveBeenCalled();

  await address.setValue("127.0.0.1:7890");
  await bypass.setValue("*.example.com nas");
  await wrapper.get("form").trigger("submit");
  await flushPromises();
  expect(setNetworkProxy).toHaveBeenCalledExactlyOnceWith({
    enabled: true,
    url: "http://127.0.0.1:7890",
    bypass: ["example.com", "nas"],
  });
  expect((address.element as HTMLInputElement).value).toBe(
    "http://127.0.0.1:7890",
  );
  wrapper.unmount();
});

it("switches a saved proxy at once and keeps its address", async () => {
  const stored = {
    enabled: true,
    url: "http://127.0.0.1:7890",
    bypass: ["nas"],
  };
  const { setNetworkProxy, wrapper, toggle } = await mountSettings(stored);
  await toggle.trigger("click");
  await flushPromises();
  expect(setNetworkProxy).toHaveBeenLastCalledWith({
    ...stored,
    enabled: false,
  });
  await toggle.trigger("click");
  await flushPromises();
  expect(setNetworkProxy).toHaveBeenLastCalledWith(stored);

  setNetworkProxy.mockRejectedValueOnce(new Error("failed"));
  await toggle.trigger("click");
  await flushPromises();
  expect(toggle.attributes("aria-checked")).toBe("true");
  wrapper.unmount();
});
