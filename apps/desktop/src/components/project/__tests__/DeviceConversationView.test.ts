import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { defineComponent, h, nextTick } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import type { DeviceConversations } from "@/shared/deviceConversations";
import {
  toFrameEnvelope,
  type DeviceFrameMessage,
  type DeviceFrameState,
} from "@/shared/deviceFrame";
import { useAccountSyncStore } from "@/stores/accountSync";
import { useAppearanceStore } from "@/stores/appearance";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useDeviceOpeningStore } from "@/stores/deviceOpening";
import { accountFlagValues } from "@/shared/accountFlags";
import DeviceConversationView from "../DeviceConversationView.vue";

vi.mock("vue-sonner", () => ({
  toast: { error: vi.fn(), warning: vi.fn() },
}));
enableAutoUnmount(afterEach);

const studio = { id: "b", name: "Studio", kind: "desktop" as const };
const origin = "pine-device://b";
let known: DeviceConversations;
let announce: (devices: DeviceConversations[]) => void;
const api = {
  list: vi.fn(() => Promise.resolve([known])),
  onChanged: vi.fn((listener: typeof announce) => {
    announce = listener;
    return () => undefined;
  }),
  hold: vi.fn(() => Promise.resolve(known)),
  release: vi.fn(() => Promise.resolve()),
  retry: vi.fn(() => Promise.resolve()),
  use: vi.fn(() => Promise.resolve()),
};
const moves = {
  onChanged: vi.fn(),
  sendDraft: vi.fn(),
  environments: vi.fn(),
  move: vi.fn(),
};
const openExternalUrl = vi.fn(() => Promise.resolve());

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  vi.clearAllMocks();
  setActivePinia(createPinia());
  known = {
    deviceId: "b",
    name: "Studio",
    kind: "desktop",
    origin,
    connection: { state: "connected" },
    canEmbed: "yes",
    conversations: [],
  };
  moves.sendDraft.mockImplementation((draft: unknown) => {
    // As the bridge does, which refuses a reactive object.
    structuredClone(draft);
    return Promise.resolve({ ok: true, opening: "o", left: [] });
  });
  moves.environments.mockResolvedValue({
    environments: [
      { id: "a", name: "MacBook", kind: "desktop", isThisDevice: true },
      { ...studio, isThisDevice: false },
      { id: "c", name: "Mini", kind: "desktop", isThisDevice: false },
    ],
  });
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      deviceConversations: api,
      sessionMoves: moves,
      openExternalUrl,
      accountFlags: {
        get: () => Promise.resolve(accountFlagValues({ cloud: true })),
        onChanged: () => () => undefined,
      },
    },
  });
});

/** The tab as the window shows it, which follows the store. */
function show(tabId: string, active = true) {
  const i18n = createAppI18n("en-US");
  const Host = defineComponent({
    props: { active: { type: Boolean, default: true } },
    setup: (props) => () => {
      const tab = useContentTabsStore().tabs.find(({ id }) => id === tabId);
      return tab?.kind === "device"
        ? h(DeviceConversationView, { tab, active: props.active })
        : h("p", "here");
    },
  });
  const wrapper = mount(Host, {
    props: { active },
    attachTo: document.body,
    global: { plugins: [i18n] },
  });
  const frame = () => wrapper.find("iframe").element as HTMLIFrameElement;
  const told: { message: unknown; origin: string }[] = [];
  let contentWindow: { postMessage: unknown } | undefined;
  const ready = () => {
    contentWindow ??= {
      postMessage: (data: { message: unknown }, to: string) =>
        told.push({ message: data.message, origin: to }),
    };
    Object.defineProperty(frame(), "contentWindow", {
      configurable: true,
      value: contentWindow,
    });
  };
  const say = async (
    message: DeviceFrameMessage,
    from: { origin?: string; source?: unknown } = {},
  ) => {
    ready();
    const event = new MessageEvent("message", {
      data: toFrameEnvelope(message),
      origin: from.origin ?? origin,
    });
    Object.defineProperty(event, "source", {
      value: from.source ?? contentWindow,
    });
    window.dispatchEvent(event);
    await flushPromises();
  };
  const use = () =>
    Object.defineProperty(document, "activeElement", {
      configurable: true,
      get: () => frame(),
    });
  return { wrapper, frame, told, say, use, i18n };
}
afterEach(() => {
  Reflect.deleteProperty(document, "activeElement");
});

const stateOf = (more: Partial<DeviceFrameState> = {}): DeviceFrameMessage => ({
  type: "state",
  state: { status: "idle", isDraftEmpty: true, projectId: "there", ...more },
});

function openConversation(sessionId = "s") {
  return useContentTabsStore().openOnDevice(studio, {
    sessionId,
    projectId: "there",
  }).id;
}

async function connect(connection: DeviceConversations["connection"]) {
  known = { ...known, connection };
  announce([known]);
  await flushPromises();
}

describe("showing a conversation", () => {
  it("connects first, then loads the page and says what to show", async () => {
    known.connection = { state: "connecting" };
    const id = openConversation();
    const view = show(id);
    await flushPromises();
    expect(api.hold).toHaveBeenCalledWith({ deviceId: "b", holder: id });
    expect(view.wrapper.find("iframe").exists()).toBe(false);
    expect(view.wrapper.text()).toContain("Opening on Studio");
    await connect({ state: "connected" });
    expect(view.frame().getAttribute("src")).toBe(`${origin}/#/conversation`);
    expect(view.frame().getAttribute("sandbox")).not.toMatch(/popups|top-nav/);
    await view.say({ type: "ready" });
    expect(view.told.map(({ message }) => message)).toEqual([
      {
        type: "settings",
        settings: expect.objectContaining({
          locale: "en-US",
          isShown: true,
          device: { name: "Studio", kind: "desktop" },
        }) as unknown,
      },
      {
        type: "show",
        target: { kind: "session", projectId: "there", sessionId: "s" },
      },
    ]);
    expect(new Set(view.told.map((entry) => entry.origin))).toEqual(
      new Set([origin]),
    );
    await view.say(stateOf({ sessionId: "s", title: "Report" }));
    expect(
      view.wrapper.find('[data-slot="device-frame-notice"]').exists(),
    ).toBe(false);
    expect(useContentTabsStore().tabs.at(-1)).toMatchObject({
      label: "Report",
    });
    view.wrapper.unmount();
    expect(api.release).toHaveBeenCalledWith(id);
  });

  it("loads no page before the device knows of the tab", async () => {
    let answer = () => {};
    api.hold.mockImplementationOnce(
      () => new Promise((resolve) => (answer = () => resolve(known))),
    );
    const view = show(openConversation());
    // The list alone says that the device is connected.
    await connect({ state: "connected" });
    expect(view.wrapper.find("iframe").exists()).toBe(false);
    answer();
    await flushPromises();
    expect(view.wrapper.find("iframe").exists()).toBe(true);
  });

  it("ignores messages from anywhere else", async () => {
    const view = show(openConversation());
    await flushPromises();
    await view.say({ type: "ready" }, { origin: "https://example.com" });
    await view.say({ type: "ready" }, { source: {} });
    expect(view.told).toEqual([]);
  });

  it("follows theme, language, font size and being in front", async () => {
    const view = show(openConversation());
    await flushPromises();
    await view.say({ type: "ready" });
    const last = () =>
      (view.told.at(-1)!.message as { settings: Record<string, unknown> })
        .settings;
    useAppearanceStore().setThemePreference("dark");
    await nextTick();
    expect(last().colorScheme).toBe("dark");
    view.i18n.global.locale.value = "zh-CN";
    await nextTick();
    expect(last().locale).toBe("zh-CN");
    await view.wrapper.setProps({ active: false });
    expect(last().isShown).toBe(false);
  });

  it("keeps the page and what is typed there while it reconnects", async () => {
    const view = show(openConversation());
    await flushPromises();
    await view.say({ type: "ready" });
    await view.say(stateOf({ sessionId: "s", isDraftEmpty: false }));
    const page = view.frame();
    await connect({ state: "reconnecting" });
    expect(view.wrapper.text()).toContain("Reconnecting to Studio");
    await connect({ state: "failed", problem: "offline" });
    expect(view.wrapper.text()).toContain("Can’t reach Studio");
    await view.wrapper.get("button").trigger("click");
    expect(api.retry).toHaveBeenCalledWith("b");
    await connect({ state: "connected" });
    expect(view.frame()).toBe(page);
    expect(
      view.wrapper.find('[data-slot="device-frame-interruption"]').exists(),
    ).toBe(false);
  });

  it("shows the digits to compare, and why it fails", async () => {
    known.connection = { state: "confirming", code: "123456" };
    const view = show(openConversation());
    await flushPromises();
    expect(view.wrapper.text()).toContain("123456");
    await connect({ state: "failed", problem: "declined" });
    expect(view.wrapper.text()).toContain("Not allowed");
    expect(view.wrapper.text()).toContain("Try again");
  });

  it("offers a window of its own when Pine there is too old", async () => {
    known.canEmbed = "no";
    const view = show(openConversation());
    await flushPromises();
    expect(view.wrapper.find("iframe").exists()).toBe(false);
    expect(view.wrapper.text()).toContain("Open in its own window");
  });

  it("waits for a conversation that has not arrived there yet", async () => {
    const { id } = useContentTabsStore().openOnDevice(studio, {
      sessionId: "s",
    });
    const view = show(id);
    await flushPromises();
    expect(view.wrapper.text()).toContain("Waiting for Studio");
    known = {
      ...known,
      conversations: [{ sessionId: "s", projectId: "there" } as never],
    };
    await connect({ state: "connected" });
    expect(view.wrapper.find("iframe").exists()).toBe(true);
  });
});

describe("what the page may ask of the window", () => {
  async function ready() {
    const view = show(openConversation());
    await flushPromises();
    await view.say({ type: "ready" });
    await view.say(stateOf({ sessionId: "s" }));
    return view;
  }
  const shortcut = (key: string): DeviceFrameMessage => ({
    type: "shortcut",
    shortcut: {
      key,
      code: "",
      metaKey: true,
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
    },
  });

  it("passes on the window's keys and links, only while it is in use", async () => {
    const view = await ready();
    const pressed: string[] = [];
    const listen = (event: KeyboardEvent) => pressed.push(event.key);
    window.addEventListener("keydown", listen);
    const link = { type: "open-link", url: "https://example.com/" } as const;
    await view.say(shortcut("k"));
    await view.say(link);
    expect(pressed).toEqual([]);
    expect(openExternalUrl).not.toHaveBeenCalled();
    view.use();
    await view.say(shortcut("k"));
    await view.say(shortcut("q"));
    await view.say(link);
    window.removeEventListener("keydown", listen);
    expect(pressed).toEqual(["k"]);
    expect(openExternalUrl).toHaveBeenCalledExactlyOnceWith(link.url);
  });

  it("closes the window's popovers when it is clicked", async () => {
    const view = await ready();
    const outside = vi.fn();
    document.addEventListener("pointerdown", outside);
    view.use();
    window.dispatchEvent(new Event("blur"));
    document.removeEventListener("pointerdown", outside);
    expect(outside).toHaveBeenCalledOnce();
  });

  const menu = (neverAsks = false): DeviceFrameMessage => ({
    type: "open-environments",
    anchor: { x: 10, y: 20, width: 30, height: 10 },
    neverAsks,
  });
  const item = (id: string) =>
    document.querySelector<HTMLElement>(`[data-environment="${id}"]`);

  it("opens this window's menu, which moves the conversation", async () => {
    moves.move.mockResolvedValue({ ok: true });
    const view = await ready();
    view.use();
    await view.say(menu(true));
    await flushPromises();
    Reflect.deleteProperty(document, "activeElement");
    expect(moves.environments).toHaveBeenLastCalledWith({
      projectId: "there",
      sessionId: "s",
      onDevice: "b",
    });
    expect(item("b")!.getAttribute("aria-checked")).toBe("true");
    document
      .querySelector('[data-slot="environment-move"]')!
      .dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
    await flushPromises();
    expect(item("a")!.textContent).toContain("This device");
    item("c")!.click();
    await flushPromises();
    expect(moves.move).toHaveBeenCalledExactlyOnceWith({
      projectId: "there",
      sessionId: "s",
      deviceId: "c",
      endsTasks: true,
      onDevice: "b",
    });
    expect(useContentTabsStore().tabs.at(-1)).toMatchObject({
      kind: "device",
      device: { id: "c" },
      sessionId: "s",
    });
  });

  it("does not offer to stop a run there", async () => {
    moves.environments.mockResolvedValue({
      environments: [{ ...studio, isThisDevice: false }],
      blocker: "running",
    });
    const view = await ready();
    view.use();
    await view.say(menu());
    await flushPromises();
    expect(
      document.querySelector('[data-slot="environment-blocker"]')!.textContent,
    ).toContain("Wait for the current response");
    expect(document.querySelector('[data-slot="environment-fix"]')).toBeNull();
  });

  it("lets a draft leave only while it is empty", async () => {
    const tabs = useContentTabsStore();
    const { id } = tabs.tabs[0];
    tabs.sendDraftTo(id, studio);
    const view = show(id);
    await flushPromises();
    await view.say({ type: "ready" });
    await view.say(stateOf({ isDraftEmpty: false }));
    view.use();
    await view.say(menu());
    await flushPromises();
    expect(item("a")!.getAttribute("aria-disabled")).toBe("true");
    expect(document.body.textContent).toContain("Pick another device before");
    await view.say(stateOf());
    Reflect.deleteProperty(document, "activeElement");
    item("a")!.click();
    await flushPromises();
    expect(tabs.tabs[0]).toMatchObject({ id, kind: "session", state: "draft" });
  });
});

describe("a draft", () => {
  const attachment = { path: "/a.txt", name: "a.txt" } as never;
  function start() {
    const tabs = useContentTabsStore();
    const { id } = tabs.tabs[0];
    useDeviceOpeningStore().keepText(id, "Hello");
    tabs.setAttachments(id, [attachment]);
    tabs.setDraftApprovalMode(id, "autonomous");
    tabs.sendDraftTo(id, studio);
    return { tabs, id, view: show(id) };
  }

  it("goes along with text, files and mode, and becomes the conversation", async () => {
    const { tabs, id, view } = start();
    await flushPromises();
    expect(moves.sendDraft).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        deviceId: "b",
        text: "Hello",
        approvalMode: "autonomous",
        attachments: [attachment],
      }),
    );
    expect(tabs.attachmentsFor(id)).toEqual([]);
    await view.say({ type: "ready" });
    expect(view.told.at(-1)!.message).toEqual({
      type: "show",
      target: { kind: "draft", opening: "o" },
    });
    await view.say(stateOf({ sessionId: "s", status: "running" }));
    expect(tabs.tabs[0]).toMatchObject({ sessionId: "s" });
    // The page loads again.
    await view.say({ type: "ready" });
    expect(view.told.at(-1)!.message).toMatchObject({
      target: { kind: "session", sessionId: "s" },
    });
  });

  it("is not lost when the device does not take it", async () => {
    moves.sendDraft.mockResolvedValue({ ok: false, problem: "failed" });
    const { tabs, id, view } = start();
    await flushPromises();
    expect(view.wrapper.text()).toContain("It’s still here");
    await view.wrapper.get("button").trigger("click");
    expect(tabs.tabs[0]).toMatchObject({ kind: "session", state: "draft" });
    expect(tabs.attachmentsFor(id)).toEqual([attachment]);
    expect(useDeviceOpeningStore().takeText(id)).toBe("Hello");
  });
});

describe("Pine Cloud", () => {
  const cloudDevice = {
    id: "b",
    name: "Pine Cloud",
    kind: "cloud" as const,
  };
  beforeEach(() => {
    known = {
      ...known,
      kind: "cloud",
      name: "Pine Cloud",
      cloud: { state: "asleep" },
    };
  });
  async function machine(cloud: DeviceConversations["cloud"]) {
    known = { ...known, cloud };
    announce([known]);
    await flushPromises();
  }
  const open = () =>
    useContentTabsStore().openOnDevice(cloudDevice, {
      sessionId: "s",
      projectId: "there",
    }).id;

  it("is woken first, and says so", async () => {
    const view = show(open());
    await flushPromises();
    expect(view.wrapper.find("iframe").exists()).toBe(false);
    expect(view.wrapper.text()).toContain("Waking Pine Cloud");
    await machine({ state: "awake" });
    expect(view.wrapper.find("iframe").exists()).toBe(true);
  });

  it.each([
    ["empty", "Octavo allowance used up"],
    ["failed", "Pine Cloud couldn't start"],
  ] as const)("says why it does not start: %s", async (state, text) => {
    known.cloud = { state };
    const view = show(open());
    await flushPromises();
    expect(view.wrapper.text()).toContain(text);
    await view.wrapper.get("button").trigger("click");
    expect(api.retry).toHaveBeenCalledWith("b");
  });

  it("keeps its page while it sleeps, and wakes when that is used", async () => {
    known.cloud = { state: "awake" };
    const view = show(open());
    await flushPromises();
    await view.say(stateOf({ sessionId: "s" }));
    const pill = () =>
      view.wrapper.find('[data-slot="device-frame-interruption"]');
    await machine({ state: "asleep" });
    expect(pill().exists()).toBe(false);
    expect(view.wrapper.find("iframe").exists()).toBe(true);
    // Only the page the person is using may keep it awake.
    await view.say({ type: "active" });
    expect(api.use).not.toHaveBeenCalled();
    view.use();
    await view.say({ type: "active" });
    expect(api.use).toHaveBeenCalledWith("b");
    await machine({ state: "waking" });
    expect(pill().text()).toContain("Waking Pine Cloud");
    await machine({ state: "empty" });
    expect(pill().text()).toContain("allowance is used up");
    expect(pill().text()).toContain("Try again");
    await machine({ state: "awake", isLocked: true });
    expect(pill().text()).toContain("can’t open your synced projects");
    await pill().get("button").trigger("click");
    expect(useAccountSyncStore().settingsRequests).toBe(1);
    await machine({ state: "awake" });
    expect(pill().exists()).toBe(false);
  });

  it("does not speak of opening Pine there when it cannot be asked", async () => {
    api.hold.mockRejectedValueOnce(new Error("gone"));
    const view = show(open());
    await flushPromises();
    expect(view.wrapper.text()).toContain("Pine Cloud can’t be reached");
    expect(view.wrapper.text()).not.toContain("with Pine open");
  });
});
