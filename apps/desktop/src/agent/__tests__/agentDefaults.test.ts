// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { AgentDefaults } from "../../shared/agentDefaults";
import {
  agentDefaultOffers,
  answerAgentDefaults,
  keepOwnSetting,
  withAgentDefaults,
} from "../agentDefaults";
import {
  parsePineAgentSettings,
  readPineAgentSettings,
  type PineAgentSettings,
} from "../pineSettings";

const D1: AgentDefaults = { approvalStrategy: "decisions" };
const picked = {
  decisionsModel: "d1.3",
  decisionsProviderId: "octavo-account",
};
const saved = (settings: Record<string, unknown>) =>
  parsePineAgentSettings(settings);
const strategy = (settings: PineAgentSettings) =>
  settings.autoApproval?.strategy;

describe("settings in effect", () => {
  it.each([
    ["nothing", {}],
    [
      "the approval path an earlier version saved with a model",
      { autoApproval: { strategy: "model", ...picked } },
    ],
  ])("follow the default over %s", (_name, file) => {
    const settings = saved(file);
    expect(strategy(withAgentDefaults(settings, D1))).toBe("decisions");
    expect(agentDefaultOffers(settings, D1)).toEqual([]);
  });

  it("are the person's own where they chose", () => {
    const settings = saved({
      autoApproval: { strategy: "model", strategyChosen: true, ...picked },
      contextCompactionRoute: "semantic",
      memoryEnabled: true,
      toolGroups: { web: false },
    });
    const defaults: AgentDefaults = {
      ...D1,
      contextCompactionRoute: "model",
      memoryEnabled: false,
      "tools.web": true,
      "tools.media": false,
    };
    expect(withAgentDefaults(settings, defaults)).toEqual({
      ...settings,
      toolGroups: { web: false, media: false },
    });
    expect(agentDefaultOffers(settings, defaults).map(({ id }) => id)).toEqual([
      "approvalStrategy",
      "contextCompactionRoute",
      "memoryEnabled",
      "tools.web",
    ]);
  });

  it("ask first where another service's model reviews", async () => {
    const approvalModel = { providerId: "openrouter", modelId: "x" };
    const own = {
      approvalModel,
      autoApproval: { strategy: "model", ...picked },
    };
    const settings = saved(own);
    expect(strategy(withAgentDefaults(settings, D1))).toBe("model");
    expect(agentDefaultOffers(settings, D1)).toEqual([
      { id: "approvalStrategy", own: "model", offered: "decisions" },
    ]);
    const octavo = { ...approvalModel, providerId: "octavo-account" };
    expect(
      agentDefaultOffers(saved({ ...own, approvalModel: octavo }), D1),
    ).toEqual([]);
  });

  it("take an earlier choice of screening as one", () => {
    const settings = saved({
      autoApproval: { strategy: "decisions", ...picked },
    });
    expect(agentDefaultOffers(settings, D1)).toEqual([]);
    expect(agentDefaultOffers(settings, { approvalStrategy: "model" })).toEqual(
      [{ id: "approvalStrategy", own: "decisions", offered: "model" }],
    );
  });

  it("change nothing without defaults", () => {
    const settings = saved({ memoryEnabled: false, toolGroups: { web: true } });
    expect(withAgentDefaults(settings, {})).toEqual(settings);
  });
});

describe("answers", () => {
  let directory: string;
  const file = () => path.join(directory, "pine-settings.json");
  const write = (settings: Record<string, unknown>) =>
    writeFile(file(), JSON.stringify(settings));
  const read = () => readPineAgentSettings(directory);
  const offers = async (defaults: AgentDefaults) =>
    agentDefaultOffers(await read(), defaults);

  beforeEach(async () => {
    directory = await mkdtemp(path.join(tmpdir(), "pine-defaults-"));
  });
  afterEach(() => rm(directory, { recursive: true, force: true }));

  const own = {
    autoApproval: { strategy: "model", strategyChosen: true, ...picked },
    contextCompactionStrategy: "passive",
    toolGroups: { web: false, shell: false },
  };
  const defaults: AgentDefaults = {
    ...D1,
    contextCompactionStrategy: "recommended",
    "tools.web": true,
  };

  it("screen with Octavo's default beside another service's reviewer", async () => {
    await write({ approvalModel: { providerId: "openrouter", modelId: "x" } });
    await answerAgentDefaults(directory, D1, {
      use: true,
      offers: await offers(D1),
    });
    expect((await read()).autoApproval).toMatchObject({
      strategy: "decisions",
      strategyChosen: true,
      decisionsProviderId: "octavo-account",
      followsOctavo: true,
    });
    expect(await offers(D1)).toEqual([]);
  });

  it("take the defaults over and follow later ones", async () => {
    await write({ ...own, other: "stays" });
    const answered = await answerAgentDefaults(directory, defaults, {
      use: true,
      offers: await offers(defaults),
    });
    expect(answered).toHaveLength(3);
    expect(JSON.parse(await readFile(file(), "utf8"))).toEqual({
      autoApproval: { strategy: "model", ...picked },
      toolGroups: { shell: false },
      other: "stays",
    });
    const later: AgentDefaults = { contextCompactionStrategy: "passive" };
    expect(await offers(later)).toEqual([]);
    expect(
      withAgentDefaults(await read(), later).contextCompactionStrategy,
    ).toBe("passive");
  });

  it("keep the own settings until the default changes again", async () => {
    await write({ contextCompactionStrategy: "passive", memoryEnabled: false });
    const first: AgentDefaults = { memoryEnabled: true };
    await answerAgentDefaults(directory, first, {
      use: false,
      offers: await offers(first),
    });
    expect((await read()).memoryEnabled).toBe(false);
    expect(await offers(first)).toEqual([]);
    expect(
      await offers({ ...first, contextCompactionStrategy: "recommended" }),
    ).toHaveLength(1);
  });

  it("do not count for a default that changed since the question", async () => {
    await write({ contextCompactionRoute: "semantic" });
    const answered = await answerAgentDefaults(
      directory,
      { contextCompactionRoute: "model" },
      { use: true, offers: [{ id: "contextCompactionRoute", offered: "x" }] },
    );
    expect(answered).toEqual([]);
    expect((await read()).contextCompactionRoute).toBe("semantic");
  });

  it("are not asked for after a change made knowing the default", async () => {
    await keepOwnSetting(directory, "approvalStrategy", D1);
    await write({ ...(await read()), autoApproval: own.autoApproval });
    expect(await offers(D1)).toEqual([]);
    expect(strategy(withAgentDefaults(await read(), D1))).toBe("model");
  });
});
