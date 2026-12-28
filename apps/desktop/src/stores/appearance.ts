import { isDesktopClient } from "@/lib/clientRuntime";
import {
  COMPOSER_GLOW_PREFERENCE_KEY,
  FONT_SIZE_PREFERENCE_KEY,
  HELP_GUIDES_PREFERENCE_KEY,
  REPLY_SUGGESTIONS_PREFERENCE_KEY,
  REPLY_SUGGESTION_STYLE_PREFERENCE_KEY,
  SHOW_COST_PREFERENCE_KEY,
  STARTUP_ANIMATION_PREFERENCE_KEY,
  SWIPE_GESTURES_PREFERENCE_KEY,
  SYNCED_UI_PREFERENCE_KEYS,
  TRANSCRIPT_MODE_PREFERENCE_KEY,
} from "@/shared/preferenceStorage";
import { defineStore } from "pinia";
import { computed, ref } from "vue";
import {
  DEFAULT_PINE_COLOR_THEME,
  PROJECT_COLOR_THEMES,
  type ProjectColorTheme,
} from "@/shared/projects";
import {
  preferenceStorage,
  subscribePreference,
} from "@/lib/preferenceStorage";
import {
  applyFontSize,
  DEFAULT_FONT_SIZE,
  parseFontSize,
  type FontSize,
} from "@/lib/fontScale";
import { canFadeWindows } from "@/shared/startupAnimation";
import { useUserProfileStore } from "@/stores/userProfile";

export const THEME_PREFERENCE_STORAGE_KEY = SYNCED_UI_PREFERENCE_KEYS.theme;
export const PINE_COLOR_THEME_STORAGE_KEY =
  SYNCED_UI_PREFERENCE_KEYS.colorTheme;
/** Set once the stored olive theme has been moved to neutral. */
export const PINE_COLOR_THEME_MIGRATED_STORAGE_KEY =
  "pine.color-theme-neutral-migrated";
export const SIDEBAR_VIBRANCY_STORAGE_KEY =
  SYNCED_UI_PREFERENCE_KEYS.sidebarVibrancy;
/** Set once the 0.13.0 migration has turned native sidebar on for everyone. */
export const SIDEBAR_VIBRANCY_MIGRATED_STORAGE_KEY =
  "pine.sidebar-vibrancy-migrated-0.13";
export const SIDEBAR_VIBRANCY_CLASS = "sidebar-vibrancy";
export const READING_FONT_STORAGE_KEY = "pine.reading-font";
export const READING_FONT_CLASS = "reading-font";
/** Before 0.14.1 the reading font was a serif option kept under this key. */
const LEGACY_TRANSCRIPT_SERIF_STORAGE_KEY = "pine.transcript-serif";
export const INVERT_DOCUMENTS_STORAGE_KEY =
  SYNCED_UI_PREFERENCE_KEYS.invertDocuments;
/** The light round the composer while the agent works. */
export const COMPOSER_GLOW_STORAGE_KEY = COMPOSER_GLOW_PREFERENCE_KEY;
export const STARTUP_ANIMATION_STORAGE_KEY = STARTUP_ANIMATION_PREFERENCE_KEY;
export const REPLY_SUGGESTIONS_STORAGE_KEY = REPLY_SUGGESTIONS_PREFERENCE_KEY;
export const REPLY_SUGGESTION_STYLE_STORAGE_KEY =
  REPLY_SUGGESTION_STYLE_PREFERENCE_KEY;
export const HELP_GUIDES_STORAGE_KEY = HELP_GUIDES_PREFERENCE_KEY;
export const SHOW_COST_STORAGE_KEY = SHOW_COST_PREFERENCE_KEY;
export const SWIPE_GESTURES_STORAGE_KEY = SWIPE_GESTURES_PREFERENCE_KEY;
export const TRANSCRIPT_MODE_STORAGE_KEY = TRANSCRIPT_MODE_PREFERENCE_KEY;
export const FONT_SIZE_STORAGE_KEY = FONT_SIZE_PREFERENCE_KEY;

/**
 * How the transcript shows the agent's work. Verbose shows every thinking
 * run, tool call and reply text as it streams; standard folds the work before
 * the final answer into one block.
 */
export type TranscriptMode = "verbose" | "standard";

/** Standard unless the user chose verbose. */
function parseTranscriptMode(value: string | null): TranscriptMode {
  return value === "verbose" ? "verbose" : "standard";
}

export type ColorScheme = "light" | "dark";
export type ThemePreference = "system" | ColorScheme;

export function isProjectColorTheme(
  value: string | null,
): value is ProjectColorTheme {
  return (
    typeof value === "string" &&
    PROJECT_COLOR_THEMES.includes(value as ProjectColorTheme)
  );
}

export function isThemePreference(
  value: string | null,
): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function readStoredThemePreference(): ThemePreference {
  try {
    const storedPreference = preferenceStorage.getItem(
      THEME_PREFERENCE_STORAGE_KEY,
    );
    return isThemePreference(storedPreference) ? storedPreference : "system";
  } catch {
    return "system";
  }
}

/**
 * Olive used to be labelled "Pine Default", so a stored olive meant "use the
 * default". Move it to neutral once; olive chosen afterwards is kept. The
 * marker is written even when nothing is stored, so a later olive pick by a
 * new user is not migrated either.
 */
function migratePineColorThemeOnce(): void {
  try {
    if (
      preferenceStorage.getItem(PINE_COLOR_THEME_MIGRATED_STORAGE_KEY) !== null
    ) {
      return;
    }
    if (preferenceStorage.getItem(PINE_COLOR_THEME_STORAGE_KEY) === "olive") {
      preferenceStorage.setItem(
        PINE_COLOR_THEME_STORAGE_KEY,
        DEFAULT_PINE_COLOR_THEME,
      );
    }
    preferenceStorage.setItem(PINE_COLOR_THEME_MIGRATED_STORAGE_KEY, "true");
  } catch {
    // Without storage the default (neutral) already applies.
  }
}

function readStoredPineColorTheme(): ProjectColorTheme {
  migratePineColorThemeOnce();
  try {
    const storedTheme = preferenceStorage.getItem(PINE_COLOR_THEME_STORAGE_KEY);
    return isProjectColorTheme(storedTheme)
      ? storedTheme
      : DEFAULT_PINE_COLOR_THEME;
  } catch {
    return DEFAULT_PINE_COLOR_THEME;
  }
}

/** On unless the user turned it off; overlays no longer blur it to black. */
function readStoredSidebarVibrancy(): boolean {
  try {
    return preferenceStorage.getItem(SIDEBAR_VIBRANCY_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

/**
 * 0.13.0 makes the native sidebar the default: users who had turned it off
 * are switched on once, and may turn it off again afterwards.
 */
function migrateSidebarVibrancyOnce(): void {
  try {
    if (
      preferenceStorage.getItem(SIDEBAR_VIBRANCY_MIGRATED_STORAGE_KEY) !== null
    ) {
      return;
    }
    preferenceStorage.setItem(SIDEBAR_VIBRANCY_STORAGE_KEY, "true");
    preferenceStorage.setItem(SIDEBAR_VIBRANCY_MIGRATED_STORAGE_KEY, "true");
  } catch {
    // Without storage the default (on) already applies.
  }
}

function readStoredReadingFont(): boolean {
  try {
    const stored =
      preferenceStorage.getItem(READING_FONT_STORAGE_KEY) ??
      preferenceStorage.getItem(LEGACY_TRANSCRIPT_SERIF_STORAGE_KEY);
    return stored === "true";
  } catch {
    return false;
  }
}

/** Documents start inverted in dark mode unless the user turned it off. */
function readStoredInvertDocuments(): boolean {
  try {
    return preferenceStorage.getItem(INVERT_DOCUMENTS_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

/** The working glow is on unless the user turned it off. */
function readStoredComposerGlow(): boolean {
  try {
    return preferenceStorage.getItem(COMPOSER_GLOW_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

/** Pine opens with its logo animation unless the user turned it off. */
function readStoredStartupAnimation(): boolean {
  try {
    return preferenceStorage.getItem(STARTUP_ANIMATION_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

/** Guide buttons show unless the user turned them off. */
function readStoredHelpGuides(): boolean {
  try {
    return preferenceStorage.getItem(HELP_GUIDES_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

/** The cost beside the context usage shows unless the user turned it off. */
function readStoredShowCost(): boolean {
  try {
    return preferenceStorage.getItem(SHOW_COST_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

/** The wheels open by swiping unless the user turned that off. */
function readStoredSwipeGestures(): boolean {
  try {
    return preferenceStorage.getItem(SWIPE_GESTURES_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

function readStoredTranscriptMode(): TranscriptMode {
  try {
    return parseTranscriptMode(
      preferenceStorage.getItem(TRANSCRIPT_MODE_STORAGE_KEY),
    );
  } catch {
    return "standard";
  }
}

function readStoredFontSize(): FontSize {
  try {
    return parseFontSize(preferenceStorage.getItem(FONT_SIZE_STORAGE_KEY));
  } catch {
    return DEFAULT_FONT_SIZE;
  }
}

/** Reply suggestions are on unless the user turned them off. */
function readStoredReplySuggestions(): boolean {
  try {
    return preferenceStorage.getItem(REPLY_SUGGESTIONS_STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

/** Suggestions follow the user's own style unless they turned that off. */
function readStoredReplySuggestionStyle(): boolean {
  try {
    return (
      preferenceStorage.getItem(REPLY_SUGGESTION_STYLE_STORAGE_KEY) !== "false"
    );
  } catch {
    return true;
  }
}

function isMacOSPlatform(): boolean {
  return isDesktopClient() && window.pine?.platform === "darwin";
}

export const useAppearanceStore = defineStore("appearance", () => {
  const themePreference = ref<ThemePreference>(readStoredThemePreference());
  const pineColorTheme = ref<ProjectColorTheme>(readStoredPineColorTheme());
  const colorScheme = ref<ColorScheme>("light");
  const supportsSidebarVibrancy = ref(isMacOSPlatform());
  const sidebarVibrancy = ref(false);
  const readingFont = ref(readStoredReadingFont());
  const invertDocuments = ref(readStoredInvertDocuments());
  const composerGlow = ref(readStoredComposerGlow());
  const supportsStartupAnimation = ref(
    isDesktopClient() && canFadeWindows(window.pine?.platform ?? ""),
  );
  const startupAnimation = ref(readStoredStartupAnimation());
  const helpGuides = ref(readStoredHelpGuides());
  const replySuggestions = ref(readStoredReplySuggestions());
  const replySuggestionStyle = ref(readStoredReplySuggestionStyle());
  const showCost = ref(readStoredShowCost());
  const swipeGestures = ref(readStoredSwipeGestures());
  const transcriptMode = ref<TranscriptMode>(readStoredTranscriptMode());
  const fontSize = ref<FontSize>(readStoredFontSize());
  /** Whether previews that can invert their pages start inverted. */
  const invertsDocuments = computed(
    () => invertDocuments.value && colorScheme.value === "dark",
  );

  let isInitialized = false;
  let mediaQuery: MediaQueryList | null = null;

  function applyColorScheme(): void {
    const isDark =
      themePreference.value === "dark" ||
      (themePreference.value === "system" && mediaQuery?.matches === true);
    const nextColorScheme: ColorScheme = isDark ? "dark" : "light";

    colorScheme.value = nextColorScheme;
    void window.pine?.setThemeSource?.(themePreference.value);
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.style.colorScheme = nextColorScheme;
  }

  function applySidebarVibrancy(): void {
    document.documentElement.classList.toggle(
      SIDEBAR_VIBRANCY_CLASS,
      sidebarVibrancy.value,
    );
    void window.pine?.setSidebarVibrancy({ enabled: sidebarVibrancy.value });
  }

  function applyReadingFont(): void {
    document.documentElement.classList.toggle(
      READING_FONT_CLASS,
      readingFont.value,
    );
  }

  function handleSystemColorSchemeChange(): void {
    if (themePreference.value === "system") applyColorScheme();
  }

  /**
   * The reading font is the Monet font family, stored in the user profile.
   * The stored value only avoids a flash of the interface font while the
   * profile loads; once it is known the profile decides.
   */
  function followMonetMode(): void {
    if (typeof window.pine?.getUserProfile !== "function") return;
    const profileStore = useUserProfileStore();
    void profileStore
      .load()
      .then(() => setReadingFont(profileStore.profile.monetMode))
      .catch(() => {
        // Keep the stored value if the profile cannot be read.
      });
  }

  function initialize(): void {
    if (isInitialized) return;

    isInitialized = true;
    mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    mediaQuery.addEventListener("change", handleSystemColorSchemeChange);
    applyColorScheme();
    applyReadingFont();
    applyFontSize(fontSize.value);
    followMonetMode();
    // Follows a change made in another window (or browser tab) right away.
    subscribePreference(THEME_PREFERENCE_STORAGE_KEY, (value) => {
      themePreference.value = isThemePreference(value) ? value : "system";
      applyColorScheme();
    });
    subscribePreference(PINE_COLOR_THEME_STORAGE_KEY, (value) => {
      pineColorTheme.value = isProjectColorTheme(value)
        ? value
        : DEFAULT_PINE_COLOR_THEME;
    });
    subscribePreference(INVERT_DOCUMENTS_STORAGE_KEY, (value) => {
      invertDocuments.value = value !== "false";
    });
    subscribePreference(COMPOSER_GLOW_STORAGE_KEY, (value) => {
      composerGlow.value = value !== "false";
    });
    subscribePreference(STARTUP_ANIMATION_STORAGE_KEY, (value) => {
      startupAnimation.value = value !== "false";
    });
    subscribePreference(HELP_GUIDES_STORAGE_KEY, (value) => {
      helpGuides.value = value !== "false";
    });
    subscribePreference(REPLY_SUGGESTIONS_STORAGE_KEY, (value) => {
      replySuggestions.value = value !== "false";
    });
    subscribePreference(REPLY_SUGGESTION_STYLE_STORAGE_KEY, (value) => {
      replySuggestionStyle.value = value !== "false";
    });
    subscribePreference(SHOW_COST_STORAGE_KEY, (value) => {
      showCost.value = value !== "false";
    });
    subscribePreference(SWIPE_GESTURES_STORAGE_KEY, (value) => {
      swipeGestures.value = value !== "false";
    });
    subscribePreference(TRANSCRIPT_MODE_STORAGE_KEY, (value) => {
      transcriptMode.value = parseTranscriptMode(value);
    });
    subscribePreference(FONT_SIZE_STORAGE_KEY, (value) => {
      fontSize.value = parseFontSize(value);
      applyFontSize(fontSize.value);
    });
    if (supportsSidebarVibrancy.value) {
      migrateSidebarVibrancyOnce();
      sidebarVibrancy.value = readStoredSidebarVibrancy();
      applySidebarVibrancy();
      subscribePreference(SIDEBAR_VIBRANCY_STORAGE_KEY, (value) => {
        sidebarVibrancy.value = value !== "false";
        applySidebarVibrancy();
      });
    }
  }

  /**
   * Looks like the window around this page, which shows a conversation of
   * this device on another one. Nothing of it is kept.
   */
  function adopt(look: {
    colorScheme: ColorScheme;
    colorTheme?: ProjectColorTheme;
    fontSize: number;
  }): void {
    themePreference.value = look.colorScheme;
    if (look.colorTheme) pineColorTheme.value = look.colorTheme;
    fontSize.value = parseFontSize(look.fontSize);
    applyColorScheme();
    applyFontSize(fontSize.value);
  }

  function setThemePreference(preference: ThemePreference): void {
    themePreference.value = preference;
    applyColorScheme();

    try {
      preferenceStorage.setItem(THEME_PREFERENCE_STORAGE_KEY, preference);
    } catch {
      // The selected theme still applies for this session if storage is unavailable.
    }
  }

  function setPineColorTheme(theme: ProjectColorTheme): void {
    pineColorTheme.value = theme;

    try {
      preferenceStorage.setItem(PINE_COLOR_THEME_STORAGE_KEY, theme);
    } catch {
      // The selected color theme still applies for this session if storage is unavailable.
    }
  }

  function setSidebarVibrancy(enabled: boolean): void {
    if (!supportsSidebarVibrancy.value) return;

    sidebarVibrancy.value = enabled;
    applySidebarVibrancy();

    try {
      preferenceStorage.setItem(
        SIDEBAR_VIBRANCY_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // The selected vibrancy state still applies for this session if storage
      // is unavailable.
    }
  }

  function setReadingFont(enabled: boolean): void {
    readingFont.value = enabled;
    applyReadingFont();

    try {
      preferenceStorage.setItem(
        READING_FONT_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // The selected font still applies for this session if storage is
      // unavailable.
    }
  }

  function setInvertDocuments(enabled: boolean): void {
    invertDocuments.value = enabled;

    try {
      preferenceStorage.setItem(
        INVERT_DOCUMENTS_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }

  function setHelpGuides(enabled: boolean): void {
    helpGuides.value = enabled;

    try {
      preferenceStorage.setItem(
        HELP_GUIDES_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }

  function setComposerGlow(enabled: boolean): void {
    composerGlow.value = enabled;

    try {
      preferenceStorage.setItem(
        COMPOSER_GLOW_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }

  /** Takes effect the next time Pine opens. */
  function setStartupAnimation(enabled: boolean): void {
    startupAnimation.value = enabled;

    try {
      preferenceStorage.setItem(
        STARTUP_ANIMATION_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // Without storage Pine opens with the animation, as by default.
    }
  }

  function setShowCost(enabled: boolean): void {
    showCost.value = enabled;

    try {
      preferenceStorage.setItem(
        SHOW_COST_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }

  function setSwipeGestures(enabled: boolean): void {
    swipeGestures.value = enabled;

    try {
      preferenceStorage.setItem(
        SWIPE_GESTURES_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }

  function setTranscriptMode(mode: TranscriptMode): void {
    transcriptMode.value = mode;

    try {
      preferenceStorage.setItem(TRANSCRIPT_MODE_STORAGE_KEY, mode);
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }

  function setFontSize(size: FontSize): void {
    fontSize.value = size;
    applyFontSize(size);

    try {
      preferenceStorage.setItem(FONT_SIZE_STORAGE_KEY, String(size));
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }

  function setReplySuggestions(enabled: boolean): void {
    replySuggestions.value = enabled;

    try {
      preferenceStorage.setItem(
        REPLY_SUGGESTIONS_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }

  function setReplySuggestionStyle(enabled: boolean): void {
    replySuggestionStyle.value = enabled;

    try {
      preferenceStorage.setItem(
        REPLY_SUGGESTION_STYLE_STORAGE_KEY,
        enabled ? "true" : "false",
      );
    } catch {
      // The choice still applies for this session if storage is unavailable.
    }
  }

  return {
    adopt,
    colorScheme,
    composerGlow,
    setComposerGlow,
    supportsStartupAnimation,
    startupAnimation,
    setStartupAnimation,
    helpGuides,
    setHelpGuides,
    replySuggestions,
    setReplySuggestions,
    replySuggestionStyle,
    setReplySuggestionStyle,
    showCost,
    setShowCost,
    swipeGestures,
    setSwipeGestures,
    transcriptMode,
    setTranscriptMode,
    fontSize,
    setFontSize,
    invertDocuments,
    invertsDocuments,
    setInvertDocuments,
    initialize,
    pineColorTheme,
    setPineColorTheme,
    setThemePreference,
    sidebarVibrancy,
    setSidebarVibrancy,
    setReadingFont,
    supportsSidebarVibrancy,
    themePreference,
    readingFont,
  };
});
