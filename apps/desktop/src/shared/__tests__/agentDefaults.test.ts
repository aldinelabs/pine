import { expect, it } from "vitest";
import { accountFlagValues } from "../accountFlags";
import { effectiveDecisionsSettings } from "../decisionsModel";
import { DEFAULT_AUTO_APPROVAL_SETTINGS } from "../preferences";

it("keeps the defaults it can read and leaves out the others", () => {
  const read = (value: unknown) =>
    accountFlagValues({ "agent-defaults": value }).agentDefaults;
  expect(
    read({
      approvalStrategy: "decisions",
      contextCompactionStrategy: "of the future",
      contextCompactionRoute: "semantic",
      memoryEnabled: "yes",
      "tools.media": false,
      "tools.shell": false,
      unheardOf: 1,
    }),
  ).toEqual({
    approvalStrategy: "decisions",
    contextCompactionRoute: "semantic",
    "tools.media": false,
  });
  for (const value of [undefined, null, true, "decisions", ["model"]])
    expect(read(value)).toEqual({});
});

const served = {
  ...DEFAULT_AUTO_APPROVAL_SETTINGS,
  strategy: "decisions" as const,
  isServedStrategy: true,
};
const octavo = "octavo-account" as const;

it("screens by default only with a model of Octavo's", () => {
  const models = [{ id: "next", isTest: true }, { id: "d1.3" }, { id: "jev" }];
  // Also with OpenRouter connected, whose bill nobody agreed to.
  for (const hasOpenRouter of [true, false]) {
    expect(
      effectiveDecisionsSettings(served, hasOpenRouter, models),
    ).toMatchObject({
      strategy: "decisions",
      decisionsModel: "d1.3",
      decisionsProviderId: octavo,
    });
    for (const none of [[], [{ id: "next", isTest: true }]])
      expect(
        effectiveDecisionsSettings(served, hasOpenRouter, none).strategy,
      ).toBe("model");
  }
});

it("keeps a picked model of Octavo's for screening by default", () => {
  const picked = {
    ...served,
    decisionsModel: "jev",
    decisionsProviderId: octavo,
    followsOctavo: false,
  };
  const model = (...ids: string[]) =>
    effectiveDecisionsSettings(
      picked,
      false,
      ids.map((id) => ({ id })),
    ).decisionsModel;
  expect(model("d1.3", "jev")).toBe("jev");
  expect(model("d1.3")).toBe("d1.3");
});
