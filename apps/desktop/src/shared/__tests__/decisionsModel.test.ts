import { expect, it } from "vitest";
import { effectiveDecisionsSettings } from "../decisionsModel";
import { DEFAULT_AUTO_APPROVAL_SETTINGS } from "../preferences";

it("uses Octavo's Decisions model only while none is picked and OpenRouter is not connected", () => {
  const unpicked = {
    ...DEFAULT_AUTO_APPROVAL_SETTINGS,
    strategy: "decisions" as const,
  };
  expect(effectiveDecisionsSettings(unpicked, false, ["d1.3", "jev"])).toEqual({
    strategy: "decisions",
    decisionsModel: "d1.3",
    decisionsProviderId: "octavo-account",
  });
  expect(effectiveDecisionsSettings(unpicked, true, ["d1.3"])).toBe(unpicked);
  expect(effectiveDecisionsSettings(unpicked, false, [])).toBe(unpicked);
  const picked = { ...unpicked, decisionsModel: "respan/span-01" };
  expect(effectiveDecisionsSettings(picked, false, ["d1.3"])).toBe(picked);
});

it("puts Octavo's first model in place of a picked one that it no longer lists", () => {
  const picked = {
    strategy: "decisions" as const,
    decisionsModel: "d1.3",
    decisionsProviderId: "octavo-account" as const,
  };
  expect(effectiveDecisionsSettings(picked, true, ["d2", "jev"])).toEqual({
    ...picked,
    decisionsModel: "d2",
  });
  expect(effectiveDecisionsSettings(picked, true, ["jev", "d1.3"])).toBe(
    picked,
  );
  // An unread list says nothing about the pick.
  expect(effectiveDecisionsSettings(picked, true, [])).toBe(picked);
});
