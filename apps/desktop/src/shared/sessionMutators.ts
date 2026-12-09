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

/** Skills bundled with Pine that a mutator can hand to a conversation. */
export type PineBuiltinSkillName = "talk-like-a-human";

export const PINE_BUILTIN_SKILL_NAMES: readonly PineBuiltinSkillName[] = [
  "talk-like-a-human",
];

/** The built-in skill the Human-like replies setting turns on. */
export const HUMAN_REPLIES_SKILL: PineBuiltinSkillName = "talk-like-a-human";

export type PineSessionMutator =
  | {
      kind: "activate-authoring";
      target: PineAuthoringTarget;
    }
  /**
   * Hand a built-in skill to the conversation, or withdraw one handed over
   * earlier. Applied by the agent worker from a setting; no UI shows them.
   */
  | {
      kind: "activate-skill" | "deactivate-skill";
      skill: PineBuiltinSkillName;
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
 * authoring or skill instructions) is model context; the transcript shows an
 * authoring mutation as the activation tool's marker and a skill one not at
 * all.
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
  if (record.kind === "activate-authoring")
    return PINE_AUTHORING_TARGETS.includes(
      record.target as PineAuthoringTarget,
    );
  return (
    (record.kind === "activate-skill" || record.kind === "deactivate-skill") &&
    PINE_BUILTIN_SKILL_NAMES.includes(record.skill as PineBuiltinSkillName)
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
  for (const mutator of mutators) {
    const copy: PineSessionMutator =
      mutator.kind === "activate-authoring"
        ? { kind: mutator.kind, target: mutator.target }
        : { kind: mutator.kind, skill: mutator.skill };
    const key =
      copy.kind === "activate-authoring"
        ? `${copy.kind}:${copy.target}`
        : `${copy.kind}:${copy.skill}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(copy);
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
  // Built-in skills stay out of the transcript.
  if (mutator.kind !== "activate-authoring") return undefined;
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
 * Whether the conversation's context currently holds a built-in skill: the
 * last skill mutation for it that survives in the messages activates it. A
 * compaction past the activation drops it.
 */
export function builtinSkillActiveInContext(
  messages: readonly unknown[],
  skill: PineBuiltinSkillName,
): boolean {
  let active = false;
  for (const message of messages) {
    if (typeof message !== "object" || message === null) continue;
    const record = message as Record<string, unknown>;
    if (record.customType !== PINE_SESSION_MUTATION_MESSAGE) continue;
    const mutator = (record.details as { mutator?: unknown } | undefined)
      ?.mutator;
    if (!isPineSessionMutator(mutator)) continue;
    if (mutator.kind === "activate-authoring" || mutator.skill !== skill)
      continue;
    active = mutator.kind === "activate-skill";
  }
  return active;
}
