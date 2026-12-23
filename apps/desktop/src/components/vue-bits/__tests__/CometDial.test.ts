import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import CometDial from "../CometDial.vue";

const figure = (wrapper: ReturnType<typeof mount>) =>
  wrapper.get("[data-slot=comet-dial] > div").text();

describe("CometDial", () => {
  it("states the value at once while the ring still springs to it", async () => {
    const wrapper = mount(CometDial, {
      props: { value: 42.5, decimals: 1, label: "Context" },
    });
    expect(figure(wrapper)).toBe("42.5%");
    expect(wrapper.findAll("path")[1]?.attributes("d")).toBe("");

    await wrapper.setProps({ value: 80 });
    expect(figure(wrapper)).toBe("80.0%");
    wrapper.unmount();
  });

  it("shows an unknown value without a unit", () => {
    const wrapper = mount(CometDial, {
      props: { value: null, unknown: "?", label: "Context" },
    });
    expect(figure(wrapper)).toBe("?");
    wrapper.unmount();
  });
});
