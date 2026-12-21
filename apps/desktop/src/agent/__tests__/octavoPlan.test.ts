import type { OctavoPlanUsage } from "@pine/tessera-client";
import { describe, expect, it } from "vitest";
import { planOfLink } from "../../shared/octavo";
import { subscriptionStrategy, subSessionModel } from "../octavoPlan";
import type { UsableModels } from "../sessionTools";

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
  options: Partial<Parameters<typeof subscriptionStrategy>[1]> = {},
) =>
  subscriptionStrategy(of, {
    limits: { parallelRequests: 8, subSessions: 3 },
    subSessionModel: "DeepSeek V4.1 Flash",
    linksWork: true,
    ...options,
  });
const linkedPlans = (text: string) =>
  [...text.matchAll(/\]\(([^)]+)\)/g)].map(([, href]) => planOfLink(href));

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
    for (const plan of ["free", "plus", "pro", "other"] as const)
      expect(strategy(usage(plan, 90, 540))).not.toMatch(
        /[$¥€£]|540|credit \d/,
      );
  });

  it("tells the plans apart and leaves the work to the agent on each", () => {
    const [free, plus, pro, other] = (
      ["free", "plus", "pro", "other"] as const
    ).map((plan) => strategy(usage(plan)));
    for (const text of [free, plus, pro, other])
      expect(text).toContain("You decide how to go about each task");
    expect(free).toContain("the smallest plan");
    expect(plus).toContain("regular work every week");
    expect(pro).toContain("the largest plan");
    expect(other).not.toContain("the largest plan");
  });

  it("offers larger plans alone, by links that Pine opens", () => {
    expect(linkedPlans(strategy(usage("free")))).toEqual(["plus", "pro"]);
    expect(linkedPlans(strategy(usage("plus")))).toEqual(["pro"]);
    expect(strategy(usage("pro"))).not.toContain("Larger plans");
    expect(strategy(usage("other"))).not.toContain("Larger plans");
    expect(linkedPlans(strategy(usage("plus"), { linksWork: false }))).toEqual(
      [],
    );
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
    "pine://settings/octavo?plan=max",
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
  expect(subSessionModel("free", usable)).toMatchObject(flash);
  expect(subSessionModel("plus", usable)).toMatchObject(flash);
  expect(subSessionModel("pro", usable)).toMatchObject(current);
});
