import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it, vi } from "vitest";
import { markstreamWidthMediaPlugin } from "../markstreamWidthMedia";

function media(params: string, selectors: string[], file = "markstream-vue") {
  const rule = {
    name: "media",
    params,
    nodes: selectors.map((selector) => ({ type: "rule", selector })),
    source: { input: { file: `/node_modules/${file}/dist/index.css` } },
    remove: vi.fn(),
  };
  markstreamWidthMediaPlugin().AtRule.media(rule);
  return rule;
}

describe("markstreamWidthMediaPlugin", () => {
  it("drops the steps of the unused container utility", () => {
    const rule = media("(min-width:1280px)", [".\\!container", ".container"]);
    expect(rule.remove).toHaveBeenCalled();
  });

  it("keeps the narrow list spacing for the phone layout", () => {
    const rule = media("(max-width:1023px)", [".list-disc[data-v-1]"]);
    expect(rule.remove).not.toHaveBeenCalled();
    expect(rule.params).toBe("(max-width: 768px)");
  });

  it("leaves other stylesheets and queries alone", () => {
    expect(media("(max-width:1023px)", [".a"], "other").params).toBe(
      "(max-width:1023px)",
    );
    const rule = media("(prefers-reduced-motion:reduce)", [".a"]);
    expect(rule.remove).not.toHaveBeenCalled();
    expect(rule.params).toBe("(prefers-reduced-motion:reduce)");
  });

  it("covers every width markstream's stylesheet changes at", () => {
    const css = readFileSync(
      createRequire(import.meta.url).resolve("markstream-vue/index.css"),
      "utf8",
    );
    const rest = [
      ...css.matchAll(/@media\s*(\([^{]*width[^{]*\))\s*\{\s*([^{]+)\{/g),
    ]
      .map(([, params, selector]) => media(params, [selector.trim()]))
      .filter((rule) => !rule.remove.mock.calls.length)
      .map((rule) => Number(/(\d+)px/.exec(rule.params)?.[1]));
    expect(rest.length).toBeGreaterThan(0);
    // Wider ones would flip while a sidebar resizes a desktop window.
    expect(Math.max(...rest)).toBeLessThanOrEqual(768);
  });
});
