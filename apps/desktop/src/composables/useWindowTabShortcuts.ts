import { useEventListener } from "@vueuse/core";
import {
  inject,
  onMounted,
  onUnmounted,
  type InjectionKey,
  type Ref,
} from "vue";
import { useContentTabNavigation } from "./useContentTabNavigation";
import { isConversationFrame } from "@/lib/conversationFrame";
import { useContentTabsStore } from "@/stores/contentTabs";
import { useOnboardingStore } from "@/stores/onboarding";

export type WindowTabCloseHandler = (tabId: string) => void;
export const WINDOW_TAB_CLOSE_HANDLER_KEY: InjectionKey<
  Ref<WindowTabCloseHandler | null>
> = Symbol("window-tab-close-handler");

export function useWindowTabShortcuts(): void {
  // The window around a frame has the tabs, and the frame passes the keys on.
  if (isConversationFrame()) return;
  const navigation = useContentTabNavigation();
  const tabs = useContentTabsStore();
  const onboarding = useOnboardingStore();
  const closeTabHandler = inject(WINDOW_TAB_CLOSE_HANDLER_KEY);
  let unsubscribe: (() => void) | undefined;
  let unsubscribeNewTab: (() => void) | undefined;
  onMounted(() => {
    unsubscribeNewTab = window.pine.onNewTabRequested(() => {
      if (onboarding.isCovering) return;
      navigation.activate(tabs.createSessionTab({ reuseDraft: false }).id);
    });
    unsubscribe = window.pine.onCloseTabRequested(() => {
      // The setup hides the tabs, so closing means the window.
      if (navigation.activeTab.value && !onboarding.isCovering) {
        const tabId = navigation.activeTabId.value;
        if (closeTabHandler?.value) closeTabHandler.value(tabId);
        else void navigation.close(tabId);
      } else {
        void window.pine.closeWindow();
      }
    });
  });
  // ⌘⌥← / ⌘⌥→ and ⌘[ / ⌘] step through the tabs, wrapping at either end.
  // The brackets match by physical key, so layouts that type them with
  // Option/AltGr reach them from the same keys.
  useEventListener(window, "keydown", (event: KeyboardEvent) => {
    const step = event.altKey
      ? event.key === "ArrowLeft"
        ? -1
        : event.key === "ArrowRight"
          ? 1
          : 0
      : event.code === "BracketLeft"
        ? -1
        : event.code === "BracketRight"
          ? 1
          : 0;
    if (
      !step ||
      !(event.metaKey || event.ctrlKey) ||
      event.shiftKey ||
      event.defaultPrevented
    )
      return;
    const list = tabs.tabs;
    if (list.length < 2) return;
    event.preventDefault();
    const index = list.findIndex(
      (tab) => tab.id === navigation.activeTabId.value,
    );
    const next = list[(index + step + list.length) % list.length];
    if (next) navigation.activate(next.id);
  });
  // ⌘⇧T brings back the last closed tab; ⌘1–⌘8 jump to that tab and ⌘9 to
  // the last one, as in browsers.
  useEventListener(window, "keydown", (event: KeyboardEvent) => {
    if (
      !(event.metaKey || event.ctrlKey) ||
      event.altKey ||
      event.defaultPrevented
    )
      return;
    if (event.shiftKey) {
      if (event.key.toLowerCase() !== "t") return;
      event.preventDefault();
      navigation.reopenClosedTab();
      return;
    }
    if (!/^[1-9]$/.test(event.key)) return;
    const list = tabs.tabs;
    const target =
      event.key === "9" ? list.at(-1) : list[Number(event.key) - 1];
    if (!target) return;
    event.preventDefault();
    navigation.activate(target.id);
  });
  onUnmounted(() => {
    unsubscribe?.();
    unsubscribeNewTab?.();
  });
}
