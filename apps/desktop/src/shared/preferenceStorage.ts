export const PREFERENCES_SNAPSHOT_CHANNEL = "preferences:snapshot" as const;
export const PREFERENCES_SET_CHANNEL = "preferences:set" as const;
export const PREFERENCES_REMOVE_CHANNEL = "preferences:remove" as const;
/** Whether this window may adopt web storage left by an earlier build. */
export const PREFERENCES_ADOPT_WEB_STORAGE_CHANNEL =
  "preferences:adopt-web-storage" as const;
/** Main → renderer: another window changed a preference. */
export const PREFERENCES_CHANGED_CHANNEL = "preferences:changed" as const;

/** Renderer UI preferences all live under this key prefix. */
export const PREFERENCE_KEY_PREFIX = "pine.";
/** The currency costs are shown in; absent means "follow the system". */
export const CURRENCY_PREFERENCE_KEY = "pine.currency";
/** The light round the composer while the agent works. */
export const COMPOSER_GLOW_PREFERENCE_KEY = "pine.composer-glow";
/** The logo animation Pine opens with; the main process reads it. */
export const STARTUP_ANIMATION_PREFERENCE_KEY = "pine.startup-animation";
/** The composer suggesting a reply after the agent answers. */
export const REPLY_SUGGESTIONS_PREFERENCE_KEY =
  "pine.composer-reply-suggestions";
/** Reply suggestions written in the style of the user's own prompts. */
export const REPLY_SUGGESTION_STYLE_PREFERENCE_KEY =
  "pine.composer-reply-suggestion-style";
/** The microphone dictation listens to; absent means the system's. */
export const DICTATION_INPUT_DEVICE_PREFERENCE_KEY =
  "pine.dictation-input-device";
/** What transcribes Live Context: "octavo", also when absent, or "device". */
export const LIVE_CONTEXT_ENGINE_PREFERENCE_KEY = "pine.live-context-engine";
/** The session cost beside the composer's context usage. */
export const SHOW_COST_PREFERENCE_KEY = "pine.show-cost";
/** Octavo's models in the Model menu, also beside favorites. */
export const OCTAVO_IN_MODEL_MENU_PREFERENCE_KEY = "pine.models.octavo-in-menu";
/** Swiping and scrolling that open the model and approval wheels. */
export const SWIPE_GESTURES_PREFERENCE_KEY = "pine.swipe-gestures";
/** How the transcript shows the agent's work: "verbose" or "standard". */
export const TRANSCRIPT_MODE_PREFERENCE_KEY = "pine.transcript-mode";
/** The interface font size, in percent of the default. */
export const FONT_SIZE_PREFERENCE_KEY = "pine.font-size";
/** The buttons that open Pine's illustrated guides. */
export const HELP_GUIDES_PREFERENCE_KEY = "pine.help-guides";
/** The one-time hints the user has already dismissed. */
export const FIRST_USE_HINTS_PREFERENCE_KEY = "pine.first-use-hints.v1";
/** Set once the first-run setup was closed, or was not needed. */
export const ONBOARDING_PREFERENCE_KEY = "pine.onboarding";
/** The Octavo usage hint dismissed last: its level, plan and reset. */
export const OCTAVO_USAGE_HINT_PREFERENCE_KEY = "pine.octavo-usage-hint";
/** The hint about the trial closed last: its stage and time. */
export const OCTAVO_TRIAL_HINT_PREFERENCE_KEY = "pine.octavo-trial-hint";
/** The id of the notice from Octavo that was closed last. */
export const OCTAVO_NOTICE_PREFERENCE_KEY = "pine.octavo-notice";
/** Octavo's models and defaults as the person last saw them. */
export const OCTAVO_LINEUP_PREFERENCE_KEY = "pine.octavo-lineup";
/** Set once the notice about a saved Octavo key was closed. */
export const OCTAVO_KEY_NOTICE_PREFERENCE_KEY = "pine.octavo-key-notice";
/** Set once the user asked not to see the question YOLO asks again. */
export const YOLO_CONFIRMATION_OFF_PREFERENCE_KEY =
  "pine.yolo-confirmation-off";
/** Set once that question has been shown since Pine started. */
export const YOLO_CONFIRMATION_SHOWN_PREFERENCE_KEY =
  "pine.yolo-confirmation-shown";
/** Set once the user asked not to be told what switching models costs. */
export const CACHE_LOSS_CONFIRMATION_OFF_PREFERENCE_KEY =
  "pine.cache-loss-confirmation-off";
/** Preferences only the interface reads, and which follow the account. */
export const SYNCED_UI_PREFERENCE_KEYS = {
  locale: "pine.locale",
  theme: "pine.theme-preference",
  colorTheme: "pine.color-theme",
  sidebarVibrancy: "pine.sidebar-vibrancy",
  invertDocuments: "pine.invert-documents",
  modelFavorites: "pine.models.favorites",
} as const;
/** Kept in memory only, for every window until Pine quits. */
export const LAUNCH_PREFERENCE_KEYS: ReadonlySet<string> = new Set([
  YOLO_CONFIRMATION_SHOWN_PREFERENCE_KEY,
]);
/**
 * Preferences other windows apply as soon as they change. Everything else
 * (tab layouts and the like) is only read when a window opens, so it is
 * never broadcast.
 */
export const LIVE_PREFERENCE_KEYS: ReadonlySet<string> = new Set([
  ...Object.values(SYNCED_UI_PREFERENCE_KEYS),
  CURRENCY_PREFERENCE_KEY,
  COMPOSER_GLOW_PREFERENCE_KEY,
  STARTUP_ANIMATION_PREFERENCE_KEY,
  REPLY_SUGGESTIONS_PREFERENCE_KEY,
  REPLY_SUGGESTION_STYLE_PREFERENCE_KEY,
  HELP_GUIDES_PREFERENCE_KEY,
  DICTATION_INPUT_DEVICE_PREFERENCE_KEY,
  LIVE_CONTEXT_ENGINE_PREFERENCE_KEY,
  SHOW_COST_PREFERENCE_KEY,
  OCTAVO_IN_MODEL_MENU_PREFERENCE_KEY,
  SWIPE_GESTURES_PREFERENCE_KEY,
  TRANSCRIPT_MODE_PREFERENCE_KEY,
  FONT_SIZE_PREFERENCE_KEY,
  FIRST_USE_HINTS_PREFERENCE_KEY,
  ONBOARDING_PREFERENCE_KEY,
  OCTAVO_KEY_NOTICE_PREFERENCE_KEY,
  OCTAVO_TRIAL_HINT_PREFERENCE_KEY,
  OCTAVO_LINEUP_PREFERENCE_KEY,
  YOLO_CONFIRMATION_OFF_PREFERENCE_KEY,
  YOLO_CONFIRMATION_SHOWN_PREFERENCE_KEY,
  CACHE_LOSS_CONFIRMATION_OFF_PREFERENCE_KEY,
]);
export const MAX_PREFERENCE_KEY_LENGTH = 256;
export const MAX_PREFERENCE_VALUE_LENGTH = 1_000_000;

export interface PinePreferencesApi {
  /** Everything stored, read once when the window's preload runs. */
  snapshot: Record<string, string>;
  set(key: string, value: string): void;
  remove(key: string): void;
  /**
   * False when this window must not adopt web storage from an earlier build:
   * web storage is shared by every Pine user, and only the primary user's
   * preferences ever lived there.
   */
  adoptWebStorage?: boolean;
  /**
   * Reports a preference another window set (a string) or removed (null).
   * Returns the unsubscribe.
   */
  onChange?(listener: (key: string, value: string | null) => void): () => void;
}

export interface PinePreferenceStorageApi {
  /**
   * UI preferences kept by the main process, so they survive a change of the
   * renderer's origin (a dev server on another port) and a cleared web cache.
   */
  preferences?: PinePreferencesApi;
}
