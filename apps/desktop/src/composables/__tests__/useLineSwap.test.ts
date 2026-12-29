import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, ref, Transition, useTemplateRef } from "vue";
import { useLineSwap } from "../useLineSwap";

/** Layout the test sets: where the parts are now, from the line's start. */
let labelWidth = 0;
let labelLeft = 24;
const observed = new Set<Element>();
let resize: () => void = () => {};
const animations: { element: Element; keyframes: Keyframe[]; end(): void }[] =
  [];

const line = (enter: "onEnter" | "onEnterIfMoved") =>
  defineComponent({
    components: { Transition },
    props: { label: { type: String, required: true } },
    setup() {
      const line = useTemplateRef<HTMLElement>("line");
      return useLineSwap({ line, active: ref(true) });
    },
    template: `<p ref="line"><Transition :css="false" @enter="${enter}" @leave="onLeave"><b :key="label" data-swap="label">{{ label }}</b></Transition></p>`,
  });

/** With the real Transition, which the test utils stub by default. */
function mountLine(enter: "onEnter" | "onEnterIfMoved" = "onEnter") {
  return mount(line(enter), {
    props: { label: "One" },
    global: { stubs: { transition: false } },
  });
}

describe("useLineSwap", () => {
  beforeEach(() => {
    animations.length = 0;
    observed.clear();
    labelLeft = 24;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe(element: Element) {
          observed.add(element);
        }
        disconnect() {}
      },
    );
    const define = (name: string, descriptor: PropertyDescriptor) =>
      Object.defineProperty(HTMLElement.prototype, name, {
        configurable: true,
        ...descriptor,
      });
    define("offsetTop", { get: () => 0 });
    define("offsetLeft", { get: () => labelLeft });
    define("getBoundingClientRect", {
      value(this: HTMLElement) {
        const part = this.dataset.swap !== undefined;
        return new DOMRect(part ? labelLeft : 0, 0, labelWidth, 20);
      },
    });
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
    for (const name of [
      "offsetTop",
      "offsetLeft",
      "getBoundingClientRect",
      "animate",
    ])
      Reflect.deleteProperty(HTMLElement.prototype, name);
  });

  it("pins the old label where it showed while the new one fades in", async () => {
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
    expect(old.attributes("style")).toContain("left: 24px");
    expect(old.attributes("style")).toContain("width: 80px");
    expect(next.text()).toBe("Two");
    expect(next.attributes("style")).toBeUndefined();

    // The old one starts from the opacity it shows, so it has no start frame.
    expect(
      animations.map(({ element, keyframes }) => [
        element.textContent,
        keyframes,
      ]),
    ).toEqual([
      ["One", [{ opacity: 0 }]],
      ["Two", [{ opacity: 0 }, { opacity: 1 }]],
    ]);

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

  it("leaves a part that comes back in the same place still", async () => {
    const finish = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "getAnimations", {
      configurable: true,
      value: () => [{ finish }],
    });
    const wrapper = mountLine("onEnterIfMoved");
    await flushPromises();
    resize();

    await wrapper.setProps({ label: "Two" });
    // Only the old one's fade, which is over at once.
    expect(animations).toHaveLength(1);
    expect(finish).toHaveBeenCalledOnce();

    animations[0].end();
    await flushPromises();
    resize();
    labelLeft = 60;
    await wrapper.setProps({ label: "Three" });
    expect(animations.at(-1)?.keyframes).toEqual([
      { opacity: 0 },
      { opacity: 1 },
    ]);
    Reflect.deleteProperty(HTMLElement.prototype, "getAnimations");
    wrapper.unmount();
  });

  it("follows what stands before a part, whose line may keep its width", async () => {
    const wrapper = mount(
      defineComponent({
        components: { Transition },
        props: { text: { type: String, required: true } },
        setup() {
          const line = useTemplateRef<HTMLElement>("line");
          return useLineSwap({ line, active: ref(true) });
        },
        template: `<p ref="line"><i>9.8 s</i><Transition :css="false" @enter="onEnter" @leave="onLeave"><b :key="text" data-swap="text">{{ text }}</b></Transition></p>`,
      }),
      { props: { text: "One" }, global: { stubs: { transition: false } } },
    );
    await flushPromises();
    resize();
    expect(observed).toContain(wrapper.get("i").element);

    // The timer got narrower and told the observer.
    labelLeft = 20.25;
    resize();
    await wrapper.setProps({ text: "Two" });
    expect(wrapper.findAll("b")[0]?.attributes("style")).toContain(
      "left: 20.25px",
    );
    expect(observed).toContain(wrapper.get("b[data-swap]").element);
    wrapper.unmount();
  });

  it("keeps a fading part in place when the part around it goes too", async () => {
    const wrapper = mount(
      defineComponent({
        components: { Transition },
        props: {
          label: { type: String, required: true },
          text: { type: String, required: true },
        },
        setup() {
          const line = useTemplateRef<HTMLElement>("line");
          return useLineSwap({ line, active: ref(true) });
        },
        template: `<p ref="line"><Transition :css="false" @leave="onLeave"><b :key="label" data-swap="label"><Transition :css="false" @leave="onLeave"><i :key="text" data-swap="text">{{ text }}</i></Transition></b></Transition></p>`,
      }),
      {
        props: { label: "a", text: "One" },
        global: { stubs: { transition: false } },
      },
    );
    await flushPromises();
    resize();
    await wrapper.setProps({ text: "Two" });
    const old = wrapper.findAll("i").find((part) => part.text() === "One")!;
    expect(old.attributes("style")).toContain("left: 24px");

    // Both start 24px into the line here, so inside the label that is 0.
    await wrapper.setProps({ label: "b" });
    expect(old.attributes("style")).toContain("left: 0px");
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
