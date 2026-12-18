import { describe, expect, it } from "vitest";
import { escapeProseDollarDelimiters } from "../escapeProseDollarDelimiters";

describe("escapeProseDollarDelimiters", () => {
  it("returns a source without dollars unchanged", () => {
    const source = "Plain prose with `code` and **bold** text.";
    expect(escapeProseDollarDelimiters(source)).toBe(source);
  });

  it("escapes a currency pair that wraps prose", () => {
    expect(escapeProseDollarDelimiters("It costs $5 and then $10 more.")).toBe(
      "It costs \\$5 and then $10 more.",
    );
  });

  it("keeps a real inline formula", () => {
    const source = "The area is $a^2$.";
    expect(escapeProseDollarDelimiters(source)).toBe(source);
  });

  it.each([
    [
      "prices around a cited link",
      "已用 $23.xx；另一人指出价格被抬高（[reddit, 2026-08-20](https://www.reddit.com/r/a/comments/1v/are_scammers/)）。中转 $6.54–$13.08 的量，套餐却扣了约 $30，结论是“高三倍以上”（[linux.do](https://linux.do/t/topic/2807970)）；按官方价算 $0.6，后台却记了约 $2。",
    ],
    ["a range and a rate", "Plans run $5-$10/month, or $0.50/M_tokens vs $2."],
    ["a comparison", "Input is $3/M = cheap, output is $15/M."],
  ])("leaves no formula in %s", (_name, source) => {
    const result = escapeProseDollarDelimiters(source);
    // Every price but the last, which has no dollar after it to pair with.
    expect(result.match(/(?<!\\)\$/gu)).toHaveLength(1);
    expect(result.replaceAll("\\$", "$")).toBe(source);
  });

  it("leaves a price range as text while its second price streams in", () => {
    expect(escapeProseDollarDelimiters("只有 $6.54–$")).toBe("只有 \\$6.54–$");
  });

  it("keeps the formula after a price in the same sentence", () => {
    expect(
      escapeProseDollarDelimiters(
        "价格 $30，见[来源](https://a.b/c_d)，其中 $a^2$ 是面积。",
      ),
    ).toBe("价格 \\$30，见[来源](https://a.b/c_d)，其中 $a^2$ 是面积。");
  });

  it.each([
    "$速度 = 距离/时间$",
    "$v = \\frac{s}{t}，\\text{其中，速度恒定}$",
    "$ x + y $",
    "$x$, $y$ and $z_1$",
    "$3x/2 = 5$",
  ])("keeps %s as math", (source) => {
    expect(escapeProseDollarDelimiters(source)).toBe(source);
  });
});
