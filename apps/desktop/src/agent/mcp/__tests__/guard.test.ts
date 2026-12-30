import { describe, expect, it, vi } from "vitest";
import type { PineApprovalMode } from "../../../shared/agent";
import type { ToolGate } from "../../gate";
import type { GateDecision } from "../../protocol";
import { guardMcpTool, MCP_SCRIPT_TOO_LONG_REASON } from "../guard";

const ASKING_MODES: PineApprovalMode[] = [
  "let-me-review",
  "auto-approve",
  "autonomous",
];

function setup(
  approvalMode: PineApprovalMode,
  decision: GateDecision = { kind: "allow" },
) {
  const review = vi.fn(() => Promise.resolve(decision));
  const askUser = vi.fn(() => Promise.resolve(decision));
  const run = (toolName: string, input: Record<string, unknown>) =>
    guardMcpTool(
      { toolCallId: "call", toolName, input },
      {
        approvalMode,
        gate: { reviewPrivilegedCall: review } as unknown as ToolGate,
        requestUserApproval: askUser,
      },
    );
  return { askUser, review, run };
}

const install = { action: "install", url: "https://mcp.example.com/mcp" };

describe("guardMcpTool", () => {
  it.each(ASKING_MODES)("has the whole script reviewed in %s", async (mode) => {
    const { review, run } = setup(mode);
    expect(await run("mcpScript", { code: "emit(1)" })).toBeUndefined();
    expect(review).toHaveBeenCalledWith(
      expect.objectContaining({ toolName: "mcpScript", subject: "emit(1)" }),
    );
  });

  it("stops a script the reviewer denies", async () => {
    const { run } = setup("auto-approve", { kind: "deny", reason: "No." });
    expect(await run("mcpScript", { code: "emit(1)" })).toContain("No.");
  });

  it("refuses a script longer than a review covers", async () => {
    const { review, run } = setup("auto-approve");
    expect(await run("mcpScript", { code: "x".repeat(3_001) })).toBe(
      MCP_SCRIPT_TOO_LONG_REASON,
    );
    expect(review).not.toHaveBeenCalled();
  });

  it.each(ASKING_MODES)(
    "lets the user decide an install in %s",
    async (mode) => {
      const { askUser, review, run } = setup(mode, { kind: "deny" });
      expect(await run("mcp", { ...install, target: "project" })).toContain(
        "nothing was installed",
      );
      expect(review).not.toHaveBeenCalled();
      expect(askUser).toHaveBeenCalledWith(
        expect.objectContaining({
          mcpChange: expect.objectContaining({
            action: "add",
            address: "https://mcp.example.com/mcp",
            scope: "project",
          }) as unknown,
        }),
      );
    },
  );

  it("asks nothing in YOLO", async () => {
    const { askUser, review, run } = setup("YOLO", { kind: "deny" });
    expect(await run("mcpScript", { code: "x".repeat(9_000) })).toBeUndefined();
    expect(await run("mcp", install)).toBeUndefined();
    expect(review).not.toHaveBeenCalled();
    expect(askUser).not.toHaveBeenCalled();
  });

  it("leaves other MCP actions and other tools alone", async () => {
    const { askUser, review, run } = setup("let-me-review", { kind: "deny" });
    expect(await run("mcp", { search: "notes" })).toBeUndefined();
    expect(await run("mcp", { action: "install", url: "" })).toBeUndefined();
    expect(await run("read", { path: "a" })).toBeUndefined();
    expect(review).not.toHaveBeenCalled();
    expect(askUser).not.toHaveBeenCalled();
  });
});
