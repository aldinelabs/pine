import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import BranchedMenu from "../BranchedMenu.vue";

const items = [
  {
    id: "basics",
    label: "Basics",
    children: [
      { value: "general", label: "General" },
      { value: "appearance", label: "Appearance" },
    ],
  },
  { value: "about", label: "About" },
];

describe("BranchedMenu", () => {
  it("marks the entry it is given and reports the one picked", async () => {
    const wrapper = mount(BranchedMenu, {
      props: { items, active: "general" },
    });
    const current = () => wrapper.get("[aria-current]").text();
    expect(current()).toBe("General");

    await wrapper
      .findAll('[data-slot="branched-menu-entry"]')[1]
      .trigger("click");
    expect(wrapper.emitted("select")).toEqual([["appearance"]]);
    expect(current()).toBe("General");

    await wrapper.setProps({ active: "about" });
    expect(current()).toBe("About");
  });

  it("keeps headings as plain labels of their entries", () => {
    const wrapper = mount(BranchedMenu, { props: { items, active: "about" } });
    expect(wrapper.findAll("button").map((button) => button.text())).toEqual([
      "General",
      "Appearance",
      "About",
    ]);
    const group = wrapper.get('[role="group"]');
    expect(wrapper.get(`#${group.attributes("aria-labelledby")}`).text()).toBe(
      "Basics",
    );
  });
});
