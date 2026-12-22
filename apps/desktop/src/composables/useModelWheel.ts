import { useEventListener, useTimeoutFn } from "@vueuse/core";
import { computed, onScopeDispose, ref, shallowRef, watch } from "vue";
import type { PineModelDescriptor, PineThinkingLevel } from "@/shared/models";
import { pineModelKey, useModelsStore } from "@/stores/models";
import { useModelMenu } from "./useModelMenu";

/** Scrolling that moves a wheel by one option, in pixels. */
const STEP = 34;
/** Scrolling needed to tell its direction. */
const AXIS_THRESHOLD = 3;
/** No scrolling for this long ends a gesture. */
const SETTLE_MS = 140;
/** The wheel leaves this long after the last gesture. */
const CLOSE_MS = 1500;
/** The shares of an option and of the way out that count as meant. */
const STEP_INTENT = 0.1;
const REVEAL_INTENT = 0.25;
/** Scrolling to the right that puts the model wheel away, in pixels. */
const CLOSE_INTENT = 8;
/** Scrolling in one event that is no tremble, in pixels. */
const CLEAR_MOVE = 8;

const clamp = (value: number, max: number) =>
  Math.min(Math.max(value, 0), Math.max(max, 0));

interface Gesture {
  axis?: "x" | "y";
  x: number;
  y: number;
  /** The effort wheel was out when it began, so up and down turn that one. */
  onEffort: boolean;
  /** Where the wheel it turns began. */
  start: number;
  /**
   * It has gone one level in or out, which is all one swipe does: the rest
   * of it, and a touchpad's momentum, goes nowhere.
   */
  spent: boolean;
  /** The fastest event sideways, and the slowest since, to spot a new swipe. */
  peak: number;
  low: number;
}

/** A mouse wheel's notch, as opposed to a touchpad's continuous scrolling. */
function isNotch(event: WheelEvent): boolean {
  if (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) return true;
  const { wheelDeltaX = 0 } = event as WheelEvent & { wheelDeltaX?: number };
  return wheelDeltaX !== 0 && wheelDeltaX % 120 === 0;
}

/**
 * The sign of scrolling to the left. A touchpad's content follows the finger,
 * and macOS reports a tilted mouse wheel the same way; elsewhere its tilt has
 * the opposite sign.
 */
const leftward = (event: WheelEvent) =>
  isNotch(event) && !navigator.platform.startsWith("Mac") ? -1 : 1;

/**
 * Scrolling over the composer's Model control goes through levels: nothing,
 * a wheel of the Model menu's models, and beside it a wheel of the model's
 * reasoning efforts. Each swipe to the left goes one level in and each to the
 * right one level out. Up and down turn the innermost wheel, and open the
 * models' when none is. What a gesture ends on is selected.
 *
 * `effortWidth` is the room the effort wheel takes, in pixels, and so the
 * sideways scrolling that brings it out.
 */
export function useModelWheel(
  sessionId: () => string | undefined,
  effortWidth: () => number,
) {
  const modelsStore = useModelsStore();
  const { groups } = useModelMenu(sessionId);

  const isOpen = ref(false);
  /** As they were on opening: selecting a model can reorder the menu's. */
  const models = shallowRef<readonly PineModelDescriptor[]>([]);
  const modelPosition = ref(0);
  const effortPosition = ref(0);
  const revealed = ref(0);

  const model = computed<PineModelDescriptor | undefined>(
    () => models.value[Math.round(modelPosition.value)],
  );
  /** The highest first, so that scrolling up raises the effort. */
  const levels = computed<readonly PineThinkingLevel[]>(() => {
    const supported = model.value?.supportedThinkingLevels ?? [];
    return supported.length > 1 ? [...supported].reverse() : [];
  });
  /** How far the effort wheel is out, from 0 to 1. */
  const reveal = computed(() => (levels.value.length > 0 ? revealed.value : 0));

  let gesture: Gesture | undefined;
  let isHeld = false;

  const settling = useTimeoutFn(settle, SETTLE_MS, { immediate: false });
  const closing = useTimeoutFn(close, CLOSE_MS, { immediate: false });

  watch(
    [levels, () => modelsStore.selectionFor(sessionId()), isOpen],
    ([available, selection]) => {
      if (gesture?.axis === "y" && gesture.onEffort) return;
      const selected = selection && available.indexOf(selection.thinkingLevel);
      if (
        selected !== undefined &&
        selected >= 0 &&
        selection?.modelId === model.value?.id &&
        selection?.providerId === model.value?.providerId
      )
        effortPosition.value = selected;
      else
        effortPosition.value = clamp(
          effortPosition.value,
          available.length - 1,
        );
    },
  );

  function open(): void {
    const current = modelsStore.selectedModelFor(sessionId());
    models.value = groups.value.flatMap((group) => group.models);
    modelPosition.value = Math.max(
      models.value.findIndex(
        (candidate) =>
          current !== undefined &&
          pineModelKey(candidate) === pineModelKey(current),
      ),
      0,
    );
    revealed.value = 0;
    isOpen.value = true;
  }

  /** Whether an event starts a new gesture though the last has not rested. */
  function isFresh(
    { axis, spent, peak, low, x: sum }: Gesture,
    x: number,
    y: number,
  ) {
    const [along, across] =
      axis === "x" ? [Math.abs(x), Math.abs(y)] : [Math.abs(y), Math.abs(x)];
    if (axis && across > CLEAR_MOVE && across > along * 2) return true;
    if (!spent) return false;
    const turned = x * sum < 0 && along > CLEAR_MOVE;
    // Momentum only slows down, so speeding up again is another swipe.
    const again = low < peak / 2 && along > low * 2 + 4;
    return turned || again;
  }

  function scroll(event: WheelEvent): void {
    if (!isOpen.value && groups.value.length === 0) return;
    event.preventDefault();
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 24;
    // From here on, sideways is positive to the left.
    let x = event.deltaX * unit * leftward(event);
    let y = event.deltaY * unit;
    if (gesture && isFresh(gesture, x, y)) settle();
    gesture ??= {
      x: 0,
      y: 0,
      onEffort: false,
      start: 0,
      spent: false,
      peak: 0,
      low: 0,
    };
    gesture.x += x;
    gesture.y += y;
    const speed = Math.abs(x);
    if (speed >= gesture.peak) gesture.peak = gesture.low = speed;
    else gesture.low = Math.min(gesture.low, speed);
    settling.start();
    if (gesture.spent) return;
    if (!gesture.axis) {
      if (Math.max(Math.abs(gesture.x), Math.abs(gesture.y)) < AXIS_THRESHOLD)
        return;
      gesture.axis = Math.abs(gesture.x) > Math.abs(gesture.y) ? "x" : "y";
      if (!isOpen.value) {
        gesture.spent = gesture.axis === "x";
        if (gesture.spent && gesture.x < 0) return;
        open();
        if (gesture.spent) return;
      }
      gesture.onEffort = reveal.value > 0.5;
      gesture.start =
        gesture.axis === "x"
          ? Math.round(reveal.value)
          : (gesture.onEffort ? effortPosition : modelPosition).value;
      ({ x, y } = gesture);
    }
    closing.stop();
    if (gesture.axis === "x") {
      if (gesture.start === 0 && gesture.x < -CLOSE_INTENT) {
        const swipe = { ...gesture, spent: true };
        close();
        gesture = swipe;
        settling.start();
      } else if (levels.value.length > 0) {
        revealed.value = clamp(revealed.value + x / effortWidth(), 1);
        gesture.spent = revealed.value === 1 - gesture.start;
      }
      return;
    }
    // At most one option at a time, so a mouse wheel's notch moves exactly one.
    const step = Math.min(Math.max(y / STEP, -1), 1);
    if (gesture.onEffort)
      effortPosition.value = clamp(
        effortPosition.value + step,
        levels.value.length - 1,
      );
    else
      modelPosition.value = clamp(
        modelPosition.value + step,
        models.value.length - 1,
      );
  }

  /** The option a gesture ends on: a small nudge still moves one. */
  function rest(position: number, start: number, count: number): number {
    const moved = position - start;
    const nearest = Math.round(position);
    return clamp(
      nearest === Math.round(start) && Math.abs(moved) > STEP_INTENT
        ? nearest + Math.sign(moved)
        : nearest,
      count - 1,
    );
  }

  function settle(): void {
    settling.stop();
    const ended = gesture;
    gesture = undefined;
    if (!isOpen.value) return;
    if (ended?.axis === "x") {
      const moved = revealed.value - ended.start;
      revealed.value =
        Math.abs(moved) > REVEAL_INTENT ? 1 - ended.start : ended.start;
    } else if (ended?.axis === "y") {
      if (ended.onEffort)
        effortPosition.value = rest(
          effortPosition.value,
          ended.start,
          levels.value.length,
        );
      else
        modelPosition.value = rest(
          modelPosition.value,
          ended.start,
          models.value.length,
        );
      commit(ended.onEffort);
    }
    if (!isHeld) closing.start();
  }

  /** Selects what the wheels show, when that is not in use already. */
  function commit(effort: boolean): void {
    const next = model.value;
    if (!next) return;
    const selection = modelsStore.selectionFor(sessionId());
    const isCurrent =
      selection?.modelId === next.id &&
      selection.providerId === next.providerId;
    const level = effort
      ? levels.value[Math.round(effortPosition.value)]
      : undefined;
    if (isCurrent && (!level || level === selection.thinkingLevel)) return;
    void modelsStore.select(next, level, sessionId());
  }

  /** The pointer on the wheels keeps them open. */
  function hold(held: boolean): void {
    isHeld = held;
    if (held) closing.stop();
    else if (isOpen.value && !gesture) closing.start();
  }

  function close(): void {
    settle();
    closing.stop();
    isHeld = false;
    isOpen.value = false;
  }

  // Typing or sending goes on with what the wheels show.
  useEventListener(
    document,
    "keydown",
    (event: KeyboardEvent) => {
      if (
        isOpen.value &&
        !["Shift", "Alt", "Control", "Meta"].includes(event.key)
      )
        close();
    },
    { capture: true },
  );
  onScopeDispose(close);

  return {
    isOpen,
    models,
    modelPosition,
    levels,
    effortPosition,
    reveal,
    scroll,
    commit,
    hold,
    close,
  };
}
