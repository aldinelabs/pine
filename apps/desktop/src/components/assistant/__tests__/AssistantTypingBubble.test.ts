import { mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { afterEach, describe, expect, it, vi } from "vitest";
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

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("AssistantTypingBubble", () => {
  it("rises from the composer into place, as a sent message does", () => {
    const layout = document.createElement("div");
    layout.className = "session-layout";
    const host = document.createElement("div");
    const composer = document.createElement("form");
    composer.dataset.slot = "session-composer";
    layout.append(host, composer);
    document.body.append(layout);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
      top: 300,
    } as DOMRect);
    composer.getBoundingClientRect = () => ({ top: 620 }) as DOMRect;
    const animate = vi.fn(
      () => ({ finished: Promise.resolve() }) as unknown as Animation,
    );
    vi.spyOn(HTMLElement.prototype, "animate").mockImplementation(animate);

    mount(AssistantTypingBubble, {
      props: {},
      attachTo: host,
      global: { plugins: [createAppI18n("zh-CN"), createPinia()] },
    });

    expect(animate).toHaveBeenCalledWith(
      [{ transform: "translateY(320px)" }, { transform: "none" }],
      { duration: 500, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
  });

  it("shows three dots, with no note while it writes", () => {
    const wrapper = mountBubble({});
    const typing = wrapper.get('[data-testid="assistant-typing"]');
    expect(typing.attributes("aria-label")).toBe("正在输入…");
    expect(typing.findAll(".assistant-typing-dot")).toHaveLength(3);
    expect(wrapper.find('[data-slot="assistant-typing-note"]').exists()).toBe(
      false,
    );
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
