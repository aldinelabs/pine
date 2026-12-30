import { z } from "zod";
import { readAgentDefaults, type AgentDefaults } from "./agentDefaults";

/**
 * What Aldine Account switches per account, so something can be tried on some
 * before it is there for all. A value is any JSON: whether a feature is on,
 * or a configuration. Until Aldine Account says otherwise, and for everyone
 * who is signed out, each has its `off` value, and so has one that does not
 * fit its schema.
 *
 * To add one: name it here, read it with `core.flags` in the main process or
 * `useAccountFlagsStore` in the interface, and add it to Aldine Account with
 * `bun run flags add`. A service that has to refuse checks it by itself.
 */
const ACCOUNT_FLAGS = {
  /** Settings follow the account. */
  settingsSync: { name: "settings-sync", schema: z.boolean(), off: false },
  /** Cloud projects, moving conversations, other devices and Pine Cloud. */
  cloud: { name: "cloud", schema: z.boolean(), off: false },
  /** Conversations of cloud projects sync by themselves. */
  conversationSync: {
    name: "conversation-sync",
    schema: z.boolean(),
    off: false,
  },
  /**
   * Defaults of the agent's settings. One this Pine cannot read is left out,
   * and the others still count.
   */
  agentDefaults: {
    name: "agent-defaults",
    schema: z.unknown().transform(readAgentDefaults),
    off: {} as AgentDefaults,
  },
};

type FlagKey = keyof typeof ACCOUNT_FLAGS;

export type AccountFlagValues = {
  [Key in FlagKey]: z.infer<(typeof ACCOUNT_FLAGS)[Key]["schema"]>;
};

/** The values from the answer of Aldine Account, by the names used there. */
export function accountFlagValues(
  answer: Readonly<Record<string, unknown>> = {},
): AccountFlagValues {
  const values = Object.fromEntries(
    Object.entries(ACCOUNT_FLAGS).map(([key, { name, schema, off }]) => {
      const parsed = schema.safeParse(answer[name]);
      return [key, parsed.success ? parsed.data : off];
    }),
  ) as AccountFlagValues;
  return {
    ...values,
    // There is nothing to sync without cloud projects.
    conversationSync: values.conversationSync && values.cloud,
  };
}

export const GET_ACCOUNT_FLAGS_CHANNEL = "account-flags:get";
export const ACCOUNT_FLAGS_CHANGED_CHANNEL = "account-flags:changed";

export interface AccountFlagsApi {
  get(): Promise<AccountFlagValues>;
  onChanged(listener: (flags: AccountFlagValues) => void): () => void;
}
