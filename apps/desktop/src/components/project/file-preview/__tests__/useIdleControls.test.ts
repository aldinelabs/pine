import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, nextTick, ref } from "vue";
import { CONTROLS_IDLE_MS, useIdleControls } from "../useIdleControls";

function render() {
  const canHide = ref(false);
  let controls!: ReturnType<typeof useIdleControls>;
  const wrapper = mount(
    defineComponent({
      setup() {
        controls = useIdleControls(() => canHide.value);
        return () => null;
      },
    }),
  );
  return { canHide, controls, wrapper };
}

describe("useIdleControls", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("hides after a quiet moment only while hiding is allowed", async () => {
    const { canHide, controls, wrapper } = render();
    vi.advanceTimersByTime(CONTROLS_IDLE_MS * 2);
    expect(controls.visible.value).toBe(true);

    canHide.value = true;
    await nextTick();
    vi.advanceTimersByTime(CONTROLS_IDLE_MS);
    expect(controls.visible.value).toBe(false);

    canHide.value = false;
    await nextTick();
    expect(controls.visible.value).toBe(true);
    wrapper.unmount();
  });

  it("comes back on pointer movement or a key, then hides again", async () => {
    const { canHide, controls, wrapper } = render();
    canHide.value = true;
    await nextTick();
    vi.advanceTimersByTime(CONTROLS_IDLE_MS);

    controls.wake();
    expect(controls.visible.value).toBe(true);
    vi.advanceTimersByTime(CONTROLS_IDLE_MS);
    expect(controls.visible.value).toBe(false);

    window.dispatchEvent(new KeyboardEvent("keydown", { key: "l" }));
    expect(controls.visible.value).toBe(true);
    wrapper.unmount();
  });

  it("stays while the pointer rests on the controls", async () => {
    const { canHide, controls, wrapper } = render();
    canHide.value = true;
    controls.hovered.value = true;
    await nextTick();
    vi.advanceTimersByTime(CONTROLS_IDLE_MS * 2);
    expect(controls.visible.value).toBe(true);
    wrapper.unmount();
  });
});
