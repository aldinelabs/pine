import type { AssistantMessage } from "@earendil-works/pi-ai";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { UsageKind } from "../shared/usage";

/** In the agent folder; one file for each month. */
export const USAGE_LEDGER_DIRECTORY = "usage";

type Usage = AssistantMessage["usage"];

export interface LedgerUsage {
  kind: Extract<UsageKind, "title" | "approval" | "prompt" | "translation">;
  provider: string;
  model: string;
  /** A provider's extension may leave it out. */
  usage: Usage | undefined;
}

/**
 * Notes what a model call beside the chat used, as conversations keep only
 * their own. A line has the shape of pi's usage entries and never any content.
 * Best effort: a failed write must not fail the work it measures.
 */
export async function recordUsage(
  agentDir: string,
  { kind, provider, model, usage }: LedgerUsage,
  now = new Date(),
): Promise<void> {
  const timestamp = now.toISOString();
  const directory = path.join(agentDir, USAGE_LEDGER_DIRECTORY);
  try {
    if (!usage) return;
    if (!(usage.totalTokens > 0) && !(usage.cost.total > 0)) return;
    await mkdir(directory, { recursive: true });
    await appendFile(
      path.join(directory, `${timestamp.slice(0, 7)}.jsonl`),
      `${JSON.stringify({ type: "usage", timestamp, kind, provider, model, usage })}\n`,
      { mode: 0o600 },
    );
  } catch (error) {
    console.warn("[pine] usage was not recorded", error);
  }
}

/** The usage an OpenAI-style API states, or undefined when it states none. */
export function usageFromResponse(value: unknown): Usage | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const raw = value as Record<string, unknown>;
  const count = (...keys: string[]): number => {
    const found = keys
      .map((key) => raw[key])
      .find((item) => typeof item === "number" && item >= 0);
    return typeof found === "number" ? found : 0;
  };
  const input = count("prompt_tokens", "input_tokens");
  const output = count("completion_tokens", "output_tokens");
  const totalTokens = count("total_tokens") || input + output;
  const total = count("cost");
  if (!totalTokens && !total) return undefined;
  return {
    input,
    output,
    cacheRead: 0,
    cacheWrite: 0,
    totalTokens,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total },
  };
}
