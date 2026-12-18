import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { createAppI18n } from "@/app/i18n";
import OctavoLimitsMenu from "../OctavoLimitsMenu.vue";

function mountMenu() {
  const pinia = createPinia();
  setActivePinia(pinia);
  return mount(OctavoLimitsMenu, {
    attachTo: document.body,
    props: {
      budgets: [{ model: "model-a", limit: 10, spent: 2.5, remaining: 7.5 }],
      windows: [],
    },
    slots: { default: "Octavo usage" },
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
}
let wrapper: ReturnType<typeof mountMenu>;

const list = () =>
  document.querySelector('[data-testid="octavo-model-budgets"]');
const trigger = () =>
  wrapper.get('[data-testid="octavo-model-budgets-trigger"]');
const row = () => trigger().element.parentElement!;

async function point(
  target: Element,
  type: string,
  pointerType: string,
): Promise<void> {
  const event = new MouseEvent(type, { bubbles: type === "pointerdown" });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  target.dispatchEvent(event);
  await nextTick();
}
async function wait(ms: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(ms);
  await nextTick();
}

beforeEach(() => {
  vi.useFakeTimers();
  wrapper = mountMenu();
});
afterEach(() => {
  wrapper.unmount();
  vi.useRealTimers();
  document.body.innerHTML = "";
});

it("opens while the mouse rests on the row and closes after it leaves", async () => {
  await point(row(), "pointerenter", "mouse");
  expect(list()).toBeNull();
  await wait(100);
  expect(list()?.textContent).toContain("model-a");
  expect(list()?.textContent).toContain("$7.50 left");
  expect(document.activeElement).toBe(document.body);

  // Clicking the open row leaves it open.
  await point(trigger().element, "pointerdown", "mouse");
  await trigger().trigger("click", { detail: 1 });
  expect(trigger().attributes("aria-expanded")).toBe("true");

  // So does crossing over to the list.
  await point(row(), "pointerleave", "mouse");
  await wait(200);
  const content = list()!.closest('[data-slot="popover-content"]')!;
  await point(content, "pointerenter", "mouse");
  await wait(500);
  expect(trigger().attributes("aria-expanded")).toBe("true");

  await point(content, "pointerleave", "mouse");
  await wait(300);
  expect(trigger().attributes("aria-expanded")).toBe("false");
});

it("does not open for a mouse that only passes over", async () => {
  await point(row(), "pointerenter", "mouse");
  await wait(50);
  await point(row(), "pointerleave", "mouse");
  await wait(500);
  expect(list()).toBeNull();
});

it.each([
  ["touch", 1],
  ["keyboard", 0],
])("opens and closes by %s without any hover", async (input, detail) => {
  const press = async () => {
    if (detail) {
      await point(row(), "pointerenter", input);
      await point(trigger().element, "pointerdown", input);
      await point(row(), "pointerleave", input);
    }
    await trigger().trigger("click", { detail });
    await wait(500);
  };
  await press();
  expect(trigger().attributes("aria-expanded")).toBe("true");
  // The list has focus, so arrow keys scroll it.
  expect(document.activeElement?.contains(list())).toBe(true);
  await press();
  expect(trigger().attributes("aria-expanded")).toBe("false");
});

it("puts the key's own limit above the limits by model", async () => {
  await wrapper.setProps({ total: { limit: 50, spent: 20, remaining: 30 } });
  await trigger().trigger("click", { detail: 0 });
  await wait(0);
  const total = document.querySelector('[data-testid="octavo-total-budget"]');
  expect(total?.textContent).toContain("Whole key");
  expect(total?.textContent).toContain("$30.00 left");
  expect(total?.textContent).toContain("$20.00 / $50.00");
});

it("lists the key's windows and leaves out a list that is empty", async () => {
  await wrapper.setProps({
    budgets: [],
    windows: [{ resetPeriod: "5h", limit: 10, spent: 4, remaining: 6 }],
  });
  await trigger().trigger("click", { detail: 0 });
  await wait(0);
  const windows = document.querySelector(
    '[data-testid="octavo-budget-windows"]',
  );
  expect(windows?.textContent).toContain("Limit windows");
  expect(windows?.textContent).toContain("5 hours");
  expect(windows?.textContent).toContain("$6.00 left");
  expect(list()).toBeNull();
});
