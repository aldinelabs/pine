import { expect, it } from "vitest";
import { renderWindowCut } from "../renderWindow";

/** Rows 100px tall; the viewport's top is at `scrolled`. */
const rows = (scrolled: number) => (index: number) => index * 100 - scrolled;

it("trims where a count would when that is far enough above the view", () => {
  expect(
    renderWindowCut({ current: 0, latest: 60, topOf: rows(9_000), reach: 900 }),
  ).toBe(60);
});

it("starts earlier so that a view's worth stays above what is shown", () => {
  // Message 60 starts 500px above the view; 56 is the latest 900px above.
  expect(
    renderWindowCut({ current: 0, latest: 60, topOf: rows(6_500), reach: 900 }),
  ).toBe(56);
});

it("does not trim when what is left would not fill the view", () => {
  // A long turn's work folded into one block: everything starts in view.
  expect(
    renderWindowCut({ current: 10, latest: 60, topOf: () => 0, reach: 900 }),
  ).toBeUndefined();
});

it("skips messages without a row", () => {
  expect(
    renderWindowCut({
      current: 0,
      latest: 60,
      topOf: (index) => (index > 40 ? undefined : -1_000),
      reach: 900,
    }),
  ).toBe(40);
});
