import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { expect, it } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { PineModelCatalog } from "@/shared/models";
import { useModelsStore } from "@/stores/models";
import OctavoModelBudgetList from "../OctavoModelBudgetList.vue";

it("names limits like the model menu, and leaves patterns as they are", () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  useModelsStore().catalog = {
    providers: [],
    models: [
      { id: "gpt-6", name: "Other GPT-6", providerId: "openai" },
      { id: "openai/gpt-6", name: "GPT-6", providerId: "octavo" },
    ],
  } as unknown as PineModelCatalog;
  const budget = { limit: 10, spent: 1, remaining: 9 };
  const wrapper = mount(OctavoModelBudgetList, {
    props: {
      budgets: ["gpt-6", "gpt-*", "unknown"].map((model) => ({
        model,
        ...budget,
      })),
    },
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
  expect(wrapper.findAll("li").map((row) => row.get("span").text())).toEqual([
    "GPT-6",
    "gpt-*",
    "unknown",
  ]);
});
