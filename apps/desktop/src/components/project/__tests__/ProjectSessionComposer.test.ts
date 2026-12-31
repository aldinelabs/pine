import { nextTick } from "vue";
import { ASSISTANT_COMPOSER_TARGET } from "@/shared/assistant";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { describe, expect, it, vi } from "vitest";
import { BrainCircuitIcon, ShieldCheckIcon } from "@lucide/vue";
import { createAppI18n, type AppLocale } from "@/app/i18n";
import {
  PASTED_TEXT_ATTACHMENT_THRESHOLD_BYTES,
  type PineAttachment,
} from "@/shared/attachments";
import { monoIconSource, resolveProviderIcon } from "@/lib/provider-icons";
import type { PineThinkingLevel } from "@/shared/models";
import {
  COMPOSER_GLOW_STORAGE_KEY,
  useAppearanceStore,
} from "@/stores/appearance";
import { MODEL_FAVORITES_STORAGE_KEY, useModelsStore } from "@/stores/models";
import { useSessionStore } from "@/stores/session";
import { showProject } from "@/stores/__tests__/showProject";
import { useProjectStore } from "@/stores/project";
import {
  TEMPORARY_WORKSPACE_PROJECT_ID,
  type PineProject,
} from "@/shared/projects";
import type { AutomationApprovalRequest } from "@/shared/automation";
import type { RewritePromptRequest } from "@/shared/promptRewrite";
import type { PinePendingApproval } from "@/stores/session";
import AutomationApprovalCard from "@/components/automations/AutomationApprovalCard.vue";
import ComposerKeycap from "../ComposerKeycap.vue";
import ProjectApprovalCard from "../ProjectApprovalCard.vue";
import ProjectQuoteList from "../ProjectQuoteList.vue";
import ProjectAttachmentList from "../ProjectAttachmentList.vue";
import ProjectSessionComposer from "../ProjectSessionComposer.vue";
import { MODIFIER_HOLD_DELAY_MS } from "@/composables/useModifierHold";

interface ComposerProps {
  assistant?: boolean;
  projectId?: string;
  assistantTarget?: boolean;
  edgeInset?: boolean;
  context?: PineAttachment[];
  contextPending?: boolean;
  backgroundSend?: boolean;
  approvalMode?: "let-me-review" | "auto-approve" | "autonomous" | "YOLO";
  isRunning?: boolean;
  hasStagedMessages?: boolean;
  isActive?: boolean;
  sessionId?: string;
  pendingApproval?: PinePendingApproval | null;
  pendingAutomationApproval?: AutomationApprovalRequest | null;
}

const WORKING_BORDER = '[data-slot="session-composer-working-border"]';

function mountComposer(
  props: ComposerProps = {},
  thinkingLevel: PineThinkingLevel = "high",
  locale: AppLocale = "zh-CN",
  pine: Record<string, unknown> = {},
) {
  const pinia = createPinia();
  setActivePinia(pinia);
  const catalog = {
    providers: [
      {
        authMethods: [{ type: "api_key" as const, label: "API key" }],
        configured: true,
        id: "anthropic",
        modelCount: 1,
        name: "Anthropic",
      },
    ],
    models: [
      {
        api: "anthropic-messages",
        contextWindow: 200_000,
        id: "claude-sonnet",
        input: ["text" as const],
        maxTokens: 32_000,
        name: "Claude Sonnet",
        providerId: "anthropic",
        providerName: "Anthropic",
        reasoning: true,
        supportedThinkingLevels: [
          "off" as const,
          "high" as const,
          "max" as const,
        ],
      },
    ],
    selection: {
      modelId: "claude-sonnet",
      providerId: "anthropic",
      thinkingLevel,
    },
  };
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      getModelCatalog: () => Promise.resolve(catalog),
      selectModel: vi.fn().mockResolvedValue(undefined),
      pickAttachmentFolders: () => Promise.resolve({ attachments: [] }),
      pickAttachments: () => Promise.resolve({ attachments: [] }),
      attachSession: () => Promise.reject(new Error("Not configured")),
      ...pine,
    },
  });
  useModelsStore().catalog = catalog;
  return mount(ProjectSessionComposer, {
    props: { projectId: "project-1", ...props },
    attachTo: document.body,
    global: {
      plugins: [pinia, createAppI18n(locale)],
      stubs: {
        Tooltip: { template: "<div><slot /></div>" },
        TooltipContent: { template: "<div><slot /></div>" },
        TooltipTrigger: {
          inheritAttrs: false,
          props: ["asChild"],
          template:
            '<span data-test-tooltip-trigger v-bind="$attrs"><slot /></span>',
        },
        SessionSearchOverlay: {
          props: ["open", "purpose"],
          emits: ["select", "update:open"],
          template:
            '<button v-if="open" type="button" data-slot="session-picker-stub" :data-purpose="purpose" @click="$emit(\'select\', { id: \'019cfe51-7166-79b9-a5b9-c652fcca9eab\', projectId: \'project-2\' })">Select session</button>',
        },
      },
    },
  });
}

function testProject(id: string, name: string): PineProject {
  return {
    createdAt: "",
    defaultFolderId: "folder",
    folders: [],
    id,
    name,
    schemaVersion: 1,
    updatedAt: "",
  };
}

async function mountChooser() {
  const wrapper = mountComposer({ isActive: true });
  const projectStore = useProjectStore();
  showProject(testProject(TEMPORARY_WORKSPACE_PROJECT_ID, "Temporary"));
  projectStore.projects = [
    testProject(TEMPORARY_WORKSPACE_PROJECT_ID, "Temporary"),
    testProject("courses", "Courses"),
    testProject("pine", "Pine"),
    testProject("recipes", "Recipes"),
  ];
  const ensureOpen = vi
    .spyOn(projectStore, "ensureOpen")
    .mockResolvedValue({} as never);
  await wrapper.setProps({ projectId: TEMPORARY_WORKSPACE_PROJECT_ID });
  const input = wrapper.get("textarea");
  await input.trigger("focus");
  await flushPromises();
  return { wrapper, input, ensureOpen };
}

function optionNames(): string[] {
  return Array.from(
    document.querySelectorAll('[data-slot="project-name-option"]'),
  ).map((option) => option.textContent?.trim() ?? "");
}

async function pickApprovalMode(
  wrapper: ReturnType<typeof mountComposer>,
  label: string,
): Promise<void> {
  await wrapper.get('[data-slot="approval-mode-trigger"]').trigger("click");
  await flushPromises();
  Array.from(document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'))
    .find((item) => item.textContent?.includes(label))
    ?.click();
  await flushPromises();
}

describe("ProjectSessionComposer", () => {
  it("turns a leading @ into project suggestions and chooses with Enter", async () => {
    const { wrapper, input, ensureOpen } = await mountChooser();
    expect(input.attributes("placeholder")).toBe("描述任务，或输入 @ 选择项目");
    await input.setValue("hello @pine");
    expect(input.attributes("role")).toBeUndefined();
    expect(optionNames()).toEqual([]);
    await input.setValue("");

    await input.setValue("@");
    await flushPromises();
    // The "@" becomes the input's icon instead of text.
    expect((input.element as HTMLTextAreaElement).value).toBe("");
    expect(input.attributes("role")).toBe("combobox");
    expect(input.attributes("placeholder")).toBe("输入项目名称……");
    expect(wrapper.find('[data-slot="project-chooser-chip"]').exists()).toBe(
      true,
    );
    expect(optionNames()).toEqual(["无项目", "Courses", "Pine", "Recipes"]);
    await input.setValue("pe");
    // Names starting with the query come before names containing it.
    expect(optionNames()).toEqual(["Recipes"]);
    await input.setValue("p");
    expect(optionNames()).toEqual(["Pine", "Recipes"]);
    expect(
      wrapper.get('button[aria-label="发送消息"]').attributes("disabled"),
    ).toBeDefined();
    await input.trigger("keydown", { key: "ArrowDown" });
    await input.trigger("keydown", { key: "Enter" });
    await flushPromises();

    expect(ensureOpen).toHaveBeenCalledWith("recipes");
    expect(wrapper.emitted("selectProject")).toEqual([["recipes"]]);
    expect(wrapper.emitted("submit")).toBeUndefined();
    expect(wrapper.emitted("update:modelValue")?.at(-1)).toEqual([""]);
    expect(input.attributes("role")).toBeUndefined();
    wrapper.unmount();
  });

  it("leaves project suggestions with Escape or Backspace and never sends a name", async () => {
    const { wrapper, input } = await mountChooser();
    await input.setValue("@");
    await flushPromises();
    await input.setValue("zzz");
    expect(document.body.textContent).toContain("没有匹配的项目");
    await input.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(wrapper.emitted("selectProject")).toBeUndefined();
    expect(wrapper.emitted("submit")).toBeUndefined();

    // Escape keeps the text as the message.
    await input.trigger("keydown", { key: "Escape" });
    expect(input.attributes("role")).toBeUndefined();
    expect((input.element as HTMLTextAreaElement).value).toBe("zzz");

    await input.setValue("");
    await input.setValue("@");
    await flushPromises();
    expect(input.attributes("role")).toBe("combobox");
    await input.trigger("keydown", { key: "Backspace" });
    expect(input.attributes("role")).toBeUndefined();
    wrapper.unmount();
  });

  it("shows context on its own and drops it with Backspace or \\ in an empty message", async () => {
    const wrapper = mountComposer({
      isActive: true,
      context: [
        {
          extension: "txt",
          kind: "file",
          modifiedAt: "2026-10-30T00:00:00.000Z",
          name: "Hello.txt",
          path: "/tmp/hello.txt",
          size: 5,
          selection: { startLine: 1, endLine: 1, text: "Hello" },
          source: { app: "Notes", windowTitle: "Ideas" },
        },
      ],
    });
    const strip = wrapper.find('[data-slot="composer-context"]');
    expect(strip.text()).toContain("Notes");
    expect(strip.text()).toContain("Ideas");
    expect(strip.text()).toContain("Hello");
    // It is not shown as an ordinary attachment.
    expect(wrapper.text()).not.toContain("Hello.txt");
    const input = wrapper.find("textarea");
    await input.trigger("keydown", { key: "Backspace" });
    await input.trigger("keydown", { key: "\\" });
    expect(wrapper.emitted("dismissContext")).toHaveLength(2);

    await input.setValue("a");
    await input.trigger("keydown", { key: "Backspace" });
    await input.trigger("keydown", { key: "\\" });
    expect(wrapper.emitted("dismissContext")).toHaveLength(2);
    wrapper.unmount();

    const plain = mountComposer({ isActive: true });
    await plain.find("textarea").trigger("keydown", { key: "Backspace" });
    expect(plain.emitted("dismissContext")).toBeUndefined();
    plain.unmount();
  });

  it("holds the place of context still being captured, and drops it the same way", async () => {
    const wrapper = mountComposer({ isActive: true, contextPending: true });
    const strip = wrapper.find('[data-slot="composer-context"]');
    expect(strip.exists()).toBe(true);
    expect(strip.attributes("aria-busy")).toBe("true");
    expect(strip.find('[data-slot="composer-context-skeleton"]').exists()).toBe(
      true,
    );
    const input = wrapper.find("textarea");
    await input.setValue("a");
    await input.trigger("keydown", { key: "Backspace" });
    expect(wrapper.emitted("dismissContext")).toBeUndefined();
    await input.setValue("");
    await input.trigger("keydown", { key: "Backspace" });
    expect(wrapper.emitted("dismissContext")).toHaveLength(1);

    // What arrives replaces the placeholder in the same strip.
    await wrapper.setProps({
      context: [
        {
          extension: "png",
          kind: "file",
          modifiedAt: "2026-10-30T00:00:00.000Z",
          name: "Notes.png",
          path: "/tmp/notes.png",
          size: 10,
          source: { app: "Notes" },
        },
      ],
    });
    const filled = wrapper.find('[data-slot="composer-context"]');
    expect(filled.attributes("aria-busy")).toBeUndefined();
    expect(
      filled.find('[data-slot="composer-context-skeleton"]').exists(),
    ).toBe(false);
    expect(filled.text()).toContain("Notes");
    wrapper.unmount();
  });

  it("removes context with its own button, keeping the caret in the message", async () => {
    const wrapper = mountComposer(
      { isActive: true, contextPending: true },
      "high",
      "en-US",
    );
    const button = wrapper.find('[data-slot="composer-context-remove"]');
    expect(button.attributes("aria-label")).toBe("Remove context");
    // It reads as a button on the muted strip in light and dark.
    expect(button.attributes("data-variant")).toBe("outline");
    await button.trigger("click");
    expect(wrapper.emitted("dismissContext")).toHaveLength(1);
    wrapper.unmount();
  });

  it("sends in the background with Control+Enter from the floating composer", async () => {
    const wrapper = mountComposer({ isActive: true, backgroundSend: true });
    const input = wrapper.find("textarea");
    await input.setValue("Hello");
    await input.trigger("keydown", { key: "Enter", ctrlKey: true });
    expect(wrapper.emitted("submit")).toEqual([
      ["Hello", { background: true }],
    ]);
    // ⌘+Enter stays Optimize prompt and sends nothing.
    await input.setValue("Hello");
    await input.trigger("keydown", { key: "Enter", metaKey: true });
    expect(wrapper.emitted("submit")).toHaveLength(1);
    wrapper.unmount();

    // Elsewhere Control+Enter does not send.
    const plain = mountComposer({ isActive: true });
    const plainInput = plain.find("textarea");
    await plainInput.setValue("Hello");
    await plainInput.trigger("keydown", { key: "Enter", ctrlKey: true });
    expect(plain.emitted("submit")).toBeUndefined();
    plain.unmount();
  });

  it("holds the controls below the input in while inset", async () => {
    const wrapper = mountComposer({ isActive: true, edgeInset: true });
    const footer = () => wrapper.find('[data-slot="session-composer-footer"]');
    expect(footer().classes()).toContain("session-composer-footer--edge-inset");
    await wrapper.setProps({ edgeInset: false });
    expect(footer().classes()).not.toContain(
      "session-composer-footer--edge-inset",
    );
    wrapper.unmount();
  });

  it("focuses the prompt with Cmd+L or Ctrl+L", () => {
    const wrapper = mountComposer({ isActive: true });
    const textarea = wrapper.find("textarea").element;
    const button = wrapper.find("button").element;
    button.focus();
    const tab = new KeyboardEvent("keydown", { key: "Tab", cancelable: true });
    window.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);

    const cmdL = new KeyboardEvent("keydown", {
      key: "l",
      metaKey: true,
      cancelable: true,
    });
    window.dispatchEvent(cmdL);
    expect(cmdL.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(textarea);

    button.focus();
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "l", ctrlKey: true }),
    );
    expect(document.activeElement).toBe(textarea);
    wrapper.unmount();
  });

  it("shows the selected model's single-colour provider icon in the model trigger", () => {
    const wrapper = mountComposer();
    const icon = wrapper.get(
      '[data-slot="model-selector-trigger"] [data-slot="provider-icon"]',
    );
    const expected = resolveProviderIcon("anthropic");

    expect(icon.element.tagName).toBe("SPAN");
    expect(icon.attributes("data-variant")).toBe("mono");
    expect(icon.attributes("data-icon")).toBe("inline-start");
    expect(icon.attributes("style")).toContain(
      expected ? monoIconSource(expected) : "missing",
    );
  });

  it("lets a narrow footer compact the model control instead of overlapping", () => {
    const wrapper = mountComposer();
    const footer = wrapper.get('[data-slot="session-composer-footer"]');
    // The footer is the container its compact states query.
    expect(footer.classes()).toContain("@container/composer-footer");
    expect(footer.get("div").classes()).toContain("shrink-0");

    const model = footer.get('[data-slot="model-selector-trigger"]');
    // Buttons default to shrink-0; the Model control must give way.
    expect(model.classes()).toEqual(
      expect.arrayContaining(["min-w-0", "shrink"]),
    );
    expect(model.attributes("aria-label")).toBe("Claude Sonnet · 高");
    expect(model.get('[data-slot="model-selector-name"]').classes()).toEqual(
      expect.arrayContaining([
        "session-composer-model-name",
        "min-w-0",
        "truncate",
      ]),
    );
    expect(
      model.get('[data-slot="model-selector-thinking-level"]').classes(),
    ).toContain("session-composer-thinking-level");
    wrapper.unmount();
  });

  it("opens the approval mode menu with Cmd+R and the model menu with Cmd+I", async () => {
    const wrapper = mountComposer({ isActive: true });
    const approval = wrapper.get('[data-slot="approval-mode-trigger"]');
    const model = wrapper.get('[data-slot="model-selector-trigger"]');
    expect(approval.attributes("aria-expanded")).toBe("false");

    const cmdBracket = new KeyboardEvent("keydown", {
      key: "r",
      metaKey: true,
      cancelable: true,
    });
    window.dispatchEvent(cmdBracket);
    await flushPromises();
    expect(cmdBracket.defaultPrevented).toBe(true);
    expect(approval.attributes("aria-expanded")).toBe("true");

    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "i", ctrlKey: true }),
    );
    await flushPromises();
    expect(model.attributes("aria-expanded")).toBe("true");
    wrapper.unmount();
  });

  it("opens a draft's project menu with Cmd+. and leaves it alone in a session", async () => {
    const wrapper = mountComposer({ isActive: true });
    const press = async () => {
      const event = new KeyboardEvent("keydown", {
        key: ".",
        metaKey: true,
        cancelable: true,
      });
      window.dispatchEvent(event);
      await flushPromises();
      return event.defaultPrevented;
    };

    await wrapper.setProps({ sessionId: "session-1" });
    expect(await press()).toBe(false);
    await wrapper.setProps({ sessionId: undefined });
    const trigger = wrapper.get('[data-slot="project-target-trigger"]');
    expect(trigger.attributes("aria-expanded")).toBe("false");

    expect(await press()).toBe(true);
    expect(trigger.attributes("aria-expanded")).toBe("true");
    wrapper.unmount();
  });

  it("lists the model in use above favorites that lack it", async () => {
    const wrapper = mountComposer({ isActive: true });
    await flushPromises();
    const store = useModelsStore();
    const [sonnet] = store.models;
    const favorite = { ...sonnet, id: "claude-opus", name: "Claude Opus" };
    store.catalog = { ...store.catalog, models: [sonnet, favorite] };
    window.pine.getModelCatalog = () => Promise.resolve(store.catalog);
    store.toggleFavorite(favorite);
    const options = async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "i", metaKey: true }),
      );
      await flushPromises();
      return [
        ...document.querySelectorAll(
          '[data-slot="dropdown-menu-label"], [data-slot="model-option"]',
        ),
      ].map((node) => node.textContent.trim());
    };
    const listed = await options();
    expect(listed[0]).toBe("当前模型");
    expect(listed[1]).toContain("Claude Sonnet");
    expect(listed[2]).toBe("收藏的模型");
    expect(listed[3]).toContain("Claude Opus");
    store.toggleFavorite(sonnet);
    await flushPromises();
    expect(document.body.textContent).not.toContain("当前模型");
    wrapper.unmount();
    window.localStorage.removeItem(MODEL_FAVORITES_STORAGE_KEY);
  });

  it("lists Octavo's models after the favorites, each only once", async () => {
    const wrapper = mountComposer({ isActive: true });
    await flushPromises();
    const store = useModelsStore();
    const [sonnet] = store.models;
    const octavo = (id: string) => ({
      ...sonnet,
      id,
      name: id,
      providerId: "octavo-account",
      providerName: "Octavo",
    });
    store.catalog = {
      ...store.catalog,
      models: [sonnet, octavo("Fish"), octavo("Bird")],
      providers: [
        ...store.catalog.providers,
        {
          ...store.catalog.providers[0],
          id: "octavo-account",
          name: "Octavo",
        },
      ],
    };
    window.pine.getModelCatalog = () => Promise.resolve(store.catalog);
    store.toggleFavorite(sonnet);
    store.toggleFavorite(octavo("Bird"));
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "i", metaKey: true }),
    );
    await flushPromises();
    const texts = () =>
      [
        ...document.querySelectorAll(
          '[data-slot="dropdown-menu-label"], [data-slot="model-option"]',
        ),
      ].map((node) => node.textContent.trim().split(/\s/u)[0]);
    expect(texts().slice(0, 5)).toEqual([
      "收藏的模型",
      expect.stringContaining("Bird"),
      expect.stringContaining("Claude"),
      "Octavo",
      expect.stringContaining("Fish"),
    ]);
    store.setOctavoInMenu(false);
    await flushPromises();
    expect(texts()).not.toContain("Octavo");
    wrapper.unmount();
    window.localStorage.clear();
  });

  it("gives the Assistant the normal model and mode menus, without YOLO", async () => {
    const wrapper = mountComposer(
      {
        assistant: true,
        projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
        isActive: true,
      },
      "high",
      "zh-CN",
    );
    await flushPromises();

    expect(wrapper.find('[data-slot="model-selector-trigger"]').exists()).toBe(
      true,
    );
    expect(wrapper.get("textarea").attributes("placeholder")).toBe(
      "像跟同事说话一样交代任务……",
    );
    await wrapper.get('[data-slot="approval-mode-trigger"]').trigger("click");
    await flushPromises();
    const items = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
    );
    expect(items.map((item) => item.textContent)).not.toContainEqual(
      expect.stringContaining("YOLO"),
    );
    items.find((item) => item.textContent?.includes("让我过目"))?.click();
    await flushPromises();

    expect(wrapper.emitted("update:approvalMode")).toContainEqual([
      "let-me-review",
    ]);
    wrapper.unmount();
  });

  it("leaves Cmd+R to text fields outside the composer", async () => {
    const wrapper = mountComposer({ isActive: true });
    const field = document.createElement("input");
    document.body.append(field);
    const cmdR = new KeyboardEvent("keydown", {
      key: "r",
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });
    field.dispatchEvent(cmdR);
    await flushPromises();
    expect(cmdR.defaultPrevented).toBe(false);
    expect(
      wrapper
        .get('[data-slot="approval-mode-trigger"]')
        .attributes("aria-expanded"),
    ).toBe("false");
    field.remove();
    wrapper.unmount();
  });

  it("shows the menu shortcuts while Cmd is held", async () => {
    vi.useFakeTimers();
    const wrapper = mountComposer({ isActive: true });
    expect(wrapper.find('[data-slot="approval-menu-shortcut"]').exists()).toBe(
      false,
    );
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Meta" }));
    vi.advanceTimersByTime(MODIFIER_HOLD_DELAY_MS);
    await nextTick();
    expect(wrapper.get('[data-slot="approval-menu-shortcut"]').text()).toBe(
      "⌘R",
    );
    expect(wrapper.get('[data-slot="model-menu-shortcut"]').text()).toBe("⌘I");
    expect(wrapper.get('[data-slot="project-menu-shortcut"]').text()).toBe(
      "⌘.",
    );
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Meta" }));
    await nextTick();
    expect(wrapper.find('[data-slot="model-menu-shortcut"]').exists()).toBe(
      false,
    );
    wrapper.unmount();
    vi.useRealTimers();
  });

  it("ignores Cmd+L and Cmd+R in a hidden tab", async () => {
    const wrapper = mountComposer({ isActive: false });
    const button = wrapper.find("button").element;
    button.focus();
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "l", metaKey: true }),
    );
    expect(document.activeElement).toBe(button);
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "r", metaKey: true }),
    );
    await flushPromises();
    expect(
      wrapper
        .get('[data-slot="approval-mode-trigger"]')
        .attributes("aria-expanded"),
    ).toBe("false");
    wrapper.unmount();
  });

  it("does not suggest projects in an existing session", async () => {
    const { wrapper, input } = await mountChooser();
    await wrapper.setProps({ sessionId: "session-1" });
    await input.setValue("@p");
    expect(input.attributes("role")).toBeUndefined();
    expect(optionNames()).toEqual([]);
    wrapper.unmount();
  });

  it("shows Autonomous Work with its own icon", () => {
    const wrapper = mountComposer({ approvalMode: "autonomous" });
    const trigger = wrapper.get('[data-slot="approval-mode-trigger"]');
    expect(trigger.text()).toContain("自主工作");
    expect(trigger.findComponent(BrainCircuitIcon).exists()).toBe(true);
    expect(trigger.findComponent(ShieldCheckIcon).exists()).toBe(false);
    wrapper.unmount();
  });

  it("asks before the first switch to yolo only, until Pine starts again", async () => {
    const wrapper = mountComposer();
    const trigger = wrapper.get('[data-slot="approval-mode-trigger"]');

    await trigger.trigger("click");
    await flushPromises();
    const yoloOption = Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
    ).find((item) => item.textContent?.includes("干就完了"));
    yoloOption?.click();
    await flushPromises();

    expect(trigger.text()).toContain("自动审批");
    expect(wrapper.emitted("update:approvalMode")).toBeUndefined();
    const dialog = document.querySelector<HTMLElement>('[role="alertdialog"]');
    expect(dialog?.textContent).toContain("启用“干就完了”？");
    expect(dialog?.textContent).toContain(
      "即使现代大模型能力已显著提升，其输出仍可能不可预测。启用此选项意味着你需自行承担数据不可逆损失及其他潜在风险。",
    );

    document
      .querySelector<HTMLElement>('[data-slot="yolo-confirm-action"]')
      ?.click();
    await flushPromises();
    expect(wrapper.emitted("update:approvalMode")).toContainEqual(["YOLO"]);
    expect(trigger.text()).toContain("干就完了");

    await pickApprovalMode(wrapper, "自动审批");
    await pickApprovalMode(wrapper, "干就完了");
    await flushPromises();
    expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    expect(wrapper.emitted("update:approvalMode")).toEqual([
      ["YOLO"],
      ["auto-approve"],
      ["YOLO"],
    ]);

    wrapper.unmount();
  });

  it("switches to yolo and never asks again on request", async () => {
    const wrapper = mountComposer();
    await pickApprovalMode(wrapper, "干就完了");
    await flushPromises();
    expect(wrapper.emitted("update:approvalMode")).toBeUndefined();
    document
      .querySelector<HTMLElement>('[data-slot="yolo-dont-show-again"]')
      ?.click();
    await flushPromises();
    expect(wrapper.emitted("update:approvalMode")).toBeUndefined();
    document
      .querySelector<HTMLElement>('[data-slot="yolo-confirm-action"]')
      ?.click();
    await flushPromises();
    expect(wrapper.emitted("update:approvalMode")).toEqual([["YOLO"]]);
    expect(localStorage.getItem("pine.yolo-confirmation-off")).toBe("true");
    localStorage.removeItem("pine.yolo-confirmation-off");
    wrapper.unmount();
  });

  it("asks before a menu pick loses a long conversation's cache", async () => {
    const note = vi.fn();
    const lossOf = vi.fn(() => ({ model: "Claude Opus", kind: "cost" }));
    const wrapper = mountComposer({
      sessionId: "s1",
      cacheLoss: { note, lossOf },
    } as unknown as ComposerProps);
    await flushPromises();
    const store = useModelsStore();
    const [sonnet] = store.models;
    const opus = { ...sonnet, id: "claude-opus", name: "Claude Opus" };
    store.catalog = { ...store.catalog, models: [sonnet, opus] };
    store.setSessionSelection("s1", {
      modelId: sonnet.id,
      providerId: sonnet.providerId,
      thinkingLevel: "high",
    });
    for (const model of store.models)
      if (!store.isFavorite(model)) store.toggleFavorite(model);
    const OFF = "pine.cache-loss-confirmation-off";
    const pick = async (answer: string, dontShowAgain = false) => {
      await wrapper
        .get('[data-slot="model-selector-trigger"]')
        .trigger("click");
      await flushPromises();
      Array.from(
        document.querySelectorAll<HTMLElement>('[role="menuitemradio"]'),
      )
        .find((item) => item.textContent?.includes("Claude Opus"))
        ?.click();
      await flushPromises();
      const dialog = document.querySelector('[data-slot="cache-loss-dialog"]');
      expect(dialog?.textContent).toContain("切换到 Claude Opus？");
      expect(window.pine.selectModel).not.toHaveBeenCalled();
      const checkbox = dialog?.querySelector<HTMLElement>(
        '[data-slot="cache-loss-dont-show-again"]',
      );
      expect(checkbox?.getAttribute("aria-checked")).toBe("false");
      if (dontShowAgain) checkbox?.click();
      await flushPromises();
      Array.from(dialog?.querySelectorAll("button") ?? [])
        .find((button) => button.textContent?.trim() === answer)
        ?.click();
      await flushPromises();
    };
    await pick("取消", true);
    expect(window.pine.selectModel).not.toHaveBeenCalled();
    expect(note).not.toHaveBeenCalled();
    expect(localStorage.getItem(OFF)).toBeNull();
    await pick("切换", true);
    expect(localStorage.getItem(OFF)).toBe("true");
    localStorage.removeItem(OFF);
    expect(window.pine.selectModel).toHaveBeenCalledWith(
      expect.objectContaining({ modelId: "claude-opus", sessionId: "s1" }),
    );
    expect(note).toHaveBeenCalledWith(
      expect.objectContaining({ id: "claude-opus" }),
    );
    wrapper.unmount();
  });

  it("sets the reasoning effort in the model menu", async () => {
    const wrapper = mountComposer({}, "high");

    await wrapper.get('[data-slot="model-selector-trigger"]').trigger("click");
    await flushPromises();

    const slider = document.querySelector<HTMLElement>(
      '[data-slot="reasoning-effort-control"] [role="slider"]',
    );
    expect(slider?.getAttribute("aria-valuetext")).toBe("高");
    slider?.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "ArrowRight" }),
    );
    await flushPromises();

    expect(useModelsStore().selection?.thinkingLevel).toBe("max");
    expect(
      wrapper.get('[data-slot="model-selector-thinking-level"]').text(),
    ).toContain("最大");
    wrapper.unmount();
  });

  it("disables sending while the message is blank", async () => {
    const wrapper = mountComposer();
    const sendButton = wrapper.get('button[aria-label="发送消息"]');

    expect(sendButton.attributes("disabled")).toBeDefined();

    await wrapper.get("textarea").setValue("  检查当前项目  ");

    expect(sendButton.attributes("disabled")).toBeUndefined();
  });

  it("selects, removes, and submits file metadata above the prompt", async () => {
    const wrapper = mountComposer();
    const selectedAttachments = [
      {
        extension: "md",
        modifiedAt: "2026-09-02T12:00:00.000Z",
        name: "notes.md",
        path: "/Users/example/notes.md",
        size: 1_024,
      },
      {
        extension: "png",
        modifiedAt: "2026-09-02T12:01:00.000Z",
        name: "diagram.png",
        path: "/Users/example/diagram.png",
        size: 2_048,
      },
    ];
    window.pine.pickAttachments = () =>
      Promise.resolve({ attachments: selectedAttachments });

    await wrapper.get('button[aria-label="添加附件"]').trigger("click");
    await flushPromises();
    Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
      .find((item) => item.textContent?.includes("添加文件"))
      ?.click();
    await flushPromises();

    expect(wrapper.findAll('[data-slot="attachment"]')).toHaveLength(2);
    expect(wrapper.text()).toContain("notes.md");
    expect(wrapper.text()).not.toContain("/Users/example/notes.md");
    expect(
      wrapper.get('[data-slot="attachment"]').attributes("title"),
    ).toBeUndefined();
    expect(wrapper.find('[data-slot="attachment-trigger"]').exists()).toBe(
      false,
    );

    await wrapper
      .get('button[aria-label="移除附件 notes.md"]')
      .trigger("click");
    expect(wrapper.findAll('[data-slot="attachment"]')).toHaveLength(1);

    await wrapper.get("textarea").setValue("Inspect the diagram.");
    await wrapper.get("form").trigger("submit");

    const submitted = wrapper.emitted("submit")?.[0]?.[0];
    expect(submitted).toBeTypeOf("string");
    expect(submitted).toContain('<pine_attachments version="1">');
    expect(submitted).toContain('"path":"/Users/example/diagram.png"');
    expect(submitted).toMatch(/<\/pine_attachments>\n\nInspect the diagram\.$/);
    expect(wrapper.findAll('[data-slot="attachment"]')).toHaveLength(0);
  });

  it("allows sending attachments without prompt text", async () => {
    const wrapper = mountComposer();
    window.pine.pickAttachments = () =>
      Promise.resolve({
        attachments: [
          {
            extension: "txt",
            modifiedAt: "2026-09-02T12:00:00.000Z",
            name: "context.txt",
            path: "/tmp/context.txt",
            size: 12,
          },
        ],
      });

    await wrapper.get('button[aria-label="添加附件"]').trigger("click");
    await flushPromises();
    Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
      .find((item) => item.textContent?.includes("添加文件"))
      ?.click();
    await flushPromises();
    const send = wrapper.get('button[aria-label="发送消息"]');
    expect(send.attributes("disabled")).toBeUndefined();

    await wrapper.get("form").trigger("submit");
    expect(wrapper.emitted("submit")?.[0]?.[0]).toMatch(
      /<\/pine_attachments>$/,
    );
  });

  it("offers the usual attachments in the Assistant and with it as the target", async () => {
    for (const props of [
      { assistant: true, projectId: TEMPORARY_WORKSPACE_PROJECT_ID },
      { projectId: ASSISTANT_COMPOSER_TARGET, assistantTarget: true },
    ]) {
      const wrapper = mountComposer(props);
      await flushPromises();
      expect(wrapper.find('button[aria-label="添加附件"]').exists()).toBe(true);
      wrapper.unmount();
    }
  });

  it("attaches another project with the access of its folders", async () => {
    const wrapper = mountComposer();
    const other: PineProject = {
      ...testProject("project-2", "Library"),
      updatedAt: "2026-12-29T00:00:00.000Z",
      folders: [
        {
          id: "f",
          name: "fonts",
          access: "read-only",
          path: "/work/fonts",
          isAvailable: true,
        },
      ],
    };
    useProjectStore().projects = [
      testProject("project-1", "Current"),
      testProject(TEMPORARY_WORKSPACE_PROJECT_ID, "No Project"),
      other,
    ];

    await wrapper.get('button[aria-label="添加附件"]').trigger("click");
    await flushPromises();
    Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
      .find((item) => item.textContent?.includes("项目"))
      ?.click();
    const options = await vi.waitFor(() => {
      const found = document.querySelectorAll<HTMLElement>(
        '[data-slot="project-attach-option"]',
      );
      expect(found).toHaveLength(1);
      return found;
    });
    expect(options[0].textContent).toContain("Library");
    options[0].click();
    await flushPromises();

    expect(wrapper.emitted("update:attachments")?.at(-1)).toEqual([
      [
        expect.objectContaining({
          kind: "project",
          name: "Library",
          path: "pine-project://project-2",
          project: {
            projectId: "project-2",
            folders: [{ access: "read-only", path: "/work/fonts" }],
          },
        }),
      ],
    ]);
    wrapper.unmount();
  });

  it("selects a conversation from the reused session palette and attaches its JSONL file", async () => {
    const wrapper = mountComposer();
    const attachment: PineAttachment = {
      extension: "jsonl",
      kind: "file",
      modifiedAt: "2026-09-02T12:00:00.000Z",
      name: "Architecture review.jsonl",
      path: "/pine/projects/p1/sessions/session.jsonl",
      size: 2_048,
    };
    const attachSession = vi.fn().mockResolvedValue({ attachment });
    window.pine.attachSession = attachSession;

    await wrapper.get('button[aria-label="添加附件"]').trigger("click");
    await flushPromises();
    Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
      .find((item) => item.textContent?.includes("会话"))
      ?.click();
    await vi.waitFor(() => {
      expect(wrapper.get('[data-slot="session-picker-stub"]')).toBeDefined();
    });

    const picker = wrapper.get('[data-slot="session-picker-stub"]');
    expect(picker.attributes("data-purpose")).toBe("attach");
    await picker.trigger("click");
    await flushPromises();

    expect(attachSession).toHaveBeenCalledWith({
      projectId: "project-2",
      sessionId: "019cfe51-7166-79b9-a5b9-c652fcca9eab",
    });
    expect(wrapper.text()).toContain("Architecture review.jsonl");
    expect(wrapper.emitted("update:attachments")).toContainEqual([
      [attachment],
    ]);
  });

  it("selects a folder as one read-only path attachment", async () => {
    const wrapper = mountComposer();
    window.pine.pickAttachmentFolders = () =>
      Promise.resolve({
        attachments: [
          {
            extension: "",
            kind: "directory",
            modifiedAt: "2026-09-02T12:00:00.000Z",
            name: "references",
            path: "/Users/example/references",
            size: 96,
          },
        ],
      });

    await wrapper.get('button[aria-label="添加附件"]').trigger("click");
    await flushPromises();
    Array.from(document.querySelectorAll<HTMLElement>('[role="menuitem"]'))
      .find((item) => item.textContent?.includes("添加文件夹"))
      ?.click();
    await flushPromises();

    expect(wrapper.text()).toContain("references");
    expect(wrapper.text()).toContain("文件夹");
    expect(wrapper.get('[data-slot="attachment"] svg')).toBeDefined();

    await wrapper.get("form").trigger("submit");
    expect(wrapper.emitted("submit")?.[0]?.[0]).toContain('"kind":"directory"');
    expect(wrapper.emitted("submit")?.[0]?.[0]).toContain(
      '"path":"/Users/example/references"',
    );
  });

  it("submits a normalized message with Enter", async () => {
    const wrapper = mountComposer();
    const textarea = wrapper.get("textarea");
    await textarea.setValue("  检查当前项目  ");

    await textarea.trigger("keydown", { key: "Enter" });

    expect(wrapper.emitted("submit")).toEqual([["检查当前项目"]]);
  });

  it("sends without moving the transcript with Option+Enter", async () => {
    const wrapper = mountComposer();
    const textarea = wrapper.get("textarea");
    await textarea.setValue("稍后再看");

    await textarea.trigger("keydown", { key: "Enter", altKey: true });

    expect(wrapper.emitted("submit")).toEqual([
      ["稍后再看", { holdView: true }],
    ]);
  });

  it("optimizes instead of sending with Ctrl+Enter, and ignores Cmd+Option+Enter", async () => {
    const rewritePrompt = vi.fn(() => new Promise(() => undefined));
    const wrapper = mountComposer({}, "high", "zh-CN", { rewritePrompt });
    const textarea = wrapper.get("textarea");
    await textarea.setValue("写个周报");

    await textarea.trigger("keydown", {
      key: "Enter",
      metaKey: true,
      altKey: true,
    });
    expect(rewritePrompt).not.toHaveBeenCalled();

    await textarea.trigger("keydown", { key: "Enter", ctrlKey: true });
    expect(rewritePrompt).toHaveBeenCalledTimes(1);
    expect(wrapper.emitted("submit")).toBeUndefined();
    wrapper.unmount();
  });

  it("sends like Enter from the Send button", async () => {
    const wrapper = mountComposer();
    await wrapper.get("textarea").setValue("检查当前项目");

    await wrapper.get('button[aria-label="发送消息"]').trigger("click");

    expect(wrapper.emitted("submit")).toEqual([["检查当前项目"]]);
  });

  it("keeps Shift+Enter and IME Enter available for text input", async () => {
    const wrapper = mountComposer();
    const textarea = wrapper.get("textarea");
    await textarea.setValue("正在输入");

    await textarea.trigger("keydown", { key: "Enter", shiftKey: true });
    await textarea.trigger("keydown", { key: "Enter", isComposing: true });

    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("turns the send action into a stop action while running", async () => {
    const wrapper = mountComposer({ isRunning: true });
    const stopButton = wrapper.get('button[aria-label="停止回答"]');

    await stopButton.trigger("click");

    expect(wrapper.emitted("abort")).toEqual([[]]);
    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("submits with Enter while running and keeps steering copy", async () => {
    const wrapper = mountComposer({ isRunning: true });
    const textarea = wrapper.get("textarea");

    expect(textarea.attributes("placeholder")).toBe("追加要求、改变方向……");
    await textarea.setValue("先修复类型错误");

    await textarea.trigger("keydown", { key: "Enter" });

    expect(wrapper.emitted("submit")).toEqual([["先修复类型错误"]]);
    expect(wrapper.emitted("abort")).toBeUndefined();
  });

  it("sends the staged messages with Enter in the empty text box", async () => {
    const wrapper = mountComposer({ isRunning: true, hasStagedMessages: true });
    const textarea = wrapper.get("textarea");

    await textarea.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("sendStaged")).toEqual([[]]);

    // Still held down from sending a message, or a chord of its own.
    await textarea.trigger("keydown", { key: "Enter", repeat: true });
    await textarea.trigger("keydown", { key: "Enter", shiftKey: true });
    await textarea.trigger("keydown", { key: "Enter", altKey: true });
    await textarea.trigger("keydown", { key: "Enter", isComposing: true });
    expect(wrapper.emitted("sendStaged")).toHaveLength(1);

    // With something in the composer, Enter stages that as before.
    await textarea.setValue("先修复类型错误");
    await textarea.trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("submit")).toEqual([["先修复类型错误"]]);
    expect(wrapper.emitted("sendStaged")).toHaveLength(1);
    expect(wrapper.emitted("abort")).toBeUndefined();
  });

  it("does nothing on Enter in the empty text box with nothing staged", async () => {
    const wrapper = mountComposer({ isRunning: true });
    await wrapper.get("textarea").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("sendStaged")).toBeUndefined();
    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("saves pathless pasted images into Pine-managed attachment storage", async () => {
    const wrapper = mountComposer();
    const savedAttachment: PineAttachment = {
      extension: "png",
      kind: "file",
      modifiedAt: "2026-09-02T12:02:00.000Z",
      name: "image.png",
      path: "/pine/projects/p1/attachments/uuid.png",
      size: 4,
    };
    const savePastedAttachment = vi.fn(() =>
      Promise.resolve({ attachment: savedAttachment }),
    );
    window.pine.savePastedAttachment = savePastedAttachment;
    window.pine.getPathForFile = () => {
      throw new Error("Clipboard file has no filesystem path.");
    };
    const pastedImage = {
      name: "image.png",
      type: "image/png",
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)),
    } as unknown as File;

    await wrapper
      .get("textarea")
      .trigger("paste", { clipboardData: { files: [pastedImage] } });
    await flushPromises();

    expect(savePastedAttachment).toHaveBeenCalledWith({
      bytes: expect.any(Uint8Array),
      mimeType: "image/png",
      name: "image.png",
      projectId: "project-1",
    });
    expect(wrapper.emitted("update:attachments")).toContainEqual([
      [savedAttachment],
    ]);
  });

  it("keeps a pasted image for the Assistant in No Project", async () => {
    const wrapper = mountComposer({
      projectId: ASSISTANT_COMPOSER_TARGET,
      assistantTarget: true,
    });
    const attachment: PineAttachment = {
      extension: "png",
      kind: "file",
      modifiedAt: "2026-09-02T12:02:00.000Z",
      name: "image.png",
      path: "/pine/projects/temporary/attachments/uuid.png",
      size: 4,
    };
    const savePastedAttachment = vi.fn(() => Promise.resolve({ attachment }));
    window.pine.savePastedAttachment = savePastedAttachment;
    window.pine.getPathForFile = () => {
      throw new Error("Clipboard file has no filesystem path.");
    };
    const pastedImage = {
      name: "image.png",
      type: "image/png",
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)),
    } as unknown as File;

    await wrapper
      .get("textarea")
      .trigger("paste", { clipboardData: { files: [pastedImage] } });
    await flushPromises();

    expect(savePastedAttachment).toHaveBeenCalledWith(
      expect.objectContaining({ projectId: TEMPORARY_WORKSPACE_PROJECT_ID }),
    );
  });

  it("reuses the inspect flow for pasted files with real paths", async () => {
    const wrapper = mountComposer();
    const inspectedAttachment: PineAttachment = {
      extension: "md",
      modifiedAt: "2026-09-02T12:00:00.000Z",
      name: "notes.md",
      path: "/Users/example/notes.md",
      size: 1_024,
    };
    const inspectAttachments = vi.fn(() =>
      Promise.resolve({ attachments: [inspectedAttachment] }),
    );
    const savePastedAttachment = vi.fn();
    window.pine.inspectAttachments = inspectAttachments;
    window.pine.savePastedAttachment = savePastedAttachment;
    window.pine.getPathForFile = () => "/Users/example/notes.md";
    const copiedFile = {
      name: "notes.md",
      type: "",
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(0)),
    } as unknown as File;

    await wrapper
      .get("textarea")
      .trigger("paste", { clipboardData: { files: [copiedFile] } });
    await flushPromises();

    expect(inspectAttachments).toHaveBeenCalledWith({
      paths: ["/Users/example/notes.md"],
    });
    expect(savePastedAttachment).not.toHaveBeenCalled();
    expect(wrapper.emitted("update:attachments")).toContainEqual([
      [inspectedAttachment],
    ]);
  });

  it("ignores paste events without clipboard files", async () => {
    const wrapper = mountComposer();
    const inspectAttachments = vi.fn();
    const savePastedAttachment = vi.fn();
    window.pine.inspectAttachments = inspectAttachments;
    window.pine.savePastedAttachment = savePastedAttachment;

    await wrapper
      .get("textarea")
      .trigger("paste", { clipboardData: { files: [] } });
    await flushPromises();

    expect(inspectAttachments).not.toHaveBeenCalled();
    expect(savePastedAttachment).not.toHaveBeenCalled();
    expect(wrapper.emitted("update:attachments")).toBeUndefined();
  });

  it("turns a large plain-text paste into a project attachment", async () => {
    const wrapper = mountComposer();
    const pastedText = "a".repeat(PASTED_TEXT_ATTACHMENT_THRESHOLD_BYTES);
    const savedAttachment: PineAttachment = {
      extension: "txt",
      kind: "file",
      modifiedAt: "2026-09-09T12:00:00.000Z",
      name: "pasted-text.txt",
      path: "/pine/projects/p1/attachments/uuid.txt",
      size: pastedText.length,
    };
    const savePastedAttachment = vi.fn(() =>
      Promise.resolve({ attachment: savedAttachment }),
    );
    window.pine.savePastedAttachment = savePastedAttachment;

    await wrapper.get("textarea").trigger("paste", {
      clipboardData: {
        files: [],
        getData: () => pastedText,
      },
    });
    await flushPromises();

    expect(savePastedAttachment).toHaveBeenCalledWith({
      mimeType: "text/plain",
      name: "pasted-text.txt",
      projectId: "project-1",
      text: pastedText,
    });
    expect(wrapper.emitted("update:attachments")).toContainEqual([
      [savedAttachment],
    ]);
    expect(wrapper.get("textarea").element.value).toBe("");
  });

  it("leaves text below the large-paste threshold to the native paste path", async () => {
    const wrapper = mountComposer();
    const savePastedAttachment = vi.fn();
    window.pine.savePastedAttachment = savePastedAttachment;

    await wrapper.get("textarea").trigger("paste", {
      clipboardData: {
        files: [],
        getData: () => "short paste",
      },
    });
    await flushPromises();

    expect(savePastedAttachment).not.toHaveBeenCalled();
    expect(wrapper.emitted("update:attachments")).toBeUndefined();
  });

  it("restores a large paste to the message when attachment saving fails", async () => {
    const wrapper = mountComposer();
    const pastedText = "a".repeat(PASTED_TEXT_ATTACHMENT_THRESHOLD_BYTES);
    window.pine.savePastedAttachment = vi
      .fn()
      .mockRejectedValue(new Error("disk full"));
    await wrapper.get("textarea").setValue("before after");
    const textarea = wrapper.get("textarea").element;
    textarea.setSelectionRange(7, 7);

    await wrapper.get("textarea").trigger("paste", {
      clipboardData: {
        files: [],
        getData: () => pastedText,
      },
    });
    await flushPromises();

    expect(wrapper.get("textarea").element.value).toBe(
      `before ${pastedText}after`,
    );
    expect(wrapper.emitted("update:attachments")).toBeUndefined();
  });
  it("gives consecutive approval cards independent guidance and response state", async () => {
    const approval: PinePendingApproval = {
      requestId: "first",
      toolCallId: "tool-1",
      toolName: "bash",
      trigger: "pre-execution",
    };
    const wrapper = mountComposer(
      { pendingApproval: approval },
      "high",
      "en-US",
    );
    const firstCard = wrapper.getComponent(ProjectApprovalCard);
    await firstCard
      .findAll("button")
      .find((button) => button.text().includes("Reject with guidance"))!
      .trigger("click");
    await firstCard.get("textarea").setValue("Use another command");
    await firstCard.get("textarea").trigger("keydown", {
      key: "Enter",
      isComposing: true,
    });
    expect(wrapper.emitted("respond")).toBeUndefined();
    await firstCard.get("textarea").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("respond")?.[0]).toEqual([
      "guide",
      "Use another command",
    ]);
    await wrapper.setProps({
      pendingApproval: {
        ...approval,
        requestId: "second",
        toolCallId: "tool-2",
      },
    });
    const secondCard = wrapper.getComponent(ProjectApprovalCard);
    expect(secondCard.vm).not.toBe(firstCard.vm);
    expect(secondCard.find("textarea").exists()).toBe(false);
    await secondCard
      .findAll("button")
      .find((button) => button.text().includes("Approve"))!
      .trigger("click");
    expect(wrapper.emitted("respond")?.[1]).toEqual(["approve", undefined]);
    wrapper.unmount();
  });

  it("ignores approval shortcuts in a hidden tab", async () => {
    const approval: PinePendingApproval = {
      requestId: "first",
      toolCallId: "tool-1",
      toolName: "bash",
      trigger: "pre-execution",
    };
    const wrapper = mountComposer(
      { pendingApproval: approval, isActive: false },
      "high",
      "en-US",
    );
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(wrapper.emitted("respond")).toBeUndefined();
    await wrapper.setProps({ isActive: true });
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(wrapper.emitted("respond")?.[0]).toEqual(["approve", undefined]);
    wrapper.unmount();
  });

  it("replaces the input with an automation approval answered by shortcut", () => {
    const respondApproval = vi.fn(() => Promise.resolve());
    const approval: AutomationApprovalRequest = {
      requestId: "automation-1",
      projectId: "project-1",
      projectName: "Docs",
      kind: "create",
      facts: {
        name: "Daily summary",
        triggers: [],
        read: [],
        write: [],
        network: [],
        tools: ["read"],
        mcp: [],
        secrets: [],
        skills: [],
        notify: "on-findings",
        outputs: [],
        limits: { maxRunsPerDay: 100, maxMinutesPerRun: 10 },
      },
      warnings: [],
      createdAt: "2026-11-03T00:00:00.000Z",
    };
    const wrapper = mountComposer(
      { pendingAutomationApproval: approval, isActive: true },
      "high",
      "en-US",
      { runtime: "desktop", automations: { respondApproval } },
    );
    expect(wrapper.findComponent(AutomationApprovalCard).exists()).toBe(true);
    expect(wrapper.find("textarea").exists()).toBe(false);
    for (const options of [{ isComposing: true }, { keyCode: 229 }]) {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", ...options }),
      );
    }
    expect(respondApproval).not.toHaveBeenCalled();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(respondApproval).toHaveBeenCalledWith({
      requestId: "automation-1",
      approve: true,
    });
    wrapper.unmount();
  });

  it("rejects an automation approval with guidance", async () => {
    const respondApproval = vi.fn(() => Promise.resolve());
    const wrapper = mountComposer(
      {
        pendingAutomationApproval: {
          requestId: "automation-2",
          projectId: "project-1",
          projectName: "Docs",
          kind: "create",
          facts: {
            name: "Daily summary",
            triggers: [],
            read: [],
            write: [],
            network: [],
            tools: ["read"],
            mcp: [],
            secrets: [],
            skills: [],
            notify: "on-findings",
            outputs: [],
            limits: { maxRunsPerDay: 100, maxMinutesPerRun: 10 },
          },
          warnings: [],
          createdAt: "2026-11-03T00:00:00.000Z",
        },
        isActive: true,
      },
      "high",
      "en-US",
      { runtime: "desktop", automations: { respondApproval } },
    );
    const card = wrapper.getComponent(AutomationApprovalCard);
    await card
      .findAll("button")
      .find((button) => button.text().includes("Reject with guidance"))!
      .trigger("click");
    await card.get("textarea").setValue("Only on weekdays");
    await card.get("textarea").trigger("keydown", {
      key: "Enter",
      isComposing: true,
    });
    expect(respondApproval).not.toHaveBeenCalled();
    await card.get("textarea").trigger("keydown", { key: "Enter" });
    expect(respondApproval).toHaveBeenCalledWith({
      requestId: "automation-2",
      approve: false,
      guidance: "Only on weekdays",
    });
    wrapper.unmount();
  });
  it("lights the text box's border while the active session works", () => {
    const wrapper = mountComposer({ isRunning: true, isActive: true });
    const border = wrapper.find(
      '.session-composer-control > [data-slot="session-composer-working-border"]',
    );
    expect(border.exists()).toBe(true);
    expect(border.attributes("data-state")).toBe("on");
    expect(
      wrapper
        .find(
          '.session-composer-control > [data-slot="session-composer-working-border-glow"]',
        )
        .exists(),
    ).toBe(true);
    wrapper.unmount();
  });
  it("shows no working border when idle or in a background tab", () => {
    const idle = mountComposer({ isRunning: false, isActive: true });
    expect(idle.find(WORKING_BORDER).exists()).toBe(false);
    idle.unmount();
    const background = mountComposer({ isRunning: true, isActive: false });
    expect(background.find(WORKING_BORDER).exists()).toBe(false);
    background.unmount();
  });
  it("shows no working border in the quick composer, which has no run state", () => {
    const wrapper = mountComposer({ isActive: true });
    expect(wrapper.find(WORKING_BORDER).exists()).toBe(false);
    wrapper.unmount();
  });
  it("shows no working border while Working glow is off in Appearance settings", async () => {
    window.localStorage.setItem(COMPOSER_GLOW_STORAGE_KEY, "false");
    const wrapper = mountComposer({ isRunning: true, isActive: true });
    try {
      expect(wrapper.find(WORKING_BORDER).exists()).toBe(false);

      useAppearanceStore().setComposerGlow(true);
      await nextTick();
      const border = wrapper.find(WORKING_BORDER);
      expect(border.exists()).toBe(true);
      expect(border.attributes("data-state")).toBe("on");

      // Off mid-run takes the normal exit.
      useAppearanceStore().setComposerGlow(false);
      await nextTick();
      expect(wrapper.get(WORKING_BORDER).attributes("data-state")).toBe(
        "leaving",
      );
    } finally {
      wrapper.unmount();
      window.localStorage.removeItem(COMPOSER_GLOW_STORAGE_KEY);
    }
  });
  it("unmounts the working border with the text box when an approval card replaces it", () => {
    const wrapper = mountComposer({
      isRunning: true,
      isActive: true,
      pendingApproval: {
        requestId: "working-border",
        toolCallId: "tool-1",
        toolName: "bash",
        trigger: "pre-execution",
      },
    });
    expect(wrapper.findComponent(ProjectApprovalCard).exists()).toBe(true);
    expect(wrapper.find(WORKING_BORDER).exists()).toBe(false);
    wrapper.unmount();
  });

  it("optimizes the prompt with Cmd+Enter, disabling the input in colour meanwhile", async () => {
    let resolve: (value: { prompt: string }) => void = () => undefined;
    const rewritePrompt = vi.fn(
      () =>
        new Promise<{ prompt: string }>((done) => {
          resolve = done;
        }),
    );
    const wrapper = mountComposer({ isActive: true }, "high", "zh-CN", {
      rewritePrompt,
    });
    const textarea = wrapper.get("textarea");
    await textarea.setValue("写个周报");

    await textarea.trigger("keydown", { key: "Enter", metaKey: true });

    expect(rewritePrompt).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: "写个周报" }),
    );
    expect(
      (rewritePrompt.mock.calls[0] as unknown as [RewritePromptRequest])[0]
        .context?.steering,
    ).toBeUndefined();
    expect(wrapper.emitted("submit")).toBeUndefined();
    expect(textarea.attributes("disabled")).toBeDefined();
    expect(wrapper.get(WORKING_BORDER).attributes("data-variant")).toBe(
      "spectrum",
    );
    expect(
      wrapper.get('button[aria-label="发送消息"]').attributes("disabled"),
    ).toBeDefined();

    resolve({ prompt: "为 [[团队名称]] 写一份本周周报。" });
    await flushPromises();

    await flushPromises();
    const element = textarea.element as HTMLTextAreaElement;
    expect(element.value).toBe("为 [[团队名称]] 写一份本周周报。");
    expect(textarea.attributes("disabled")).toBeUndefined();
    expect(
      element.value.slice(element.selectionStart, element.selectionEnd),
    ).toBe("[[团队名称]]");
    wrapper.unmount();
  });

  it("optimizes a steering draft while the agent works, as a steering rewrite", async () => {
    let resolve: (value: { prompt: string }) => void = () => undefined;
    const rewritePrompt = vi.fn<
      (request: RewritePromptRequest) => Promise<{ prompt: string }>
    >(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const wrapper = mountComposer(
      { sessionId: "session-1", isRunning: true, isActive: true },
      "high",
      "zh-CN",
      { rewritePrompt },
    );
    const trigger = () =>
      wrapper.get(
        '.session-composer-row [data-align="inline-end"] [data-slot="optimize-prompt-trigger"]',
      );
    // With nothing typed it waits beside Stop.
    expect(trigger().attributes("disabled")).toBeDefined();
    expect(wrapper.find('button[aria-label="停止回答"]').exists()).toBe(true);

    const textarea = wrapper.get("textarea");
    await textarea.setValue("别改测试，只改实现");
    expect(trigger().attributes("disabled")).toBeUndefined();
    const steer = () => wrapper.get('button[aria-label="追加要求"]');
    expect(steer().attributes("disabled")).toBeUndefined();

    // Cmd+Enter still optimizes rather than steering.
    await textarea.trigger("keydown", { key: "Enter", metaKey: true });
    expect(rewritePrompt).toHaveBeenCalledTimes(1);
    expect(rewritePrompt.mock.calls[0]?.[0]).toMatchObject({
      prompt: "别改测试，只改实现",
      context: { steering: true },
    });
    expect(wrapper.emitted("submit")).toBeUndefined();
    expect(steer().attributes("disabled")).toBeDefined();

    resolve({ prompt: "保持测试不变，只修改实现代码。" });
    await flushPromises();
    await flushPromises();
    expect((textarea.element as HTMLTextAreaElement).value).toBe(
      "保持测试不变，只修改实现代码。",
    );
    expect(steer().attributes("disabled")).toBeUndefined();
    // At rest Undo optimization is an even, outlined icon button.
    const undo = wrapper.get('[data-slot="undo-prompt-optimization"]');
    expect(undo.classes()).toEqual(
      expect.arrayContaining(["composer-optimize-undo", "border-border"]),
    );
    wrapper.unmount();
  });

  it("ignores an optimized prompt that arrives after Escape", async () => {
    let resolve: (value: { prompt: string }) => void = () => undefined;
    const rewritePrompt = vi.fn(
      () =>
        new Promise<{ prompt: string }>((done) => {
          resolve = done;
        }),
    );
    const wrapper = mountComposer({ isActive: true }, "high", "zh-CN", {
      rewritePrompt,
    });
    const textarea = wrapper.get("textarea");
    await textarea.trigger("keydown", { key: "Enter", metaKey: true });
    expect(rewritePrompt).not.toHaveBeenCalled();
    await textarea.setValue("整理一下");

    await textarea.trigger("keydown", { key: "Enter", metaKey: true });
    expect(rewritePrompt).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await nextTick();
    resolve({ prompt: "改写后的内容" });
    await flushPromises();

    expect((wrapper.get("textarea").element as HTMLTextAreaElement).value).toBe(
      "整理一下",
    );
    expect(wrapper.get("textarea").attributes("disabled")).toBeUndefined();
    wrapper.unmount();
  });

  it("offers Optimize prompt in a new session's footer and beside Send in a session", async () => {
    const rewritePrompt = vi.fn(() => new Promise(() => undefined));
    const draft = mountComposer({}, "high", "zh-CN", { rewritePrompt });
    const trigger = draft
      .get('[data-slot="session-composer-footer"]')
      .get('[data-slot="optimize-prompt-trigger"]');
    expect(trigger.text()).toContain("优化指令");
    expect(trigger.attributes("disabled")).toBeDefined();

    await draft.get("textarea").setValue("写个周报");
    await trigger.trigger("click");
    expect(rewritePrompt).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: "写个周报" }),
    );

    // A rewrite turns the button into Undo, which brings the text back.
    draft.unmount();
    let resolve: (value: { prompt: string }) => void = () => undefined;
    const undoable = mountComposer({}, "high", "zh-CN", {
      rewritePrompt: () =>
        new Promise<{ prompt: string }>((done) => {
          resolve = done;
        }),
    });
    await undoable.get("textarea").setValue("写个周报");
    await undoable
      .get('[data-slot="optimize-prompt-trigger"]')
      .trigger("click");
    resolve({ prompt: "为 [[团队名称]] 写周报。" });
    await flushPromises();
    await flushPromises();
    expect(
      undoable.find('[data-slot="optimize-prompt-trigger"]').exists(),
    ).toBe(false);
    await undoable
      .get('[data-slot="undo-prompt-optimization"]')
      .trigger("click");
    expect(
      (undoable.get("textarea").element as HTMLTextAreaElement).value,
    ).toBe("写个周报");
    expect(
      undoable.find('[data-slot="optimize-prompt-trigger"]').exists(),
    ).toBe(true);
    undoable.unmount();

    // In a session it sits beside Send instead, and stays beside Stop while
    // the agent works, for steering drafts.
    const session = mountComposer({ sessionId: "session-1" });
    expect(
      session
        .get('[data-slot="session-composer-footer"]')
        .find('[data-slot="optimize-prompt-trigger"]')
        .exists(),
    ).toBe(false);
    expect(
      session
        .get('.session-composer-row [data-align="inline-end"]')
        .find('[data-slot="optimize-prompt-trigger"]')
        .exists(),
    ).toBe(true);
    session.unmount();
    const running = mountComposer({ sessionId: "session-1", isRunning: true });
    const runningTrigger = running.get(
      '.session-composer-row [data-align="inline-end"] [data-slot="optimize-prompt-trigger"]',
    );
    expect(runningTrigger.attributes("disabled")).toBeDefined();
    running.unmount();
  });

  it("measures Optimize prompt before easing it, so a new tab's button does not grow in", async () => {
    // The swap area eases between the measured widths of its keys and label;
    // a width that starts at nothing would grow the button in on mount.
    const widths = vi
      .spyOn(HTMLElement.prototype, "offsetWidth", "get")
      .mockImplementation(function (this: HTMLElement) {
        if (this.classList.contains("composer-optimize-kbd-track")) return 41;
        if (this.classList.contains("composer-optimize-label-track")) return 90;
        return 0;
      });
    const properties = vi.spyOn(CSSStyleDeclaration.prototype, "setProperty");
    const attributes = vi.spyOn(Element.prototype, "setAttribute");
    const wrapper = mountComposer({ sessionId: "session-1" });
    await nextTick();
    const swap = wrapper.get(
      '[data-slot="optimize-prompt-trigger"] .composer-optimize-swap',
    ).element as HTMLElement;

    expect(swap.style.getPropertyValue("--composer-optimize-keys-width")).toBe(
      "41px",
    );
    expect(swap.style.getPropertyValue("--composer-optimize-label-width")).toBe(
      "90px",
    );
    // Easing is armed only after the first widths are in place.
    const calls = (
      spy: typeof properties | typeof attributes,
      name: (args: unknown[]) => unknown,
    ) =>
      spy.mock.calls.flatMap((args, index) => {
        const key = name(args);
        return typeof key === "string" &&
          (key.startsWith("--composer-optimize") || key === "data-swap-ready")
          ? [{ key, at: spy.mock.invocationCallOrder[index] ?? 0 }]
          : [];
      });
    const order = [
      ...calls(properties, (args) => args[0]),
      ...calls(attributes, (args) => args[0]),
    ]
      .sort((a, b) => a.at - b.at)
      .map((call) => call.key);
    expect(order.slice(0, 3)).toEqual([
      "--composer-optimize-label-width",
      "--composer-optimize-keys-width",
      "data-swap-ready",
    ]);
    expect(swap.hasAttribute("data-swap-ready")).toBe(true);
    // With its label able to show, the button needs no tooltip.
    const tooltip = (element: Element) =>
      element.closest("[data-test-tooltip-trigger]")?.parentElement;
    expect(
      tooltip(
        wrapper.get('[data-slot="optimize-prompt-trigger"]').element,
      )?.getAttribute("disabled"),
    ).toBe("true");
    wrapper.unmount();
    widths.mockRestore();
    properties.mockRestore();
    attributes.mockRestore();
  });

  it("names Option+Enter in Send's tooltip, and keeps Optimize prompt's for a bare icon", async () => {
    const idle = mountComposer({ sessionId: "session-1" });
    await nextTick();
    const hints = idle.get('[data-slot="send-shortcut-hints"]');
    expect(hints.text()).toContain("发送消息");
    expect(hints.text()).toContain("发送，不回到底部");
    expect(hints.findAll('[data-slot="kbd"]').map((key) => key.text())).toEqual(
      ["↵", "⌥", "↵"],
    );
    // Without a measured label (a composer too narrow to show it) Optimize
    // prompt keeps its tooltip.
    expect(
      idle
        .get('[data-slot="optimize-prompt-trigger"]')
        .element.closest("[data-test-tooltip-trigger]")
        ?.parentElement?.getAttribute("disabled"),
    ).toBe("false");
    idle.unmount();

    const stop = mountComposer({ sessionId: "session-1", isRunning: true });
    expect(stop.find('[data-slot="send-shortcut-hints"]').exists()).toBe(false);
    stop.unmount();

    const steer = mountComposer({ sessionId: "session-1", isRunning: true });
    await steer.get("textarea").setValue("别改测试");
    expect(steer.get('[data-slot="send-shortcut-hints"]').text()).toContain(
      "追加要求，不回到底部",
    );
    steer.unmount();
  });

  it("keeps the text box's addons from showing an I-beam over their buttons", () => {
    // InputGroupAddon defaults to cursor-text for click-to-focus, which only
    // focuses an <input>; a disabled Send or Optimize prompt lets the pointer
    // through to it.
    const wrapper = mountComposer({ sessionId: "session-1" });
    const addons = wrapper.findAll(
      '.session-composer-row [data-slot="input-group-addon"]',
    );
    expect(addons).toHaveLength(2);
    for (const addon of addons) {
      expect(addon.classes()).toContain("cursor-default");
      expect(addon.classes()).not.toContain("cursor-text");
    }
    wrapper.unmount();
  });

  it("rests Optimize prompt as its icon and keys, opening its label leftwards", async () => {
    const rewritePrompt = vi.fn(() => new Promise(() => undefined));
    const wrapper = mountComposer({ sessionId: "session-1" }, "high", "zh-CN", {
      rewritePrompt,
    });
    const slot = wrapper.get('[data-slot="composer-optimize-slot"]');
    // An invisible copy of the resting icon and keys sizes the slot; the
    // button is anchored to its right edge and grows leftwards over the text.
    expect(slot.classes()).toEqual(
      expect.arrayContaining(["relative", "inline-grid", "shrink-0"]),
    );
    const sizer = slot.get(".composer-optimize-sizer");
    expect(sizer.attributes("aria-hidden")).toBe("true");
    expect(sizer.classes()).toContain("invisible");
    expect(sizer.text()).toBe("⌘↵");
    const trigger = slot.get('[data-slot="optimize-prompt-trigger"]');
    expect(trigger.classes()).toEqual(
      expect.arrayContaining(["absolute", "right-0", "w-max"]),
    );
    expect(trigger.attributes("aria-label")).toBe("优化指令");
    // The label keeps its full width rather than being truncated, and the
    // resting keys share its place in their own track.
    const label = trigger.get(
      ".composer-optimize-label-track > .composer-optimize-label",
    );
    expect(label.text()).toBe("优化指令");
    expect(label.classes()).toContain("whitespace-nowrap");
    expect(label.classes()).not.toContain("truncate");
    const keys = trigger.get('[data-slot="composer-optimize-kbd"]');
    expect(keys.classes()).toContain("composer-optimize-kbd-track");
    expect(keys.attributes("aria-hidden")).toBe("true");
    expect(keys.text()).toBe("⌘↵");
    // The keys share the reply suggestion's keycap.
    expect(keys.findComponent(ComposerKeycap).exists()).toBe(true);
    expect(slot.attributes("data-expanded")).toBeUndefined();

    // While optimizing it stays open to show progress.
    await wrapper.get("textarea").setValue("写个周报");
    await trigger.trigger("click");
    await flushPromises();
    expect(
      wrapper
        .get('[data-slot="composer-optimize-slot"]')
        .attributes("data-expanded"),
    ).toBe("true");
    wrapper.unmount();
  });

  it("keeps area comments and the images made for them together", async () => {
    const wrapper = mountComposer();
    const image = (name: string) => ({
      extension: "png",
      kind: "file" as const,
      modifiedAt: "",
      name,
      path: `/pine/${name}`,
      size: 1,
    });
    const quote = (comment: string, area: string) => ({
      text: comment,
      comment,
      images: { area: `/pine/${area}`, page: "/pine/page.png" },
    });
    await wrapper.setProps({
      attachments: [image("page.png"), image("a.png"), image("b.png")],
      quotes: [quote("First", "a.png"), quote("Second", "b.png")],
    });
    // The page's image still shows the other comment.
    wrapper.findComponent(ProjectQuoteList).vm.$emit("remove", 0);
    expect(wrapper.emitted("update:attachments")!.at(-1)![0]).toEqual([
      image("page.png"),
      image("b.png"),
    ]);
    expect(wrapper.emitted("update:quotes")!.at(-1)![0]).toEqual([
      quote("Second", "b.png"),
    ]);

    await wrapper.setProps({
      attachments: [image("page.png"), image("b.png")],
      quotes: [quote("Second", "b.png")],
    });
    wrapper
      .findComponent(ProjectAttachmentList)
      .vm.$emit("remove", "/pine/page.png");
    expect(wrapper.emitted("update:quotes")!.at(-1)![0]).toEqual([
      { text: "Second", comment: "Second", images: { area: "/pine/b.png" } },
    ]);
  });

  it("gives the rewriter the conversation, attachments and quotes as context", async () => {
    const rewritePrompt = vi.fn(() => new Promise(() => undefined));
    const wrapper = mountComposer(
      { sessionId: "session-1", isActive: true },
      "high",
      "zh-CN",
      { rewritePrompt },
    );
    const state = useSessionStore().stateFor("session-1");
    state.messages = [
      {
        id: "m1",
        createdAt: "2026-11-17T00:00:00.000Z",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "整理 docs 目录" }],
      },
      {
        id: "m2",
        createdAt: "2026-11-17T00:00:01.000Z",
        role: "assistant",
        status: "complete",
        blocks: [
          { type: "thinking", thinking: "内部推理" },
          { type: "text", text: "已整理，共 12 个文件。" },
        ],
      },
    ];
    await wrapper.setProps({
      quotes: [{ text: "共 12 个文件", role: "assistant" }],
      attachments: [
        {
          extension: "md",
          kind: "file",
          modifiedAt: "2026-11-17T00:00:00.000Z",
          name: "README.md",
          path: "/repo/README.md",
          size: 10,
        },
      ],
    });
    const textarea = wrapper.get("textarea");
    await textarea.setValue("把刚才那些再按日期排一下");

    await textarea.trigger("keydown", { key: "Enter", metaKey: true });

    expect(rewritePrompt).toHaveBeenCalledWith({
      prompt: "把刚才那些再按日期排一下",
      context: {
        conversation: [
          { role: "user", text: "整理 docs 目录" },
          { role: "assistant", text: "已整理，共 12 个文件。" },
        ],
        conversationTrimmed: false,
        attachments: [
          { name: "README.md", path: "/repo/README.md", kind: "file" },
        ],
        quotes: [{ text: "共 12 个文件" }],
      },
    });
    wrapper.unmount();
  });

  it("suggests a reply after the agent answers and fills it in with Tab", async () => {
    const suggestReply = vi
      .fn()
      .mockResolvedValue({ suggestions: ["再按日期排序"] });
    const wrapper = mountComposer(
      { sessionId: "session-1", isRunning: true, isActive: true },
      "high",
      "zh-CN",
      { suggestReply },
    );
    useSessionStore().stateFor("session-1").messages = [
      {
        id: "m1",
        createdAt: "2026-11-17T00:00:00.000Z",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "整理 docs 目录" }],
      },
      {
        id: "m2",
        createdAt: "2026-11-17T00:00:01.000Z",
        role: "assistant",
        status: "complete",
        blocks: [{ type: "text", text: "已整理。" }],
      },
    ];

    await wrapper.setProps({ isRunning: false });
    await flushPromises();

    expect(suggestReply).toHaveBeenCalledWith({
      context: {
        conversation: [
          { role: "user", text: "整理 docs 目录" },
          { role: "assistant", text: "已整理。" },
        ],
        conversationTrimmed: false,
      },
      sessionId: "session-1",
      requestId: expect.any(String),
      matchStyle: true,
    });
    const suggestion = wrapper.get('[data-slot="reply-suggestion"]');
    expect(suggestion.text()).toContain("再按日期排序");
    expect(suggestion.text()).toContain("Tab");
    // A white keycap on the light composer surface, the default in dark.
    expect(
      suggestion.get('[data-slot="reply-suggestion-key"]').classes(),
    ).toEqual(
      expect.arrayContaining([
        "in-data-[slot=input-group]:bg-background",
        "ring-1",
        "dark:in-data-[slot=input-group]:bg-input",
        "dark:ring-0",
      ]),
    );
    const textarea = wrapper.get("textarea");
    expect(textarea.classes()).toContain("session-composer-input--suggesting");

    await textarea.trigger("keydown", { key: "Tab" });

    expect((textarea.element as HTMLTextAreaElement).value).toBe(
      "再按日期排序",
    );
    expect(wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(false);

    // Filling it in uses it up: emptying the box leaves the placeholder.
    await textarea.setValue("");
    expect(wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("takes the suggestion with a button on a touch device", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("pointer: coarse"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const wrapper = mountComposer(
      { sessionId: "session-1", isRunning: true, isActive: true },
      "high",
      "zh-CN",
      { suggestReply: vi.fn().mockResolvedValue({ suggestions: ["继续"] }) },
    );
    useSessionStore().stateFor("session-1").messages = [
      {
        id: "m1",
        createdAt: "2026-11-17T00:00:00.000Z",
        role: "assistant",
        status: "complete",
        blocks: [{ type: "text", text: "已整理。" }],
      },
    ];
    await wrapper.setProps({ isRunning: false });
    await flushPromises();

    expect(wrapper.find('[data-slot="reply-suggestion-key"]').exists()).toBe(
      false,
    );
    await wrapper.get('[data-slot="reply-suggestion-accept"]').trigger("click");

    expect((wrapper.get("textarea").element as HTMLTextAreaElement).value).toBe(
      "继续",
    );
    expect(wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(false);
    wrapper.unmount();
    vi.unstubAllGlobals();
  });

  it("hides the suggestion while typing or composing and drops it when a run starts", async () => {
    const wrapper = mountComposer(
      { sessionId: "session-1", isRunning: true },
      "high",
      "zh-CN",
      { suggestReply: vi.fn().mockResolvedValue({ suggestions: ["继续"] }) },
    );
    useSessionStore().stateFor("session-1").messages = [
      {
        id: "m1",
        createdAt: "2026-11-17T00:00:00.000Z",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "开始" }],
      },
    ];
    await wrapper.setProps({ isRunning: false });
    await flushPromises();
    const textarea = wrapper.get("textarea");

    // An input method composing text hides it before v-model sees any.
    await textarea.trigger("compositionstart");
    expect(wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(false);
    await textarea.trigger("compositionend");
    expect(wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(true);

    await textarea.setValue("自己写");
    expect(wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(false);
    await textarea.trigger("keydown", { key: "Tab" });
    expect((textarea.element as HTMLTextAreaElement).value).toBe("自己写");

    await textarea.setValue("");
    expect(wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(true);
    await wrapper.setProps({ isRunning: true });
    await wrapper.setProps({ isRunning: false, sessionId: "session-2" });
    await flushPromises();
    expect(wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("fades the suggestion in only over a visible placeholder", async () => {
    let resolveSuggestion: (value: {
      suggestions: string[];
    }) => void = () => {};
    const suggestReply = vi.fn(
      () =>
        new Promise<{ suggestions: string[] }>((resolve) => {
          resolveSuggestion = resolve;
        }),
    );
    const wrapper = mountComposer(
      { sessionId: "session-1", isRunning: true },
      "high",
      "zh-CN",
      { suggestReply },
    );
    useSessionStore().stateFor("session-1").messages = [
      {
        id: "m1",
        createdAt: "2026-11-17T00:00:00.000Z",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "开始" }],
      },
    ];
    const textarea = wrapper.get("textarea");
    const suggestion = () => wrapper.find('[data-slot="reply-suggestion"]');
    const fades = "session-composer-input--suggestion-fades";

    // Arriving over the placeholder: the placeholder fades out first.
    await wrapper.setProps({ isRunning: false });
    resolveSuggestion({ suggestions: ["继续"] });
    await flushPromises();
    expect(suggestion().exists()).toBe(true);
    expect(textarea.classes()).toContain(fades);

    // Typing, then emptying the box (delete, cut, undo): it comes back at
    // once, with the placeholder already transparent.
    await textarea.setValue("自");
    expect(suggestion().exists()).toBe(false);
    expect(textarea.classes()).not.toContain(fades);
    await textarea.setValue("");
    expect(suggestion().exists()).toBe(true);
    expect(textarea.classes()).toContain("session-composer-input--suggesting");
    expect(textarea.classes()).not.toContain(fades);

    // An input method composing and then cancelling behaves the same.
    await textarea.trigger("compositionstart");
    expect(suggestion().exists()).toBe(false);
    await textarea.trigger("compositionend");
    expect(suggestion().exists()).toBe(true);
    expect(textarea.classes()).not.toContain(fades);

    // Arriving while the user is typing: no placeholder to fade from.
    await wrapper.setProps({ isRunning: true });
    await wrapper.setProps({ isRunning: false });
    await textarea.setValue("草稿");
    resolveSuggestion({ suggestions: ["再来"] });
    await flushPromises();
    await textarea.setValue("");
    expect(suggestion().text()).toContain("再来");
    expect(textarea.classes()).not.toContain(fades);
    wrapper.unmount();
  });

  it("keeps the suggestion with the session and shows it again on reopen", async () => {
    const wrapper = mountComposer(
      { sessionId: "session-1", isRunning: true },
      "high",
      "zh-CN",
      { suggestReply: vi.fn().mockResolvedValue({ suggestions: ["继续"] }) },
    );
    const sessionStore = useSessionStore();
    sessionStore.stateFor("session-1").messages = [
      {
        id: "m1",
        createdAt: "2026-11-17T00:00:00.000Z",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "开始" }],
      },
    ];
    const keep = vi
      .spyOn(sessionStore, "setReplySuggestion")
      .mockResolvedValue(undefined);
    await wrapper.setProps({ isRunning: false });
    await flushPromises();
    expect(keep).toHaveBeenCalledWith("session-1", {
      alternatives: ["继续"],
      index: 0,
    });

    // Tab uses it up, also in the session's data.
    await wrapper.get("textarea").trigger("keydown", { key: "Tab" });
    expect(keep).toHaveBeenLastCalledWith("session-1", null);
    wrapper.unmount();
  });

  it("restores a kept suggestion without asking the model again", async () => {
    const suggestReply = vi.fn().mockResolvedValue({ suggestions: ["新的"] });
    const wrapper = mountComposer(
      { sessionId: "session-1", isRunning: false },
      "high",
      "zh-CN",
      { suggestReply },
    );
    const sessionStore = useSessionStore();
    const kept = vi
      .spyOn(sessionStore, "replySuggestionFor")
      .mockImplementation((sessionId) =>
        sessionId === "session-1"
          ? { alternatives: ["按日期排序"], index: 0 }
          : undefined,
      );
    const keep = vi
      .spyOn(sessionStore, "setReplySuggestion")
      .mockResolvedValue(undefined);
    // The summary arrives after the composer opened the session.
    await wrapper.setProps({ sessionId: "session-2" });
    await wrapper.setProps({ sessionId: "session-1" });
    await flushPromises();

    const suggestion = wrapper.find('[data-slot="reply-suggestion"]');
    expect(suggestion.text()).toContain("按日期排序");
    // Arriving over the placeholder, it fades in like a fresh one.
    expect(wrapper.get("textarea").classes()).toContain(
      "session-composer-input--suggestion-fades",
    );
    expect(suggestReply).not.toHaveBeenCalled();

    // Turning suggestions off hides it and drops the kept one.
    useAppearanceStore().setReplySuggestions(false);
    await flushPromises();
    expect(wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(false);
    expect(keep).toHaveBeenLastCalledWith("session-1", null);
    useAppearanceStore().setReplySuggestions(true);
    kept.mockRestore();
    wrapper.unmount();
  });

  describe("streamed reply suggestion", () => {
    const conversation = [
      {
        id: "m1",
        createdAt: "2026-11-17T00:00:00.000Z",
        role: "user" as const,
        status: "complete" as const,
        blocks: [{ type: "text" as const, text: "整理 docs" }],
      },
    ];

    async function streamingComposer() {
      const listeners: ((event: unknown) => void)[] = [];
      let finish: (value: { suggestions: string[] }) => void = () => {};
      let fail: (error: Error) => void = () => {};
      const suggestReply = vi.fn(
        () =>
          new Promise<{ suggestions: string[] }>((resolve, reject) => {
            finish = resolve;
            fail = reject;
          }),
      );
      const cancelReplySuggestion = vi
        .fn()
        .mockResolvedValue({ cancelled: true });
      const wrapper = mountComposer(
        { sessionId: "session-1", isRunning: true },
        "high",
        "zh-CN",
        {
          suggestReply,
          cancelReplySuggestion,
          onSessionEvent: (listener: (event: unknown) => void) => {
            listeners.push(listener);
            return () => listeners.splice(listeners.indexOf(listener), 1);
          },
        },
      );
      useSessionStore().stateFor("session-1").messages = conversation;
      const keep = vi
        .spyOn(useSessionStore(), "setReplySuggestion")
        .mockResolvedValue(undefined);
      await wrapper.setProps({ isRunning: false });
      await flushPromises();
      const requestId = (
        suggestReply.mock.calls[0] as unknown as [{ requestId: string }]
      )[0].requestId;
      const stream = async (suggestions: string[], id = requestId) => {
        for (const listener of [...listeners])
          listener({
            type: "reply-suggestions",
            sessionId: "session-1",
            requestId: id,
            suggestions,
          });
        await flushPromises();
      };
      const textarea = wrapper.get("textarea");
      const press = async (key: string, init: KeyboardEventInit = {}) => {
        const event = new KeyboardEvent("keydown", {
          key,
          bubbles: true,
          cancelable: true,
          ...init,
        });
        textarea.element.dispatchEvent(event);
        await flushPromises();
        return event.defaultPrevented;
      };
      const shown = () =>
        wrapper.find('[data-slot="reply-suggestion"] span').text();
      return {
        wrapper,
        textarea,
        stream,
        press,
        shown,
        keep,
        requestId,
        cancelReplySuggestion,
        finish: async (suggestions: string[]) => {
          finish({ suggestions });
          await flushPromises();
        },
        fail: async () => {
          fail(new Error("model down"));
          await flushPromises();
        },
      };
    }

    it("shows the suggestion once written, and Tab uses it", async () => {
      const c = await streamingComposer();
      expect(c.wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(
        false,
      );
      // Another request's suggestion is not ours.
      await c.stream(["别的"], "other");
      await c.stream(["按日期排序"]);
      expect(c.shown()).toBe("按日期排序");
      const cap = c.wrapper.get('[data-slot="reply-suggestion-key"]');
      expect(cap.findAll("kbd").map((key) => key.text())).toEqual(["Tab"]);

      await c.finish(["按日期排序"]);
      expect(c.keep).toHaveBeenLastCalledWith("session-1", {
        alternatives: ["按日期排序"],
        index: 0,
      });
      // ↑/↓ keep their usual meaning.
      expect(await c.press("ArrowDown")).toBe(false);
      expect(await c.press("ArrowUp")).toBe(false);
      await c.press("Tab");
      expect((c.textarea.element as HTMLTextAreaElement).value).toBe(
        "按日期排序",
      );
      expect(c.keep).toHaveBeenLastCalledWith("session-1", null);
      c.wrapper.unmount();
    });

    it("shows nothing when the model stays silent", async () => {
      const c = await streamingComposer();
      await c.finish([]);
      expect(c.wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(
        false,
      );
      expect(c.keep).not.toHaveBeenCalled();
      c.wrapper.unmount();
    });

    it("takes the suggestion with → from an empty box", async () => {
      const c = await streamingComposer();
      await c.finish(["一"]);
      expect(await c.press("ArrowRight", { shiftKey: true })).toBe(false);
      expect(await c.press("ArrowRight", { metaKey: true })).toBe(false);
      expect(await c.press("ArrowRight", { altKey: true })).toBe(false);
      expect(await c.press("ArrowRight", { ctrlKey: true })).toBe(false);
      expect(await c.press("ArrowRight", { isComposing: true })).toBe(false);
      expect(c.shown()).toBe("一");
      expect(await c.press("ArrowRight")).toBe(true);
      expect((c.textarea.element as HTMLTextAreaElement).value).toBe("一");
      expect(c.keep).toHaveBeenLastCalledWith("session-1", null);
      // With text in the box → moves the caret as usual.
      const textarea = c.textarea.element as HTMLTextAreaElement;
      textarea.setSelectionRange(0, 0);
      expect(await c.press("ArrowRight")).toBe(false);
      expect(textarea.value).toBe("一");
      c.wrapper.unmount();
    });

    it("stops the stream on typing", async () => {
      const c = await streamingComposer();
      await c.textarea.setValue("我");
      expect(c.cancelReplySuggestion).toHaveBeenCalledWith({
        requestId: c.requestId,
      });
      await c.textarea.setValue("");
      c.wrapper.unmount();
    });

    it("brings a complete suggestion back at once after typing", async () => {
      const c = await streamingComposer();
      await c.stream(["一"]);
      await c.textarea.setValue("我");
      await c.finish(["一"]);
      await c.textarea.setValue("");
      expect(c.shown()).toBe("一");
      expect(c.textarea.classes()).not.toContain(
        "session-composer-input--suggestion-fades",
      );
      c.wrapper.unmount();
    });

    it("keeps a complete suggestion when generation then fails", async () => {
      const c = await streamingComposer();
      await c.stream(["一"]);
      await c.fail();
      expect(c.shown()).toBe("一");
      expect(c.keep).toHaveBeenLastCalledWith("session-1", {
        alternatives: ["一"],
        index: 0,
      });
      c.wrapper.unmount();
    });

    it("stops the stream when a message is sent or the session changes", async () => {
      const sent = await streamingComposer();
      await sent.wrapper.setProps({ isRunning: true });
      expect(sent.cancelReplySuggestion).toHaveBeenCalledWith({
        requestId: sent.requestId,
      });
      await sent.finish(["一"]);
      expect(sent.wrapper.find('[data-slot="reply-suggestion"]').exists()).toBe(
        false,
      );
      sent.wrapper.unmount();

      const switched = await streamingComposer();
      await switched.wrapper.setProps({ sessionId: "session-2" });
      expect(switched.cancelReplySuggestion).toHaveBeenCalledWith({
        requestId: switched.requestId,
      });
      await switched.stream(["一"]);
      expect(
        switched.wrapper.find('[data-slot="reply-suggestion"]').exists(),
      ).toBe(false);
      switched.wrapper.unmount();
    });

    it("restores the one that showed from a session kept with several", async () => {
      const suggestReply = vi.fn();
      const wrapper = mountComposer(
        { sessionId: "session-1", isRunning: false },
        "high",
        "zh-CN",
        { suggestReply },
      );
      vi.spyOn(useSessionStore(), "replySuggestionFor").mockReturnValue({
        alternatives: ["一", "二"],
        index: 1,
      });
      await wrapper.setProps({ sessionId: "session-2" });
      await wrapper.setProps({ sessionId: "session-1" });
      await flushPromises();
      expect(wrapper.get('[data-slot="reply-suggestion"] span').text()).toBe(
        "二",
      );
      const cap = wrapper.get('[data-slot="reply-suggestion-key"]');
      expect(cap.text()).toBe("Tab");
      expect(suggestReply).not.toHaveBeenCalled();
      wrapper.unmount();
    });
  });

  it("does not ask for a suggestion while reply suggestions are off", async () => {
    const suggestReply = vi.fn().mockResolvedValue({ suggestions: ["继续"] });
    const wrapper = mountComposer(
      { sessionId: "session-1", isRunning: true },
      "high",
      "zh-CN",
      { suggestReply },
    );
    useAppearanceStore().setReplySuggestions(false);
    useSessionStore().stateFor("session-1").messages = [
      {
        id: "m1",
        createdAt: "2026-11-17T00:00:00.000Z",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "开始" }],
      },
    ];
    await wrapper.setProps({ isRunning: false });
    await flushPromises();
    expect(suggestReply).not.toHaveBeenCalled();
    useAppearanceStore().setReplySuggestions(true);
    wrapper.unmount();
  });

  it("does not ask for the user's style while that is off", async () => {
    const suggestReply = vi.fn().mockResolvedValue({ suggestions: ["继续"] });
    const wrapper = mountComposer(
      { sessionId: "session-1", isRunning: true },
      "high",
      "zh-CN",
      { suggestReply },
    );
    useAppearanceStore().setReplySuggestionStyle(false);
    useSessionStore().stateFor("session-1").messages = [
      {
        id: "m1",
        createdAt: "2026-11-17T00:00:00.000Z",
        role: "user",
        status: "complete",
        blocks: [{ type: "text", text: "开始" }],
      },
    ];
    await wrapper.setProps({ isRunning: false });
    await flushPromises();
    expect(suggestReply).toHaveBeenCalledTimes(1);
    expect(suggestReply.mock.calls[0]?.[0]).not.toHaveProperty("matchStyle");
    useAppearanceStore().setReplySuggestionStyle(true);
    wrapper.unmount();
  });

  it("selects the blank of the index prompt and drops it if left unfilled", async () => {
    const wrapper = mountComposer();
    const extraLine = "额外指令：[[选填，不填则忽略]]";
    await wrapper.setProps({ modelValue: `请建立索引。\n\n${extraLine}` });
    wrapper.vm.focusFirstBlank();
    const textarea = wrapper.get("textarea").element;

    expect(document.activeElement).toBe(textarea);
    expect(
      textarea.value.slice(textarea.selectionStart, textarea.selectionEnd),
    ).toBe("[[选填，不填则忽略]]");
    await flushPromises();
    await wrapper.get("textarea").trigger("keydown", { key: "Enter" });

    expect(wrapper.emitted("submit")).toEqual([["请建立索引。"]]);
  });

  it("sends the extra instructions filled into the index prompt", async () => {
    const wrapper = mountComposer();
    await flushPromises();
    await wrapper
      .get("textarea")
      .setValue("请建立索引。\n\n额外指令：重点看文档");
    await wrapper.get("textarea").trigger("keydown", { key: "Enter" });

    expect(wrapper.emitted("submit")).toEqual([
      ["请建立索引。\n\n额外指令：重点看文档"],
    ]);
  });
});
