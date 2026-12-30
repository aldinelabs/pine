import { z } from "zod";
import {
  isPineContextCompactionRoute,
  isPineContextCompactionStrategy,
  type PineAutoApprovalSettings,
  type PineContextCompactionRoute,
  type PineContextCompactionStrategy,
} from "./preferences";
import { SYNCED_TOOL_GROUPS, TOOL_GROUP_ID_PREFIX } from "./syncedSettings";

/**
 * Defaults of the agent's settings that Aldine Account sends, by the setting.
 * One that is absent has the default this Pine was built with. The models for
 * each kind of work are not here: those follow Octavo's own list.
 */
export type AgentDefaults = {
  /** How automatic approval reviews; its models follow Octavo. */
  approvalStrategy?: PineAutoApprovalSettings["strategy"];
  contextCompactionStrategy?: PineContextCompactionStrategy;
  contextCompactionRoute?: PineContextCompactionRoute;
  memoryEnabled?: boolean;
} & {
  [Group in (typeof SYNCED_TOOL_GROUPS)[number] as `tools.${Group}`]?: boolean;
};
export type AgentDefaultId = keyof AgentDefaults;
export type AgentDefaultValue = string | boolean;

const isBoolean = (value: unknown): value is boolean =>
  typeof value === "boolean";

const READABLE: Readonly<Record<string, (value: unknown) => boolean>> = {
  approvalStrategy: (value) => value === "model" || value === "decisions",
  contextCompactionStrategy: isPineContextCompactionStrategy,
  contextCompactionRoute: isPineContextCompactionRoute,
  memoryEnabled: isBoolean,
  ...Object.fromEntries(
    SYNCED_TOOL_GROUPS.map((group) => [
      `${TOOL_GROUP_ID_PREFIX}${group}`,
      isBoolean,
    ]),
  ),
};
export const AGENT_DEFAULT_IDS = Object.keys(READABLE) as AgentDefaultId[];

/** What this Pine understands, setting by setting; the rest is left out. */
export function readAgentDefaults(value: unknown): AgentDefaults {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return {};
  const given = value as Record<string, unknown>;
  return Object.fromEntries(
    AGENT_DEFAULT_IDS.flatMap((id) =>
      Object.hasOwn(given, id) && READABLE[id]?.(given[id])
        ? [[id, given[id]]]
        : [],
    ),
  );
}

/** The value of each setting that follows its default. */
export type FollowedAgentDefaults = Partial<
  Record<AgentDefaultId, AgentDefaultValue>
>;

/** A new default for a setting that the person had changed. */
export interface AgentDefaultOffer {
  id: AgentDefaultId;
  /** What the person has now. */
  own: AgentDefaultValue;
  offered: AgentDefaultValue;
}

export const AgentDefaultsAnswerSchema = z.object({
  /** Follow the defaults from now on, or stay with the own settings. */
  use: z.boolean(),
  /** What the question showed; an offer that changed since is not answered. */
  offers: z
    .array(
      z.object({
        id: z.enum(AGENT_DEFAULT_IDS as [AgentDefaultId, ...AgentDefaultId[]]),
        offered: z.union([z.string().max(100), z.boolean()]),
      }),
    )
    .max(100),
});
export type AgentDefaultsAnswer = z.infer<typeof AgentDefaultsAnswerSchema>;

export const GET_AGENT_DEFAULT_OFFERS_CHANNEL = "agent-defaults:offers";
export const GET_FOLLOWED_AGENT_DEFAULTS_CHANNEL = "agent-defaults:followed";
export const ANSWER_AGENT_DEFAULTS_CHANNEL = "agent-defaults:answer";

export interface AgentDefaultsApi {
  offers(): Promise<AgentDefaultOffer[]>;
  /**
   * The settings the person left alone, with the default in effect. Null while
   * Aldine Account was not heard, so that its first answer is no change.
   * Absent on an older Pine behind a newer page.
   */
  followed?(): Promise<FollowedAgentDefaults | null>;
  /** Returns what is still open. */
  answer(answer: AgentDefaultsAnswer): Promise<AgentDefaultOffer[]>;
}
