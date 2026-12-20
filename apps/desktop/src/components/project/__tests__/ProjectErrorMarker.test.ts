import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { expect, it } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { octavoFailureMessage } from "@/shared/octavoErrors";
import ProjectErrorMarker from "../ProjectErrorMarker.vue";

const textOf = (message: string) =>
  mount(ProjectErrorMarker, {
    props: { error: { message } },
    global: { plugins: [createPinia(), createAppI18n("zh-CN")] },
  }).text();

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

it("leaves any other error as it is", () => {
  expect(textOf("500 upstream said no")).toContain("500 upstream said no");
});
