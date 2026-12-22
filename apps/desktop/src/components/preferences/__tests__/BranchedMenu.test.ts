import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import BranchedMenu from "../BranchedMenu.vue";

const items = [
  {
    value: "general",
    label: "General",
    children: [
      { value: "interface", label: "Interface" },
      { value: "system", label: "System" },
    ],
  },
  { value: "about", label: "About" },
];

describe("BranchedMenu", () => {
  it("marks the item and entry it is given and reports the ones picked", async () => {
    const wrapper = mount(BranchedMenu, {
      props: { items, active: "general", activeChild: "interface" },
    });
    const current = () =>
      wrapper.findAll("[aria-current]").map((element) => element.text());
    expect(current()).toEqual(["General", "Interface"]);

    await wrapper
      .findAll('[data-slot="branched-menu-entry"]')[1]
      .trigger("click");
    await wrapper
      .findAll('[data-slot="branched-menu-item"]')[1]
      .trigger("click");
    expect(wrapper.emitted("select")).toEqual([
      ["general", "system"],
      ["about"],
    ]);
    expect(current()).toEqual(["General", "Interface"]);

    await wrapper.setProps({ active: "about", activeChild: undefined });
    expect(current()).toEqual(["About"]);
  });

  it("names each branch after its item", () => {
    const wrapper = mount(BranchedMenu, { props: { items, active: "about" } });
    const group = wrapper.get('[role="group"]');
    expect(wrapper.get(`#${group.attributes("aria-labelledby")}`).text()).toBe(
      "General",
    );
    expect(wrapper.findAll('[role="group"]')).toHaveLength(1);
  });
});
