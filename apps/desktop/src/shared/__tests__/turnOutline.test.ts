import { describe, expect, it } from "vitest";
import type { PineContentBlock, PineTextMessage } from "../sessions";
import { outlineTurn, outlineTurns } from "../turnOutline";

function message(
  id: string,
  role: "assistant" | "user",
  ...blocks: PineContentBlock[]
): PineTextMessage {
  return { id, role, blocks, createdAt: "2026-09-01T00:00:00Z" };
}
const text = (value: string): PineContentBlock => ({
  type: "text",
  text: value,
});
const replyOf = (markdown: string) =>
  outlineTurn([message("a", "assistant", text(markdown))]);

describe("outlineTurns", () => {
  it("lists a turn's tools once and starts its last text", () => {
    const bash = (id: string, denied = false): PineContentBlock => ({
      type: "toolCall",
      toolCall: {
        id,
        name: "bash",
        status: denied ? "error" : "complete",
        ...(denied ? { approval: { state: "denied" as const } } : {}),
      },
    });
    expect(
      outlineTurns([
        message("stray", "assistant", text("Before any prompt")),
        message("u1", "user", text("Go")),
        message("a1", "assistant", text("Let me look."), bash("1")),
        message("a2", "assistant", bash("2"), bash("3", true)),
        message("a3", "assistant", text("**Fixed** it."), text("More.")),
        message("a4", "assistant", { type: "stopped" }),
        message("u2", "user", text("Thanks")),
      ]),
    ).toEqual({
      u1: {
        tools: [{ name: "bash" }, { name: "bash", denied: true }],
        reply: "Fixed it. More.",
      },
      u2: { tools: [] },
    });
  });

  it("reads a reply as one plain line", () => {
    expect(
      replyOf("## 结论\n\n- 见 [docs](https://x.test) 的 `a_b_c`\n").reply,
    ).toBe("结论 见 docs 的 a_b_c");
    expect(replyOf("| A | B |\n| --- | --- |\n| 1 | 2 |").reply).toBe(
      "A B 1 2",
    );
    expect(replyOf("字".repeat(5_000)).reply).toBe("字".repeat(160));
    expect(
      replyOf(`See [this](https://x.test/${"a".repeat(2_000)}) now`).reply,
    ).toBe("See this");
  });

  it("prefers prose to code, and names an answer that is only a block", () => {
    const block = '```openui\nroot = Card("x")\n```';
    expect(replyOf(`\`\`\`ts\nconst a = 1;\n\`\`\`\nThat is it.`)).toEqual({
      tools: [],
      reply: "That is it.",
    });
    expect(replyOf("```ts\nconst a = 1;\n```").reply).toBe("const a = 1;");
    expect(replyOf(`${block}\nPick one.`).reply).toBe("Pick one.");
    expect(replyOf(block)).toEqual({ tools: [], interactive: true });
  });
});
