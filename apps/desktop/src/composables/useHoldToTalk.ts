import { ref, type Ref } from "vue";

/** A press at least this long, in ms, talks only while it is held. */
const HOLD_AFTER = 300;
/** How far left a held press slides before what was said is dropped, in px. */
const CANCEL_DISTANCE = 64;
/** Movement below this, in px, is not a slide yet. */
const SLIDE_MIN = 4;

export interface HoldToTalkOptions {
  isActive: Readonly<Ref<boolean>>;
  canStart: Readonly<Ref<boolean>>;
  start(): void;
  stop(): void;
  /** The press slid away: stop and drop what was said. */
  discard(): void;
}

/**
 * The microphone button's presses: a click starts, another stops; a longer
 * press listens until it is let go, and sliding it left cancels.
 */
export function useHoldToTalk(options: HoldToTalkOptions) {
  /** How far a held press has slid left, in px, or null when it has not. */
  const slide = ref<number | null>(null);
  let press: { id: number; x: number; at: number } | undefined;
  /** The press already acted, so the click that ends it does nothing. */
  let handled = false;

  function onPointerdown(event: PointerEvent): void {
    press = undefined;
    handled = false;
    if (event.button !== 0 || !options.canStart.value || options.isActive.value)
      return;
    options.start();
    handled = true;
    press = { id: event.pointerId, x: event.clientX, at: performance.now() };
    // The press may end anywhere on the screen.
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  function onPointermove(event: PointerEvent): void {
    if (press?.id !== event.pointerId || !options.isActive.value) return;
    const distance = Math.max(0, press.x - event.clientX);
    if (slide.value === null && distance < SLIDE_MIN) return;
    slide.value = distance;
    if (distance < CANCEL_DISTANCE) return;
    release();
    options.discard();
  }

  function release(): void {
    press = undefined;
    slide.value = null;
  }

  function onPointerup(event: PointerEvent): void {
    if (press?.id !== event.pointerId) return;
    const held = performance.now() - press.at >= HOLD_AFTER;
    release();
    if (held && options.isActive.value) options.stop();
  }

  /** Whether a click is only the end of a press that already acted. */
  function endsPress(event: MouseEvent): boolean {
    // A click from the keyboard has no press before it.
    const ends = handled && event.detail > 0;
    handled = false;
    return ends;
  }

  return {
    slide,
    cancelDistance: CANCEL_DISTANCE,
    endsPress,
    listeners: {
      pointerdown: onPointerdown,
      pointermove: onPointermove,
      pointerup: onPointerup,
      pointercancel: onPointerup,
    },
  };
}
