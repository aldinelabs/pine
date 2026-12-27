import { flushPromises, mount } from "@vue/test-utils";
import { expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import ConnectionReportsSetting from "../ConnectionReportsSetting.vue";

it("says what is sent, and turns the reports off", async () => {
  const api = {
    getConnectionReports: vi.fn().mockResolvedValue(true),
    setConnectionReports: vi.fn((request: { enabled: boolean }) =>
      Promise.resolve(request),
    ),
  };
  Object.defineProperty(window, "pine", { configurable: true, value: api });
  const wrapper = mount(ConnectionReportsSetting, {
    global: { plugins: [createAppI18n("zh-CN")] },
  });
  await flushPromises();
  expect(wrapper.text()).toContain("不包含账户或对话数据");
  expect(wrapper.text()).toContain("不保存 IP 地址");
  const toggle = wrapper.get('[data-testid="pine-connection-reports-toggle"]');
  expect(toggle.attributes("aria-checked")).toBe("true");

  await toggle.trigger("click");
  await flushPromises();
  expect(api.setConnectionReports).toHaveBeenCalledWith({ enabled: false });
  expect(toggle.attributes("aria-checked")).toBe("false");
  wrapper.unmount();
});
