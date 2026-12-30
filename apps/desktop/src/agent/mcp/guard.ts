import { mcpChangeSummary } from "../../shared/mcp";
import type { PineApprovalMode } from "../../shared/agent";
import type { ToolGate, UserApprovalRequest } from "../gate";
import type { GateDecision } from "../protocol";

/** As much of a call as the automatic reviewer reads; the rest is cut off. */
const MAX_REVIEWED_SCRIPT = 3_000;

export const MCP_SCRIPT_TOO_LONG_REASON = `This script was not run: Pine reviews a script as a whole before it runs, and it is longer than the ${MAX_REVIEWED_SCRIPT.toLocaleString("en-US")} characters a review covers. Split the work into shorter scripts.`;

export interface McpToolGuardOptions {
  approvalMode: PineApprovalMode;
  gate: ToolGate;
  requestUserApproval: (request: UserApprovalRequest) => Promise<GateDecision>;
}

/**
 * Asks for approval of the adapter's own tools that do more than call a server
 * tool; the adapter itself asks only about server tool calls. Its script worker
 * is no security boundary: a script can leave it and act with the user's
 * permissions, so the code is reviewed like a native command. Installing a
 * server is the user's decision, as it is for Pine's own MCP tools.
 *
 * Returns why the call must not run, or undefined when it may.
 */
export async function guardMcpTool(
  call: {
    toolCallId: string;
    toolName: string;
    input: Record<string, unknown>;
    signal?: AbortSignal;
  },
  { approvalMode, gate, requestUserApproval }: McpToolGuardOptions,
): Promise<string | undefined> {
  if (approvalMode === "YOLO") return undefined;
  const { input, signal, toolCallId, toolName } = call;

  if (toolName === "mcpScript") {
    const code = String(input.code);
    if (code.length > MAX_REVIEWED_SCRIPT) return MCP_SCRIPT_TOO_LONG_REASON;
    const decision = await gate.reviewPrivilegedCall({
      toolCallId,
      toolName,
      subject: code,
      evidence:
        "The script runs as JavaScript with the user's native permissions, outside Pine's project sandbox. The MCP tools it calls are reviewed again, one by one.",
      signal,
    });
    return decision.kind === "allow"
      ? undefined
      : `Approval denied; the script was not run. ${decision.reason ?? "The reviewer did not allow it."}`;
  }

  if (toolName === "mcp" && input.action === "install") {
    const url = typeof input.url === "string" ? input.url.trim() : "";
    // The adapter refuses these itself, so there is nothing to decide.
    if (!URL.canParse(url)) return undefined;
    const address = new URL(url);
    const name =
      typeof input.server === "string" && input.server.trim()
        ? input.server.trim()
        : address.hostname;
    const decision = await requestUserApproval({
      trigger: "privileged-execution",
      toolCallId,
      toolName,
      subject: address.href,
      description: `Add the MCP server ${name}`,
      evidence:
        "Installing saves the server to the MCP configuration and connects to it.",
      mcpChange: mcpChangeSummary(
        {
          action: "add",
          scope: input.target === "project" ? "project" : "global",
          name,
        },
        { url: address.href },
      ),
      signal,
    });
    return decision.kind === "allow"
      ? undefined
      : (decision.reason ??
          "The user declined this MCP server; nothing was installed.");
  }
  return undefined;
}
