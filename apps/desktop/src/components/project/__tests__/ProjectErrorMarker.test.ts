import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { expect, it } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { useOctavoOfferStore } from "@/stores/octavoOffer";
import { commandCodeMessage } from "@/shared/commandCode";
import { octavoFailureMessage } from "@/shared/octavoErrors";
import type { PineSessionError } from "@/shared/sessions";
import ProjectErrorMarker from "../ProjectErrorMarker.vue";

const show = (error: PineSessionError) =>
  mount(ProjectErrorMarker, {
    props: { error },
    global: { plugins: [createPinia(), createAppI18n("zh-CN")] },
  });
const textOf = (message: string) => show({ message }).text();

it("shows an Octavo error in the app's language with its reset", () => {
  const text = textOf(
    octavoFailureMessage({
      problem: "usage_limit_reached",
      resetsAt: "2027-01-04T12:00:00.000Z",
    }),
  );
  expect(text).toContain("你的 Octavo 用量已用完。");
  expect(text).toContain("2027");
  expect(text).not.toContain("allowance");
});

it("shows a Command Code refusal in the app's language", () => {
  expect(textOf(commandCodeMessage("model_not_in_plan"))).toContain(
    "你的 Command Code 套餐不含这个模型。",
  );
});

it("leaves any other error as it is", () => {
  expect(textOf("500 upstream said no")).toContain("500 upstream said no");
});

it("says calmly that Pine tries again, and for which time", () => {
  const message = "Connection error.: read ECONNRESET";
  const marker = show({ message, retrying: { attempt: 2, maxAttempts: 3 } });
  expect(marker.text()).toBe("遇到网络问题，正在重试（第 2 次，共 3 次）…");
  expect(marker.find(".text-destructive").exists()).toBe(false);
  expect(show({ message, retrying: {} }).text()).toBe(
    "遇到网络问题，正在重试…",
  );
});

it("says what to do once the connection stays broken", () => {
  const text = textOf(
    "Retry failed after 3 attempts: Connection error.: read ECONNRESET",
  );
  expect(text).toContain("重试 3 次后仍未恢复");
  expect(text).toContain("Connection error.: read ECONNRESET");
  expect(text).not.toContain("Retry failed");
});

it("says calmly that a busy service is asked again, then names it in red", () => {
  const message = octavoFailureMessage({ problem: "rate_limited" });
  const marker = show({ message, retrying: { attempt: 1, maxAttempts: 3 } });
  expect(marker.text()).toBe("模型服务暂时繁忙，正在重试（第 1 次，共 3 次）…");
  expect(marker.find(".text-destructive").exists()).toBe(false);
  expect(textOf(`Retry failed after 3 attempts: ${message}`)).toContain(
    "Octavo 暂时繁忙，请稍后重试。",
  );
});

it("names the plan that a model needs and leads to it", async () => {
  const pinia = createPinia();
  const marker = mount(ProjectErrorMarker, {
    props: {
      error: {
        message: octavoFailureMessage({
          problem: "model_needs_plan",
          plan: "pro",
        }),
      },
    },
    global: { plugins: [pinia, createAppI18n("zh-CN")] },
  });
  expect(marker.text()).toContain("这个模型需要 Octavo Pro 或更高套餐。");
  await marker
    .findAll("button")
    .find((button) => button.text() === "查看套餐")
    ?.trigger("click");
  expect(useOctavoOfferStore(pinia).shown).toBe("pro");
});
