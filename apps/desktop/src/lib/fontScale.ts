import { readonly, shallowRef } from "vue";

/** The interface font sizes the user can pick, in percent of the default. */
export const FONT_SIZES = [85, 90, 100, 110, 120, 130] as const;
export type FontSize = (typeof FONT_SIZES)[number];
export const DEFAULT_FONT_SIZE: FontSize = 100;

/** The stored font size, or the default for anything Pine does not offer. */
export function parseFontSize(value: unknown): FontSize {
  return (
    FONT_SIZES.find((size) => String(size) === String(value)) ??
    DEFAULT_FONT_SIZE
  );
}

const scale = shallowRef(1);

/** How much larger than the default the interface's text is; 1 by default. */
export const fontScale = readonly(scale);

/**
 * Sizes the whole interface: text, controls and spacing are in rem, so they
 * follow the root font size together.
 */
export function applyFontSize(size: FontSize): void {
  scale.value = size / 100;
  document.documentElement.style.fontSize =
    size === DEFAULT_FONT_SIZE ? "" : `${size}%`;
}

/**
 * Pixels for a length that is `px` at the default font size, for layouts
 * computed in script beside elements sized in rem.
 */
export function scaledPx(px: number): number {
  return px * scale.value;
}
