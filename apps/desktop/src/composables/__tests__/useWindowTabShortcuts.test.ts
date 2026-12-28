import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { defineComponent, shallowRef } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { describe, expect, it, vi } from "vitest";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useOnboardingStore } from "@/stores/onboarding";
import {
  useWindowTabShortcuts,
  WINDOW_TAB_CLOSE_HANDLER_KEY,
  type WindowTabCloseHandler,
} from "../useWindowTabShortcuts";

describe("window close navigation", () => {
  it("closes tabs, clears the route, then closes the window only on the next request", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        // The workspace is the only route, as in the app.
        { path: "/", component: {} },
      ],
    });
    const store = useContentTabsStore();
    const file = store.openFile({
      projectId: "p1",
      folderId: "f1",
      relativePath: "notes.txt",
    });
    await router.push({
      path: "/",
      query: { tab: file.id, sidebar: "files" },
    });
    let requestClose!: () => void;
    let requestNewTab!: () => void;
    const unsubscribe = vi.fn();
    const unsubscribeNewTab = vi.fn();
    const closeWindow = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        closeWindow,
        onNewTabRequested: (listener: () => void) => {
          requestNewTab = listener;
          return unsubscribeNewTab;
        },
        onCloseTabRequested: (listener: () => void) => {
          requestClose = listener;
          return unsubscribe;
        },
      },
    });
    const wrapper = mount(
      defineComponent({
        setup() {
          useWindowTabShortcuts();
          return () => null;
        },
      }),
      { global: { plugins: [pinia, router] } },
    );
    requestClose();
    expect(store.tabs.map((tab) => tab.id)).toEqual(["session-1"]);
    await flushPromises();
    expect(router.currentRoute.value.query.tab).toBe("session-1");
    requestClose();
    await flushPromises();
    expect(store.tabs).toEqual([]);
    expect(router.currentRoute.value.query).toEqual({ sidebar: "files" });
    expect(closeWindow).not.toHaveBeenCalled();
    requestClose();
    expect(closeWindow).toHaveBeenCalledTimes(1);
    requestNewTab();
    await flushPromises();
    const firstDraft = router.currentRoute.value.query.tab;
    expect(store.tabs).toHaveLength(1);
    requestNewTab();
    await flushPromises();
    expect(store.tabs).toHaveLength(2);
    expect(router.currentRoute.value.query.tab).not.toBe(firstDraft);
    wrapper.unmount();
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(unsubscribeNewTab).toHaveBeenCalledOnce();
  });

  it("leaves the tabs below the first-run setup alone and closes the window", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/", component: {} }],
    });
    await router.push({ path: "/", query: { tab: "session-1" } });
    let requestClose!: () => void;
    let requestNewTab!: () => void;
    const closeWindow = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        closeWindow,
        onNewTabRequested: (listener: () => void) => {
          requestNewTab = listener;
          return () => undefined;
        },
        onCloseTabRequested: (listener: () => void) => {
          requestClose = listener;
          return () => undefined;
        },
      },
    });
    const wrapper = mount(
      defineComponent({
        setup() {
          useWindowTabShortcuts();
          return () => null;
        },
      }),
      { global: { plugins: [pinia, router] } },
    );
    const store = useContentTabsStore();
    const before = store.tabs.map((tab) => tab.id);
    useOnboardingStore().isCovering = true;
    requestNewTab();
    requestClose();
    await flushPromises();
    expect(store.tabs.map((tab) => tab.id)).toEqual(before);
    expect(closeWindow).toHaveBeenCalledOnce();
    wrapper.unmount();
  });

  it("delegates project close shortcuts to the registered tab close handler", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/", component: {} }],
    });
    await router.push({ path: "/", query: { tab: "session-1" } });

    let requestClose!: () => void;
    const closeTab = vi.fn<WindowTabCloseHandler>();
    const closeTabHandler = shallowRef<WindowTabCloseHandler | null>(closeTab);
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onNewTabRequested: () => () => undefined,
        onCloseTabRequested: (listener: () => void) => {
          requestClose = listener;
          return () => undefined;
        },
        closeWindow: vi.fn().mockResolvedValue(undefined),
      },
    });

    const wrapper = mount(
      defineComponent({
        setup() {
          useWindowTabShortcuts();
          return () => null;
        },
      }),
      {
        global: {
          plugins: [pinia, router],
          provide: {
            [WINDOW_TAB_CLOSE_HANDLER_KEY as symbol]: closeTabHandler,
          },
        },
      },
    );

    requestClose();
    expect(closeTab).toHaveBeenCalledExactlyOnceWith("session-1");
    expect(useContentTabsStore().tabs).toHaveLength(1);
    wrapper.unmount();
  });

  it("switches tabs with Cmd+Option+Left and Right or Cmd+[ and ], wrapping around", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/", component: {} }],
    });
    const store = useContentTabsStore();
    const first = store.tabs[0];
    const second = store.openFile({
      projectId: "p1",
      folderId: "f1",
      relativePath: "a.txt",
    });
    const third = store.openFile({
      projectId: "p1",
      folderId: "f1",
      relativePath: "b.txt",
    });
    await router.push({ path: "/", query: { tab: first.id } });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onNewTabRequested: () => () => undefined,
        onCloseTabRequested: () => () => undefined,
        closeWindow: vi.fn().mockResolvedValue(undefined),
      },
    });
    const wrapper = mount(
      defineComponent({
        setup() {
          useWindowTabShortcuts();
          return () => null;
        },
      }),
      { global: { plugins: [pinia, router] } },
    );
    const press = async (key: string, init: KeyboardEventInit) => {
      const event = new KeyboardEvent("keydown", {
        key,
        cancelable: true,
        ...init,
      });
      window.dispatchEvent(event);
      await flushPromises();
      return event;
    };

    expect(
      (await press("ArrowRight", { metaKey: true, altKey: true }))
        .defaultPrevented,
    ).toBe(true);
    expect(router.currentRoute.value.query.tab).toBe(second.id);
    await press("ArrowRight", { ctrlKey: true, altKey: true });
    expect(router.currentRoute.value.query.tab).toBe(third.id);
    await press("ArrowRight", { metaKey: true, altKey: true });
    expect(router.currentRoute.value.query.tab).toBe(first.id);
    await press("ArrowLeft", { metaKey: true, altKey: true });
    expect(router.currentRoute.value.query.tab).toBe(third.id);
    const plain = await press("ArrowLeft", { metaKey: true });
    expect(plain.defaultPrevented).toBe(false);
    expect(router.currentRoute.value.query.tab).toBe(third.id);

    const bracket = (key: string, init: KeyboardEventInit) =>
      press(key, {
        code: key === "[" ? "BracketLeft" : "BracketRight",
        ...init,
      });
    expect((await bracket("]", { metaKey: true })).defaultPrevented).toBe(true);
    expect(router.currentRoute.value.query.tab).toBe(first.id);
    await bracket("[", { ctrlKey: true });
    expect(router.currentRoute.value.query.tab).toBe(third.id);
    await bracket("[", { metaKey: true });
    expect(router.currentRoute.value.query.tab).toBe(second.id);
    for (const init of [
      {},
      { metaKey: true, shiftKey: true },
      { metaKey: true, altKey: true },
    ]) {
      expect((await bracket("[", init)).defaultPrevented).toBe(false);
    }
    expect(router.currentRoute.value.query.tab).toBe(second.id);
    wrapper.unmount();
  });

  it("jumps to a numbered tab with Cmd+1..9 and reopens a closed tab with Cmd+Shift+T", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/", component: {} }],
    });
    const store = useContentTabsStore();
    const first = store.tabs[0];
    const second = store.openFile({
      projectId: "p1",
      folderId: "f1",
      relativePath: "a.txt",
    });
    const third = store.openFile({
      projectId: "p1",
      folderId: "f1",
      relativePath: "b.txt",
    });
    store.keepTab(second.id);
    await router.push({ path: "/", query: { tab: first.id } });
    Object.defineProperty(window, "pine", {
      configurable: true,
      value: {
        onNewTabRequested: () => () => undefined,
        onCloseTabRequested: () => () => undefined,
        closeWindow: vi.fn().mockResolvedValue(undefined),
      },
    });
    const wrapper = mount(
      defineComponent({
        setup() {
          useWindowTabShortcuts();
          return () => null;
        },
      }),
      { global: { plugins: [pinia, router] } },
    );
    const press = async (key: string, init: KeyboardEventInit) => {
      const event = new KeyboardEvent("keydown", {
        key,
        cancelable: true,
        ...init,
      });
      window.dispatchEvent(event);
      await flushPromises();
      return event;
    };

    await press("2", { metaKey: true });
    expect(router.currentRoute.value.query.tab).toBe(second.id);
    await press("9", { ctrlKey: true });
    expect(router.currentRoute.value.query.tab).toBe(third.id);
    // No fifth tab: the key is left alone.
    expect((await press("5", { metaKey: true })).defaultPrevented).toBe(false);
    expect(router.currentRoute.value.query.tab).toBe(third.id);

    store.close(second.id, third.id);
    expect(store.tabs.map((tab) => tab.id)).toEqual([first.id, third.id]);
    await press("T", { metaKey: true, shiftKey: true });
    expect(store.tabs.map((tab) => tab.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);
    expect(router.currentRoute.value.query.tab).toBe(second.id);
    wrapper.unmount();
  });
});
