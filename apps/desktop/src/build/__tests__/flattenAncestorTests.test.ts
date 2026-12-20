import { describe, expect, it } from "vitest";
import {
  flattenAncestorTests,
  flattenAncestorTestsPlugin,
} from "../flattenAncestorTests";

describe("flattenAncestorTests", () => {
  it("moves a group-has ancestor test out of :is()", () => {
    expect(
      flattenAncestorTests(
        '.group-has-data-\\[slot\\=item-description\\]\\/item\\:self-start:is(:where(.group\\/item):has([data-slot="item-description"]) *)',
      ),
    ).toBe(
      ':where(.group\\/item):has([data-slot="item-description"]) .group-has-data-\\[slot\\=item-description\\]\\/item\\:self-start',
    );
  });

  it("keeps the subject's other conditions and pseudo-elements", () => {
    expect(
      flattenAncestorTests(
        '.a:is(:where(.group\\/c)[data-size="default"] *):is(:where(.group\\/c):has([data-slot="media"]) *)::after',
      ),
    ).toBe(
      [
        ':where(.group\\/c)[data-size="default"] :where(.group\\/c):has([data-slot="media"]) .a::after',
        ':where(.group\\/c):has([data-slot="media"]) :where(.group\\/c)[data-size="default"] .a::after',
        ':where(.group\\/c)[data-size="default"]:where(.group\\/c):has([data-slot="media"]) .a::after',
      ].join(", "),
    );
  });

  it("keeps sibling combinators from peer-has variants", () => {
    expect(flattenAncestorTests(".b:is(:where(.peer):has(:checked) ~ *)")).toBe(
      ":where(.peer):has(:checked) ~ .b",
    );
  });

  it("keeps the rest of the selector after the subject compound", () => {
    expect(
      flattenAncestorTests(
        ".a:is(:where(.group\\/tab):has(:is(:focus-visible)) *) svg",
      ),
    ).toBe(":where(.group\\/tab):has(:is(:focus-visible)) .a svg");
  });

  it("leaves tests on a later compound alone", () => {
    // The ancestor may sit above the earlier compounds: here .dark is <html>,
    // outside the input group.
    for (const selector of [
      ".list > .a:is(:where(.group\\/tab):has(:is(:focus-visible)) *) svg",
      ":where([data-slot=input-group]) .dark\\:in-data-x:is(.dark *)",
      '.kbd-row[data-v-1] [data-slot="kbd"]:is(.dark *)',
    ])
      expect(flattenAncestorTests(selector)).toBe(selector);
  });

  it("rewrites each selector in a list", () => {
    expect(
      flattenAncestorTests(
        ".a:is(:where(.g):has(> input) *), .b:is(:where(.g):has(> input) *)",
      ),
    ).toBe(":where(.g):has(> input) .a, :where(.g):has(> input) .b");
  });

  it("moves group-data and peer-data tests out of :is()", () => {
    expect(
      flattenAncestorTests(
        '.group-data-\\[collapsible\\=offcanvas\\]\\:w-0:is(:where(.group)[data-collapsible="offcanvas"] *)',
      ),
    ).toBe(
      ':where(.group)[data-collapsible="offcanvas"] .group-data-\\[collapsible\\=offcanvas\\]\\:w-0',
    );
    expect(
      flattenAncestorTests(
        '.a:is(:where(.peer)[data-variant="inset"] ~ *):is(:where(.peer)[data-state="collapsed"] ~ *)',
      ),
    ).toBe(
      [
        ':where(.peer)[data-variant="inset"] ~ :where(.peer)[data-state="collapsed"] ~ .a',
        ':where(.peer)[data-state="collapsed"] ~ :where(.peer)[data-variant="inset"] ~ .a',
        ':where(.peer)[data-variant="inset"]:where(.peer)[data-state="collapsed"] ~ .a',
      ].join(", "),
    );
    expect(
      flattenAncestorTests(".a:is(.dark *):has(:is([aria-invalid=true]))"),
    ).toBe(".dark .a:has(:is([aria-invalid=true]))");
  });

  it("matches the same elements when two tests move out", () => {
    const selector = ".x:is(.g[data-a] *):is(.g[data-b] *)";
    const flattened = flattenAncestorTests(selector);
    expect(flattened).not.toContain(":is(");
    const root = document.createElement("div");
    root.innerHTML = `
      <i class="g" data-a data-b><b class="x" id="same"></b></i>
      <i class="g" data-a><i class="g" data-b><b class="x" id="a-b"></b></i></i>
      <i class="g" data-b><i class="g" data-a><b class="x" id="b-a"></b></i></i>
      <i class="g" data-a><b class="x" id="a-only"></b></i>
      <i class="g" data-b><b class="x" id="b-only"></b></i>`;
    expect([...root.querySelectorAll(flattened)].map(({ id }) => id)).toEqual([
      "same",
      "a-b",
      "b-a",
    ]);
  });

  it("moves out one test of three, or of two kinds, preferring :has()", () => {
    expect(
      flattenAncestorTests(
        ".a:is(.dark *):is(:where(.g)[data-b] *):is(:where(.g):has(.c) *)",
      ),
    ).toBe(":where(.g):has(.c) .a:is(.dark *):is(:where(.g)[data-b] *)");
    expect(flattenAncestorTests(".a:is(.dark *):is(.peer:checked ~ *)")).toBe(
      ".dark .a:is(.peer:checked ~ *)",
    );
  });

  it("leaves other :is() and :has() selectors alone", () => {
    for (const selector of [
      ".a:has(> textarea)",
      ".a:is(.b:has(.c) .d *)",
      ".x\\:is\\(\\:has\\(y\\)\\)",
      "html.vibrancy:has([data-slot=overlay]) .sidebar",
    ]) {
      expect(flattenAncestorTests(selector)).toBe(selector);
    }
  });

  it("updates PostCSS rules in place", () => {
    const rule = { selector: ".a:is(:where(.g):has(.b) *)" };
    flattenAncestorTestsPlugin().Rule(rule);
    expect(rule.selector).toBe(":where(.g):has(.b) .a");
  });
});
