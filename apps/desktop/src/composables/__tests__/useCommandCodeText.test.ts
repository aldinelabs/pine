import { mount } from "@vue/test-utils";
import { expect, it } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { commandCodeMessage } from "@/shared/commandCode";
import { useCommandCodeText } from "../useCommandCodeText";

function translate(message: string): string {
  return mount(
    {
      setup: () => ({ text: useCommandCodeText()(message) }),
      template: "<p>{{ text }}</p>",
    },
    { global: { plugins: [createAppI18n("zh-CN")] } },
  ).text();
}

it("shows Pine's own words in the app's language and keeps the detail", () => {
  expect(translate(commandCodeMessage("plan_without_api"))).toContain(
    "套餐不含 Pine 需要的 API 权限",
  );
  expect(
    translate(commandCodeMessage("access_denied", "Region not supported.")),
  ).toMatch(/^Command Code 拒绝了这次请求。.*Region not supported\.$/);
});

it("leaves any other message as it is", () => {
  expect(translate("500 upstream said no")).toBe("500 upstream said no");
});
