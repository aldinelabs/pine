import type { PineHapticPattern } from "../shared/window";
import { loadNativeAddon } from "./nativeAddon";

/** native/haptics/haptics.m */
interface HapticsAddon {
  perform(levelChange: boolean): void;
}

/** Taps the trackpad under the user's finger; nothing off macOS. */
export function performHaptic(pattern: PineHapticPattern): void {
  loadNativeAddon<HapticsAddon>("haptics", "haptics")?.perform(
    pattern === "level",
  );
}
