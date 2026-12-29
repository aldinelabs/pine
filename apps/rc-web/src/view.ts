import { shallowRef } from "vue";
import type { MessageKey } from "./i18n";
import type { ListedDevice } from "./account/devices";
import type { StoredHost } from "./store";

/** Text kept untranslated, so it follows a language change. */
export interface Message {
  key: MessageKey;
  values?: Record<string, string>;
}

export interface ViewAction {
  label: MessageKey;
  run: () => void;
  /** The one action the person most likely wants. */
  primary?: boolean;
}

export interface StatusView {
  kind: "status";
  /** Above the message, where the message alone would not say what this is. */
  title?: MessageKey;
  message: Message;
  /** Six digits to compare with the other device; null until they are known. */
  code?: string | null;
  /** Still working, rather than waiting for the person. */
  busy: boolean;
  actions: ViewAction[];
}

/** What the page shows above, or instead of, the embedded Pine. */
export type View =
  | StatusView
  | {
      kind: "list";
      devices: ListedDevice[];
      /** How many rows to hold open while the devices are still loading. */
      loadingRows?: number;
      /** Why the account's devices may be out of date. */
      problem?: { message: Message; action: ViewAction };
      pair: (url: string) => void;
      open: (device: ListedDevice) => void;
      forget: (host: StoredHost) => Promise<void>;
      /** Only with the cloud features of an account. */
      account?: { refresh: () => void; signOut: () => void };
    }
  | { kind: "pine" };

export const view = shallowRef<View>({
  kind: "status",
  message: { key: "starting" },
  busy: true,
  actions: [],
});
