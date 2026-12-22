import { useEventListener, useThrottleFn, useTimeoutFn } from "@vueuse/core";
import { computed, onScopeDispose, ref, shallowRef, watch } from "vue";
import type { PineModelDescriptor, PineThinkingLevel } from "@/shared/models";
import { pineModelKey, useModelsStore } from "@/stores/models";
import { useModelMenu } from "./useModelMenu";

/** Scrolling that moves a wheel by one option, in pixels. */
const STEP = 60;
/** The least sideways scrolling that brings the efforts out, in pixels. */
const REVEAL_TRAVEL = 120;
/** Taps closer together than this blur into a faint buzz. */
const TAP_INTERVAL_MS = 80;
/** No scrolling for this long ends a gesture. */
const SETTLE_MS = 140;
/** The wheel leaves this long after the last gesture. */
const CLOSE_MS = 1500;
/**
 * What counts as meant. A touchpad is easily brushed, so it takes a clear
 * swipe; a mouse wheel's single notch, which can be 4 pixels, is always meant.
 */
interface Intent {
  /** Scrolling that tells the direction, on the wheel and to open it. */
  axis: number;
  openingAxis: number;
  /** Scrolling sideways that opens or closes the model wheel. */
  level: number;
  /** The shares of an option and of the way out. */
  step: number;
  reveal: number;
}
const TOUCHPAD: Intent = {
  axis: 12,
  openingAxis: 24,
  level: 48,
  step: 0.35,
  reveal: 0.5,
};
const MOUSE: Intent = {
  axis: 3,
  openingAxis: 3,
  level: 3,
  step: 0.05,
  reveal: 0.02,
};
/** How much more sideways than upright a swipe between levels is. */
const SIDEWAYS = 1.5;
/** Scrolling in one event that is no tremble, in pixels. */
const CLEAR_MOVE = 12;

const clamp = (value: number, max: number) =>
  Math.min(Math.max(value, 0), Math.max(max, 0));

interface Gesture {
  isMouse: boolean;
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

const isMac = () => navigator.platform.startsWith("Mac");

/**
 * Whether a gesture's first event is a mouse wheel's notch, as opposed to a
 * touchpad's continuous scrolling. Windows and Linux report 120 per notch.
 * On macOS a notch is a multiple of a tenth of 40 pixels in fixed point, so
 * 4.0002 rather than a touchpad's whole or half pixels.
 */
function isNotch(event: WheelEvent): boolean {
  if (event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL) return true;
  const delta = event.deltaX || event.deltaY;
  if (!isMac()) {
    const { wheelDeltaX = 0, wheelDeltaY = 0 } = event as WheelEvent & {
      wheelDeltaX?: number;
      wheelDeltaY?: number;
    };
    const legacy = event.deltaX ? wheelDeltaX : wheelDeltaY;
    // A touchpad's is three times its delta, which can be 120 by chance.
    return (
      legacy !== 0 &&
      legacy % 120 === 0 &&
      Math.abs(legacy) !== 3 * Math.abs(delta)
    );
  }
  if (delta !== 0 && delta % 40 === 0) return true;
  const tenths = Math.round(delta / 4);
  return (
    tenths !== 0 &&
    !Number.isInteger(delta) &&
    Math.abs(delta - tenths * 4) < 0.02
  );
}

/**
 * The sign of scrolling to the left. A touchpad's content follows the finger,
 * and macOS reports a tilted mouse wheel the same way; elsewhere its tilt has
 * the opposite sign.
 */
const leftward = (isMouse: boolean) => (isMouse && !isMac() ? -1 : 1);

/**
 * Scrolling over the composer's Model control goes through levels: nothing,
 * a wheel of the Model menu's models, and beside it a wheel of the model's
 * reasoning efforts. Each swipe to the left goes one level in and each to the
 * right one level out. Up and down turn the innermost wheel, and open the
 * models' when none is. What a gesture ends on is selected. A Mac's trackpad
 * taps the finger with each option and level.
 *
 * `effortWidth` is the room the effort wheel takes, in pixels.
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

  const settling = useTimeoutFn(() => felt(settle), SETTLE_MS, {
    immediate: false,
  });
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
    const again = low < peak / 2 && along > low * 2 + 8;
    return turned || again;
  }

  /** Skips options that pass too fast, but not the last one. */
  const tapOption = useThrottleFn(
    () => {
      if (isOpen.value) window.pine?.performHaptic?.("option");
    },
    TAP_INTERVAL_MS,
    true,
  );

  /** Taps the touchpad once when `run` passes an option or changes level. */
  function felt(run: () => void): void {
    const look = () => {
      const isOnEffort = reveal.value > 0.5;
      return {
        level: isOpen.value ? (isOnEffort ? 2 : 1) : 0,
        option: Math.round((isOnEffort ? effortPosition : modelPosition).value),
      };
    };
    const before = look();
    const last = gesture;
    run();
    const after = look();
    if ((gesture ?? last)?.isMouse) return;
    if (after.level !== before.level) window.pine?.performHaptic?.("level");
    else if (after.level > 0 && after.option !== before.option)
      void tapOption();
  }

  function scroll(event: WheelEvent): void {
    if (!isOpen.value && groups.value.length === 0) return;
    event.preventDefault();
    felt(() => turn(event));
  }

  function turn(event: WheelEvent): void {
    const isMouse = gesture?.isMouse ?? isNotch(event);
    const intent = isMouse ? MOUSE : TOUCHPAD;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 24;
    // From here on, sideways is positive to the left.
    let x = event.deltaX * unit * leftward(isMouse);
    let y = event.deltaY * unit;
    if (gesture && isFresh(gesture, x, y)) settle();
    gesture ??= {
      isMouse,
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
      const [sideways, upright] = [Math.abs(gesture.x), Math.abs(gesture.y)];
      if (
        Math.max(sideways, upright) <
        (isOpen.value ? intent.axis : intent.openingAxis)
      )
        return;
      if (sideways > upright * SIDEWAYS) gesture.axis = "x";
      else if (upright >= sideways) gesture.axis = "y";
      else return;
      if (gesture.axis === "y" && !isOpen.value) open();
      gesture.onEffort = reveal.value > 0.5;
      gesture.start =
        gesture.axis === "x"
          ? Math.round(reveal.value)
          : (gesture.onEffort ? effortPosition : modelPosition).value;
      ({ x, y } = gesture);
    }
    closing.stop();
    if (gesture.axis === "x") {
      if (!isOpen.value) {
        if (gesture.x >= intent.level) open();
        gesture.spent = isOpen.value || gesture.x < 0;
      } else if (gesture.start === 0 && gesture.x <= -intent.level) {
        const swipe = { ...gesture, spent: true };
        close();
        gesture = swipe;
        settling.start();
      } else if (levels.value.length > 0) {
        const travel = Math.max(effortWidth(), REVEAL_TRAVEL);
        revealed.value = clamp(revealed.value + x / travel, 1);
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

  /** The option a gesture ends on: a short one still moves one. */
  function rest(
    position: number,
    { start, isMouse }: Gesture,
    count: number,
  ): number {
    const intent = isMouse ? MOUSE : TOUCHPAD;
    const moved = position - start;
    const nearest = Math.round(position);
    return clamp(
      nearest === Math.round(start) && Math.abs(moved) > intent.step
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
        Math.abs(moved) > (ended.isMouse ? MOUSE : TOUCHPAD).reveal
          ? 1 - ended.start
          : ended.start;
    } else if (ended?.axis === "y") {
      if (ended.onEffort)
        effortPosition.value = rest(
          effortPosition.value,
          ended,
          levels.value.length,
        );
      else
        modelPosition.value = rest(
          modelPosition.value,
          ended,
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
