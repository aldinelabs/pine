import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { defineComponent, nextTick } from "vue";
import { describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { Command, CommandInput } from "@/components/ui/command";
import type { PineModelCatalog, PineModelDescriptor } from "@/shared/models";
import { resolveModelIcon } from "@/lib/provider-icons";
import { BUILT_IN_OCTAVO_CONTENT } from "@/shared/octavoContent";
import { useOctavoContentStore } from "@/stores/octavoContent";
import { pineModelKey, useModelsStore } from "@/stores/models";
import ModelPickerList from "../ModelPickerList.vue";

vi.mock("@tanstack/vue-virtual", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/vue-virtual")>();
  const { withAllRows } = await import("./helpers/virtualRows");
  return {
    ...actual,
    useVirtualizer: withAllRows(actual.useVirtualizer),
  };
});

function model(
  id: string,
  name: string,
  providerId: string,
  providerName: string,
): PineModelDescriptor {
  return {
    api: "test",
    contextWindow: 128_000,
    id,
    input: ["text"],
    maxTokens: 8_192,
    name,
    providerId,
    providerName,
    reasoning: false,
    supportedThinkingLevels: ["off"],
  };
}

const catalog: PineModelCatalog = {
  models: [
    model("glm-4.5-air", "GLM 4.5 Air", "zai", "Z.AI"),
    model("glm-4.6", "GLM 4.6", "zai", "Z.AI"),
    model("claude-sonnet-4", "Claude Sonnet 4", "anthropic", "Anthropic"),
  ],
  providers: [
    {
      authMethods: [{ label: "API key", type: "api_key" }],
      configured: true,
      id: "zai",
      modelCount: 2,
      name: "Z.AI",
    },
    {
      authMethods: [{ label: "API key", type: "api_key" }],
      configured: true,
      id: "anthropic",
      modelCount: 1,
      name: "Anthropic",
    },
    {
      authMethods: [{ label: "OAuth", type: "oauth" }],
      configured: false,
      id: "google",
      modelCount: 3,
      name: "Google",
    },
  ],
  imageModels: [
    {
      acceptsImageInput: true,
      id: "google/gemini-3-pro-image",
      name: "Nano Banana Pro",
      providerId: "openrouter",
      providerName: "OpenRouter",
      returnsText: true,
    },
    {
      acceptsImageInput: false,
      id: "openai/gpt-image-1",
      name: "GPT Image 1",
      providerId: "openrouter",
      providerName: "OpenRouter",
      returnsText: false,
    },
  ],
  videoModels: [
    {
      id: "vendor/video-a",
      name: "Video A",
      providerId: "openrouter",
      providerName: "OpenRouter",
      supportedAspectRatios: [],
      supportedDurations: [],
      supportedResolutions: [],
    },
  ],
};

type Purpose = "session" | "default" | "utility" | "image" | "video";

function mountList(
  purpose: Purpose = "session",
  view: "models" | "providers" = "models",
  shown: PineModelCatalog = catalog,
  favoriteKeys: string[] = [],
) {
  const pinia = createPinia();
  setActivePinia(pinia);
  useModelsStore().catalog = shown;

  const Host = defineComponent({
    components: { Command, CommandInput, ModelPickerList },
    setup: () => ({ favoriteKeys, purpose, view }),
    template: `
      <Command>
        <CommandInput placeholder="search" />
        <ModelPickerList :favorite-keys="favoriteKeys" :purpose="purpose" :view="view" />
      </Command>
    `,
  });

  return mount(Host, {
    global: {
      plugins: [pinia, createAppI18n("zh-CN")],
      stubs: { ModelCapabilities: true, ProviderIcon: true },
    },
  });
}

function rowValues(wrapper: ReturnType<typeof mountList>): (string | null)[] {
  return wrapper
    .findAll("[data-picker-row]")
    .map((row) => row.attributes("data-value") ?? null);
}

function pickerRowValues(
  wrapper: ReturnType<typeof mountList>,
  kind: "image" | "video" | "model",
): (string | null)[] {
  return wrapper
    .findAll(`[data-picker-row=${kind}]`)
    .map((row) => row.attributes("data-value") ?? null);
}

describe("ModelPickerList", () => {
  it("lists a model that the account's plan lacks, locked with its plan", async () => {
    const own = model(
      "flash",
      "Flash",
      "octavo-account",
      "Octavo (Aldine Account)",
    );
    const wrapper = mountList("session", "models", {
      ...catalog,
      models: [own, ...catalog.models],
      providers: [
        {
          authMethods: [{ label: "OAuth", type: "oauth" }],
          configured: true,
          id: "octavo-account",
          modelCount: 1,
          name: "Octavo (Aldine Account)",
        },
        ...catalog.providers,
      ],
    });
    useOctavoContentStore().served["zh-CN"] = {
      ...BUILT_IN_OCTAVO_CONTENT,
      models: [
        {
          id: "flash-fast",
          name: "Flash (Fast)",
          kind: "text",
          minPlan: "pro",
          notices: [],
        },
      ],
    };
    await nextTick();

    const row = wrapper.get('[data-picker-row="locked"]');
    expect(row.text()).toContain("Flash (Fast)");
    expect(row.text()).toContain("Pro");
    await row.trigger("click");
    expect(
      wrapper.getComponent(ModelPickerList).emitted("showPlan")?.[0],
    ).toEqual(["pro"]);
  });

  it("lists configured providers with group headings", () => {
    const wrapper = mountList();

    expect(wrapper.text()).toContain("管理服务或模型");
    expect(wrapper.text()).toContain("Z.AI");
    expect(wrapper.text()).toContain("Anthropic");
    expect(wrapper.text()).not.toContain("Google");
    expect(rowValues(wrapper)).toContain("Z.AI GLM 4.5 Air glm-4.5-air");
    expect(rowValues(wrapper)).toContain(
      "Anthropic Claude Sonnet 4 claude-sonnet-4",
    );
  });

  it("offers a specialized model for its work, not for conversations", () => {
    const shown = {
      ...catalog,
      models: catalog.models.map((model) => ({
        ...model,
        specialized: model.id === "glm-4.6",
      })),
    };
    const row = "Z.AI GLM 4.6 glm-4.6";
    for (const purpose of ["session", "default"] as const)
      expect(rowValues(mountList(purpose, "models", shown))).not.toContain(row);
    expect(rowValues(mountList("utility", "models", shown))).toContain(row);
  });

  it("filters models and drops groups without matches", async () => {
    const wrapper = mountList();

    await wrapper.get("[data-slot=command-input]").setValue("claude");

    expect(rowValues(wrapper)).toEqual([
      "Anthropic Claude Sonnet 4 claude-sonnet-4",
    ]);
    expect(wrapper.text()).not.toContain("GLM 4.5 Air");
    expect(wrapper.text()).toContain("Anthropic");
    expect(wrapper.text()).not.toContain("管理服务或模型");
  });

  it("shows the empty state when nothing matches", async () => {
    const wrapper = mountList();

    await wrapper.get("[data-slot=command-input]").setValue("nothing-here");

    expect(rowValues(wrapper)).toEqual([]);
    expect(wrapper.get("[data-slot=command-empty]").text()).toContain(
      "没有匹配的模型",
    );
  });

  it("lists the image models alone", () => {
    const wrapper = mountList("image");

    expect(pickerRowValues(wrapper, "image")).toEqual([
      "OpenRouter Nano Banana Pro google/gemini-3-pro-image",
      "OpenRouter GPT Image 1 openai/gpt-image-1",
    ]);
    expect(wrapper.text()).not.toContain("GLM 4.6");
  });

  it("keeps the provider icon on chat model rows", () => {
    const wrapper = mountList();
    const row = wrapper.get("[data-picker-row=model]");

    expect(row.find("[data-slot=model-icon]").exists()).toBe(false);
    expect(row.find("provider-icon-stub").exists()).toBe(true);
  });

  it("uses the vendor segment for aggregator image models", () => {
    const wrapper = mountList("image");
    const sources = wrapper
      .findAll("[data-picker-row=image] [data-slot=model-icon]")
      .map((icon) => icon.attributes("src"));

    expect(sources).toContain(
      resolveModelIcon({ id: "google/gemini-3-pro-image", providerId: "x" })
        ?.src,
    );
    expect(sources).not.toContain(
      resolveModelIcon({ id: "any", providerId: "openrouter" })?.src,
    );
  });

  it("keeps the generic row icon for unknown vendors", () => {
    const wrapper = mountList("video");
    const row = wrapper.get("[data-picker-row=video]");

    expect(row.find("[data-slot=model-icon]").exists()).toBe(false);
    expect(row.find("svg").exists()).toBe(true);
  });

  it("lists Octavo's models first, with one border around them", async () => {
    const astra = model("astra", "Astra", "octavo-account", "Octavo");
    const sonnet = catalog.models[2];
    const wrapper = mountList(
      "session",
      "models",
      {
        ...catalog,
        models: [...catalog.models, astra],
        providers: [
          ...catalog.providers,
          { ...catalog.providers[0], id: "octavo-account", name: "Octavo" },
        ],
      },
      [pineModelKey(sonnet)],
    );
    expect(pickerRowValues(wrapper, "model")).toEqual([
      "Octavo Astra astra",
      "Anthropic Claude Sonnet 4 claude-sonnet-4",
      "Z.AI GLM 4.5 Air glm-4.5-air",
      "Z.AI GLM 4.6 glm-4.6",
      "Anthropic Claude Sonnet 4 claude-sonnet-4",
    ]);
    // Below the 41px of the first action, 4px clear of the heading and model.
    const frames = wrapper.findAll("[data-testid=octavo-models-frame]");
    expect(frames.map((frame) => frame.attributes("style"))).toEqual([
      "height: 86px; top: 45px;",
    ]);
    await wrapper.get("[data-slot=command-input]").setValue("claude");
    expect(wrapper.find("[data-testid=octavo-models-frame]").exists()).toBe(
      false,
    );
  });

  it.each(["image", "video"] as const)(
    "lists Octavo's %s models first",
    (purpose) => {
      const key = purpose === "image" ? "imageModels" : "videoModels";
      const [first] = catalog[key]!;
      const wrapper = mountList(purpose, "models", {
        ...catalog,
        [key]: [
          first,
          { ...first, providerId: "octavo-account", providerName: "Octavo" },
        ],
      });
      const name = `${first.name} ${first.id}`;
      expect(pickerRowValues(wrapper, purpose)).toEqual([
        `Octavo ${name}`,
        `OpenRouter ${name}`,
      ]);
      expect(wrapper.findAll("[data-testid=octavo-models-frame]")).toHaveLength(
        1,
      );
    },
  );

  it("puts Octavo first among the providers and sets it apart", () => {
    const wrapper = mountList("session", "providers", {
      ...catalog,
      providers: [
        ...catalog.providers,
        { ...catalog.providers[2], id: "octavo-account", name: "Octavo" },
      ],
    });
    expect(
      wrapper
        .findAll("[data-picker-row=provider]")
        .map((row) => row.attributes("data-value")),
    ).toEqual([
      "Octavo octavo-account",
      "Z.AI zai",
      "Anthropic anthropic",
      "Google google",
    ]);
    expect(
      wrapper
        .findAll("[data-featured]")
        .map((row) => row.attributes("data-value")),
    ).toEqual(["Octavo octavo-account"]);
  });
});
