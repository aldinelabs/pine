import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import {
  agentDefaultOffers,
  answerAgentDefaults,
  withAgentDefaults,
} from "../../../agent/agentDefaults";
import { readPineAgentSettings } from "../../../agent/pineSettings";
import type { AgentDefaults } from "../../../shared/agentDefaults";
import type { PineModelCatalog } from "../../../shared/models";
import { SettingsSync } from "../settingsSync";
import { PineSettingsSource } from "../settingsSource";
import { FakeCloud, fakeCipher } from "./fakes";

let root: string;
let cloud: FakeCloud;
let clock: number;

/** A computer of the account, with its real settings file. */
async function device(id: string, settings: object) {
  const directory = await mkdtemp(path.join(root, `${id}-`));
  await writeFile(
    path.join(directory, "pine-settings.json"),
    JSON.stringify(settings),
  );
  const cipher = fakeCipher("key-1");
  const sync = new SettingsSync({
    deviceId: id,
    service: cloud.connect(),
    source: new PineSettingsSource({
      agentDirectory: directory,
      catalog: () =>
        Promise.resolve({ models: [] } as unknown as PineModelCatalog),
    }),
    cipherFor: () => Promise.resolve(cipher),
    state: { items: {} },
    save: () => Promise.resolve(),
    onApplied: () => undefined,
    now: () => clock,
  });
  const read = () => readPineAgentSettings(directory);
  return {
    sync,
    read,
    offers: async (defaults: AgentDefaults) =>
      agentDefaultOffers(await read(), defaults),
    answer: async (defaults: AgentDefaults, use: boolean) => {
      clock += 1;
      await answerAgentDefaults(directory, defaults, {
        use,
        offers: agentDefaultOffers(await read(), defaults),
      });
      await sync.sync();
    },
  };
}

const own = {
  autoApproval: {
    strategy: "model",
    strategyChosen: true,
    decisionsModel: "d1.3",
    decisionsProviderId: "octavo-account",
  },
  contextCompactionRoute: "semantic",
  toolGroups: { web: false },
};
const defaults: AgentDefaults = {
  approvalStrategy: "decisions",
  contextCompactionRoute: "model",
  "tools.web": true,
};

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), "pine-two-"));
  cloud = new FakeCloud();
  clock = 1_000;
});
afterEach(() => rm(root, { recursive: true, force: true }));

it.each([true, false])(
  "asks on one device only, when the answer is %s",
  async (use) => {
    const mac = await device("mac", own);
    const pc = await device("pc", {});
    await mac.sync.begin("account");
    await pc.sync.begin("account");
    // A choice counts on both, and so does the question about it.
    expect(await pc.offers(defaults)).toHaveLength(3);

    await mac.answer(defaults, use);
    await pc.sync.sync();
    for (const { offers, read } of [mac, pc]) {
      expect(await offers(defaults)).toEqual([]);
      const settings = withAgentDefaults(await read(), defaults);
      expect(settings.autoApproval?.strategy).toBe(use ? "decisions" : "model");
      expect(settings.contextCompactionRoute).toBe(use ? "model" : "semantic");
      expect(settings.toolGroups?.web).toBe(use);
    }
    // Nothing goes back and forth afterwards.
    const { uploads } = cloud;
    await mac.sync.sync();
    await pc.sync.sync();
    expect(cloud.uploads).toBe(uploads);
  },
);

it("does not count what was turned down as settings to choose between", async () => {
  const mac = await device("mac", { keptDefaults: { memoryEnabled: false } });
  const pc = await device("pc", { keptDefaults: { memoryEnabled: true } });
  await mac.sync.begin("account");
  expect(await pc.sync.compare()).toBeUndefined();
});
