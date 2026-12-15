import { useResizeObserver } from "@vueuse/core";
import { onMounted, shallowRef, watch, type Ref, type ShallowRef } from "vue";

/**
 * Whether `content`, laid out at its natural width inside `container`, fits
 * the container's width. It is read right after each render that changes
 * `source`, before the browser paints, and again whenever either is resized.
 * True while there is nothing to measure.
 */
export function useFitsWidth(
  container: Readonly<Ref<HTMLElement | null>>,
  content: Readonly<Ref<HTMLElement | null>>,
  source: () => unknown,
): Readonly<ShallowRef<boolean>> {
  const fits = shallowRef(true);
  function measure(): void {
    const outer = container.value;
    const inner = content.value;
    // A hidden view has no width: keep the last answer until it shows.
    if (outer && inner && outer.getClientRects().length === 0) return;
    fits.value =
      !outer ||
      !inner ||
      inner.getBoundingClientRect().width <=
        outer.getBoundingClientRect().width;
  }
  onMounted(measure);
  watch([source, container, content], measure, { flush: "post" });
  useResizeObserver([container, content], measure);
  return fits;
}
