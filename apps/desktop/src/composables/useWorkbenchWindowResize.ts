import { useEventListener, useMediaQuery, useTimeoutFn } from "@vueuse/core";
import {
  computed,
  readonly,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from "vue";
import { useWorkbenchStore } from "@/stores/workbench";

/** Lets the native resize settle before restoring column transitions. */
const RESIZE_SETTLE_MS = 150;

/** Moves a width back towards its anchor as the window returns, never past. */
function towardsAnchor(
  width: number,
  anchor: { windowWidth: number; workbenchWidth: number },
  windowWidth: number,
): number {
  const followed = anchor.workbenchWidth + windowWidth - anchor.windowWidth;
  const low = Math.min(width, anchor.workbenchWidth);
  const high = Math.max(width, anchor.workbenchWidth);
  return Math.min(Math.max(followed, low), high);
}

/**
 * Window resizing trades width with the workbench before the conversation.
 * Keep an anchor rather than accumulating clamped deltas: returning to the
 * original window width then restores the original layout even after a limit.
 * App-driven window animations and explicit divider drags rebase the anchor.
 */
export function useWorkbenchWindowResize(
  enabled: MaybeRefOrGetter<boolean>,
  /** Updates the room a session's own width has, along with the width. */
  measureRoom?: () => void,
) {
  const workbench = useWorkbenchStore();
  // Match SidebarProvider: narrow screens use a sheet, not a second column.
  const isMobile = useMediaQuery("(max-width: 768px)");
  const shown = computed(
    () =>
      toValue(enabled) &&
      workbench.activeLayout.open &&
      workbench.displayedOpen &&
      !workbench.isClosing &&
      !workbench.isResizing,
  );
  const active = computed(() => shown.value && !isMobile.value);
  const isResizing = ref(false);
  interface Anchor {
    windowWidth: number;
    workbenchWidth: number;
  }
  let anchor: Anchor | null = null;
  /**
   * The shared width's anchor while the column shows a session's own width.
   * Maximizing widens the shared width too, and restoring the window has to
   * undo that even if the agent widened the column in between.
   */
  let sharedAnchor: Anchor | null = null;
  /** The shared width's anchor from before the app resized the window. */
  let paused:
    | (Anchor & {
        atWindowWidth: number;
        sharedWidth: number;
        behindOwnWidth: boolean;
      })
    | null = null;

  /**
   * The anchors from before the window became too narrow for a column. The
   * system animates a tiled window through every width, so starting over just
   * past the breakpoint would give the column nearly all the window regains.
   */
  let narrowed: {
    anchor: Anchor;
    sharedAnchor: Anchor | null;
    sharedWidth: number;
    ownWidth: number | undefined;
  } | null = null;

  /** The paused anchor again, moved along with the window. */
  function carriedAnchor(): Anchor | null {
    if (!paused || paused.sharedWidth !== workbench.sharedWidth) return null;
    return {
      windowWidth:
        paused.windowWidth + window.innerWidth - paused.atWindowWidth,
      workbenchWidth: paused.workbenchWidth,
    };
  }
  let applyingWidth = false;
  let previousWindowWidth = window.innerWidth;

  const { start: settle, stop: cancelSettle } = useTimeoutFn(
    () => {
      isResizing.value = false;
      workbench.saveWidth();
    },
    RESIZE_SETTLE_MS,
    { immediate: false },
  );

  /** Sizes the column for the window's width, as measured from the anchor. */
  function follow(from: Anchor, width: number): void {
    isResizing.value = true;
    applyingWidth = true;
    try {
      measureRoom?.();
      let next = from.workbenchWidth + width - from.windowWidth;
      if (sharedAnchor) {
        workbench.setSharedWidth(
          towardsAnchor(workbench.sharedWidth, sharedAnchor, width),
        );
        // A column the agent widened is never narrower than the usual one.
        if (!workbench.activeLayout.widthByUser)
          next = Math.max(next, workbench.sharedWidth);
      }
      workbench.setWidth(next);
    } finally {
      applyingWidth = false;
    }
    settle();
  }

  watch(
    () => [active.value, shown.value, workbench.width] as const,
    () => {
      if (applyingWidth) return;
      if (!shown.value) narrowed = null;
      else if (isMobile.value && anchor)
        narrowed = {
          anchor,
          sharedAnchor,
          sharedWidth: workbench.sharedWidth,
          ownWidth: workbench.appliedOwnWidth,
        };
      if (!active.value) {
        cancelSettle();
        // Do not lose the last resized width if the user closes the column.
        if (isResizing.value) workbench.saveWidth();
        isResizing.value = false;
      }
      const shared = sharedAnchor ?? anchor;
      if (!active.value) {
        if (shared)
          paused = {
            ...shared,
            atWindowWidth: window.innerWidth,
            sharedWidth: workbench.sharedWidth,
            behindOwnWidth: sharedAnchor !== null,
          };
        anchor = null;
        sharedAnchor = null;
        return;
      }
      const before = narrowed;
      narrowed = null;
      if (
        before &&
        before.sharedWidth === workbench.sharedWidth &&
        before.ownWidth === workbench.appliedOwnWidth
      ) {
        ({ anchor, sharedAnchor } = before);
        paused = null;
        follow(anchor, window.innerWidth);
        return;
      }
      const now = {
        windowWidth: window.innerWidth,
        workbenchWidth: workbench.width,
      };
      if (workbench.appliedOwnWidth === undefined) {
        anchor =
          (paused?.behindOwnWidth ? carriedAnchor() : sharedAnchor) ?? now;
        sharedAnchor = null;
      } else {
        sharedAnchor = carriedAnchor() ??
          shared ?? { ...now, workbenchWidth: workbench.sharedWidth };
        anchor = now;
      }
      paused = null;
    },
    { immediate: true, flush: "sync" },
  );

  useEventListener(window, "resize", () => {
    const width = window.innerWidth;
    const changed = width !== previousWindowWidth;
    previousWindowWidth = width;
    // Resized by hand behind a closed column: nothing to carry over.
    if (changed && !active.value && toValue(enabled)) paused = null;
    if (!changed || !active.value || !anchor || width <= 768) return;
    follow(anchor, width);
  });

  return { isResizing: readonly(isResizing) };
}
