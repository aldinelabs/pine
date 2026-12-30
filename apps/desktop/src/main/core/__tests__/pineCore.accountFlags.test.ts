// @vitest-environment node
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  startFakeTessera,
  type FakeTessera,
} from "@pine/tessera-client/testing";
import { EventEmitter } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as sync from "../../../shared/accountSyncApi";
import type { AccountSyncStatus } from "../../../shared/accountSync";
import * as aldine from "../../../shared/aldineAccount";
import {
  GET_ACCOUNT_FLAGS_CHANNEL,
  type AccountFlagValues,
} from "../../../shared/accountFlags";
import type { AccountDevices } from "../../remote/accountDevices";
import type { PineHost } from "../host";
import { PineCore } from "../pineCore";

const pages = {
  success: { title: "Done", description: "" },
  failure: { title: "Not done", description: "" },
};
const realFetch = globalThis.fetch;

let tessera: FakeTessera;
let dataDirectory: string;
let core: PineCore | undefined;
let told: boolean[];
let toAgent: { type: string; flags?: AccountFlagValues }[];
/** Every service but Aldine Account and Octavo, which only counts. */
let asked: string[];

/** An agent that agrees to everything; these tests are not about it. */
function startAgent() {
  const agent = Object.assign(new EventEmitter(), {
    kill: () => true,
    postMessage: (message: { type: string; id?: string }) => {
      toAgent.push(message);
      queueMicrotask(() =>
        agent.emit("message", {
          type: "response",
          id: message.id,
          ok: true,
          result: null,
        }),
      );
    },
  });
  setImmediate(() => agent.emit("message", { type: "ready" }));
  return agent;
}

async function startPine(host: Partial<PineHost> = {}): Promise<PineCore> {
  core = await PineCore.create({
    dataDirectory,
    logsDirectory: path.join(dataDirectory, "logs"),
    geoipDatabasePath: path.join(dataDirectory, "missing.mmdb.gz"),
    version: "0.0.0",
    runtime: {},
    fetch: (url: string, init?: RequestInit) => {
      const { origin } = new URL(url);
      if (Object.values(tessera.config).includes(origin))
        return realFetch(url, init);
      if (origin.endsWith(".test")) asked.push(url);
      return Promise.resolve(
        Response.json({ error: { code: "not_allowed" } }, { status: 403 }),
      );
    },
    createAgentProcess: startAgent,
    credentialStorage: {
      isEncryptionAvailable: () => true,
      encryptString: (text: string) => Buffer.from(text),
      decryptString: (data: Buffer) => data.toString(),
    },
    renderer: { root: dataDirectory },
    fileActions: {},
    sendToClient: () => true,
    hasClient: () => false,
    libraryChanged: () => undefined,
    openExternal: (url: string) => {
      void tessera.browse(url).catch(() => undefined);
      return Promise.resolve();
    },
    aldineAccountChanged: () => undefined,
    accountFlagsChanged: (flags: AccountFlagValues) => told.push(flags.cloud),
    ...host,
  } as unknown as PineHost);
  return core;
}

const invoke = <T>(channel: string, request?: unknown): Promise<T> =>
  (core as PineCore).router.invoke(
    channel,
    { clientId: 7, source: "desktop" },
    request,
  ) as Promise<T>;
const signIn = () =>
  invoke<aldine.AldineAccountResult>(aldine.SIGN_IN_ALDINE_ACCOUNT_CHANNEL, {
    pages,
  });
const flags = () => invoke<AccountFlagValues>(GET_ACCOUNT_FLAGS_CHANNEL);
const isOn = async () => (await flags()).cloud;
const syncStatus = () =>
  invoke<AccountSyncStatus>(sync.GET_ACCOUNT_SYNC_CHANNEL);
const startsAgent = async () => {
  await core!.agentHost.getModelCatalog(dataDirectory);
  expect(toAgent).not.toEqual([]);
};
/** Whose devices this Pine is among. */
const devicesOf = () =>
  (core as unknown as { accountDevices: AccountDevices }).accountDevices.userId;
const answer = (given: Record<string, unknown>) => {
  tessera.behavior.features = () => ({ body: { flags: given } });
};
const letIn = (cloud: boolean) => answer({ cloud, "settings-sync": cloud });

beforeEach(async () => {
  tessera = await startFakeTessera();
  dataDirectory = await mkdtemp(path.join(os.tmpdir(), "pine-features-"));
  told = [];
  toAgent = [];
  asked = [];
  vi.stubEnv("PINE_ACCOUNT_ISSUER", tessera.config.issuer);
  vi.stubEnv("PINE_OCTAVO_URL", tessera.config.octavoUrl);
  vi.stubEnv("PINE_SYNC_URL", "https://sync.test");
  vi.stubEnv("PINE_CLOUD_URL", "https://cloud.test");
  // For the browser of the person who signs in.
  vi.stubGlobal("fetch", (url: string | URL, init?: RequestInit) =>
    new URL(url).hostname === "127.0.0.1"
      ? realFetch(url, init)
      : Promise.reject(new Error("offline")),
  );
  for (const level of ["log", "info", "warn", "error", "debug"] as const)
    vi.spyOn(console, level).mockImplementation(() => undefined);
});
afterEach(async () => {
  await core?.stop();
  core = undefined;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await tessera.close();
  await rm(dataDirectory, { recursive: true, force: true, maxRetries: 10 });
});

describe("an account without the cloud features", () => {
  it("has none of them and asks no service about them", async () => {
    await startPine();
    await startsAgent();
    expect(await isOn()).toBe(false);
    expect(await signIn()).toEqual({ ok: true });
    await core!.accountFlags!.check();
    expect(await isOn()).toBe(false);
    expect(await syncStatus()).toMatchObject({ isAvailable: false });
    expect(devicesOf()).toBeUndefined();
    expect(asked).toEqual([]);
    expect(told).not.toContain(true);
    expect(
      toAgent.filter(
        (message) =>
          message.type === "runtime:set-account-flags" && message.flags?.cloud,
      ),
    ).toEqual([]);
  });

  it("stays so when a request is sent past the interface", async () => {
    await startPine();
    await signIn();
    await core!.accountFlags!.check();
    await invoke(sync.SET_SETTINGS_SYNC_CHANNEL, { enabled: true }).catch(
      () => undefined,
    );
    expect(asked).toEqual([]);
  });
});

it("gets them and loses them while Pine runs", async () => {
  await startPine();
  await startsAgent();
  await signIn();
  letIn(true);
  await core!.accountFlags!.check();
  expect(await isOn()).toBe(true);
  expect(await syncStatus()).toMatchObject({ isAvailable: true });
  expect(devicesOf()).toBeDefined();
  expect(told.at(-1)).toBe(true);
  expect(toAgent).toContainEqual(
    expect.objectContaining({
      type: "runtime:set-account-flags",
      flags: {
        settingsSync: true,
        cloud: true,
        conversationSync: false,
        agentDefaults: {},
      },
    }),
  );

  letIn(false);
  await core!.accountFlags!.check();
  expect(await isOn()).toBe(false);
  expect(await syncStatus()).toMatchObject({ isAvailable: false });
  expect(devicesOf()).toBeUndefined();
  expect(told.at(-1)).toBe(false);
});

it("goes with the account, and comes back offline after a restart", async () => {
  letIn(true);
  await startPine();
  await signIn();
  await core!.accountFlags!.check();
  expect(await isOn()).toBe(true);
  await core!.stop();

  tessera.behavior.features = () => ({ status: 503, body: {} });
  await startPine();
  expect(await isOn()).toBe(true);

  await invoke(aldine.SIGN_OUT_ALDINE_ACCOUNT_CHANNEL);
  expect(await isOn()).toBe(false);
  expect(await syncStatus()).toMatchObject({ isAvailable: false });
  expect(told.at(-1)).toBe(false);
});

it("is not taken in for long by a changed file", async () => {
  await startPine();
  await signIn();
  await core!.accountFlags!.check();
  const { userId } = core!.account!;
  await core!.stop();
  const file = path.join(dataDirectory, "account-flags.json");
  await writeFile(
    file,
    JSON.stringify({ userId, flags: { cloud: true }, hadCloud: true }),
  );
  await startPine();
  await core!.accountFlags!.check();
  expect(await isOn()).toBe(false);
  expect(JSON.parse(await readFile(file, "utf8"))).toMatchObject({
    flags: {},
  });
});

it("syncs settings without any of the cloud features", async () => {
  answer({ "settings-sync": true });
  await startPine();
  await startsAgent();
  await signIn();
  await core!.accountFlags!.check();
  expect(await flags()).toEqual({
    settingsSync: true,
    cloud: false,
    conversationSync: false,
    agentDefaults: {},
  });
  expect(await syncStatus()).toMatchObject({
    isAvailable: true,
    scope: { settings: true, projects: false },
  });
  expect(devicesOf()).toBeUndefined();
  expect(await invoke(sync.LIST_CLOUD_WORKSPACES_CHANNEL)).toMatchObject({
    ok: false,
  });
  // Neither the service of Pine Cloud nor the list of devices.
  expect(asked.filter((url) => !url.startsWith("https://sync.test/"))).toEqual(
    [],
  );
});

it("syncs conversations by themselves only with both flags on", async () => {
  await startPine();
  await signIn();
  const isSyncing = async (given: Record<string, unknown>) => {
    answer(given);
    await core!.accountFlags!.check();
    return core!.sessionMoves.syncsConversations;
  };
  expect(await isSyncing({ cloud: true })).toBe(false);
  expect(await isSyncing({ "conversation-sync": true })).toBe(false);
  expect(await isSyncing({ cloud: true, "conversation-sync": true })).toBe(
    true,
  );
  // As it was before the start, also without a network.
  await core!.stop();
  tessera.behavior.features = () => ({ status: 503, body: {} });
  await startPine();
  expect(core!.sessionMoves.syncsConversations).toBe(true);
  expect(await isSyncing({ "conversation-sync": true })).toBe(false);
});

it("tells the agent and the windows of new defaults, and drops them on signing out", async () => {
  const applied = vi.fn();
  answer({ "agent-defaults": { approvalStrategy: "decisions", later: 1 } });
  await startPine({ syncedSettingsApplied: applied });
  await startsAgent();
  await signIn();
  await core!.accountFlags!.check();
  const agentDefaults = { approvalStrategy: "decisions" };
  expect(toAgent).toContainEqual(
    expect.objectContaining({
      type: "runtime:set-account-flags",
      flags: expect.objectContaining({ agentDefaults }) as unknown,
    }),
  );
  expect(applied).toHaveBeenCalledTimes(1);
  expect((await core!.agentSettings()).autoApproval?.strategy).toBe(
    "decisions",
  );
  await core!.accountFlags!.check();
  expect(applied).toHaveBeenCalledTimes(1);

  await invoke(aldine.SIGN_OUT_ALDINE_ACCOUNT_CHANNEL);
  expect((await core!.agentSettings()).autoApproval).toBeUndefined();
  expect(applied).toHaveBeenCalledTimes(2);
});
