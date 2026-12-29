import { describe, expect, it } from "vitest";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import {
  ACTIVATE_PINE_OPS_TOOL_NAME,
  createActivatePineOpsToolDefinition,
} from "../tools";

describe("activate_pine_ops", () => {
  it("returns the Pine UI reference", async () => {
    const tool = createActivatePineOpsToolDefinition();
    expect(tool.name).toBe(ACTIVATE_PINE_OPS_TOOL_NAME);

    const result = await tool.execute(
      "call-1",
      {},
      undefined,
      undefined,
      {} as ExtensionToolContext,
    );
    const [content] = result.content;
    if (content?.type !== "text") throw new Error("Expected text content");
    expect(content.text).toMatch(
      /^<pine_ui_reference>\n# Pine UI Reference\n[\s\S]+\n<\/pine_ui_reference>$/,
    );
    expect(content.text).toContain("## Main window");
  });

  it("tells of the cloud features only while the user has them", async () => {
    let isOn = false;
    const tool = createActivatePineOpsToolDefinition(() => isOn);
    const read = async () => {
      const { content } = await tool.execute(
        "call-1",
        {},
        undefined,
        undefined,
        {} as ExtensionToolContext,
      );
      return content[0]?.type === "text" ? content[0].text : "";
    };
    const without = await read();
    expect(without).not.toMatch(
      /Pine Cloud|cloud sync|private mode|Your devices|Environment|Move to…/i,
    );
    isOn = true;
    const having = await read();
    expect(having).toContain("## Cloud features");
    // The rest is the same text, in the same place.
    expect(
      having.startsWith(without.slice(0, without.lastIndexOf("\n<"))),
    ).toBe(true);
  });
});
