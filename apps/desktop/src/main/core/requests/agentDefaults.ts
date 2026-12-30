import {
  agentDefaultOffers,
  answerAgentDefaults,
  followedAgentDefaults,
} from "../../../agent/agentDefaults";
import { readPineAgentSettings } from "../../../agent/pineSettings";
import {
  AgentDefaultsAnswerSchema,
  ANSWER_AGENT_DEFAULTS_CHANNEL,
  GET_AGENT_DEFAULT_OFFERS_CHANNEL,
  GET_FOLLOWED_AGENT_DEFAULTS_CHANNEL,
  type AgentDefaultOffer,
  type FollowedAgentDefaults,
} from "../../../shared/agentDefaults";
import {
  DEFAULT_CONTEXT_COMPACTION_ROUTE,
  DEFAULT_CONTEXT_COMPACTION_STRATEGY,
} from "../../../shared/preferences";
import type { PineCore } from "../pineCore";

/** Whether to take over new defaults for settings the person had changed. */
export function registerAgentDefaultRequests(core: PineCore): void {
  const offers = async (): Promise<AgentDefaultOffer[]> =>
    agentDefaultOffers(
      await readPineAgentSettings(core.agentDirectory),
      core.flags.agentDefaults,
    );

  core.handle(GET_AGENT_DEFAULT_OFFERS_CHANNEL, offers);

  core.handle(
    GET_FOLLOWED_AGENT_DEFAULTS_CHANNEL,
    async (): Promise<FollowedAgentDefaults | null> =>
      core.areFlagsKnown
        ? followedAgentDefaults(
            await readPineAgentSettings(core.agentDirectory),
            core.flags.agentDefaults,
          )
        : null,
  );

  core.handle(
    ANSWER_AGENT_DEFAULTS_CHANNEL,
    async (_context, request: unknown): Promise<AgentDefaultOffer[]> => {
      const answer = AgentDefaultsAnswerSchema.parse(request);
      const ids = await answerAgentDefaults(
        core.agentDirectory,
        core.flags.agentDefaults,
        answer,
      );
      if (ids.length > 0) {
        if (answer.use) await applyToOpenSessions(core, ids);
        core.agentSettingsChanged(ids);
      }
      return offers();
    },
  );
}

/** The other settings are read again when a run starts. */
async function applyToOpenSessions(
  core: PineCore,
  ids: readonly string[],
): Promise<void> {
  const { runtimes } = core;
  const settings = await core.agentSettings();
  if (ids.includes("contextCompactionStrategy"))
    await runtimes.setContextCompactionStrategy(
      settings.contextCompactionStrategy ?? DEFAULT_CONTEXT_COMPACTION_STRATEGY,
    );
  if (ids.includes("contextCompactionRoute"))
    await runtimes.setContextCompactionRoute(
      settings.contextCompactionRoute ?? DEFAULT_CONTEXT_COMPACTION_ROUTE,
    );
}
