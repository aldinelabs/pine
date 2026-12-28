import { getMarkdown, parseMarkdownToStructure } from "markstream-vue";
import { describe, expect, it } from "vitest";
import { configurePineMarkdown } from "../configureMarkdown";

interface Node {
  type: string;
  content?: string;
  code?: string;
  children?: Node[];
  items?: Node[];
}

const TAGS: Record<string, string> = {
  strong: "b",
  emphasis: "i",
  strikethrough: "s",
  inline_code: "code",
};

function show(node: Node): string {
  const inner =
    (node.children ?? node.items)?.map(show).join("") ??
    node.content ??
    node.code ??
    "";
  const tag = TAGS[node.type];
  return tag ? `<${tag}>${inner}</${tag}>` : inner;
}

const parse = (
  source: string,
  md = configurePineMarkdown(getMarkdown("cjk-emphasis")),
  final = true,
) =>
  (parseMarkdownToStructure(source, md, { final }) as Node[])
    .map(show)
    .join("\n");

describe("emphasis beside Chinese, Japanese and Korean", () => {
  it.each([
    ["**不急：**可以等", "<b>不急：</b>可以等"],
    ["- **不急：**可以等", "<b>不急：</b>可以等"],
    ["《甲乙**：时代与我**》，分", "《甲乙<b>：时代与我</b>》，分"],
    ["价格**「重点」**内容", "价格<b>「重点」</b>内容"],
    ["他说**“可以”**然后走了", "他说<b>“可以”</b>然后走了"],
    ["用**`bun`**安装", "用<b><code>bun</code></b>安装"],
    ["**重要。**次の文", "<b>重要。</b>次の文"],
    ["**중요(필수)**입니다", "<b>중요(필수)</b>입니다"],
    ["**𠮷（。）**𠮷", "<b>𠮷（。）</b>𠮷"],
    ["*斜体。*然后", "<i>斜体。</i>然后"],
    ["~~旧价。~~新价", "<s>旧价。</s>新价"],
    ["**甲：**乙，**丙：**丁", "<b>甲：</b>乙，<b>丙：</b>丁"],
    ["***很急：***现在", "<i><b>很急：</b></i>现在"],
  ])("reads %s", (source, expected) => {
    expect(parse(source)).toBe(expected);
  });

  it.each([
    "**OK:**fine",
    "**Note:** fine, **bold**text",
    "a*b*c and 2 ** 3 ** 4",
    "foo**(bar)**baz",
    "** 空格 **也写错",
    "`**甲：**乙`",
    "\\*\\*甲：\\*\\*乙",
    "长 * 宽 * 高",
    "__甲：__乙",
  ])("leaves %s as the parser reads it", (source) => {
    expect(parse(source)).toBe(parse(source, getMarkdown("plain")));
  });

  it("keeps the text bold while the rest streams in", () => {
    const source = "**不急：**可以等";
    for (let end = source.indexOf("可"); end <= source.length; end++)
      expect(parse(source.slice(0, end), undefined, false)).toBe(
        `<b>不急：</b>${source.slice(source.indexOf("可"), end)}`,
      );
  });
});
