import type { OctavoPlanUsage } from "@pine/tessera-client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { planOfLink } from "../../shared/octavo";
import { octavoPlanFacts } from "../../shared/octavoContent";
import {
  OctavoPlan,
  subscriptionStrategy,
  subSessionModel,
} from "../octavoPlan";
import type { UsableModels } from "../sessionTools";

const FACTS = octavoPlanFacts();
/** With plans that are newer than this Pine. */
const GROWN = octavoPlanFacts({
  plans: [
    ...FACTS.plans.slice(0, 1),
    { id: "lite", name: "Lite", paid: true },
    ...FACTS.plans.slice(1),
    { id: "ultra 2", name: "Ultra", paid: true },
  ],
  usageHints: { littleLeftPercent: 40 },
});

const usage = (
  plan: OctavoPlanUsage["plan"],
  usedPercent = 37,
  credits?: number,
): OctavoPlanUsage => ({
  plan,
  windows: [{ id: "week", usedPercent, resetsAt: "2026-12-27T18:00:00.000Z" }],
  ...(credits === undefined ? {} : { credits }),
  subscription: null,
});
const strategy = (
  of: OctavoPlanUsage,
  options: Partial<Parameters<typeof subscriptionStrategy>[2]> = {},
  facts = FACTS,
) =>
  subscriptionStrategy(of, facts, {
    limits: { parallelRequests: 8, subSessions: 3 },
    subSessionModel: "DeepSeek V4.1 Flash",
    linksWork: true,
    ...options,
  });
const linkedPlans = (text: string) =>
  [...text.matchAll(/\]\(([^)]+)\)/g)].map(([, href]) => planOfLink(href));

describe("the usage at hand", () => {
  afterEach(() => void vi.useRealTimers());
  const plan = () =>
    new OctavoPlan({
      octavoUrl: "http://127.0.0.1:1",
      accessToken: () => Promise.reject(new Error("offline")),
    });

  it("is told for some minutes, and not once a window has reset", () => {
    vi.useFakeTimers({ now: Date.parse("2026-12-27T17:00:00.000Z") });
    const read = plan();
    expect(read.recentUsage).toBeUndefined();
    read.learn(usage("plus"));
    vi.advanceTimersByTime(10 * 60_000);
    expect(read.recentUsage).toEqual(usage("plus"));
    vi.advanceTimersByTime(60_000);
    expect(read.recentUsage).toBeUndefined();

    vi.setSystemTime(Date.parse("2026-12-27T17:59:00.000Z"));
    read.learn(usage("plus"));
    expect(read.recentUsage).toBeDefined();
    vi.advanceTimersByTime(60_000);
    expect(read.recentUsage).toBeUndefined();
  });
});

describe("the text of the subscription strategy", () => {
  it("states what is left and what runs at once", () => {
    const text = strategy(usage("plus"));
    expect(text).toContain(
      "63% of the weekly allowance was left, and it resets at 2026-12-27 18:00 UTC",
    );
    expect(text).toContain("8 requests to Octavo and 3 sub-sessions");
    expect(
      strategy(usage("free"), {
        limits: { parallelRequests: 3, subSessions: 1 },
      }),
    ).toContain("1 sub-session at the same time");
  });

  it("never states an amount or a price", () => {
    for (const plan of ["free", "plus", "pro", "unknown"] as const)
      expect(strategy(usage(plan, 90, 540))).not.toMatch(
        /[$¥€£]|540|credit \d/,
      );
  });

  it("tells the plans apart and leaves the work to the agent on each", () => {
    const [free, plus, pro, max, other] = (
      ["free", "plus", "pro", "max", "unknown"] as const
    ).map((plan) => strategy(usage(plan)));
    for (const text of [free, plus, pro, max, other])
      expect(text).toContain("You decide how to go about each task");
    expect(free).toContain("the smallest plan");
    expect(plus).toContain("regular work every week");
    expect(pro).toContain("regular work every week");
    expect(max).toContain("the largest plan");
    expect(other).not.toContain("the largest plan");
  });

  it("offers larger plans alone, by links that Pine opens", () => {
    expect(linkedPlans(strategy(usage("free")))).toEqual([
      "plus",
      "pro",
      "max",
    ]);
    expect(linkedPlans(strategy(usage("plus")))).toEqual(["pro", "max"]);
    expect(linkedPlans(strategy(usage("pro")))).toEqual(["max"]);
    expect(strategy(usage("max"))).not.toContain("Larger plans");
    expect(strategy(usage("unknown"))).not.toContain("Larger plans");
    expect(linkedPlans(strategy(usage("plus"), { linksWork: false }))).toEqual(
      [],
    );
  });

  it("goes by the plans and the threshold that Octavo lists", () => {
    const text = strategy(usage("lite", 60), {}, GROWN);
    expect(text).toContain("on Octavo Lite");
    expect(text).toContain("regular work every week");
    expect(text).toContain("Little of");
    expect(text).toContain(
      "Octavo Plus, Octavo Pro, Octavo Max, or Octavo Ultra",
    );
    expect(linkedPlans(text)).toEqual(["plus", "pro", "max", "ultra 2"]);
    expect(linkedPlans(strategy(usage("pro"), {}, GROWN))).toEqual([
      "max",
      "ultra 2",
    ]);
    expect(strategy(usage("ultra 2"), {}, GROWN)).toContain("the largest plan");
  });

  it("asks for care when little is left or credits pay", () => {
    expect(strategy(usage("plus", 79))).not.toContain("Little of");
    expect(strategy(usage("plus", 80))).toContain("Little of");
    const paid = strategy(usage("plus", 100, 540));
    expect(paid).toContain("Usage Credits pay for this work");
    expect(paid).not.toContain("Little of");
  });
});

it("takes no other link for a plan", () => {
  for (const href of [
    "pine://settings/octavo",
    "pine://settings/octavo?plan=",
    "pine://settings/octavo?plan=%",
    "pine://settings/octavo?plan=pro&next=1",
    "https://example.com/?plan=pro",
  ])
    expect(planOfLink(href)).toBeUndefined();
});

it("picks Octavo's default model for sub-sessions on the smaller plans", () => {
  const current = {
    providerId: "octavo-account",
    modelId: "big",
    thinkingLevel: "high",
  };
  const usable = {
    current,
    models: [
      { providerId: "other", modelId: "x" },
      { providerId: "octavo-account", modelId: "flash" },
      { providerId: "octavo-account", modelId: "big" },
    ],
  } as unknown as UsableModels;
  const flash = { providerId: "octavo-account", modelId: "flash" };
  expect(subSessionModel(FACTS, { plan: "free" }, usable)).toMatchObject(flash);
  expect(subSessionModel(FACTS, { plan: "plus" }, usable)).toMatchObject(flash);
  expect(subSessionModel(FACTS, { plan: "pro" }, usable)).toMatchObject(
    current,
  );
  expect(subSessionModel(FACTS, { plan: "max" }, usable)).toMatchObject(
    current,
  );
  expect(subSessionModel(FACTS, { plan: "unknown" }, usable)).toMatchObject(
    current,
  );
  expect(subSessionModel(GROWN, { plan: "lite" }, usable)).toMatchObject(flash);
  expect(subSessionModel(GROWN, { plan: "ultra 2" }, usable)).toMatchObject(
    current,
  );
});

it("goes by what Octavo says a sub-session runs on", () => {
  const current = { providerId: "octavo-account", modelId: "big" };
  const usable = {
    current,
    models: [{ providerId: "octavo-account", modelId: "flash" }],
  } as unknown as UsableModels;
  const limits = { parallelRequests: 3, subSessions: 1 };
  const picked = (plan: string, model: "default" | "conversation") =>
    subSessionModel(
      FACTS,
      { plan, limits: { ...limits, subSessionModel: model } },
      usable,
    )?.modelId;
  expect(picked("free", "conversation")).toBe("big");
  expect(picked("max", "default")).toBe("flash");
});

it("starts sub-sessions on a test model only from a conversation on it", () => {
  const next = { providerId: "octavo-account", modelId: "next" };
  const flash = { providerId: "octavo-account", modelId: "flash" };
  const usable = (current: object) =>
    ({
      current,
      models: [{ ...next, isTest: true }, flash],
    }) as unknown as UsableModels;
  expect(subSessionModel(FACTS, { plan: "free" }, usable(flash))).toMatchObject(
    flash,
  );
  expect(subSessionModel(FACTS, { plan: "free" }, usable(next))).toMatchObject(
    next,
  );
});
