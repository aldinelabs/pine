import { expect, it } from "vitest";
import { effectiveDecisionsSettings } from "../decisionsModel";
import {
  DEFAULT_AUTO_APPROVAL_SETTINGS,
  isPineAutoApprovalSettings,
  normalizeAutoApprovalSettings,
} from "../preferences";

const listed = (...ids: string[]) => ids.map((id) => ({ id }));

it("uses Octavo's Decisions model only while none is picked and OpenRouter is not connected", () => {
  const unpicked = {
    ...DEFAULT_AUTO_APPROVAL_SETTINGS,
    strategy: "decisions" as const,
  };
  expect(
    effectiveDecisionsSettings(unpicked, false, listed("d1.3", "jev")),
  ).toEqual({
    strategy: "decisions",
    decisionsModel: "d1.3",
    decisionsProviderId: "octavo-account",
  });
  expect(effectiveDecisionsSettings(unpicked, true, listed("d1.3"))).toBe(
    unpicked,
  );
  expect(effectiveDecisionsSettings(unpicked, false, [])).toBe(unpicked);
  const picked = { ...unpicked, decisionsModel: "respan/span-01" };
  expect(effectiveDecisionsSettings(picked, false, listed("d1.3"))).toBe(
    picked,
  );
});

it("puts Octavo's first model in place of a picked one that it no longer lists", () => {
  const picked = {
    strategy: "decisions" as const,
    decisionsModel: "d1.3",
    decisionsProviderId: "octavo-account" as const,
    followsOctavo: false,
  };
  expect(effectiveDecisionsSettings(picked, true, listed("d2", "jev"))).toEqual(
    {
      ...picked,
      decisionsModel: "d2",
    },
  );
  expect(effectiveDecisionsSettings(picked, true, listed("jev", "d1.3"))).toBe(
    picked,
  );
  // An unread list says nothing about the pick.
  expect(effectiveDecisionsSettings(picked, true, [])).toBe(picked);
});

it.each([
  ["the default, marked", { decisionsModel: "d2", followsOctavo: true }, "new"],
  ["a model before picks were marked", { decisionsModel: "jev" }, "jev"],
  [
    "a model on purpose",
    { decisionsModel: "d1.3", followsOctavo: false },
    "d1.3",
  ],
])("follows Octavo's default after a pick of %s", (_name, pick, used) => {
  const settings = {
    strategy: "decisions" as const,
    decisionsProviderId: "octavo-account" as const,
    ...pick,
  };
  expect(
    effectiveDecisionsSettings(
      settings,
      true,
      listed("new", "d1.3", "d2", "jev"),
    ).decisionsModel,
  ).toBe(used);
});

it("uses a test model only when it was picked", () => {
  const models = [{ id: "next", isTest: true }, { id: "d1.3" }];
  const pick = (decisionsModel: string) => ({
    strategy: "decisions" as const,
    decisionsModel,
    decisionsProviderId: "octavo-account" as const,
    followsOctavo: false,
  });
  expect(effectiveDecisionsSettings(pick("next"), true, models)).toEqual(
    pick("next"),
  );
  expect(effectiveDecisionsSettings(pick("gone"), true, models)).toEqual(
    pick("d1.3"),
  );
  const onlyTests = models.slice(0, 1);
  expect(effectiveDecisionsSettings(pick("gone"), true, onlyTests)).toEqual(
    pick("gone"),
  );
});

it("keeps the mark with the settings", () => {
  const settings = {
    strategy: "model" as const,
    decisionsModel: "d2",
    decisionsProviderId: "octavo-account" as const,
    followsOctavo: false,
  };
  expect(isPineAutoApprovalSettings(settings)).toBe(true);
  expect(normalizeAutoApprovalSettings(settings)).toEqual(settings);
});
