import { flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import {
  COMMAND_CODE_PROVIDER_ID,
  COMMAND_CODE_PROVIDER_NAME,
  commandCodeMessage,
} from "@/shared/commandCode";
import ProviderAuthDialog from "../ProviderAuthDialog.vue";

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

it("names Command Code's sign-in methods and its refusal in the app's language", async () => {
  vi.stubGlobal("pine", {
    onProviderAuthEvent: () => () => undefined,
    loginProvider: () =>
      Promise.reject(
        new Error(
          `Error invoking remote method 'pine:login-provider': Error: ${commandCodeMessage("invalid_key")}`,
        ),
      ),
  });
  const wrapper = mount(ProviderAuthDialog, {
    attachTo: document.body,
    props: {
      open: false,
      provider: {
        id: COMMAND_CODE_PROVIDER_ID,
        name: COMMAND_CODE_PROVIDER_NAME,
        configured: false,
        isCustom: false,
        modelCount: 0,
        authMethods: [
          { type: "api_key", label: commandCodeMessage("api_key") },
          { type: "oauth", label: commandCodeMessage("sign_in") },
        ],
      },
    },
    global: { plugins: [createPinia(), createAppI18n("zh-CN")] },
  });
  await wrapper.setProps({ open: true });
  await flushPromises();

  const button = (text: string) =>
    [...document.querySelectorAll("button")].find((element) =>
      element.textContent?.includes(text),
    );
  expect(button("浏览器登录")).toBeDefined();
  button("API 密钥")?.click();
  await flushPromises();
  button("继续")?.click();
  await flushPromises();

  expect(document.body.textContent).toContain(
    "Command Code 没有接受这个 API 密钥。",
  );
  expect(document.body.textContent).not.toContain("remote method");
  wrapper.unmount();
});
