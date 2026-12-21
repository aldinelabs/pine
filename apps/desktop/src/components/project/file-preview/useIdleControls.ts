import { computed, onBeforeUnmount, ref, watch } from "vue";

/** How long the controls stay after the last input. */
export const CONTROLS_IDLE_MS = 2500;

/**
 * Hides floating controls once `canHide` holds and there has been no input for
 * a moment. Pointer movement (`wake`) and any key bring them back, and they
 * stay while the pointer rests on them.
 */
export function useIdleControls(canHide: () => boolean) {
  const idle = ref(false);
  const hovered = ref(false);
  const hideable = computed(() => canHide() && !hovered.value);
  let timer: ReturnType<typeof setTimeout> | undefined;

  function wake(): void {
    clearTimeout(timer);
    idle.value = false;
    if (hideable.value)
      timer = setTimeout(() => (idle.value = true), CONTROLS_IDLE_MS);
  }

  watch(
    hideable,
    (value, _previous, onCleanup) => {
      wake();
      if (!value) return;
      // Capture, so a shortcut that stops the event still counts.
      window.addEventListener("keydown", wake, true);
      onCleanup(() => window.removeEventListener("keydown", wake, true));
    },
    { immediate: true },
  );
  onBeforeUnmount(() => clearTimeout(timer));

  return { visible: computed(() => !idle.value), hovered, wake };
}
