import { describe, expect, it } from "vitest";
import type { ExtensionToolContext } from "@earendil-works/pi-coding-agent";
import { accountFlagValues } from "../../../shared/accountFlags";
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

  it("tells of what the account has only while it has it", async () => {
    let flags = accountFlagValues();
    const tool = createActivatePineOpsToolDefinition(() => flags);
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
    const CLOUD =
      /Pine Cloud|cloud sync|cloud project|Your devices|Environment|Move to…/i;
    const without = await read();
    expect(without).not.toMatch(CLOUD);
    expect(without).not.toMatch(/private mode|settings sync/i);

    flags = accountFlagValues({ "settings-sync": true });
    const withSettings = await read();
    expect(withSettings).toContain("## Settings sync");
    expect(withSettings).not.toMatch(CLOUD);
    expect(withSettings).not.toMatch(/projects? in the cloud/i);

    flags = accountFlagValues({ "settings-sync": true, cloud: true });
    const withBoth = await read();
    expect(withBoth).toContain("## Cloud features");
    // The rest is the same text, in the same place.
    for (const [less, more] of [
      [without, withSettings],
      [withSettings, withBoth],
    ])
      expect(more.startsWith(less.slice(0, less.lastIndexOf("\n<")))).toBe(
        true,
      );

    flags = accountFlagValues({ cloud: true });
    expect(await read()).not.toContain("## Settings sync");
  });
});
