import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, ref, Transition, useTemplateRef } from "vue";
import { useLineSwap } from "../useLineSwap";

/** Layout the test sets: the width of the label shown now. */
let labelWidth = 0;
let resize: () => void = () => {};
const animations: { element: Element; keyframes: Keyframe[]; end(): void }[] =
  [];

const Line = defineComponent({
  components: { Transition },
  props: { label: { type: String, required: true } },
  setup() {
    const line = useTemplateRef<HTMLElement>("line");
    const tail = useTemplateRef<HTMLElement>("tail");
    return useLineSwap({ line, tail, active: ref(true) });
  },
  template: `<p ref="line"><Transition :css="false" @enter="onEnter" @leave="onLeave"><b :key="label" data-swap="label">{{ label }}</b></Transition><i ref="tail" /></p>`,
});

/** With the real Transition, which the test utils stub by default. */
function mountLine() {
  return mount(Line, {
    props: { label: "One" },
    global: { stubs: { transition: false } },
  });
}

describe("useLineSwap", () => {
  beforeEach(() => {
    animations.length = 0;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const define = (name: string, descriptor: PropertyDescriptor) =>
      Object.defineProperty(HTMLElement.prototype, name, {
        configurable: true,
        ...descriptor,
      });
    define("offsetTop", { get: () => 0 });
    define("offsetLeft", {
      get(this: HTMLElement) {
        return this.tagName === "I" ? labelWidth : 0;
      },
    });
    define("offsetWidth", { get: () => labelWidth });
    define("animate", {
      value(this: HTMLElement, keyframes: Keyframe[]) {
        let end = () => {};
        const finished = new Promise<void>((resolve) => (end = resolve));
        animations.push({ element: this, keyframes, end });
        return { finished, cancel() {}, playState: "finished" };
      },
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    for (const name of ["offsetTop", "offsetLeft", "offsetWidth", "animate"])
      Reflect.deleteProperty(HTMLElement.prototype, name);
  });

  it("pins the old label where it showed and glides the tail", async () => {
    labelWidth = 80;
    const wrapper = mountLine();
    await flushPromises();
    resize();
    // Nothing moves until something changes.
    expect(animations).toHaveLength(0);

    await wrapper.setProps({ label: "Two" });
    const [old, next] = wrapper.findAll("b");
    expect(old.text()).toBe("One");
    expect(old.attributes("style")).toContain("position: absolute");
    expect(old.attributes("style")).toContain("width: 80px");
    expect(next.text()).toBe("Two");
    expect(next.attributes("style")).toBeUndefined();

    labelWidth = 200;
    resize();
    const glide = animations.at(-1)!;
    expect(glide.element.tagName).toBe("I");
    expect(glide.keyframes[0]).toEqual({ transform: "translateX(-120px)" });

    for (const animation of animations) animation.end();
    await flushPromises();
    expect(wrapper.findAll("b").map((label) => label.text())).toEqual(["Two"]);
    wrapper.unmount();
  });

  it("shows every change at once, however fast they come", async () => {
    labelWidth = 80;
    const wrapper = mountLine();
    await flushPromises();
    resize();
    for (const label of ["Two", "Three", "Four"]) {
      await wrapper.setProps({ label });
      resize();
      expect(wrapper.get("b[data-swap]").text()).toBe(label);
    }
    wrapper.unmount();
  });

  it("replaces at once with reduced motion", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const wrapper = mountLine();
    await flushPromises();
    resize();
    await wrapper.setProps({ label: "Two" });
    expect(wrapper.findAll("b")).toHaveLength(1);
    expect(animations).toHaveLength(0);
    wrapper.unmount();
  });
});
