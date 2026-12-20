import { getMarkdown, parseMarkdownToStructure } from "markstream-vue";
import { describe, expect, it } from "vitest";
import { markdownTableData } from "../markdownTableData";

describe("markdownTableData", () => {
  it("reads cells as the text they show", () => {
    const [table] = parseMarkdownToStructure(
      "| **Name** | Detail |\n| --- | --- |\n" +
        "| [Pine](https://example.com) `v1` | ![logo](x.png) a<br>b $x^2$ ~~old~~ |\n",
      getMarkdown(),
    );
    expect(markdownTableData(table as never)).toEqual({
      header: ["Name", "Detail"],
      align: ["left", "left"],
      rows: [["Pine v1", "logo a\nb x^2 old"]],
    });
  });
});
