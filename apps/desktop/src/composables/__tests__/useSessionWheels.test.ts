import { createTestingPinia } from "@pinia/testing";
import { mount } from "@vue/test-utils";
import { setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createAppI18n } from "@/app/i18n";
import type { PineApprovalMode } from "@/shared/agent";
import type { PineModelDescriptor, PineThinkingLevel } from "@/shared/models";
import { useModelsStore } from "@/stores/models";
import { useSessionWheels } from "../useSessionWheels";

const model = (id: string, supportedThinkingLevels: PineThinkingLevel[]) =>
  ({
    id,
    name: id,
    providerId: "anthropic",
    providerName: "Anthropic",
    supportedThinkingLevels,
  }) as unknown as PineModelDescriptor;
const models = [
  model("one", ["low", "medium", "high"]),
  model("two", ["low", "medium", "high"]),
  model("three", ["off"]),
];

function mountWheel() {
  const haptic = vi.fn();
  vi.stubGlobal("pine", { performHaptic: haptic });
  setActivePinia(createTestingPinia({ createSpy: vi.fn, stubActions: false }));
  const store = useModelsStore();
  const select = vi.fn((next: PineModelDescriptor, level = "medium") => {
    store.catalog = {
      ...store.catalog,
      selection: {
        modelId: next.id,
        providerId: next.providerId,
        thinkingLevel: level as PineThinkingLevel,
      },
    };
    return Promise.resolve();
  });
  store.select = select;
  store.catalog = {
    models,
    providers: [
      {
        authMethods: [],
        configured: true,
        id: "anthropic",
        modelCount: 3,
        name: "Anthropic",
      },
    ],
    selection: {
      modelId: "one",
      providerId: "anthropic",
      thinkingLevel: "medium",
    },
  } as unknown as typeof store.catalog;
  for (const each of models)
    if (!store.isFavorite(each)) store.toggleFavorite(each);
  const state = {
    approvalMode: "auto-approve" as PineApprovalMode,
    isEnabled: true,
  };
  const selectApproval = vi.fn((mode: PineApprovalMode) => {
    state.approvalMode = mode;
  });
  let wheel!: ReturnType<typeof useSessionWheels>;
  const wrapper = mount(
    defineComponent({
      setup() {
        wheel = useSessionWheels({
          sessionId: () => undefined,
          effortWidth: () => 100,
          isEnabled: () => state.isEnabled,
          approvalModes: () => ["let-me-review", "auto-approve", "YOLO"],
          approvalMode: () => state.approvalMode,
          selectApproval,
        });
        return () => h("div");
      },
    }),
    { global: { plugins: [createAppI18n("en-US")] } },
  );
  const region = document.body.appendChild(document.createElement("div"));
  region.addEventListener("wheel", (event) => wheel.scrollOpen(event), {
    capture: true,
  });
  region.addEventListener("wheel", (event) => wheel.scrollContent(event));
  const wheelEvent = (deltaX: number, deltaY: number) => {
    // A touchpad scrolls once a frame.
    vi.advanceTimersByTime(16);
    const event = new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      composed: true,
      deltaX,
      deltaY,
    });
    Object.defineProperty(event, "timeStamp", { value: Date.now() });
    return event;
  };
  /** Over the Model control. */
  const scroll = (deltaX: number, deltaY: number) => {
    const event = wheelEvent(deltaX, deltaY);
    wheel.scroll(event, "model");
    return event;
  };
  /** In the conversation. */
  const swipe = (deltaX: number, deltaY: number, target: Element = region) => {
    const event = wheelEvent(deltaX, deltaY);
    target.dispatchEvent(event);
    return event;
  };
  const rest = () => vi.advanceTimersByTimeAsync(300);
  return {
    haptic,
    region,
    rest,
    scroll,
    select,
    selectApproval,
    state,
    swipe,
    wheel,
    wrapper,
  };
}

let mounted: ReturnType<typeof mountWheel>;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  mounted = mountWheel();
});
afterEach(() => {
  mounted.wrapper.unmount();
  mounted.region.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useSessionWheels", () => {
  it("selects the model a scroll ends on, not those it passes", async () => {
    const { rest, scroll, select, wheel } = mounted;
    expect(scroll(0, 100).defaultPrevented).toBe(true);
    scroll(0, 100);
    expect(wheel.panel.value).toBe("model");
    expect(select).not.toHaveBeenCalled();
    await rest();
    expect(select).toHaveBeenCalledTimes(1);
    expect(select).toHaveBeenCalledWith(models[2], undefined, undefined);
    await vi.advanceTimersByTimeAsync(2000);
    expect(wheel.panel.value).toBeNull();
  });

  it("takes a clear swipe on a touchpad to open or to move", async () => {
    const { rest, scroll, wheel } = mounted;
    for (const [x, y] of [
      [0, 20],
      [40, 0],
      [60, 50],
    ] as const) {
      scroll(x, y);
      await rest();
      expect(wheel.panel.value).toBeNull();
    }
    scroll(0, 30);
    await rest();
    expect(wheel.modelPosition.value).toBe(1);
    scroll(0, 18);
    await rest();
    expect(wheel.modelPosition.value).toBe(1);
  });

  it("moves one option or level for a Mac mouse wheel's slowest notch", async () => {
    const { haptic, rest, scroll, wheel } = mounted;
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    const notch = 4.000244140625;
    scroll(0, notch);
    await rest();
    expect(wheel.modelPosition.value).toBe(1);
    scroll(notch, 0);
    await rest();
    expect(wheel.reveal.value).toBe(1);
    expect(haptic).not.toHaveBeenCalled();
  });

  it("taps the touchpad with each level and option", async () => {
    const { haptic, rest, scroll } = mounted;
    scroll(60, 0);
    await rest();
    expect(haptic.mock.calls).toEqual([["level"]]);
    scroll(0, 20);
    expect(haptic).toHaveBeenCalledTimes(1);
    scroll(0, 20);
    expect(haptic.mock.calls.slice(1)).toEqual([["option"]]);
    await rest();
    scroll(-60, 0);
    await rest();
    expect(haptic.mock.calls.slice(2)).toEqual([["level"]]);
  });

  it("goes one level in or out with each swipe", async () => {
    const { rest, scroll, select, wheel } = mounted;
    for (const x of [10, 60, 60, 30, 10, 4]) scroll(x, 0);
    expect(wheel.panel.value).toBe("model");
    expect(wheel.reveal.value).toBe(0);
    // The finger speeding up again is not another swipe, nor is momentum.
    for (const x of [20, 90, 200, 160]) scroll(x, 0);
    for (let x = 150; x > 3; x *= 0.93) scroll(x, 0);
    expect(wheel.reveal.value).toBe(0);
    // Another swipe, before the momentum of the first has run out.
    for (const x of [20, 60, 50, 10, 4]) scroll(x, 0);
    expect(wheel.reveal.value).toBe(1);
    await rest();

    for (const x of [-60, -90, -60, -20, -5]) scroll(x, 0);
    expect(wheel.reveal.value).toBe(0);
    expect(wheel.panel.value).toBe("model");
    for (const x of [-20, -90, -45]) scroll(x, 0);
    expect(wheel.panel.value).toBe("model");
    await rest();
    for (const x of [-20, -45]) scroll(x, 0);
    expect(wheel.panel.value).toBeNull();
    for (const x of [-60, -30, -5]) scroll(x, 0);
    await rest();
    expect(wheel.panel.value).toBeNull();
    expect(select).not.toHaveBeenCalled();
  });

  it("follows the finger to the left, then turns the efforts", async () => {
    const { rest, scroll, select, wheel } = mounted;
    scroll(50, 0);
    await rest();
    scroll(66, 3);
    expect(wheel.reveal.value).toBeCloseTo(0.55);
    await rest();
    expect(wheel.reveal.value).toBe(1);
    expect(select).not.toHaveBeenCalled();

    scroll(0, -100);
    await rest();
    expect(select).toHaveBeenLastCalledWith(models[0], "high", undefined);
    expect(wheel.modelPosition.value).toBe(0);

    scroll(-66, 0);
    await rest();
    expect(wheel.reveal.value).toBe(0);
  });

  it("goes back when the finger hardly moved", async () => {
    const { rest, scroll, wheel } = mounted;
    scroll(50, 0);
    await rest();
    scroll(50, 0);
    await rest();
    expect(wheel.panel.value).toBe("model");
    expect(wheel.reveal.value).toBe(0);
  });

  it("has no efforts to bring out for a model without a choice", async () => {
    const { rest, scroll, wheel } = mounted;
    scroll(0, 100);
    scroll(0, 100);
    await rest();
    scroll(80, 0);
    await rest();
    expect(wheel.levels.value).toEqual([]);
    expect(wheel.reveal.value).toBe(0);
  });

  it("selects at once when typing goes on", () => {
    const { scroll, select, wheel } = mounted;
    scroll(0, 100);
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(select).toHaveBeenCalledWith(models[1], undefined, undefined);
    expect(wheel.panel.value).toBeNull();
  });

  it("has the approval modes on the other side", async () => {
    const { rest, selectApproval, swipe, wheel } = mounted;
    for (const x of [-20, -60, -30, -4]) swipe(x, 0);
    expect(wheel.panel.value).toBe("approval");
    await rest();
    swipe(-80, 0);
    await rest();
    expect(wheel.panel.value).toBe("approval");
    expect(swipe(0, -30).defaultPrevented).toBe(true);
    await rest();
    expect(selectApproval.mock.calls).toEqual([["let-me-review"]]);
    // One swipe closes it, and does not go on to the models.
    for (const x of [30, 60, 80, 40, 10]) swipe(x, 0);
    expect(wheel.panel.value).toBeNull();
    // Nor does it speeding up again, or its momentum.
    for (const x of [40, 90, 200]) swipe(x, 0);
    for (let x = 180; x > 40; x *= 0.93) swipe(x, 0);
    expect(wheel.panel.value).toBeNull();
    // Swiping again and again gets there without a pause.
    for (const x of [10, 30, 60, 40, 10]) swipe(x, 0);
    expect(wheel.panel.value).toBe("model");
  });

  it("stays open on YOLO, so that going back takes it back", async () => {
    const { rest, selectApproval, swipe, wheel } = mounted;
    swipe(-60, 0);
    await rest();
    swipe(0, 60);
    await rest();
    expect(wheel.panel.value).toBe("approval");
    swipe(0, -60);
    await rest();
    expect(selectApproval.mock.calls).toEqual([["YOLO"], ["auto-approve"]]);
  });

  it("leaves the conversation its scrolling", async () => {
    const { region, rest, swipe, wheel } = mounted;
    expect(swipe(3, 90).defaultPrevented).toBe(false);
    swipe(0, 90);
    await rest();
    expect(wheel.panel.value).toBeNull();

    const table = region.appendChild(document.createElement("div"));
    const cell = table.appendChild(document.createElement("span"));
    table.style.overflowX = "auto";
    const width = vi.spyOn(table, "scrollWidth", "get").mockReturnValue(900);
    vi.spyOn(table, "clientWidth", "get").mockReturnValue(400);
    for (const x of [90, -90]) {
      expect(swipe(x, 0, cell).defaultPrevented).toBe(false);
      await rest();
      expect(wheel.panel.value).toBeNull();
    }
    // Fitting its width, it has nothing to scroll.
    width.mockReturnValue(400);
    expect(swipe(90, 0, cell).defaultPrevented).toBe(true);
    expect(wheel.panel.value).toBe("model");

    width.mockReturnValue(900);
    await rest();
    expect(swipe(-90, 0, cell).defaultPrevented).toBe(false);
    expect(wheel.panel.value).toBe("model");
  });

  it("is not opened by scrolling up or down that drifts sideways", async () => {
    const { rest, swipe, wheel } = mounted;
    // Slanted, though more sideways than upright.
    for (let index = 0; index < 8; index += 1) swipe(20, 9);
    await rest();
    expect(wheel.panel.value).toBeNull();
    // Beginning sideways, then going up and down.
    for (const [x, y] of [
      [30, 2],
      [8, 25],
      [9, -25],
      [20, 10],
    ] as const)
      swipe(x, y);
    await rest();
    expect(wheel.panel.value).toBeNull();
    // Veering off as the fingers leave.
    for (const y of [30, 60, 40]) swipe(0, y);
    for (const x of [30, 50, 30, 10]) swipe(x, 1);
    expect(wheel.panel.value).toBeNull();
  });

  it("opens with a level swipe soon after scrolling", async () => {
    const { swipe, wheel } = mounted;
    for (const y of [30, 60, 40]) swipe(0, y);
    // The fingers are set down anew, before the scroll has settled.
    await vi.advanceTimersByTimeAsync(80);
    for (const x of [10, 30, 30]) swipe(x, 3);
    expect(wheel.panel.value).toBe("model");
  });

  it("opens nothing while its controls are out of reach", () => {
    const { state, swipe, wheel } = mounted;
    state.isEnabled = false;
    expect(swipe(90, 0).defaultPrevented).toBe(false);
    expect(wheel.panel.value).toBeNull();
  });
});
