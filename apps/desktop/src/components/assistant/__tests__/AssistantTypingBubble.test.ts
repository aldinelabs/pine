import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { describe, expect, it } from "vitest";
import { createAppI18n } from "@/app/i18n";
import AssistantTypingBubble from "../AssistantTypingBubble.vue";

function mountBubble(
  props: InstanceType<typeof AssistantTypingBubble>["$props"],
) {
  return mount(AssistantTypingBubble, {
    props,
    global: { plugins: [createAppI18n("zh-CN"), createPinia()] },
  });
}

describe("AssistantTypingBubble", () => {
  it("shows three dots, with no note while it writes", () => {
    const wrapper = mountBubble({});
    const typing = wrapper.get('[data-testid="assistant-typing"]');
    expect(typing.attributes("aria-label")).toBe("正在输入…");
    expect(typing.findAll(".assistant-typing-dot")).toHaveLength(3);
    expect(wrapper.find('[data-slot="assistant-typing-note"]').exists()).toBe(
      false,
    );
    // It rises in as the turn starts.
    expect(wrapper.classes()).toContain("assistant-typing-rise");
  });

  it("notes thinking and the tool in use in its marker's words", () => {
    expect(
      mountBubble({ note: { kind: "thinking" } })
        .get('[data-slot="assistant-typing-note"]')
        .text(),
    ).toBe("正在思考");
    expect(
      mountBubble({
        note: {
          kind: "tool",
          toolCall: {
            id: "call",
            name: "pine_overview",
            status: "running",
            input: {},
          },
        },
      })
        .get('[data-slot="assistant-typing-note"]')
        .text(),
    ).toBe("正在总览 Pine 状态");
  });
});
