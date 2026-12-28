import { shallowRef } from "vue";
import type { StatusView } from "@/view";

/** What the machine that runs Pine does, as far as this page cares. */
export type MachineState = "asleep" | "stopping" | "waking" | "awake";

/** What the page shows above, or instead of, the embedded Pine. */
export type CloudView =
  | StatusView
  | {
      kind: "home";
      /** Unset until it is known. */
      machine?: MachineState;
      open: () => void;
      signOut: () => void;
    }
  | { kind: "pine" };

export const view = shallowRef<CloudView>({
  kind: "status",
  message: { key: "starting" },
  busy: true,
  actions: [],
});
