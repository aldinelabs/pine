import {
  AGENT_DEFAULT_IDS,
  type AgentDefaultId,
  type AgentDefaultOffer,
  type AgentDefaults,
  type AgentDefaultsAnswer,
  type AgentDefaultValue,
  type FollowedAgentDefaults,
} from "../shared/agentDefaults";
import { OCTAVO_ACCOUNT_PROVIDER_ID } from "../shared/octavo";
import {
  DEFAULT_AUTO_APPROVAL_SETTINGS,
  DEFAULT_CONTEXT_COMPACTION_ROUTE,
  DEFAULT_CONTEXT_COMPACTION_STRATEGY,
} from "../shared/preferences";
import { TOOL_GROUP_ID_PREFIX } from "../shared/syncedSettings";
import type { PineToolGroupId } from "../shared/toolGroups";
import {
  updatePineAgentSettings,
  type PineAgentSettings,
} from "./pineSettings";

const toolGroupOf = (id: AgentDefaultId) =>
  id.startsWith(TOOL_GROUP_ID_PREFIX)
    ? (id.slice(TOOL_GROUP_ID_PREFIX.length) as PineToolGroupId)
    : undefined;

const reviewsElsewhere = ({ approvalModel }: PineAgentSettings) =>
  approvalModel !== undefined &&
  approvalModel.providerId !== OCTAVO_ACCOUNT_PROVIDER_ID;

/**
 * What the person chose for a setting, or undefined while it is at its
 * default. Earlier versions saved the approval path "model" along with a
 * model, and `true` for a tool group that was only switched back on, so those
 * two count only once they are marked as chosen. An approval model of another
 * service is a choice too: screening with Octavo's would send reviews there
 * and use the allowance.
 */
function ownValue(
  settings: PineAgentSettings,
  id: AgentDefaultId,
): AgentDefaultValue | undefined {
  const group = toolGroupOf(id);
  if (group) {
    const isOn = settings.toolGroups?.[group];
    return isOn === true && settings.keptDefaults?.[id] === undefined
      ? undefined
      : isOn;
  }
  if (id === "approvalStrategy") {
    const { autoApproval } = settings;
    return autoApproval?.strategy === "decisions" ||
      autoApproval?.strategyChosen
      ? autoApproval.strategy
      : reviewsElsewhere(settings)
        ? DEFAULT_AUTO_APPROVAL_SETTINGS.strategy
        : undefined;
  }
  return settings[id as "memoryEnabled"];
}

/** The settings in effect: the person's own, then the defaults sent to Pine. */
export function withAgentDefaults(
  settings: PineAgentSettings,
  defaults: AgentDefaults,
): PineAgentSettings {
  const next: PineAgentSettings = { ...settings };
  for (const id of AGENT_DEFAULT_IDS) {
    const value = defaults[id];
    if (value === undefined || ownValue(settings, id) !== undefined) continue;
    const group = toolGroupOf(id);
    if (group) next.toolGroups = { ...next.toolGroups, [group]: value };
    else if (id === "approvalStrategy")
      next.autoApproval = {
        ...(settings.autoApproval ?? DEFAULT_AUTO_APPROVAL_SETTINGS),
        strategy: value as "model" | "decisions",
        isServedStrategy: true,
      };
    else Object.assign(next, { [id]: value });
  }
  return next;
}

/**
 * Defaults that differ from what the person chose, as long as they were not
 * asked about that value and did not choose knowing it.
 */
export function agentDefaultOffers(
  settings: PineAgentSettings,
  defaults: AgentDefaults,
): AgentDefaultOffer[] {
  return AGENT_DEFAULT_IDS.flatMap((id) => {
    const offered = defaults[id];
    const own = ownValue(settings, id);
    return offered === undefined ||
      own === undefined ||
      own === offered ||
      settings.keptDefaults?.[id] === offered
      ? []
      : [{ id, own, offered }];
  });
}

const BUILT_IN: Partial<Record<AgentDefaultId, AgentDefaultValue>> = {
  approvalStrategy: DEFAULT_AUTO_APPROVAL_SETTINGS.strategy,
  contextCompactionStrategy: DEFAULT_CONTEXT_COMPACTION_STRATEGY,
  contextCompactionRoute: DEFAULT_CONTEXT_COMPACTION_ROUTE,
};

/** The settings without a choice of the person's, and the default each has. */
export function followedAgentDefaults(
  settings: PineAgentSettings,
  defaults: AgentDefaults,
): FollowedAgentDefaults {
  return Object.fromEntries(
    AGENT_DEFAULT_IDS.flatMap((id) =>
      ownValue(settings, id) === undefined
        ? // The switches are on unless a default says otherwise.
          [[id, defaults[id] ?? BUILT_IN[id] ?? true]]
        : [],
    ),
  );
}

/** The person changes a setting while this default is known, so it is theirs. */
export async function keepOwnSetting(
  agentDir: string,
  id: AgentDefaultId,
  defaults: AgentDefaults,
): Promise<void> {
  const value = defaults[id];
  if (value === undefined) return;
  await updatePineAgentSettings(agentDir, (current) =>
    current.keptDefaults?.[id] === value
      ? {}
      : { keptDefaults: { ...current.keptDefaults, [id]: value } },
  );
}

/** Saves the answer, and returns the settings it was about. */
export async function answerAgentDefaults(
  agentDir: string,
  defaults: AgentDefaults,
  { use, offers }: AgentDefaultsAnswer,
): Promise<AgentDefaultId[]> {
  let answered: AgentDefaultId[] = [];
  await updatePineAgentSettings(agentDir, (current) => {
    const open = agentDefaultOffers(current, defaults).filter((offer) =>
      offers.some(
        ({ id, offered }) => id === offer.id && offered === offer.offered,
      ),
    );
    answered = open.map(({ id }) => id);
    if (open.length === 0) return {};
    const kept: Partial<Record<string, AgentDefaultValue>> = {
      ...current.keptDefaults,
    };
    const patch: Partial<PineAgentSettings> = {};
    for (const { id, offered } of open) {
      if (!use) {
        kept[id] = offered;
        continue;
      }
      // Without a choice of their own, the default counts from now on.
      delete kept[id];
      const group = toolGroupOf(id);
      if (group) {
        const groups = { ...(patch.toolGroups ?? current.toolGroups) };
        delete groups[group];
        patch.toolGroups = groups;
      } else if (id === "approvalStrategy") {
        const saved = current.autoApproval ?? DEFAULT_AUTO_APPROVAL_SETTINGS;
        if (offered === "decisions" && reviewsElsewhere(current)) {
          // Their approval model still says otherwise, so the answer is kept
          // as a choice, with Octavo's default model as the question meant.
          patch.autoApproval = {
            ...saved,
            strategy: offered,
            strategyChosen: true,
            decisionsProviderId: OCTAVO_ACCOUNT_PROVIDER_ID,
            followsOctavo: true,
          };
          continue;
        }
        patch.autoApproval = {
          ...saved,
          strategy: DEFAULT_AUTO_APPROVAL_SETTINGS.strategy,
        };
        delete patch.autoApproval.strategyChosen;
      } else Object.assign(patch, { [id]: undefined });
    }
    patch.keptDefaults = Object.keys(kept).length
      ? (kept as Record<string, AgentDefaultValue>)
      : undefined;
    return patch;
  });
  return answered;
}
