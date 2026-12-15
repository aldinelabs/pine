import type { PineToolCall } from "./sessions";

/**
 * Session mutators change a session's state from outside its conversation:
 * the renderer attaches them to a draft (or an existing session) and the agent
 * worker applies them right before the next prompt. They are declarative and
 * serializable so they cross the renderer → main → worker boundary unchanged.
 */

/** What Pine can help author together with the user. */
export type PineAuthoringTarget = "skill" | "automation" | "mcp";

export const PINE_AUTHORING_TARGETS: readonly PineAuthoringTarget[] = [
  "skill",
  "automation",
  "mcp",
];

export type PineSessionMutator = {
  kind: "activate-authoring";
  target: PineAuthoringTarget;
};

export const ACTIVATE_SKILL_AUTHORING_TOOL_NAME =
  "activate_skill_authoring" as const;
export const ACTIVATE_AUTOMATION_AUTHORING_TOOL_NAME =
  "activate_automation_authoring" as const;
export const ACTIVATE_MCP_AUTHORING_TOOL_NAME =
  "activate_mcp_authoring" as const;

/** The tool the model would call to activate the same authoring tools. */
export const AUTHORING_ACTIVATION_TOOL_NAME: Record<
  PineAuthoringTarget,
  string
> = {
  skill: ACTIVATE_SKILL_AUTHORING_TOOL_NAME,
  automation: ACTIVATE_AUTOMATION_AUTHORING_TOOL_NAME,
  mcp: ACTIVATE_MCP_AUTHORING_TOOL_NAME,
};

/**
 * Custom message a mutator leaves in the conversation. Its content (the
 * authoring instructions) is model context; the transcript shows it as the
 * activation tool's marker.
 */
export const PINE_SESSION_MUTATION_MESSAGE = "pine.session-mutation" as const;

export interface PineSessionMutationDetails {
  mutator: PineSessionMutator;
}

export function isPineSessionMutator(
  value: unknown,
): value is PineSessionMutator {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    record.kind === "activate-authoring" &&
    PINE_AUTHORING_TARGETS.includes(record.target as PineAuthoringTarget)
  );
}

/**
 * One plain copy of each mutator, in order; the same mutator twice changes
 * nothing. Renderer state hands mutators out as reactive proxies, which
 * Electron cannot clone across IPC, so callers send these copies. Copy every
 * field a new mutator kind adds.
 */
export function uniqueSessionMutators(
  mutators: readonly PineSessionMutator[],
): PineSessionMutator[] {
  const seen = new Set<string>();
  const unique: PineSessionMutator[] = [];
  for (const { kind, target } of mutators) {
    const key = `${kind}:${target}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push({ kind, target });
  }
  return unique;
}

/**
 * The transcript marker for a mutation message: the activation tool call it
 * stands in for. `undefined` for any other message.
 */
export function sessionMutationToolCall(
  message: unknown,
  id: string,
): PineToolCall | undefined {
  if (typeof message !== "object" || message === null) return undefined;
  const record = message as Record<string, unknown>;
  if (record.customType !== PINE_SESSION_MUTATION_MESSAGE) return undefined;
  const details = record.details as { mutator?: unknown } | undefined;
  const mutator = details?.mutator;
  if (!isPineSessionMutator(mutator)) return undefined;
  const content =
    typeof record.content === "string"
      ? record.content
      : Array.isArray(record.content)
        ? record.content
            .map((part: unknown) =>
              typeof part === "object" &&
              part !== null &&
              typeof (part as { text?: unknown }).text === "string"
                ? (part as { text: string }).text
                : "",
            )
            .join("\n")
        : "";
  return {
    id: `mutation-${id}-${mutator.target}`,
    name: AUTHORING_ACTIVATION_TOOL_NAME[mutator.target],
    status: "complete",
    input: {},
    output: {
      content: [{ type: "text", text: content }],
      details: { preactivated: true, mutator },
    },
  };
}

/**
 * Whether a message is a skill mutation from the removed Human-like replies
 * setting. Conversations saved while it existed may still hold one; it is left
 * out of the model's context and the transcript.
 */
export function isRetiredSkillMutation(message: unknown): boolean {
  if (typeof message !== "object" || message === null) return false;
  const record = message as Record<string, unknown>;
  if (record.customType !== PINE_SESSION_MUTATION_MESSAGE) return false;
  const kind = (record.details as { mutator?: { kind?: unknown } } | undefined)
    ?.mutator?.kind;
  return kind === "activate-skill" || kind === "deactivate-skill";
}
