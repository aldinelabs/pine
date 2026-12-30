// @vitest-environment node
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  ANSWER_AGENT_DEFAULTS_CHANNEL,
  GET_AGENT_DEFAULT_OFFERS_CHANNEL,
  GET_FOLLOWED_AGENT_DEFAULTS_CHANNEL,
  type AgentDefaultOffer,
  type AgentDefaults,
} from "../../../shared/agentDefaults";
import { accountFlagValues } from "../../../shared/accountFlags";
import * as preferences from "../../../shared/preferences";
import {
  GET_TOOL_GROUPS_CHANNEL,
  SET_TOOL_GROUP_ENABLED_CHANNEL,
} from "../../../shared/toolGroups";
import { withAgentDefaults } from "../../../agent/agentDefaults";
import { readPineAgentSettings } from "../../../agent/pineSettings";
import type { PineCore } from "../pineCore";
import { registerAgentDefaultRequests } from "../requests/agentDefaults";
import { registerSettingsRequests } from "../requests/settings";

const {
  GET_AUTO_APPROVAL_SETTINGS_CHANNEL,
  SET_AUTO_APPROVAL_SETTINGS_CHANNEL,
} = preferences;

let agentDirectory: string;
let defaults: AgentDefaults;
let areFlagsKnown: boolean;
const changed = vi.fn();
const setRoute = vi.fn();
type Handler = (context: unknown, request?: unknown) => Promise<unknown>;
let handlers: Map<string, Handler>;
const call = <T>(channel: string, request?: unknown) =>
  handlers.get(channel)!({}, request) as Promise<T>;
const approval = () =>
  call<preferences.PineAutoApprovalSettings>(
    GET_AUTO_APPROVAL_SETTINGS_CHANNEL,
  );
const offers = () =>
  call<AgentDefaultOffer[]>(GET_AGENT_DEFAULT_OFFERS_CHANNEL);

beforeEach(async () => {
  agentDirectory = await mkdtemp(path.join(os.tmpdir(), "pine-served-"));
  await mkdir(agentDirectory, { recursive: true });
  defaults = {};
  areFlagsKnown = true;
  changed.mockReset();
  setRoute.mockReset();
  handlers = new Map();
  const core = {
    agentDirectory,
    get flags() {
      return { ...accountFlagValues(), agentDefaults: defaults };
    },
    get areFlagsKnown() {
      return areFlagsKnown;
    },
    agentSettings: async () =>
      withAgentDefaults(await readPineAgentSettings(agentDirectory), defaults),
    agentSettingsChanged: changed,
    runtimes: { setContextCompactionRoute: setRoute },
    handle: (channel: string, handler: Handler) =>
      handlers.set(channel, handler),
  } as unknown as PineCore;
  registerSettingsRequests(core);
  registerAgentDefaultRequests(core);
});
afterEach(() => rm(agentDirectory, { recursive: true, force: true }));

it("does not take picking a Decisions model for choosing the path", async () => {
  defaults = { approvalStrategy: "decisions" };
  const { strategy } = await approval();
  expect(strategy).toBe("decisions");
  await call(SET_AUTO_APPROVAL_SETTINGS_CHANNEL, {
    strategy,
    decisionsModel: "d1.3",
    decisionsProviderId: "octavo-account",
  });
  defaults = {};
  expect(await approval()).toEqual({
    strategy: "model",
    decisionsModel: "d1.3",
    decisionsProviderId: "octavo-account",
  });
});

it("keeps the path a person chooses, and asks only about a later default", async () => {
  defaults = { approvalStrategy: "decisions" };
  await call(SET_AUTO_APPROVAL_SETTINGS_CHANNEL, {
    ...(await approval()),
    strategy: "model",
    strategyChosen: true,
  });
  expect((await approval()).strategy).toBe("model");
  expect(await offers()).toEqual([]);
});

it("lets a person switch on a tool group that is off by default", async () => {
  defaults = { "tools.media": false };
  const media = async () =>
    (await call<Record<string, boolean>>(GET_TOOL_GROUPS_CHANNEL)).media;
  expect(await media()).toBe(false);
  expect(
    await call(SET_TOOL_GROUP_ENABLED_CHANNEL, { id: "media", enabled: true }),
  ).toMatchObject({ media: true });
  expect(await media()).toBe(true);
  expect(await offers()).toEqual([]);
});

it("applies the answer to open conversations and tells every window", async () => {
  await writeFile(
    path.join(agentDirectory, "pine-settings.json"),
    JSON.stringify({ contextCompactionRoute: "semantic" }),
  );
  defaults = { contextCompactionRoute: "model" };
  const open = await offers();
  expect(open).toEqual([
    { id: "contextCompactionRoute", own: "semantic", offered: "model" },
  ]);
  expect(
    await call(ANSWER_AGENT_DEFAULTS_CHANNEL, { use: true, offers: open }),
  ).toEqual([]);
  expect(setRoute).toHaveBeenCalledWith("model");
  expect(changed).toHaveBeenCalledWith(["contextCompactionRoute"]);
});

it("tells the settings that follow, once Aldine Account was heard", async () => {
  const followed = () => call(GET_FOLLOWED_AGENT_DEFAULTS_CHANNEL);
  defaults = { approvalStrategy: "decisions", "tools.media": false };
  expect(await followed()).toMatchObject({
    approvalStrategy: "decisions",
    contextCompactionRoute: preferences.DEFAULT_CONTEXT_COMPACTION_ROUTE,
    memoryEnabled: true,
    "tools.media": false,
    "tools.web": true,
  });
  await call(SET_TOOL_GROUP_ENABLED_CHANNEL, { id: "media", enabled: true });
  expect(await followed()).not.toHaveProperty(["tools.media"]);
  areFlagsKnown = false;
  expect(await followed()).toBeNull();
});
