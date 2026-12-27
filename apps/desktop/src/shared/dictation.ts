/**
 * Dictation: speech typed into the composer's text box, transcribed on
 * device by the Live Context helper. Desktop only (macOS 26+ with the
 * helper built in); nothing is saved. See docs/live-context.md §13.
 */
import { LIVE_CONTEXT_LOCALES } from "./liveContext";

export const DICTATION_AVAILABLE_CHANNEL = "dictation:available" as const;
export const DICTATION_START_CHANNEL = "dictation:start" as const;
export const DICTATION_STOP_CHANNEL = "dictation:stop" as const;
export const DICTATION_CANCEL_CHANNEL = "dictation:cancel" as const;
export const DICTATION_OPEN_SETTINGS_CHANNEL =
  "dictation:open-settings" as const;
export const DICTATION_INPUT_DEVICES_CHANNEL =
  "dictation:input-devices" as const;
export const DICTATION_EVENT_CHANNEL = "dictation:event" as const;

/** One dictation, named by the window that starts it. */
export interface DictationStartRequest {
  id: string;
  locale: string;
}

/** A microphone, by an id that stays the same when it is reconnected. */
export interface DictationInputDevice {
  id: string;
  name: string;
}

/** A microphone that is connected now. */
export interface ConnectedInputDevice extends DictationInputDevice {
  /** The one macOS uses unless told otherwise. */
  isDefault: boolean;
}

/** A stretch of speech; its text changes until it is final. */
export interface DictationSegment {
  id: string;
  text: string;
  final: boolean;
}

/** Sent only to the window dictating. */
export type DictationEvent = { id: string } & (
  | {
      kind: "state";
      state: "preparing" | "downloading" | "listening";
      /** 0–1 while the on-device speech model downloads. */
      progress?: number;
    }
  | { kind: "segment"; segment: DictationSegment }
  /** The input's RMS level, 0–1, about 25 a second. */
  | { kind: "level"; level: number }
  /** The last event, after every segment; `error` when it went wrong. */
  | { kind: "ended"; error?: string }
);

export interface PineDictationApi {
  /** This Mac and this build can transcribe speech. */
  available(): Promise<boolean>;
  /** Ends any other dictation first: there is one at a time. */
  start(request: DictationStartRequest): Promise<void>;
  /** Stops listening; the last words arrive before `ended`. */
  stop(id: string): Promise<void>;
  /** Stops at once, dropping words not transcribed yet. */
  cancel(id: string): Promise<void>;
  /** Opens System Settings where Pine is allowed to use the microphone. */
  openSettings(): Promise<void>;
  /** The microphones connected now. */
  inputDevices(): Promise<ConnectedInputDevice[]>;
  subscribe(listener: (event: DictationEvent) => void): () => void;
}

/** macOS transcribes the interface language (it has no Russian). */
export function canDictateIn(locale: string): boolean {
  return LIVE_CONTEXT_LOCALES.some((option) => option === locale);
}

/** The microphone chosen in Settings, or null for the system's. */
export function parseDictationInputDevice(
  stored: string | null | undefined,
): DictationInputDevice | null {
  if (!stored) return null;
  try {
    const { id, name } = JSON.parse(stored) as Record<string, unknown>;
    return typeof id === "string" && id && typeof name === "string"
      ? { id, name }
      : null;
  } catch {
    return null;
  }
}
