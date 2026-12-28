import { useEventListener, useTimeoutFn } from "@vueuse/core";
import { computed, onScopeDispose, ref, shallowRef, watch } from "vue";
import type { PineApprovalMode } from "@/shared/agent";
import type { PineModelDescriptor, PineThinkingLevel } from "@/shared/models";
import { pineModelKey, useModelsStore } from "@/stores/models";
import { useModelMenu } from "./useModelMenu";

/** Scrolling that moves a wheel by one option, in pixels. */
const STEP = 60;
/** The least sideways scrolling that brings the efforts out, in pixels. */
const REVEAL_TRAVEL = 120;
/** No scrolling for this long ends a gesture. */
const SETTLE_MS = 140;
/**
 * Each level takes a swipe of its own. A swipe that has changed the level can
 * still speed up for this long; after that, only another one does.
 */
const SWIPE_MS = 300;
/** A touchpad scrolls once a frame; a longer gap is the finger set down anew. */
const FRAME_MS = 16;
const LIFT_MS = 60;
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
/**
 * How much more sideways than upright a swipe between levels is. Opening a
 * wheel takes a flatter one, within about 18 degrees, since scrolling the
 * conversation drifts sideways too.
 */
const SIDEWAYS = 2;
const OPENING_SIDEWAYS = 3;
/** Scrolling in one event that is no tremble, in pixels. */
const CLEAR_MOVE = 12;

/** The model wheel is at the right of the conversation, the other at the left. */
export type SessionWheel = "approval" | "model";

const clamp = (value: number, max: number) =>
  Math.min(Math.max(value, 0), Math.max(max, 0));

interface Gesture {
  isMouse: boolean;
  axis?: "x" | "y";
  x: number;
  y: number;
  /** All its scrolling up and down, which does not cancel out as `y` does. */
  upright: number;
  /** The time of its last event. */
  at: number;
  /** The effort wheel was out when it began, so up and down turn that one. */
  onEffort: boolean;
  /** Where the wheel it turns began. */
  start: number;
  /**
   * It has gone one level in or out, which is all one swipe does: the rest
   * of it, and a touchpad's momentum, goes nowhere.
   */
  spent: boolean;
}

/** A swipe that has changed the level, and how fast it goes on. */
interface Swipe {
  way: number;
  since: number;
  /** The time of its last event. */
  at: number;
  /** The fastest it went, and the slowest since, in pixels a frame. */
  peak: number;
  low: number;
}

const begun = (x: number, now: number): Swipe => ({
  way: Math.sign(x),
  since: now,
  at: now,
  peak: 0,
  low: 0,
});

/**
 * Whether scrolling on the same way still belongs to `swipe`. Its momentum
 * only slows down, so clearly speeding up again is another swipe, with no need
 * to wait for the momentum to end.
 */
function runsOn(swipe: Swipe, distance: number, now: number): boolean {
  const gap = now - swipe.at;
  swipe.at = now;
  // Events held up by a busy page arrive as one.
  const speed =
    (distance * FRAME_MS) / Math.min(Math.max(gap, FRAME_MS), LIFT_MS);
  if (gap > LIFT_MS) swipe.low = 0;
  else if (speed >= swipe.peak) swipe.peak = swipe.low = speed;
  else swipe.low = Math.min(swipe.low, speed);
  if (now - swipe.since < SWIPE_MS) return true;
  if (gap > SETTLE_MS) return false;
  return swipe.low > swipe.peak / 2 || speed <= swipe.low * 2 + 8;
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

const isSideways = (event: WheelEvent) =>
  Math.abs(event.deltaX) > Math.abs(event.deltaY);

/**
 * Whether something under the pointer scrolls sideways, such as a wide table
 * or a code block. At its end too: running into it is not a swipe.
 */
function hasSidewaysScroller(event: WheelEvent): boolean {
  for (const element of event.composedPath()) {
    if (element === event.currentTarget) return false;
    if (
      element instanceof Element &&
      element.scrollWidth > element.clientWidth + 1 &&
      ["auto", "scroll"].includes(getComputedStyle(element).overflowX)
    )
      return true;
  }
  return false;
}

/**
 * The wheels at the sides of a conversation lie on one line of levels: the
 * approval modes, nothing, the Model menu's models, and the model's reasoning
 * efforts. Each swipe to the left goes one level towards the efforts and each
 * to the right one towards the approval modes. Up and down turn the wheel
 * that is open, and over a wheel's own control open it. What a gesture ends
 * on is selected. A Mac's trackpad taps the finger with each option and level.
 *
 * `effortWidth` is the room the effort wheel takes, in pixels.
 */
export function useSessionWheels({
  sessionId,
  effortWidth,
  isEnabled,
  approvalModes,
  approvalMode,
  selectApproval,
}: {
  sessionId: () => string | undefined;
  effortWidth: () => number;
  isEnabled: () => boolean;
  approvalModes: () => readonly PineApprovalMode[];
  approvalMode: () => PineApprovalMode;
  selectApproval: (mode: PineApprovalMode) => void;
}) {
  const modelsStore = useModelsStore();
  const { groups } = useModelMenu(sessionId);

  const panel = ref<SessionWheel | null>(null);
  /** As they were on opening: selecting a model can reorder the menu's. */
  const models = shallowRef<readonly PineModelDescriptor[]>([]);
  const modelPosition = ref(0);
  const approvalPosition = ref(0);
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
  /** The swipe that changed the level last, until another one begins. */
  let last: Swipe | undefined;

  const settling = useTimeoutFn(() => felt(settle), SETTLE_MS, {
    immediate: false,
  });
  const closing = useTimeoutFn(close, CLOSE_MS, { immediate: false });

  watch(
    [levels, () => modelsStore.selectionFor(sessionId()), panel],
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

  function canOpen(wheel: SessionWheel): boolean {
    return (
      isEnabled() &&
      (wheel === "model" ? groups.value : approvalModes()).length > 0
    );
  }

  function open(wheel: SessionWheel): void {
    if (wheel === "approval")
      approvalPosition.value = Math.max(
        approvalModes().indexOf(approvalMode()),
        0,
      );
    else {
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
    }
    panel.value = wheel;
  }

  /** The position up and down turn, and how many options it has. */
  function turned(onEffort: boolean) {
    if (panel.value === "approval")
      return { position: approvalPosition, count: approvalModes().length };
    return onEffort
      ? { position: effortPosition, count: levels.value.length }
      : { position: modelPosition, count: models.value.length };
  }

  /** Whether an event starts a new gesture though the last has not rested. */
  function isFresh({ axis, spent, x: sum }: Gesture, x: number, y: number) {
    const [along, across] =
      axis === "x" ? [Math.abs(x), Math.abs(y)] : [Math.abs(y), Math.abs(x)];
    if (axis && across > CLEAR_MOVE && across > along * 2) return true;
    if (!spent) return false;
    return x * sum < 0 && along > CLEAR_MOVE;
  }

  /** Taps the touchpad once when `run` passes an option or changes level. */
  function felt(run: () => void): void {
    const look = () => {
      const isOnEffort = reveal.value > 0.5;
      return {
        level:
          panel.value === "model"
            ? isOnEffort
              ? 2
              : 1
            : panel.value === "approval"
              ? -1
              : 0,
        option: Math.round(turned(isOnEffort).position.value),
      };
    };
    const before = look();
    const running = gesture;
    run();
    const after = look();
    if ((gesture ?? running)?.isMouse) return;
    if (after.level !== before.level) window.pine?.performHaptic?.("level");
    else if (after.level !== 0 && after.option !== before.option)
      window.pine?.performHaptic?.("option");
  }

  /** Scrolling over the control that `wheel` belongs to. */
  function scroll(event: WheelEvent, wheel: SessionWheel): void {
    if (event.ctrlKey || (!panel.value && !canOpen(wheel))) return;
    event.preventDefault();
    if (panel.value && panel.value !== wheel && !isSideways(event)) close();
    felt(() => turn(event, wheel));
  }

  /**
   * Scrolling anywhere in the conversation while a wheel is open turns it, in
   * the capture phase, so that the conversation stays where it is.
   */
  function scrollOpen(event: WheelEvent): void {
    if (!panel.value || event.ctrlKey) return;
    if (isSideways(event) && hasSidewaysScroller(event)) return;
    event.preventDefault();
    event.stopPropagation();
    felt(() => turn(event));
  }

  /**
   * Scrolling in the conversation while no wheel is open, when nothing in it
   * has used the event: sideways opens one, where there is nothing to scroll
   * sideways.
   */
  function scrollContent(event: WheelEvent): void {
    if (panel.value || event.ctrlKey || event.defaultPrevented) return;
    if (isSideways(event)) {
      if (!isEnabled() || hasSidewaysScroller(event)) return;
      event.preventDefault();
    }
    felt(() => turn(event));
  }

  function turn(event: WheelEvent, wheel?: SessionWheel): void {
    const isMouse = gesture?.isMouse ?? isNotch(event);
    const intent = isMouse ? MOUSE : TOUCHPAD;
    const unit = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? 1 : 24;
    // From here on, sideways is positive to the left.
    let x = event.deltaX * unit * leftward(isMouse);
    let y = event.deltaY * unit;
    if (isSideways(event) && last && x * last.way > 0) {
      if (runsOn(last, Math.abs(x), event.timeStamp)) {
        if (gesture) settling.start();
        return;
      }
      last = undefined;
      settle();
    }
    if (gesture && !panel.value && !isMouse && gesture.axis === "y") {
      // Fingers veer off as they end a scroll, so one that scrolls the
      // conversation stays that until they are set down anew.
      if (event.timeStamp - gesture.at > LIFT_MS) settle();
    } else if (gesture && isFresh(gesture, x, y)) settle();
    gesture ??= {
      isMouse,
      x: 0,
      y: 0,
      upright: 0,
      at: event.timeStamp,
      onEffort: false,
      start: 0,
      spent: false,
    };
    gesture.x += x;
    gesture.y += y;
    gesture.upright += Math.abs(y);
    gesture.at = event.timeStamp;
    settling.start();
    if (gesture.spent) return;
    if (!gesture.axis) {
      const sideways = Math.abs(gesture.x);
      const { upright } = gesture;
      if (
        Math.max(sideways, upright) <
        (panel.value ? intent.axis : intent.openingAxis)
      )
        return;
      if (upright >= sideways) gesture.axis = "y";
      else if (
        panel.value
          ? sideways > upright * SIDEWAYS
          : // Judged on all of the way, not on how it began.
            sideways >= intent.level && sideways > upright * OPENING_SIDEWAYS
      )
        gesture.axis = "x";
      else return;
      if (gesture.axis === "y" && !panel.value) {
        if (wheel) open(wheel);
        else {
          // The conversation's own scrolling.
          gesture.spent = true;
          return;
        }
      }
      gesture.onEffort = panel.value === "model" && reveal.value > 0.5;
      gesture.start =
        gesture.axis === "x"
          ? Math.round(reveal.value)
          : turned(gesture.onEffort).position.value;
      ({ x, y } = gesture);
    }
    closing.stop();
    if (gesture.axis === "x") {
      if (!panel.value) {
        gesture.spent = true;
        last = begun(gesture.x, event.timeStamp);
        const next = gesture.x > 0 ? "model" : "approval";
        if (canOpen(next)) open(next);
      } else if (
        panel.value === "approval"
          ? gesture.x >= intent.level
          : gesture.start === 0 && gesture.x <= -intent.level
      ) {
        const swipe = { ...gesture, spent: true };
        close();
        gesture = swipe;
        last = begun(gesture.x, event.timeStamp);
        settling.start();
      } else if (panel.value === "model" && levels.value.length > 0) {
        const travel = Math.max(effortWidth(), REVEAL_TRAVEL);
        revealed.value = clamp(revealed.value + x / travel, 1);
        gesture.spent = revealed.value === 1 - gesture.start;
        if (gesture.spent) last = begun(x, event.timeStamp);
      }
      return;
    }
    // At most one option at a time, so a mouse wheel's notch moves exactly one.
    const step = Math.min(Math.max(y / STEP, -1), 1);
    const { position, count } = turned(gesture.onEffort);
    position.value = clamp(position.value + step, count - 1);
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
    if (!panel.value) return;
    if (ended?.axis === "x") {
      const moved = revealed.value - ended.start;
      revealed.value =
        Math.abs(moved) > (ended.isMouse ? MOUSE : TOUCHPAD).reveal
          ? 1 - ended.start
          : ended.start;
    } else if (ended?.axis === "y") {
      const { position, count } = turned(ended.onEffort);
      position.value = rest(position.value, ended, count);
      commit(ended.onEffort);
    }
    if (!isHeld) closing.start();
  }

  /** Selects what the wheels show, when that is not in use already. */
  function commit(effort = false): void {
    if (panel.value === "approval") {
      const mode = approvalModes()[Math.round(approvalPosition.value)];
      if (!mode || mode === approvalMode()) return;
      selectApproval(mode);
      return;
    }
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
    else if (panel.value && !gesture) closing.start();
  }

  function close(): void {
    settle();
    closing.stop();
    isHeld = false;
    panel.value = null;
  }

  // Typing or sending goes on with what the wheels show.
  useEventListener(
    document,
    "keydown",
    (event: KeyboardEvent) => {
      if (
        panel.value &&
        !["Shift", "Alt", "Control", "Meta"].includes(event.key)
      )
        close();
    },
    { capture: true },
  );
  onScopeDispose(close);

  return {
    panel,
    approvalPosition,
    models,
    modelPosition,
    levels,
    effortPosition,
    reveal,
    scroll,
    scrollOpen,
    scrollContent,
    commit,
    hold,
    close,
  };
}
