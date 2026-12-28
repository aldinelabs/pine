export const GET_DESKTOP_SWITCH_CHANNEL = "desktop-switches:get" as const;
export const SET_DESKTOP_SWITCH_CHANNEL = "desktop-switches:set" as const;
/** Main → renderer: a switch was changed, in this window or another. */
export const DESKTOP_SWITCH_CHANGED_CHANNEL =
  "desktop-switches:changed" as const;

/** Desktop IPC only; never on the shared router, so browsers and phones cannot reach them. */
export const DESKTOP_SWITCH_REQUEST_CHANNELS = [
  GET_DESKTOP_SWITCH_CHANNEL,
  SET_DESKTOP_SWITCH_CHANNEL,
] as const;

/**
 * Settings of what only the desktop app's main process does. Each is on
 * unless the user turned it off, and is saved under its name in the agent
 * settings. Its copy is `preferences.<name>.title` and `.description`.
 */
export const DESKTOP_SWITCHES = [
  /** The quick composer captures the app the user was in. */
  "quickComposerCapture",
  /** The computer does not go to sleep by itself while an agent works. */
  "keepAwakeWhileWorking",
] as const;
export type DesktopSwitch = (typeof DESKTOP_SWITCHES)[number];

export interface DesktopSwitchState {
  name: DesktopSwitch;
  enabled: boolean;
}

export interface PineDesktopSwitchesApi {
  desktopSwitches?: {
    get(name: DesktopSwitch): Promise<boolean>;
    /** Resolves to what is now applied. */
    set(state: DesktopSwitchState): Promise<boolean>;
    onChanged(listener: (state: DesktopSwitchState) => void): () => void;
  };
}
