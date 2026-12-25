import { describe, expect, it } from "vitest";
import { evalFreeDependenciesPlugin } from "../evalFreeDependencies";

const transform = evalFreeDependenciesPlugin().transform as (
  source: string,
  id: string,
) => { code: string } | undefined;

describe("evalFreeDependenciesPlugin", () => {
  it("leaves other modules alone", () => {
    expect(transform("new Function('a')", "/app/src/main.ts")).toBeUndefined();
  });

  it("fails the build when a dependency no longer has the code it rewrites", () => {
    expect(() =>
      transform(
        "export {};",
        "/node_modules/@myriaddreamin/typst.ts/dist/esm/init.mjs?v=1",
      ),
    ).toThrow("evalFreeDependencies.ts");
  });
});
