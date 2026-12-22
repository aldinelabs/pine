import { createTestingPinia } from "@pinia/testing";
import { mount } from "@vue/test-utils";
import { setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createAppI18n } from "@/app/i18n";
import type { PineModelDescriptor, PineThinkingLevel } from "@/shared/models";
import { useModelsStore } from "@/stores/models";
import { useModelWheel } from "../useModelWheel";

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
  let wheel!: ReturnType<typeof useModelWheel>;
  const wrapper = mount(
    defineComponent({
      setup() {
        wheel = useModelWheel(
          () => undefined,
          () => 100,
        );
        return () => h("div");
      },
    }),
    { global: { plugins: [createAppI18n("en-US")] } },
  );
  const scroll = (deltaX: number, deltaY: number) => {
    const event = new WheelEvent("wheel", { cancelable: true, deltaX, deltaY });
    wheel.scroll(event);
    return event;
  };
  const rest = () => vi.advanceTimersByTimeAsync(200);
  return { haptic, rest, scroll, select, wheel, wrapper };
}

let mounted: ReturnType<typeof mountWheel>;
beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  mounted = mountWheel();
});
afterEach(() => {
  mounted.wrapper.unmount();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useModelWheel", () => {
  it("selects the model a scroll ends on, not those it passes", async () => {
    const { rest, scroll, select, wheel } = mounted;
    expect(scroll(0, 100).defaultPrevented).toBe(true);
    scroll(0, 100);
    expect(wheel.isOpen.value).toBe(true);
    expect(select).not.toHaveBeenCalled();
    await rest();
    expect(select).toHaveBeenCalledTimes(1);
    expect(select).toHaveBeenCalledWith(models[2], undefined, undefined);
    await vi.advanceTimersByTimeAsync(2000);
    expect(wheel.isOpen.value).toBe(false);
  });

  it("keeps the taps of a fast scroll apart, and taps for its last option", async () => {
    const { haptic, rest, scroll, wheel } = mounted;
    scroll(60, 0);
    await rest();
    haptic.mockClear();
    scroll(0, 60);
    scroll(0, 60);
    expect(wheel.modelPosition.value).toBe(2);
    expect(haptic.mock.calls).toEqual([["option"]]);
    await rest();
    expect(haptic.mock.calls).toEqual([["option"], ["option"]]);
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
      expect(wheel.isOpen.value).toBe(false);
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
    scroll(-60, 0);
    await rest();
    expect(wheel.isOpen.value).toBe(false);

    for (const x of [10, 60, 60, 30, 10, 4]) scroll(x, 0);
    expect(wheel.isOpen.value).toBe(true);
    expect(wheel.reveal.value).toBe(0);
    // Another swipe, before the momentum of the first has run out.
    for (const x of [20, 60, 50, 10, 4]) scroll(x, 0);
    expect(wheel.reveal.value).toBe(1);
    await rest();

    for (const x of [-60, -90, -60, -20, -5]) scroll(x, 0);
    expect(wheel.reveal.value).toBe(0);
    expect(wheel.isOpen.value).toBe(true);
    for (const x of [-20, -45]) scroll(x, 0);
    expect(wheel.isOpen.value).toBe(false);
    for (const x of [-60, -30, -5]) scroll(x, 0);
    await rest();
    expect(wheel.isOpen.value).toBe(false);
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
    expect(wheel.isOpen.value).toBe(true);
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
    expect(wheel.isOpen.value).toBe(false);
  });
});
