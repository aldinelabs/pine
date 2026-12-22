import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import CodeSlots from "../CodeSlots.vue";

function mountSlots(modelValue = "") {
  const wrapper = mount(CodeSlots, {
    props: {
      modelValue,
      "onUpdate:modelValue": (code: string) =>
        wrapper.setProps({ modelValue: code }),
    },
  });
  const input = wrapper.get("input");
  const filled = () =>
    wrapper
      .findAll(".code-slot")
      .map((slot) =>
        slot.attributes("data-filled") === undefined ? "-" : slot.text(),
      )
      .join("");
  const type = async (key: string) => {
    input.element.value += key;
    await input.trigger("input", { data: key });
  };
  const press = (key: string) => input.trigger("keydown", { key });
  return { filled, input, press, type, wrapper };
}

describe("CodeSlots", () => {
  it("fills slot by slot and reports the whole code once", async () => {
    const { filled, input, type, wrapper } = mountSlots();
    for (const key of "12a345") await type(key);
    expect(filled()).toBe("12345-");
    expect(input.element.value).toBe("12345");
    expect(wrapper.emitted("complete")).toBeUndefined();
    await type("6");
    expect(wrapper.emitted("complete")).toEqual([["123456"]]);
  });

  it("goes back with Backspace and corrects a digit in the middle", async () => {
    const { filled, press, type } = mountSlots("1234");
    await press("Backspace");
    expect(filled()).toBe("123---");
    await press("ArrowLeft");
    await press("ArrowLeft");
    await type("9");
    expect(filled()).toBe("193---");
    await press("Home");
    await press("Delete");
    expect(filled()).toBe("-93---");
  });

  it("takes a code the system fills in, and clears with its value", async () => {
    const { filled, input, wrapper } = mountSlots();
    input.element.value = "246810";
    await input.trigger("input");
    expect(filled()).toBe("246810");
    expect(wrapper.emitted("complete")).toEqual([["246810"]]);
    await wrapper.setProps({ modelValue: "", status: "error" });
    expect(filled()).toBe("------");
    expect(input.attributes("aria-invalid")).toBe("true");
  });

  it.each([{ readonly: true }, { status: "success" as const }])(
    "takes no input with %o",
    async (props) => {
      const { input, press, type, wrapper } = mountSlots("123456");
      await wrapper.setProps(props);
      await type("7");
      await press("Backspace");
      expect(input.element.value).toBe("123456");
    },
  );
});
