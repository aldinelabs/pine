import { mount } from "@vue/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import { createAppI18n } from "@/app/i18n";
import OctavoUsageBar from "../OctavoUsageBar.vue";

// Halfway through the period.
const period = { resetPeriod: "30d", resetAt: "2027-01-31T00:00:00.000Z" };

function mountBar(props: {
  spent: number;
  limit: number;
  resetPeriod?: string;
  resetAt?: string;
}) {
  const wrapper = mount(OctavoUsageBar, {
    props: { label: "fish", ...props },
    global: { plugins: [createAppI18n("en-US")] },
  });
  const style = (slot: string) => {
    const layer = wrapper.find(`[data-slot="octavo-usage-${slot}"]`);
    return layer.exists() ? layer.attributes("style") : undefined;
  };
  const bar = () => wrapper.get('[role="progressbar"]');
  return { wrapper, style, bar };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime("2027-01-16T00:00:00.000Z");
});
afterEach(() => {
  vi.useRealTimers();
});

it("backs the bar up to the projected use when less is used", () => {
  const { style, bar } = mountBar({ spent: 2, limit: 10, ...period });
  expect(style("projected")).toBe("width: 50%;");
  expect(style("over")).toBeUndefined();
  expect(bar().attributes("aria-label")).toBe("fish");
  expect(bar().attributes("aria-valuetext")).toBe(
    "20% used, 50% projected by now",
  );
});

it("marks only the part beyond the projected use", () => {
  const { style } = mountBar({ spent: 8, limit: 10, ...period });
  expect(style("over")).toBe("left: 50%; width: 30%;");
  expect(style("projected")).toBeUndefined();
});

it("marks up to the end of the bar when the limit is passed", () => {
  const { style, bar } = mountBar({ spent: 12, limit: 10, ...period });
  expect(style("over")).toBe("left: 50%; width: 50%;");
  expect(bar().classes().join(" ")).not.toContain("bg-destructive");
});

it("moves the projection as time passes", async () => {
  const { wrapper, style } = mountBar({ spent: 2, limit: 10, ...period });
  vi.setSystemTime("2027-01-19T00:00:00.000Z");
  vi.advanceTimersByTime(60_000);
  await nextTick();
  expect(style("projected")).toMatch(/^width: 60\.0/);
  wrapper.unmount();
});

it("shows plain use without a known reset, all red when used up", () => {
  const some = mountBar({ spent: 2, limit: 10 });
  expect(some.style("projected")).toBeUndefined();
  expect(some.style("over")).toBeUndefined();
  expect(some.bar().attributes("aria-valuetext")).toBe("20%");
  expect(some.bar().classes().join(" ")).not.toContain("bg-destructive");

  const all = mountBar({ spent: 10, limit: 10 });
  expect(all.bar().classes().join(" ")).toContain("bg-destructive");
  const none = mountBar({ spent: 0, limit: 0, ...period });
  expect(none.style("over")).toBeUndefined();
  expect(none.bar().classes().join(" ")).toContain("bg-destructive");
});
