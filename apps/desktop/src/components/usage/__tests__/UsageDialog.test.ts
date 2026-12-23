import { DOMWrapper, flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createAppI18n } from "@/app/i18n";
import { localDay } from "@/lib/usageSummary";
import type { AldineAccountUsageHistoryResult } from "@/shared/aldineAccount";
import type { UsageReport, UsageRow } from "@/shared/usage";
import { useAldineAccountStore } from "@/stores/aldineAccount";
import UsageDialog from "../UsageDialog.vue";

vi.mock("../UsageChart.vue", () => ({
  __esModule: true,
  default: { name: "UsageChart", props: ["bars", "series"], template: "<i />" },
}));
vi.mock("@/app/errors/errorHandler", () => ({ handleError: vi.fn() }));

const daysAgo = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return localDay(date);
};
const row = (values: Partial<UsageRow>): UsageRow => ({
  day: daysAgo(0),
  kind: "chat",
  providerId: "openai",
  modelId: "gpt",
  projectId: null,
  calls: 2,
  input: 1_000,
  output: 0,
  cacheRead: 3_000,
  cacheWrite: 0,
  cost: 3,
  ...values,
});

const wrappers: ReturnType<typeof mount>[] = [];
const getUsageReport =
  vi.fn<(request: { timeZone: string }) => Promise<UsageReport>>();
const usageHistory = vi.fn<() => Promise<AldineAccountUsageHistoryResult>>();
beforeEach(() => {
  usageHistory.mockReset();
  getUsageReport.mockReset();
});
afterEach(() => wrappers.splice(0).forEach((wrapper) => wrapper.unmount()));

async function open({
  isSignedIn = false,
  initialRange,
}: { isSignedIn?: boolean; initialRange?: "7" | "90" } = {}) {
  Object.defineProperty(window, "pine", {
    configurable: true,
    value: {
      getUsageReport,
      aldineAccount: { usageHistory },
      getExchangeRates: () => Promise.resolve({ systemRegion: "US" }),
      getModelCatalog: () =>
        Promise.resolve({
          models: [{ id: "gpt", providerId: "openai", name: "GPT" }],
          providers: [{ id: "openai", name: "OpenAI" }],
          imageModels: [],
          videoModels: [],
        }),
    },
  });
  const pinia = createPinia();
  setActivePinia(pinia);
  if (isSignedIn) useAldineAccountStore().status = { state: "signed-in" };
  const wrapper = mount(UsageDialog, {
    attachTo: document.body,
    props: { open: true, initialRange },
    global: { plugins: [pinia, createAppI18n("en-US")] },
  });
  wrappers.push(wrapper);
  await flushPromises();
  await vi.dynamicImportSettled();
  await flushPromises();
  return wrapper;
}

/** The dialog renders in a portal, outside the wrapper. */
const find = (testId: string) =>
  new DOMWrapper(document.querySelector(`[data-testid="${testId}"]`));
const choose = async (group: string, name: string) => {
  await find(group)
    .findAll("button")
    .find((button) => button.text() === name)!
    .trigger("click");
  await flushPromises();
};
const names = () =>
  find("usage-groups")
    .findAll("li .font-medium")
    .map((item) => item.text());

it("shows totals and what each model, purpose and project used", async () => {
  getUsageReport.mockResolvedValue({
    rows: [
      row({}),
      row({ kind: "title", modelId: "free", cost: 0, input: 9_000 }),
      row({ day: daysAgo(20), modelId: "older", cost: 1, cacheRead: 0 }),
    ],
  });
  await open();

  expect(getUsageReport).toHaveBeenCalledWith({
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  expect(find("usage-totals").text()).toContain("$4.00");
  expect(find("usage-totals").text()).toContain("17K");
  expect(names()).toEqual(["GPT", "older", "free"]);
  expect(find("usage-groups").text()).toContain("OpenAI");
  // No cost is known for it, which is not the same as costing nothing.
  expect(find("usage-groups").findAll("li")[2].text()).toContain("–");

  await choose("usage-range", "7 days");
  expect(find("usage-totals").text()).toContain("$3.00");
  expect(names()).toEqual(["GPT", "free"]);

  await choose("usage-metric", "Tokens");
  expect(names()).toEqual(["free", "GPT"]);
  await choose("usage-dimension", "Purpose");
  expect(names()).toEqual(["Titles", "Conversations"]);
  await choose("usage-dimension", "Project");
  expect(names()).toEqual(["Not tied to a project"]);

  // One stays chosen.
  await choose("usage-dimension", "Project");
  expect(names()).toEqual(["Not tied to a project"]);
});

it("shows the largest and the rest on request", async () => {
  getUsageReport.mockResolvedValue({
    rows: Array.from({ length: 8 }, (_item, index) =>
      row({ modelId: `m${index}`, cost: 10 - index }),
    ),
  });
  const wrapper = await open();
  expect(names()).toHaveLength(6);
  await find("usage-show-all").trigger("click");
  expect(names()).toHaveLength(8);

  // Five have a colour, and the last part of a bar is the rest.
  const chart = wrapper.findComponent({ name: "UsageChart" });
  const bars = chart.props("bars") as { values: number[] }[];
  expect(bars).toHaveLength(30);
  expect(bars.at(-1)?.values).toEqual([10, 9, 8, 7, 6, 5 + 4 + 3]);
});

it("holds its place while loading", async () => {
  getUsageReport.mockReturnValue(new Promise(() => undefined));
  await open();
  expect(find("usage-chart-skeleton").exists()).toBe(true);
  expect(find("usage-totals").text()).not.toContain("$");
});

it("says when there is none, and offers to retry after a failure", async () => {
  getUsageReport.mockRejectedValueOnce(new Error("unreadable"));
  await open();
  const dialog = find("usage-dialog");
  expect(dialog.text()).toContain("Usage could not be loaded");

  getUsageReport.mockResolvedValue({ rows: [] });
  await dialog
    .findAll("button")
    .find((button) => button.text() === "Retry")!
    .trigger("click");
  await flushPromises();
  expect(dialog.text()).toContain("No usage in this period");
});

const sinceDate = new Date();
sinceDate.setDate(sinceDate.getDate() - 10);
const history = (): AldineAccountUsageHistoryResult => {
  const record = {
    start: new Date().toISOString(),
    kind: "chat" as const,
    model: "fish-1",
    requests: 4,
    inputTokens: 100,
    cachedInputTokens: 60,
    outputTokens: 5,
    cost: 2,
  };
  return {
    status: "ready",
    history: {
      since: sinceDate.toISOString(),
      modelNames: { "fish-1": "Fish 1" },
      records: [
        record,
        { ...record, kind: "search", model: null, requests: 1, cost: null },
      ],
    },
  };
};

it("shows Octavo's own records apart from what this computer counted", async () => {
  getUsageReport.mockResolvedValue({ rows: [row({ projectId: "p1" })] });
  usageHistory.mockResolvedValue(history());
  await open({ isSignedIn: true });
  await choose("usage-dimension", "Project");
  expect(usageHistory).not.toHaveBeenCalled();

  await choose("usage-source", "Octavo");
  expect(usageHistory).toHaveBeenCalledWith({
    from: daysAgo(399),
    to: daysAgo(0),
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  // Not added to the others, and without projects.
  expect(find("usage-totals").text()).toContain("$2.00");
  expect(names()).toEqual(["Fish 1", "Web search"]);
  expect(find("usage-dimension").text()).not.toContain("Project");
  const search = find("usage-groups").findAll("li")[1].text();
  expect(search).toContain("–");
  expect(search).not.toContain("%");
  // Nothing that would tell the size of the plan.
  expect(find("usage-dialog").text()).not.toMatch(/credits|weekly/i);

  // The records begin within the 30 days, but not within the last 7.
  expect(find("usage-dialog").text()).toContain("Octavo keeps records since");
  await choose("usage-range", "7 days");
  expect(find("usage-dialog").text()).not.toContain("keeps records since");

  await choose("usage-source", "All models");
  expect(names()).toEqual(["Not tied to a project"]);
});

it("offers to retry while Octavo has no history", async () => {
  getUsageReport.mockResolvedValue({ rows: [row({})] });
  usageHistory.mockResolvedValueOnce({ status: "failed", problem: "failed" });
  await open({ isSignedIn: true });
  await choose("usage-source", "Octavo");
  expect(find("usage-dialog").text()).toContain(
    "Octavo cannot show its records right now",
  );

  usageHistory.mockResolvedValue(history());
  await find("usage-dialog")
    .findAll("button")
    .find((button) => button.text() === "Retry")!
    .trigger("click");
  await flushPromises();
  expect(names()).toEqual(["Fish 1", "Web search"]);
});

it("does not mention Octavo's records while signed out", async () => {
  getUsageReport.mockResolvedValue({ rows: [row({})] });
  await open();
  expect(find("usage-source").exists()).toBe(false);
});

it("starts at the range it was opened for", async () => {
  getUsageReport.mockResolvedValue({
    rows: [row({}), row({ day: daysAgo(20), modelId: "older", cost: 1 })],
  });
  await open({ initialRange: "7" });
  expect(names()).toEqual(["GPT"]);
});
