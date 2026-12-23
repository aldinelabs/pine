import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import SettingsMenu from "../SettingsMenu.vue";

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

describe("SettingsMenu", () => {
  it("marks the item and entry it is given and reports the ones picked", async () => {
    const wrapper = mount(SettingsMenu, {
      props: { items, active: "general", activeChild: "interface" },
    });
    const current = () =>
      wrapper.findAll("[aria-current]").map((element) => element.text());
    expect(current()).toEqual(["General", "Interface"]);

    await wrapper
      .findAll('[data-testid="settings-menu-entry"]')[1]
      .trigger("click");
    await wrapper
      .findAll('[data-testid="settings-menu-item"]')[1]
      .trigger("click");
    expect(wrapper.emitted("select")).toEqual([
      ["general", "system"],
      ["about"],
    ]);
    expect(current()).toEqual(["General", "Interface"]);

    await wrapper.setProps({ active: "about", activeChild: undefined });
    expect(current()).toEqual(["About"]);
  });

  it("lists the groups of every item, named after it", () => {
    const wrapper = mount(SettingsMenu, { props: { items, active: "about" } });
    const group = wrapper.get('[data-slot="sidebar-menu-sub"]');
    expect(wrapper.get(`#${group.attributes("aria-labelledby")}`).text()).toBe(
      "General",
    );
    expect(wrapper.findAll('[data-slot="sidebar-menu-sub"]')).toHaveLength(1);
  });
});
