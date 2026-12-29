import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { createAppI18n } from "@/app/i18n";
import {
  connectConversationFrame,
  frameSettings,
  isConversationFrame,
  resetConversationFrame,
} from "@/lib/conversationFrame";
import {
  parseFrameMessage,
  toFrameEnvelope,
  type DeviceFrameMessage,
  type DeviceHostMessage,
} from "@/shared/deviceFrame";
import { TEMPORARY_WORKSPACE_PROJECT_ID } from "@/shared/projects";
import { useAppearanceStore } from "@/stores/appearance";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useDeviceOpeningStore } from "@/stores/deviceOpening";
import {
  followFrameSettings,
  useConversationFrame,
} from "../useConversationFrame";

const settings = {
  colorScheme: "dark" as const,
  colorTheme: "green" as const,
  locale: "zh-CN",
  fontSize: 110,
  isShown: true,
  isFocused: false,
  device: { name: "Studio", kind: "desktop" as const },
};
let told: DeviceFrameMessage[];
/** A window of another origin around this page. */
const around = {
  get document(): never {
    throw new DOMException("Blocked", "SecurityError");
  },
  postMessage: (data: unknown) => {
    const message = parseFrameMessage(data);
    if (!message) throw new Error("The window cannot read this.");
    told.push(message);
  },
};
const takeOpening = vi.fn();
let unmount: (() => void) | undefined;

function hear(message: DeviceHostMessage, source: unknown = around): void {
  const event = new MessageEvent("message", {
    data: toFrameEnvelope(message),
    origin: "null",
  });
  Object.defineProperty(event, "source", { value: source });
  window.dispatchEvent(event);
}

beforeEach(() => {
  told = [];
  takeOpening.mockReset();
  window.localStorage.clear();
  window.sessionStorage.clear();
  window.location.hash = "#/conversation";
  vi.spyOn(window, "parent", "get").mockReturnValue(around as never);
  resetConversationFrame();
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      runtime: "web",
      openProject: ({ id }: { id: string }) =>
        Promise.resolve({ project: { id } }),
      sessionMoves: { takeOpening },
    },
  });
});
afterEach(() => {
  unmount?.();
  unmount = undefined;
  vi.restoreAllMocks();
  window.location.hash = "";
  resetConversationFrame();
});

/** Apart from a note that an old preference was converted. */
const kept = () =>
  Object.keys(window.localStorage).filter((key) => !key.includes("migrated"));

async function start() {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: { template: "<div />" } }],
  });
  const connected = connectConversationFrame();
  hear({ type: "settings", settings });
  await connected;
  const i18n = createAppI18n("en-US");
  followFrameSettings(pinia, i18n);
  const wrapper = mount(
    defineComponent({
      setup() {
        useConversationFrame().start();
        return () =>
          h("div", [
            h("a", { href: "https://example.com/docs" }, "Docs"),
            h("a", { href: "#/x" }, "Here"),
          ]);
      },
    }),
    {
      attachTo: document.body,
      global: { plugins: [pinia, router, i18n] },
    },
  );
  unmount = () => wrapper.unmount();
  await flushPromises();
  told.length = 0;
  return { i18n, wrapper, tabs: useContentTabsStore() };
}

it("knows the window around it from a Remote Control page", () => {
  expect(isConversationFrame()).toBe(true);
  resetConversationFrame();
  window.location.hash = "#/";
  expect(isConversationFrame()).toBe(false);
  resetConversationFrame();
  window.location.hash = "#/conversation";
  vi.spyOn(window, "parent", "get").mockReturnValue({
    document: { body: {} },
  } as never);
  expect(isConversationFrame()).toBe(false);
});

it("listens to that window alone", async () => {
  const connected = connectConversationFrame();
  expect(told).toEqual([{ type: "ready" }]);
  hear({ type: "settings", settings }, {});
  expect(frameSettings.value).toBeUndefined();
  hear({ type: "settings", settings });
  await expect(connected).resolves.toEqual(settings);
});

it("looks like the window and keeps nothing of it", async () => {
  const { i18n } = await start();
  const appearance = useAppearanceStore();
  expect(appearance.colorScheme).toBe("dark");
  expect(appearance.pineColorTheme).toBe("green");
  expect(appearance.fontSize).toBe(110);
  expect(i18n.global.locale.value).toBe("zh-CN");
  hear({
    type: "settings",
    settings: { ...settings, colorScheme: "light", locale: "ja-JP" },
  });
  await flushPromises();
  expect(appearance.colorScheme).toBe("light");
  expect(i18n.global.locale.value).toBe("ja-JP");
  expect(kept()).toEqual([]);
});

it("shows the conversation it is told to, alone, and says how it is", async () => {
  const { tabs } = await start();
  hear({
    type: "show",
    target: { kind: "session", projectId: "p", sessionId: "s" },
  });
  await flushPromises();
  expect(tabs.tabs).toEqual([
    expect.objectContaining({ sessionId: "s", projectId: "p" }),
  ]);
  expect(told.at(-1)).toEqual({
    type: "state",
    state: {
      status: "idle",
      isDraftEmpty: true,
      sessionId: "s",
      projectId: "p",
    },
  });
  useDeviceOpeningStore().noteDraft(tabs.tabs[0].id, false);
  await flushPromises();
  expect(told.at(-1)).toMatchObject({ state: { isDraftEmpty: false } });
  // Another page of this device keeps its own tabs.
  expect(window.sessionStorage).toHaveLength(0);
  expect(kept()).toEqual([]);
});

it("takes the draft that was sent ahead", async () => {
  takeOpening.mockResolvedValue({
    projectId: "p",
    text: "Hello",
    approvalMode: "autonomous",
    attachments: [{ path: "/a.txt", name: "a.txt" }],
  });
  const { tabs } = await start();
  hear({ type: "show", target: { kind: "draft", opening: "o" } });
  await flushPromises();
  expect(takeOpening).toHaveBeenCalledExactlyOnceWith("o");
  const [tab] = tabs.tabs;
  expect(tab).toMatchObject({ state: "draft", projectId: "p" });
  expect(useDeviceOpeningStore().takeText(tab.id)).toBe("Hello");
  expect(tabs.draftApprovalModeFor(tab.id)).toBe("autonomous");
  expect(told.at(-1)).toMatchObject({ state: { isDraftEmpty: false } });
});

it("starts an empty draft when what was sent is gone", async () => {
  takeOpening.mockResolvedValue(null);
  const { tabs } = await start();
  hear({ type: "show", target: { kind: "draft", opening: "o" } });
  await flushPromises();
  expect(tabs.tabs).toEqual([
    expect.objectContaining({
      state: "draft",
      projectId: TEMPORARY_WORKSPACE_PROJECT_ID,
    }),
  ]);
});

it("leaves the window's keys and links to the window", async () => {
  const { wrapper } = await start();
  const heard = vi.fn();
  window.addEventListener("keydown", heard);
  const press = (key: string) => {
    const event = new KeyboardEvent("keydown", {
      key,
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });
    wrapper.element.dispatchEvent(event);
    return event;
  };
  expect(press("b").defaultPrevented).toBe(true);
  expect(press("l").defaultPrevented).toBe(false);
  window.removeEventListener("keydown", heard);
  expect(heard).toHaveBeenCalledOnce();
  expect(told).toEqual([
    {
      type: "shortcut",
      shortcut: expect.objectContaining({ key: "b" }) as unknown,
    },
    { type: "active" },
  ]);
  told.length = 0;
  await wrapper.findAll("a")[0].trigger("click");
  await wrapper.findAll("a")[1].trigger("click");
  expect(told).toEqual([
    { type: "open-link", url: "https://example.com/docs" },
  ]);
});

it("tells the window that someone is at work, not each time", async () => {
  const { wrapper } = await start();
  const link = wrapper.get("a[href='#/x']");
  await link.trigger("pointerdown");
  await link.trigger("keydown", { key: "a" });
  await link.trigger("keydown", { key: "b" });
  expect(told).toEqual([{ type: "active" }]);
});
