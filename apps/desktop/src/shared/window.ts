export const SET_SIDEBAR_VIBRANCY_CHANNEL =
  "window:set-sidebar-vibrancy" as const;
export const SET_APP_LOCALE_CHANNEL = "window:set-app-locale" as const;
export const SET_SIDEBAR_GLASS_WIDTH_CHANNEL =
  "window:set-sidebar-glass-width" as const;
export const CLOSE_TAB_REQUESTED_CHANNEL =
  "window:close-tab-requested" as const;
export const NEW_TAB_REQUESTED_CHANNEL = "window:new-tab-requested" as const;
export const OPEN_PREFERENCES_SECTION_CHANNEL =
  "window:open-preferences-section" as const;
export const TAKE_PENDING_PREFERENCES_SECTION_CHANNEL =
  "window:take-pending-preferences-section" as const;
export const CLOSE_WINDOW_CHANNEL = "window:close" as const;
export const SET_WINDOW_BACKGROUND_CHANNEL = "window:set-background" as const;
export const SET_WINDOW_LAYOUT_CHANNEL = "window:set-layout" as const;
export const PLAN_WINDOW_RESIZE_CHANNEL = "window:plan-resize" as const;
export const COMMIT_WINDOW_RESIZE_CHANNEL = "window:commit-resize" as const;
export const WINDOW_RESIZE_STARTED_CHANNEL = "window:resize-started" as const;
export const SET_THEME_SOURCE_CHANNEL = "window:set-theme-source" as const;
export const PERFORM_HAPTIC_CHANNEL = "window:perform-haptic" as const;
export const GET_APP_VERSION_CHANNEL = "app:get-version" as const;
export const OPEN_EXTERNAL_URL_CHANNEL = "shell:open-external" as const;

export const PINE_REPOSITORY_URL =
  "https://github.com/aldinelabs/pine" as const;
export const PINE_RELEASES_URL = `${PINE_REPOSITORY_URL}/releases` as const;
export const PINE_ISSUES_URL = `${PINE_REPOSITORY_URL}/issues` as const;
/** The user guide, in Chinese for Chinese interfaces and English otherwise. */
export const PINE_DOCS_URL = {
  zh: "https://docs.aldine.cn/zh/pine/",
  en: "https://docs.aldine.cn/en/pine/",
} as const;

export const TRANSPARENT_WINDOW_BACKGROUND = "#00000000" as const;
/** Initial opaque backgrounds until the renderer reports its theme colour. */
export const LIGHT_WINDOW_BACKGROUND = "#FFFFFFFF" as const;
export const DARK_WINDOW_BACKGROUND = "#0C0C09FF" as const;

/** `#RRGGBB`, the opaque colour the window paints behind the page. */
export function isWindowBackgroundColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

export type PinePlatform = NodeJS.Platform;

/** Pine's appearance preference, which native materials follow too. */
export type PineThemeSource = "system" | "light" | "dark";

export function isPineThemeSource(value: unknown): value is PineThemeSource {
  return value === "system" || value === "light" || value === "dark";
}

/** Passing an option, or the stronger one of reaching another level. */
export type PineHapticPattern = "option" | "level";

export function isPineHapticPattern(
  value: unknown,
): value is PineHapticPattern {
  return value === "option" || value === "level";
}

/** The project list is a fixed-size window. */
export const PROJECT_LIST_WINDOW_SIZE = { width: 1120, height: 840 } as const;

/** The renderer's 16rem sidebar at the default font size, in CSS pixels. */
export const SIDEBAR_WIDTH = 256;

/** `projects` locks the window to the list size; `project` unlocks it. */
export type PineWindowLayout = "projects" | "project";

export function isPineWindowLayout(value: unknown): value is PineWindowLayout {
  return value === "projects" || value === "project";
}

/**
 * Project window resizes driven by the sidebar and the workbench, which widen
 * or narrow the window at its right edge so the content keeps its width.
 * `sidebarWidth` is the sidebar's width where the interface font size changes
 * it. Setting the workbench is idempotent per window; `width` is the column's
 * current width, which the user can change while it is open.
 *
 * A session the agent widened also sends `usualWidth`, the width the column
 * has otherwise, and `spare`, how much the conversation can still narrow. The
 * window provides the extra width where it can; main remembers what the
 * conversation had to give instead, so it gets that back first.
 */
export type PineWindowResizeRequest =
  | { kind: "fit-sidebar"; open: boolean }
  | { kind: "toggle-sidebar"; open: boolean; sidebarWidth?: number }
  | {
      kind: "set-workbench";
      open: boolean;
      width: number;
      usualWidth?: number;
      spare?: number;
    }
  | {
      kind: "resize-workbench";
      from: number;
      to: number;
      usualWidth: number;
      spare: number;
    };

export function isPineWindowResizeRequest(
  value: unknown,
): value is PineWindowResizeRequest {
  if (typeof value !== "object" || value === null || !("kind" in value))
    return false;
  const sized = value as Record<string, unknown>;
  const isNumber = (key: string) => Number.isFinite(sized[key]);
  if (value.kind === "resize-workbench")
    return ["from", "to", "usualWidth", "spare"].every(isNumber);
  if (!("open" in value) || typeof value.open !== "boolean") return false;
  if (value.kind === "fit-sidebar") return true;
  if (value.kind === "toggle-sidebar")
    return (
      sized.sidebarWidth === undefined ||
      (isNumber("sidebarWidth") && Number(sized.sidebarWidth) > 0)
    );
  return (
    value.kind === "set-workbench" &&
    "width" in value &&
    typeof value.width === "number" &&
    Number.isFinite(value.width) &&
    value.width > 0 &&
    (sized.usualWidth === undefined || isNumber("usualWidth")) &&
    (sized.spare === undefined || isNumber("spare"))
  );
}

export interface SetSidebarVibrancyRequest {
  enabled: boolean;
}

export interface SetSidebarVibrancyResult {
  applied: boolean;
}

/**
 * Window-level capabilities exposed through the preload bridge. Vibrancy is a
 * macOS-only native effect, so consumers should gate on `platform` before
 * offering the toggle.
 */
export interface PineWindowApi {
  /** Rejects when the release feed cannot be reached. */
  checkForUpdate?: () => Promise<void>;
  /** The network is back; checks without counting as asked by the user. */
  checkForUpdateOnline?: () => Promise<void>;
  getUpdateState?: () => Promise<import("./updates").PineUpdateState>;
  setAutomaticUpdates?: (automatic: boolean) => Promise<void>;
  /** The user has seen the notes of the version now running. */
  dismissUpdateNotes?: () => Promise<void>;
  onCloseTabRequested: (listener: () => void) => () => void;
  onNewTabRequested: (listener: () => void) => () => void;
  /** The tray menu asks for a preferences section, such as `remote`. */
  onOpenPreferencesSection?: (
    listener: (section: string) => void,
  ) => () => void;
  /** A section requested before this window finished loading, once. */
  takePendingPreferencesSection?: () => Promise<string | null>;
  onUpdateEvent?: (
    listener: import("./updates").UpdateEventListener,
  ) => () => void;
  closeWindow: () => Promise<void>;
  /**
   * Only in the window Pine starts with, behind the startup animation.
   * Resolves once the window has faded in: true when its splash just took
   * over from the animated logo.
   */
  startupWindowIn?: () => Promise<boolean>;
  /**
   * Sets the opaque colour shown where the page has not painted yet, such as
   * the edge of a window that is still resizing.
   */
  setWindowBackground: (color: string) => Promise<void>;
  setWindowLayout: (layout: PineWindowLayout) => Promise<void>;
  /**
   * Makes native surfaces (sidebar glass, menus, dialogs) follow Pine's
   * appearance instead of the system's.
   */
  setThemeSource: (source: PineThemeSource) => Promise<void>;
  /**
   * Plans a project window resize and returns the width change in CSS pixels
   * (0 when skipped). The renderer freezes its layout before committing.
   */
  planWindowResize: (request: PineWindowResizeRequest) => Promise<number>;
  /**
   * Animates the planned resize; resolves when it settles. A hidden window
   * takes its new size at once.
   */
  commitWindowResize: () => Promise<void>;
  /** Fires when a committed resize starts, with its clock start (epoch ms). */
  onWindowResizeStarted: (listener: (startedAt: number) => void) => () => void;
  downloadUpdate?: () => Promise<void>;
  getAppVersion: () => Promise<string>;
  /** Latest USD exchange rates and the system region, for showing costs. */
  getExchangeRates?: () => Promise<import("./currency").PineCurrencyInfo>;
  /** What every model used, day by day; absent from an older host. */
  getUsageReport?: (
    request: import("./usage").UsageReportRequest,
  ) => Promise<import("./usage").UsageReport>;
  installUpdate?: () => Promise<void>;
  openExternalUrl: (url: string) => Promise<void>;
  /** Taps a Mac's trackpad under the finger; the desktop app only. */
  performHaptic?: (pattern: PineHapticPattern) => void;
  platform: PinePlatform;
  /** Tells the main process the app's language, for its native dialogs. */
  setAppLocale: (locale: string) => void;
  setSidebarVibrancy: (
    request: SetSidebarVibrancyRequest,
  ) => Promise<SetSidebarVibrancyResult>;
  /**
   * Reports how much of the left sidebar shows, in CSS pixels, so the native
   * glass under it matches.
   */
  setSidebarGlassWidth: (width: number) => void;
}
