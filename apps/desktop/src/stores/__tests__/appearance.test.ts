import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  COMPOSER_GLOW_STORAGE_KEY,
  STARTUP_ANIMATION_STORAGE_KEY,
  FONT_SIZE_STORAGE_KEY,
  INVERT_DOCUMENTS_STORAGE_KEY,
  PINE_COLOR_THEME_STORAGE_KEY,
  SIDEBAR_VIBRANCY_STORAGE_KEY,
  READING_FONT_STORAGE_KEY,
  SHOW_COST_STORAGE_KEY,
  SWIPE_GESTURES_STORAGE_KEY,
  useAppearanceStore,
} from "../appearance";
import { scaledPx } from "@/lib/fontScale";

const setSidebarVibrancy = vi.fn().mockResolvedValue({ applied: true });
const setThemeSource = vi.fn().mockResolvedValue(undefined);

interface MutablePineWindow {
  pine?: {
    platform: string;
    setSidebarVibrancy: typeof setSidebarVibrancy;
    setThemeSource: typeof setThemeSource;
  };
}

function installPineApi(platform: string | undefined): void {
  const pineWindow = window as unknown as MutablePineWindow;
  if (platform === undefined) {
    delete pineWindow.pine;
    return;
  }
  pineWindow.pine = { platform, setSidebarVibrancy, setThemeSource };
}

describe("appearance store", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.style.fontSize = "";
    document.documentElement.className = "";
    setSidebarVibrancy.mockClear();
    installPineApi(undefined);
    setActivePinia(createPinia());
  });

  it("uses neutral until another color theme is chosen", () => {
    expect(useAppearanceStore().pineColorTheme).toBe("neutral");

    useAppearanceStore().setPineColorTheme("olive");
    setActivePinia(createPinia());
    expect(useAppearanceStore().pineColorTheme).toBe("olive");
  });

  it("moves a stored olive theme to neutral once", () => {
    window.localStorage.setItem(PINE_COLOR_THEME_STORAGE_KEY, "olive");
    expect(useAppearanceStore().pineColorTheme).toBe("neutral");

    useAppearanceStore().setPineColorTheme("olive");
    setActivePinia(createPinia());
    expect(useAppearanceStore().pineColorTheme).toBe("olive");
  });

  it("keeps other stored color themes", () => {
    window.localStorage.setItem(PINE_COLOR_THEME_STORAGE_KEY, "blue");
    expect(useAppearanceStore().pineColorTheme).toBe("blue");
  });

  it("restores and toggles the sidebar vibrancy effect on macOS", () => {
    installPineApi("darwin");
    window.localStorage.setItem(SIDEBAR_VIBRANCY_STORAGE_KEY, "true");

    const store = useAppearanceStore();
    store.initialize();

    expect(store.supportsSidebarVibrancy).toBe(true);
    expect(store.sidebarVibrancy).toBe(true);
    expect(
      document.documentElement.classList.contains("sidebar-vibrancy"),
    ).toBe(true);
    expect(setSidebarVibrancy).toHaveBeenCalledWith({ enabled: true });

    store.setSidebarVibrancy(false);

    expect(store.sidebarVibrancy).toBe(false);
    expect(
      document.documentElement.classList.contains("sidebar-vibrancy"),
    ).toBe(false);
    expect(window.localStorage.getItem(SIDEBAR_VIBRANCY_STORAGE_KEY)).toBe(
      "false",
    );
    expect(setSidebarVibrancy).toHaveBeenCalledWith({ enabled: false });
  });

  it("turns sidebar vibrancy on by default and keeps it off once turned off", () => {
    installPineApi("darwin");
    const store = useAppearanceStore();
    store.initialize();
    expect(store.sidebarVibrancy).toBe(true);
    expect(setSidebarVibrancy).toHaveBeenCalledWith({ enabled: true });

    store.setSidebarVibrancy(false);
    setActivePinia(createPinia());
    const restored = useAppearanceStore();
    restored.initialize();
    expect(restored.sidebarVibrancy).toBe(false);
  });

  it("switches users who turned sidebar vibrancy off back on exactly once", () => {
    installPineApi("darwin");
    window.localStorage.setItem(SIDEBAR_VIBRANCY_STORAGE_KEY, "false");

    const store = useAppearanceStore();
    store.initialize();
    expect(store.sidebarVibrancy).toBe(true);

    store.setSidebarVibrancy(false);
    setActivePinia(createPinia());
    const restored = useAppearanceStore();
    restored.initialize();
    expect(restored.sidebarVibrancy).toBe(false);
  });

  it("ignores the sidebar vibrancy preference on other platforms", () => {
    installPineApi("win32");
    window.localStorage.setItem(SIDEBAR_VIBRANCY_STORAGE_KEY, "true");

    const store = useAppearanceStore();
    store.initialize();

    expect(store.supportsSidebarVibrancy).toBe(false);
    expect(store.sidebarVibrancy).toBe(false);
    expect(
      document.documentElement.classList.contains("sidebar-vibrancy"),
    ).toBe(false);
    expect(setSidebarVibrancy).not.toHaveBeenCalled();

    store.setSidebarVibrancy(true);

    expect(store.sidebarVibrancy).toBe(false);
    expect(setSidebarVibrancy).not.toHaveBeenCalled();
  });

  it("makes native materials follow Pine's appearance", () => {
    installPineApi("darwin");
    const store = useAppearanceStore();
    store.initialize();
    expect(setThemeSource).toHaveBeenLastCalledWith("system");
    store.setThemePreference("dark");
    expect(setThemeSource).toHaveBeenLastCalledWith("dark");
  });

  it("keeps the serif transcript font turned on before 0.14.1", () => {
    window.localStorage.setItem("pine.transcript-serif", "true");

    const store = useAppearanceStore();
    store.initialize();

    expect(store.readingFont).toBe(true);
  });

  it("restores and toggles the serif transcript font", () => {
    window.localStorage.setItem(READING_FONT_STORAGE_KEY, "true");

    const store = useAppearanceStore();
    store.initialize();

    expect(store.readingFont).toBe(true);
    expect(document.documentElement.classList.contains("reading-font")).toBe(
      true,
    );

    store.setReadingFont(false);

    expect(store.readingFont).toBe(false);
    expect(document.documentElement.classList.contains("reading-font")).toBe(
      false,
    );
    expect(window.localStorage.getItem(READING_FONT_STORAGE_KEY)).toBe("false");
  });

  it("inverts documents in dark mode unless turned off", () => {
    const store = useAppearanceStore();
    store.setThemePreference("dark");
    expect(store.invertDocuments).toBe(true);
    expect(store.invertsDocuments).toBe(true);

    store.setInvertDocuments(false);
    expect(store.invertsDocuments).toBe(false);
    expect(window.localStorage.getItem(INVERT_DOCUMENTS_STORAGE_KEY)).toBe(
      "false",
    );
    setActivePinia(createPinia());
    expect(useAppearanceStore().invertDocuments).toBe(false);

    const restored = useAppearanceStore();
    restored.setInvertDocuments(true);
    restored.setThemePreference("light");
    expect(restored.invertsDocuments).toBe(false);
  });

  it("shows the working glow unless turned off", () => {
    const store = useAppearanceStore();
    expect(store.composerGlow).toBe(true);

    store.setComposerGlow(false);
    expect(store.composerGlow).toBe(false);
    expect(window.localStorage.getItem(COMPOSER_GLOW_STORAGE_KEY)).toBe(
      "false",
    );
    setActivePinia(createPinia());
    expect(useAppearanceStore().composerGlow).toBe(false);
  });

  it("keeps the startup animation unless turned off", () => {
    const store = useAppearanceStore();
    expect(store.startupAnimation).toBe(true);
    store.setStartupAnimation(false);
    expect(window.localStorage.getItem(STARTUP_ANIMATION_STORAGE_KEY)).toBe(
      "false",
    );
    setActivePinia(createPinia());
    expect(useAppearanceStore().startupAnimation).toBe(false);
  });

  it("matches the user's prompt style unless turned off", () => {
    const store = useAppearanceStore();
    expect(store.replySuggestionStyle).toBe(true);

    store.setReplySuggestionStyle(false);
    expect(store.replySuggestionStyle).toBe(false);
    setActivePinia(createPinia());
    expect(useAppearanceStore().replySuggestionStyle).toBe(false);
  });

  it("shows the cost beside context usage unless turned off", () => {
    const store = useAppearanceStore();
    expect(store.showCost).toBe(true);

    store.setShowCost(false);
    expect(store.showCost).toBe(false);
    expect(window.localStorage.getItem(SHOW_COST_STORAGE_KEY)).toBe("false");
    setActivePinia(createPinia());
    expect(useAppearanceStore().showCost).toBe(false);
  });

  it("opens the wheels by swiping unless turned off", () => {
    const store = useAppearanceStore();
    expect(store.swipeGestures).toBe(true);

    store.setSwipeGestures(false);
    expect(store.swipeGestures).toBe(false);
    setActivePinia(createPinia());
    const restored = useAppearanceStore();
    expect(restored.swipeGestures).toBe(false);
    restored.setSwipeGestures(true);
    expect(restored.swipeGestures).toBe(true);
  });

  it("scales the interface with the stored font size", () => {
    const root = document.documentElement;
    const store = useAppearanceStore();
    store.initialize();
    expect(store.fontSize).toBe(100);
    expect(root.style.fontSize).toBe("");

    store.setFontSize(120);
    expect(root.style.fontSize).toBe("120%");
    expect(scaledPx(50)).toBe(60);
    expect(window.localStorage.getItem(FONT_SIZE_STORAGE_KEY)).toBe("120");

    root.style.fontSize = "";
    setActivePinia(createPinia());
    const restored = useAppearanceStore();
    restored.initialize();
    expect(restored.fontSize).toBe(120);
    expect(root.style.fontSize).toBe("120%");

    restored.setFontSize(100);
    expect(root.style.fontSize).toBe("");
    expect(scaledPx(50)).toBe(50);
  });

  it("ignores a stored font size Pine does not offer", () => {
    for (const value of ["400", "", "large"]) {
      window.localStorage.setItem(FONT_SIZE_STORAGE_KEY, value);
      setActivePinia(createPinia());
      expect(useAppearanceStore().fontSize).toBe(100);
    }
  });

  it("follows a working glow change made in another window", () => {
    type Listener = (key: string, value: string | null) => void;
    const listeners: Listener[] = [];
    const report = (key: string, value: string | null) =>
      listeners.forEach((listener) => listener(key, value));
    const unsubscribe = vi.fn();
    (window as unknown as { pine: unknown }).pine = {
      platform: "linux",
      setSidebarVibrancy,
      setThemeSource,
      preferences: {
        snapshot: {},
        set: vi.fn(),
        remove: vi.fn(),
        onChange: vi.fn((listener: Listener) => {
          listeners.push(listener);
          return unsubscribe;
        }),
      },
    };
    const store = useAppearanceStore();
    store.initialize();
    expect(store.composerGlow).toBe(true);

    report("pine.other", "false");
    expect(store.composerGlow).toBe(true);
    report(COMPOSER_GLOW_STORAGE_KEY, "false");
    expect(store.composerGlow).toBe(false);
    report(COMPOSER_GLOW_STORAGE_KEY, null);
    expect(store.composerGlow).toBe(true);

    report(SHOW_COST_STORAGE_KEY, "false");
    expect(store.showCost).toBe(false);
    report(SHOW_COST_STORAGE_KEY, null);
    expect(store.showCost).toBe(true);

    report(SWIPE_GESTURES_STORAGE_KEY, "false");
    expect(store.swipeGestures).toBe(false);
    report(SWIPE_GESTURES_STORAGE_KEY, null);
    expect(store.swipeGestures).toBe(true);

    report(FONT_SIZE_STORAGE_KEY, "130");
    expect(store.fontSize).toBe(130);
    expect(document.documentElement.style.fontSize).toBe("130%");
    report(FONT_SIZE_STORAGE_KEY, null);
    expect(store.fontSize).toBe(100);
    expect(document.documentElement.style.fontSize).toBe("");
  });
});
