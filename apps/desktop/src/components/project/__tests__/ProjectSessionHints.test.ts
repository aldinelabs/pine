import { createTestingPinia } from "@pinia/testing";
import { flushPromises, mount } from "@vue/test-utils";
import { setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, type PropType } from "vue";
import { createAppI18n } from "@/app/i18n";
import { useCacheLoss } from "@/composables/useCacheLoss";
import { LONG_CONTEXT_TOKENS } from "@/shared/longContext";
import type { PineContextUsage } from "@/shared/sessions";
import { useModelsStore } from "@/stores/models";
import ProjectSessionHints from "../ProjectSessionHints.vue";

const HINT = '[data-slot="cache-loss-hint"]';
const usage = (tokens: number | null) => ({ tokens }) as PineContextUsage;
const selection = (modelId: string) => ({
  modelId,
  providerId: modelId === "three" ? "octavo-account" : "anthropic",
  thinkingLevel: "high" as const,
});

/** The view's part: the hint and the menu's dialog share what it knows. */
const Host = defineComponent({
  props: {
    sessionId: { type: String, required: true },
    contextUsage: {
      type: Object as PropType<PineContextUsage>,
      required: true,
    },
    isRunning: Boolean,
    asksYolo: Boolean,
  },
  emits: ["answerYolo"],
  setup(props, { emit }) {
    const cacheLoss = useCacheLoss({
      sessionId: () => props.sessionId,
      contextUsage: () => props.contextUsage,
      isRunning: () => props.isRunning,
    });
    return () =>
      h(ProjectSessionHints, {
        cacheLoss,
        asksYolo: props.asksYolo,
        onAnswerYolo: (enable: boolean) => emit("answerYolo", enable),
      });
  },
});

async function mountHints(tokens: number | null = LONG_CONTEXT_TOKENS) {
  const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false });
  setActivePinia(pinia);
  const store = useModelsStore();
  store.catalog = {
    models: ["one", "two", "three"].map((id) => ({
      id,
      name: `Model ${id}`,
      providerId: id === "three" ? "octavo-account" : "anthropic",
    })),
    providers: [],
  } as unknown as typeof store.catalog;
  const select = vi.fn((model: { id: string }) => {
    store.setSessionSelection("s1", selection(model.id));
    return Promise.resolve();
  });
  store.select = select;
  const wrapper = mount(Host, {
    props: {
      sessionId: "s1",
      contextUsage: usage(tokens),
      isRunning: false,
      asksYolo: false,
    },
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
  // A session's own selection arrives after it opens.
  const use = async (id: string) => {
    store.setSessionSelection("s1", selection(id));
    await flushPromises();
  };
  await use("one");
  return { select, use, wrapper };
}

beforeEach(() => localStorage.clear());

describe("the cache loss hint", () => {
  it("shows for another model in a long context, and goes on switching back", async () => {
    const { use, wrapper } = await mountHints();
    expect(wrapper.find(HINT).exists()).toBe(false);
    await use("two");
    expect(wrapper.get(HINT).text()).toContain("Switched to Model two.");
    expect(wrapper.get(HINT).text()).toContain("more expensive");
    // Octavo counts it against an allowance instead.
    await use("three");
    expect(wrapper.get(HINT).text()).toContain("Switched to Model three.");
    expect(wrapper.get(HINT).text()).toContain("your allowance");
    await use("one");
    expect(wrapper.find(HINT).exists()).toBe(false);
  });

  it.each([LONG_CONTEXT_TOKENS - 1, null])(
    "stays away with %s tokens",
    async (tokens) => {
      const { use, wrapper } = await mountHints(tokens);
      await use("two");
      expect(wrapper.find(HINT).exists()).toBe(false);
    },
  );

  it("switches back to the model and effort before", async () => {
    const { select, use, wrapper } = await mountHints();
    await use("two");
    await wrapper.get('[data-slot="cache-loss-switch-back"]').trigger("click");
    await flushPromises();
    expect(select).toHaveBeenCalledWith(
      expect.objectContaining({ id: "one" }),
      "high",
      "s1",
    );
    expect(wrapper.find(HINT).exists()).toBe(false);
  });

  it("stays dismissed for that model only", async () => {
    const { use, wrapper } = await mountHints();
    await use("two");
    await wrapper.get('[data-slot="cache-loss-dismiss"]').trigger("click");
    expect(wrapper.find(HINT).exists()).toBe(false);
    await use("three");
    expect(wrapper.find(HINT).exists()).toBe(true);
  });

  it("goes once a message is sent, and the new model has the cache", async () => {
    const { use, wrapper } = await mountHints();
    await use("two");
    await wrapper.setProps({ isRunning: true });
    expect(wrapper.find(HINT).exists()).toBe(false);
    await wrapper.setProps({ isRunning: false });
    await use("one");
    expect(wrapper.get(HINT).text()).toContain("Switched to Model one.");
  });

  it("stays until the reply under way ends when switching during it", async () => {
    const { use, wrapper } = await mountHints();
    await wrapper.setProps({ isRunning: true });
    await use("two");
    await wrapper.setProps({ contextUsage: usage(LONG_CONTEXT_TOKENS + 1) });
    expect(wrapper.find(HINT).exists()).toBe(true);
    await wrapper.setProps({ contextUsage: usage(LONG_CONTEXT_TOKENS + 2) });
    expect(wrapper.find(HINT).exists()).toBe(false);
  });
});

it("asks about YOLO, and never again on request", async () => {
  const { wrapper } = await mountHints();
  expect(wrapper.find('[data-slot="yolo-hint"]').exists()).toBe(false);
  await wrapper.setProps({ asksYolo: true });
  await wrapper.get('[data-slot="yolo-hint-dont-show-again"]').trigger("click");
  await wrapper.get('[data-slot="yolo-hint-cancel"]').trigger("click");
  expect(localStorage.getItem("pine.yolo-confirmation-off")).toBeNull();
  await wrapper.get('[data-slot="yolo-hint-enable"]').trigger("click");
  expect(localStorage.getItem("pine.yolo-confirmation-off")).toBe("true");
  expect(wrapper.emitted("answerYolo")).toEqual([[false], [true]]);
});
