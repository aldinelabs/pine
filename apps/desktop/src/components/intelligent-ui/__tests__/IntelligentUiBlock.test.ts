import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { parseChoicesMessage } from "@/shared/choices";
import IntelligentUiBlock from "../IntelligentUiBlock.vue";
import { intelligentUiHostKey } from "../context";

const checklist = `root = Card([progress, items, ask], "Packing")
$tent = false
$stove = false
progress = Progress(((($tent ? 1 : 0) + ($stove ? 1 : 0)) / 2) * 100, "Packed")
items = Stack([Checkbox($tent, "Tent"), Checkbox($stove, "Stove")], "column", "sm")
ask = Button("What am I missing?", @ToAssistant("What else should I pack?"))`;

const counter = `root = Stack([label, Stack([add, reset], "row")])
$count = 0
label = Text("Count: " + $count)
add = Button("Add", @Set($count, $count + 1))
reset = Button("Reset", Action([@Reset($count)]), "outline")`;

let mounted = 0;

function mountBlock(
  code: string,
  options: { streaming?: boolean; send?: (message: string) => void } = {},
) {
  return mount(IntelligentUiBlock, {
    // Block state outlives a mount, so each test gets its own message.
    props: {
      code,
      streaming: options.streaming ?? false,
      messageId: `message-${++mounted}`,
    },
    global: {
      plugins: [createAppI18n("en-US")],
      provide: options.send
        ? { [intelligentUiHostKey as symbol]: { send: options.send } }
        : {},
    },
  });
}

function buttonNamed(wrapper: ReturnType<typeof mountBlock>, name: string) {
  const button = wrapper
    .findAll("button")
    .find((candidate) => candidate.text() === name);
  if (!button) throw new Error(`No button named ${name}`);
  return button;
}

describe("IntelligentUiBlock", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("renders the program with Pine's components", async () => {
    const wrapper = mountBlock(checklist, { send: vi.fn() });
    await flushPromises();

    expect(wrapper.find('[data-iui="card"]').text()).toContain("Packing");
    expect(wrapper.findAll('[data-iui="checkbox"]')).toHaveLength(2);
    expect(wrapper.find('[data-iui="progress"]').text()).toContain("0%");
  });

  it("recomputes what is shown when an input changes its $variable", async () => {
    const wrapper = mountBlock(checklist, { send: vi.fn() });
    await flushPromises();

    await wrapper.find('[data-iui="checkbox"] button').trigger("click");
    await flushPromises();

    expect(wrapper.find('[data-iui="progress"]').text()).toContain("50%");
  });

  it("runs @Set and @Reset buttons inside the block", async () => {
    const wrapper = mountBlock(counter);
    await flushPromises();

    await buttonNamed(wrapper, "Add").trigger("click");
    await buttonNamed(wrapper, "Add").trigger("click");
    await flushPromises();
    expect(wrapper.find('[data-iui="text"]').text()).toBe("Count: 2");

    await buttonNamed(wrapper, "Reset").trigger("click");
    await flushPromises();
    expect(wrapper.find('[data-iui="text"]').text()).toBe("Count: 0");
  });

  it("sends @ToAssistant messages with the block's values", async () => {
    const send = vi.fn();
    const wrapper = mountBlock(checklist, { send });
    await flushPromises();

    await wrapper.find('[data-iui="checkbox"] button').trigger("click");
    await flushPromises();
    await buttonNamed(wrapper, "What am I missing?").trigger("click");

    expect(parseChoicesMessage(send.mock.calls[0]?.[0] as string)).toEqual({
      prompt: "What else should I pack?",
      choices: {
        values: { tent: true, stove: false },
        shown: [{ text: "Tent" }],
      },
    });
  });

  it("shows answers in the words of the fields, also from a tab left", async () => {
    const send = vi.fn();
    const wrapper = mountBlock(
      `$plan = "pro"
$name = "Ada"
$day = "2027-01-31"
$seats = 3
$step = "last"
$size = "m"
root = Stack([RadioGroup($plan, [{value: "free", label: "Free plan"}, {value: "pro", label: "Pro plan"}], "Plan"), Input($name, "Name"), DatePicker($day, "Start"), Slider($seats, 1, 9, 1, "Seats"), small, medium, Button("Hide", @Set($step, "gone")), $step == "last" ? Input($name, "Name") : Text("Hidden"), Button("Go", @ToAssistant("Start"))])
small = Pressable([Text("Small")], @Set($size, "s"), $size == "s")
medium = Pressable([Text("Medium")], @Set($size, "m"), $size == "m")`,
      { send },
    );
    await flushPromises();
    await buttonNamed(wrapper, "Hide").trigger("click");
    await wrapper.findAll('[data-iui="pressable"]')[0]?.trigger("click");
    await flushPromises();
    await buttonNamed(wrapper, "Go").trigger("click");

    const { choices } = parseChoicesMessage(send.mock.calls[0]?.[0] as string);
    expect(choices?.values).toMatchObject({ plan: "pro", size: "s" });
    expect(choices?.shown).toEqual([
      { label: "Plan", text: "Pro plan" },
      { label: "Name", text: "Ada" },
      { label: "Start", text: "Jan 31, 2027" },
      { label: "Seats", text: "3" },
      { text: "Small" },
    ]);
  });

  it("sends a @ToAssistant context with the message", async () => {
    const send = vi.fn();
    const wrapper = mountBlock(
      'root = Stack([Button("Details", @ToAssistant("Show details", {orderId: 42}))])',
      { send },
    );
    await flushPromises();
    await buttonNamed(wrapper, "Details").trigger("click");

    expect(parseChoicesMessage(send.mock.calls[0]?.[0] as string)).toEqual({
      prompt: "Show details",
      choices: { values: {}, context: { orderId: 42 }, shown: [] },
    });
  });

  it("renders a block saved from 0.4 without a root statement", async () => {
    const wrapper = mountBlock(
      'main = Card([t], "Saved plan")\nt = Text("Day one")',
    );
    await flushPromises();

    expect(wrapper.find('[data-iui="card"]').text()).toContain("Saved plan");
    expect(
      wrapper.find('[data-slot="intelligent-ui-block"]').attributes("style"),
    ).toBeUndefined();
  });

  it("renders a root chosen by a ternary", async () => {
    const wrapper = mountBlock(
      '$tab = "a"\nroot = $tab == "a" ? first : second\nfirst = Card([Text("First")])\nsecond = Card([Text("Second")])',
    );
    await flushPromises();

    expect(wrapper.find('[data-iui="card"]').text()).toContain("First");
    expect(
      wrapper.find('[data-slot="intelligent-ui-block"]').attributes("style"),
    ).toBeUndefined();
  });

  it("disables inputs while the fence is still streaming", async () => {
    const wrapper = mountBlock(checklist, { streaming: true });
    await flushPromises();

    expect(
      buttonNamed(wrapper, "What am I missing?").attributes("disabled"),
    ).toBeDefined();
  });

  it("shows the source when the program renders nothing", async () => {
    const wrapper = mountBlock("this is not openui lang");
    await flushPromises();

    expect(
      wrapper.find('[data-slot="intelligent-ui-block"]').attributes("style"),
    ).toContain("display: none");
    expect(wrapper.text()).toContain("this is not openui lang");
  });
});
