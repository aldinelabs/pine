import { createPinia } from "pinia";
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { Select, SelectItem } from "@/components/ui/select";
import {
  DEFAULT_AUTO_APPROVAL_SETTINGS,
  type PineAutoApprovalSettings,
} from "@/shared/preferences";
import { useAutoApprovalStore } from "@/stores/autoApproval";
import { useModelsStore } from "@/stores/models";
import AutoApprovalSettings from "../AutoApprovalSettings.vue";
import DecisionsModelSettings from "../DecisionsModelSettings.vue";
import { defineComponent } from "vue";

vi.mock("@/app/errors/errorHandler", () => ({ handleError: vi.fn() }));
const getSettings = vi.fn();
const setSettings = vi.fn();
const originalPine = window.pine;
const modelPickerStub = {
  props: ["open", "purpose", "initialView"],
  template:
    '<div data-model-picker :data-open="open" :data-purpose="purpose" :data-view="initialView" />',
};

function mountSettings(locale: "zh-CN" | "en-US" = "zh-CN") {
  const pinia = createPinia();
  const wrapper = mount(
    defineComponent({
      components: { AutoApprovalSettings, DecisionsModelSettings },
      template: "<div><DecisionsModelSettings /><AutoApprovalSettings /></div>",
    }),
    {
      global: {
        plugins: [pinia, createAppI18n(locale)],
        stubs: { ModelPickerDialog: modelPickerStub },
      },
    },
  );
  return {
    wrapper,
    store: useAutoApprovalStore(pinia),
    models: useModelsStore(pinia),
  };
}

beforeEach(() => {
  getSettings
    .mockReset()
    .mockResolvedValue({ ...DEFAULT_AUTO_APPROVAL_SETTINGS });
  setSettings
    .mockReset()
    .mockImplementation((settings) => Promise.resolve(settings));
  window.pine = {
    getAutoApprovalSettings: getSettings,
    setAutoApprovalSettings: setSettings,
  } as unknown as typeof window.pine;
});
afterEach(() => {
  window.pine = originalPine;
});

describe("automatic approval preferences", () => {
  it("marks the Decisions row with Aldine's logo while Octavo's model is in use", async () => {
    const { wrapper, store, models } = mountSettings();
    await flushPromises();
    const logo = () => wrapper.find('[data-testid="octavo-in-use"]').exists();
    expect(logo()).toBe(false);
    models.catalog = {
      models: [],
      providers: [
        {
          authMethods: [],
          configured: true,
          id: "octavo-account",
          modelCount: 1,
          name: "Octavo",
        },
      ],
      decisionsModels: [
        {
          id: "d1.3",
          name: "Liquid D1.3",
          providerId: "octavo-account",
          providerName: "Octavo",
        },
      ],
    };
    await flushPromises();
    expect(logo()).toBe(true);
    const badge = () => wrapper.find('[data-testid="automatic-model"]');
    expect(badge().text()).toBe("默认");
    expect(wrapper.text()).toContain("Liquid D1.3");

    store.settings = {
      ...DEFAULT_AUTO_APPROVAL_SETTINGS,
      decisionsModel: "d1.3",
      decisionsProviderId: "octavo-account",
    };
    await flushPromises();
    expect(wrapper.text()).toContain("Liquid D1.3");
    expect(badge().exists()).toBe(false);
  });

  it("defaults to model review and keeps the Decisions selector disabled", async () => {
    const { wrapper, store } = mountSettings();
    await flushPromises();
    expect(store.settings.strategy).toBe("model");
    expect(wrapper.getComponent(Select).props("modelValue")).toBe("model");
    expect(
      wrapper
        .get('[data-testid="pine-decisions-model-button"]')
        .attributes("disabled"),
    ).toBeDefined();
    expect(
      wrapper
        .findAllComponents(SelectItem)
        .map((option) => option.props("value")),
    ).toEqual(["model", "decisions"]);
    expect(wrapper.find('[role="slider"]').exists()).toBe(false);
    expect(wrapper.find("input").exists()).toBe(false);
    expect(store.settings).not.toHaveProperty("confidenceThreshold");
  });

  it("asks to sign in for an Octavo model instead of naming OpenRouter", async () => {
    getSettings.mockResolvedValue({
      strategy: "decisions",
      decisionsModel: "jev",
      decisionsProviderId: "octavo-account",
    });
    const { wrapper } = mountSettings();
    await flushPromises();
    expect(wrapper.text()).toContain("登录 Aldine 账户");
    expect(wrapper.text()).not.toContain("尚未配置 OpenRouter");
  });

  it("loads saved settings and opens the Decisions catalog with credential guidance", async () => {
    getSettings.mockResolvedValue({
      ...DEFAULT_AUTO_APPROVAL_SETTINGS,
      strategy: "decisions",
    });
    const { wrapper, models } = mountSettings();
    await flushPromises();
    expect(wrapper.text()).toContain("尚未配置 OpenRouter");
    await wrapper
      .get('[data-testid="pine-decisions-manage-providers-link"]')
      .trigger("click");
    expect(wrapper.get("[data-model-picker]").attributes("data-view")).toBe(
      "providers",
    );
    expect(wrapper.get("[data-model-picker]").attributes("data-open")).toBe(
      "true",
    );
    models.catalog = {
      models: [],
      decisionsModels: [
        {
          id: "typesafe/jev-1.13",
          name: "Jev 1.13",
          providerId: "openrouter",
          providerName: "OpenRouter",
        },
      ],
      providers: [
        {
          id: "openrouter",
          name: "OpenRouter",
          configured: true,
          authMethods: [],
          modelCount: 0,
        },
      ],
    };
    await flushPromises();
    expect(wrapper.text()).toContain("Jev 1.13");
    await wrapper
      .get('[data-testid="pine-decisions-model-button"]')
      .trigger("click");
    expect(wrapper.get("[data-model-picker]").attributes("data-purpose")).toBe(
      "decisions",
    );
    expect(wrapper.get("[data-model-picker]").attributes("data-view")).toBe(
      "models",
    );
    expect(wrapper.get("[data-model-picker]").attributes("data-open")).toBe(
      "true",
    );
  });

  it("switches paths while preserving the selected Decisions model", async () => {
    getSettings.mockResolvedValue({
      ...DEFAULT_AUTO_APPROVAL_SETTINGS,
      strategy: "decisions",
    });
    const { wrapper, store } = mountSettings();
    await flushPromises();
    wrapper.getComponent(Select).vm.$emit("update:modelValue", "model");
    await flushPromises();
    expect(setSettings).toHaveBeenLastCalledWith({
      ...DEFAULT_AUTO_APPROVAL_SETTINGS,
      strategy: "model",
      strategyChosen: true,
    });
    expect(store.settings.decisionsModel).toBe("typesafe/jev-1.13");
    expect(
      wrapper
        .get('[data-testid="pine-decisions-model-button"]')
        .attributes("disabled"),
    ).toBeDefined();
    wrapper.getComponent(Select).vm.$emit("update:modelValue", "decisions");
    await flushPromises();
    expect(
      wrapper
        .get('[data-testid="pine-decisions-model-button"]')
        .attributes("disabled"),
    ).toBeUndefined();
  });

  it("ignores invalid or unchanged toggle values", async () => {
    const { wrapper } = mountSettings();
    await flushPromises();
    for (const value of ["", "unknown", "model"]) {
      wrapper.getComponent(Select).vm.$emit("update:modelValue", value);
    }
    expect(setSettings).not.toHaveBeenCalled();
  });

  it("locks controls during save and preserves the saved path on failure", async () => {
    getSettings.mockResolvedValue({
      ...DEFAULT_AUTO_APPROVAL_SETTINGS,
      strategy: "decisions",
    });
    let rejectSave!: (error: Error) => void;
    setSettings.mockImplementation(
      () =>
        new Promise<PineAutoApprovalSettings>((_, reject) => {
          rejectSave = reject;
        }),
    );
    const { wrapper, store } = mountSettings();
    await flushPromises();
    wrapper.getComponent(Select).vm.$emit("update:modelValue", "model");
    await flushPromises();
    expect(wrapper.getComponent(Select).props("disabled")).toBe(true);
    rejectSave(new Error("Disk unavailable"));
    await flushPromises();
    expect(store.settings.strategy).toBe("decisions");
    expect(wrapper.getComponent(Select).props("disabled")).toBe(false);
  });

  it("does not overwrite saved settings after a load failure", async () => {
    getSettings.mockRejectedValue(new Error("IPC unavailable"));
    const { wrapper } = mountSettings();
    await flushPromises();
    expect(wrapper.getComponent(Select).props("disabled")).toBe(true);
    wrapper.getComponent(Select).vm.$emit("update:modelValue", "decisions");
    expect(setSettings).not.toHaveBeenCalled();
  });
});
