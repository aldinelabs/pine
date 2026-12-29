import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { reactive } from "vue";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createAppI18n, type AppLocale } from "@/app/i18n";
import type { ComposerHostCommand } from "@/lib/composerCommands";
import type { PineThinkingLevel } from "@/shared/models";
import { useModelsStore } from "@/stores/models";
import ProjectSessionComposer from "../ProjectSessionComposer.vue";

const HOST_COMMANDS: ComposerHostCommand[] = [
  { name: "compact" },
  { name: "stop", unavailable: "没有正在进行的回答" },
  { name: "rename" },
  { name: "new" },
];

function model(id: string, name: string) {
  return {
    api: "anthropic-messages",
    contextWindow: 200_000,
    id,
    input: ["text" as const],
    maxTokens: 32_000,
    name,
    providerId: "anthropic",
    providerName: "Anthropic",
    reasoning: true,
    supportedThinkingLevels: ["off", "high", "max"] as PineThinkingLevel[],
  };
}

const mounted: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

async function mountComposer(
  props: Record<string, unknown> = {},
  locale: AppLocale = "zh-CN",
) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const catalog = {
    providers: [
      {
        authMethods: [{ type: "api_key" as const, label: "API key" }],
        configured: true,
        id: "anthropic",
        modelCount: 2,
        name: "Anthropic",
      },
    ],
    models: [model("sonnet", "Claude Sonnet"), model("opus", "Claude Opus")],
    selection: {
      modelId: "sonnet",
      providerId: "anthropic",
      thinkingLevel: "high" as const,
    },
  };
  const pickAttachments = vi.fn().mockResolvedValue({ attachments: [] });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      getModelCatalog: () => Promise.resolve(catalog),
      selectModel: vi.fn().mockResolvedValue(undefined),
      pickAttachments,
    },
  });
  const models = useModelsStore();
  models.catalog = catalog;
  const wrapper = mount(ProjectSessionComposer, {
    props: {
      projectId: "project-1",
      isActive: true,
      commands: HOST_COMMANDS,
      ...props,
    },
    attachTo: document.body,
    global: {
      plugins: [pinia, createAppI18n(locale)],
      stubs: {
        Tooltip: { template: "<div><slot /></div>" },
        TooltipContent: true,
        TooltipTrigger: { template: "<span><slot /></span>" },
        SessionSearchOverlay: true,
        ModelPickerDialog: {
          props: ["open"],
          template: '<div v-if="open" data-slot="model-picker-stub" />',
        },
      },
    },
  });
  mounted.push(wrapper);
  const input = wrapper.get("textarea");
  input.element.focus();
  await flushPromises();
  async function type(text: string) {
    await input.setValue(text);
    await flushPromises();
  }
  async function press(key: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true,
      ...init,
    });
    input.element.dispatchEvent(event);
    await flushPromises();
    return event;
  }
  return { wrapper, input, models, pickAttachments, press, type };
}

const items = () =>
  Array.from(
    document.querySelectorAll<HTMLElement>(
      '[data-slot="popover-content"][data-state="open"] [data-slot="command-item"]',
    ),
  );
const values = () => items().map((item) => item.dataset.value);
const highlighted = () =>
  items().find((item) => item.dataset.highlighted !== undefined)?.dataset.value;

describe("ProjectSessionComposer slash commands", () => {
  it("lists what can run now, in groups, with the caret kept in the text box", async () => {
    const { input, press, type } = await mountComposer();
    await type("hello /");
    expect(items()).toEqual([]);

    await type("/");
    expect(values()).toEqual([
      "compact",
      "rename",
      "model",
      "effort",
      "mode",
      "attach",
      "new",
    ]);
    expect(document.body.textContent).toContain("立即压缩上下文");
    expect(highlighted()).toBe("compact");
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("aria-activedescendant")).toBe(items()[0].id);
    expect(
      document
        .getElementById(input.attributes("aria-controls")!)
        ?.getAttribute("role"),
    ).toBe("listbox");

    await press("ArrowDown");
    expect(highlighted()).toBe("rename");
    await press("ArrowUp");
    await press("ArrowUp");
    expect(highlighted()).toBe("new");
    expect(document.activeElement).toBe(input.element);
  });

  it("runs a command with Enter instead of sending it", async () => {
    const { wrapper, input, press, type } = await mountComposer();
    await type("/com");
    expect(values()).toEqual(["compact"]);
    await press("Enter");
    expect(wrapper.emitted("command")).toEqual([["compact", ""]]);
    expect(wrapper.emitted("submit")).toBeUndefined();
    expect(input.element.value).toBe("");
    expect(items()).toEqual([]);
  });

  it("finds commands by their name in the interface and after 、", async () => {
    const { wrapper, press, type } = await mountComposer();
    await type("、压缩");
    expect(values()).toEqual(["compact"]);
    await press("Enter");
    expect(wrapper.emitted("command")).toEqual([["compact", ""]]);
  });

  it("runs a clicked command", async () => {
    const { wrapper, type } = await mountComposer();
    await type("/");
    items()
      .find((item) => item.dataset.value === "new")!
      .click();
    await flushPromises();
    expect(wrapper.emitted("command")).toEqual([["new", ""]]);
  });

  it("explains a command that cannot run and does nothing with it", async () => {
    const { wrapper, input, press, type } = await mountComposer();
    await type("/stop");
    expect(items()[0].textContent).toContain("没有正在进行的回答");
    expect(items()[0].dataset.disabled).toBe("");
    await press("Enter");
    items()[0].click();
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.emitted("command")).toBeUndefined();
    expect(wrapper.emitted("submit")).toBeUndefined();
    expect(input.element.value).toBe("/stop");
  });

  it("passes on the text after a command that takes some", async () => {
    const { wrapper, press, type } = await mountComposer();
    await type("/rename Trip to Kyoto");
    expect(values()).toEqual(["rename"]);
    await press("Enter");
    expect(wrapper.emitted("command")).toEqual([["rename", "Trip to Kyoto"]]);
  });

  it("says what the text after a command is for", async () => {
    const { wrapper, press, type } = await mountComposer();
    await type("/compact ");
    expect(items()[0].textContent).toContain("摘要要重点保留的内容");
    await type("/compact 旅馆价格");
    await press("Enter");
    expect(wrapper.emitted("command")).toEqual([["compact", "旅馆价格"]]);
  });

  it("offers a dialog's own things after its command, which still opens it alone", async () => {
    const prepare = vi.fn();
    const state = reactive({ isLoading: true, names: [] as string[] });
    const { wrapper, input, press, type } = await mountComposer({
      commands: [
        {
          name: "skills",
          prepare,
          options: () => ({
            isLoading: state.isLoading,
            items: state.names.map((name) => ({
              value: `${name}@global`,
              label: name,
            })),
          }),
        },
      ],
    });
    await type("/ski");
    expect(prepare).not.toHaveBeenCalled();
    await type("/skills");
    expect(prepare).toHaveBeenCalledOnce();
    await press("Enter");
    expect(wrapper.emitted("command")?.at(-1)).toEqual(["skills", ""]);

    // Nothing is said to be missing while the list is on its way.
    await type("/skills pack");
    expect(values()).toEqual(["skills"]);
    state.names = ["packing-list", "travel-notes"];
    state.isLoading = false;
    await flushPromises();
    expect(values()).toEqual(["packing-list@global"]);
    await press("Enter");
    expect(wrapper.emitted("command")?.at(-1)).toEqual([
      "skills",
      "packing-list@global",
    ]);

    await type("/skills ");
    expect(values()).toEqual([
      "skills",
      "packing-list@global",
      "travel-notes@global",
    ]);
    expect(highlighted()).toBe("skills");
    await press("Enter");
    expect(wrapper.emitted("command")?.at(-1)).toEqual(["skills", ""]);

    // Send does the same as Enter.
    await type("/skills");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.emitted("command")).toHaveLength(4);

    await type("/skills zzz");
    expect(document.body.textContent).toContain("没有匹配的选项");
    await press("Enter");
    expect(wrapper.emitted("command")).toHaveLength(4);
    expect(wrapper.emitted("submit")).toBeUndefined();
    expect(input.element.value).toBe("/skills zzz");
  });

  it("runs a command by another name, which its row shows", async () => {
    const { wrapper, type, press } = await mountComposer({
      commands: [{ name: "side" }],
    });
    await type("/btw");
    expect(
      document.querySelector('[data-slot="command-item"]')?.textContent,
    ).toContain("/btw /aside");
    await type("/btw 旅馆要提前多久订？");
    await press("Enter");
    expect(wrapper.emitted("command")).toEqual([
      ["side", "旅馆要提前多久订？"],
    ]);
    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("sends paths, unknown commands and commands with extra text as messages", async () => {
    const { wrapper, press, type } = await mountComposer({
      commands: [...HOST_COMMANDS, { name: "export" }],
    });
    for (const text of ["/etc/hosts", "/unknown", "/export this essay"]) {
      await type(text);
      expect(items(), text).toEqual([]);
      await press("Enter");
      expect(wrapper.emitted("submit")?.at(-1)).toEqual([text]);
    }
    expect(wrapper.emitted("command")).toBeUndefined();
  });

  it("closes with Escape, keeping the text as a message", async () => {
    const { wrapper, press, type } = await mountComposer();
    await type("/compact");
    const escape = await press("Escape");
    expect(escape.defaultPrevented).toBe(true);
    expect(items()).toEqual([]);
    await press("Enter");
    expect(wrapper.emitted("submit")).toEqual([["/compact"]]);
    await type("");
    await type("/");
    expect(items().length).toBeGreaterThan(0);
  });

  it("lists commands again once the name typed after Escape changes", async () => {
    const { wrapper, press, type } = await mountComposer();
    await type("/");
    await press("Escape");
    expect(items()).toEqual([]);
    await type("/compact");
    expect(highlighted()).toBe("compact");
    await press("Enter");
    expect(wrapper.emitted("command")).toEqual([["compact", ""]]);
    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("runs a command with space around it, which sending would trim", async () => {
    const { wrapper, press, type } = await mountComposer();
    await type(" /compact\n");
    await press("Enter");
    expect(wrapper.emitted("command")).toEqual([["compact", ""]]);
    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("completes a name with Tab", async () => {
    const { wrapper, input, press, type } = await mountComposer();
    await type("/ren");
    await press("Tab");
    expect(input.element.value).toBe("/rename ");
    expect(wrapper.emitted("command")).toBeUndefined();
  });

  it("leaves Enter to an input method that is composing", async () => {
    const { wrapper, press, type } = await mountComposer();
    await type("/compact");
    await press("Enter", { isComposing: true });
    expect(wrapper.emitted("command")).toBeUndefined();
  });

  it("picks the approval mode and the reasoning effort from a second list", async () => {
    const { wrapper, input, models, press, type } = await mountComposer();
    const setThinkingLevel = vi
      .spyOn(models, "setThinkingLevel")
      .mockResolvedValue(undefined);
    await type("/mode");
    await press("Enter");
    expect(input.element.value).toBe("/mode ");
    expect(values()).toEqual([
      "let-me-review",
      "auto-approve",
      "autonomous",
      "YOLO",
    ]);
    // The list starts at the current one.
    expect(highlighted()).toBe("auto-approve");
    await press("ArrowDown");
    await press("Enter");
    expect(wrapper.emitted("update:approvalMode")).toEqual([["autonomous"]]);
    expect(input.element.value).toBe("");

    await type("/effort max");
    expect(values()).toEqual(["max"]);
    await press("Enter");
    expect(setThinkingLevel).toHaveBeenCalledWith("max", undefined);

    await type("/effort nope");
    expect(document.body.textContent).toContain("没有匹配的选项");
    await press("Enter");
    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("asks before YOLO, as the menu does", async () => {
    const { wrapper, press, type } = await mountComposer();
    await type("/mode yolo");
    await press("Enter");
    expect(wrapper.emitted("update:approvalMode")).toBeUndefined();
    document
      .querySelector<HTMLElement>('[data-slot="yolo-confirm-action"]')!
      .click();
    await flushPromises();
    expect(wrapper.emitted("update:approvalMode")).toEqual([["YOLO"]]);
  });

  it("searches every connected model and can browse them all", async () => {
    const { wrapper, models, press, type } = await mountComposer();
    const select = vi.spyOn(models, "select").mockResolvedValue(undefined);
    await type("/model opus");
    expect(values()).toHaveLength(2);
    expect(items()[0].textContent).toContain("Claude Opus");
    await press("Enter");
    await flushPromises();
    expect(select).toHaveBeenCalledWith(
      expect.objectContaining({ id: "opus" }),
      undefined,
      undefined,
    );
    await type("/model zzz");
    await press("Enter");
    await vi.waitFor(() =>
      expect(wrapper.find('[data-slot="model-picker-stub"]').exists()).toBe(
        true,
      ),
    );
  });

  it("attaches files, and has only its own commands where no parent runs any", async () => {
    const { pickAttachments, press, type } = await mountComposer({
      commands: [],
    });
    await type("/");
    expect(values()).toEqual(["model", "effort", "mode", "attach"]);
    await type("/attach");
    await press("Enter");
    expect(values()).toEqual(["file", "folder", "session", "project"]);
    await press("Enter");
    expect(pickAttachments).toHaveBeenCalledOnce();
  });

  it("keeps attachments when a command runs", async () => {
    const attachment = {
      extension: "md",
      modifiedAt: "2026-12-01T00:00:00.000Z",
      name: "notes.md",
      path: "/tmp/notes.md",
      size: 10,
    };
    const { wrapper, press, type } = await mountComposer({
      attachments: [attachment],
    });
    await type("/compact");
    await press("Enter");
    expect(wrapper.emitted("command")).toHaveLength(1);
    expect(wrapper.emitted("update:attachments")).toBeUndefined();
  });
});
