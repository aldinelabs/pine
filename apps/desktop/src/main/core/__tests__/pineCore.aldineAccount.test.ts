// @vitest-environment node
import { EventEmitter } from "node:events";
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ModelRuntime } from "@earendil-works/pi-coding-agent";
import {
  FAKE_USAGE,
  octavoError,
  startFakeTessera,
  type FakeTessera,
} from "@pine/tessera-client/testing";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { accountFile } from "../../aldineAccount";
import { GET_OCTAVO_CONTENT_CHANNEL } from "../../../shared/octavoContent";
import * as aldine from "../../../shared/aldineAccount";
import { GET_MODEL_CATALOG_CHANNEL } from "../../../shared/models";
import type { PineModelCatalog } from "../../../shared/models";
import {
  SET_WEB_SERVICE_CHANNEL,
  type WebServiceStatus,
} from "../../../shared/webService";
import type { PineAgentEvent } from "../../../shared/agent";
import type { PineHost } from "../host";
import { PineCore } from "../pineCore";

vi.mock("../../../agent/runtime/decisions-models", () => ({
  decisionsModelDescriptors: vi.fn(() => Promise.resolve([])),
}));
vi.mock("../../../agent/media/video-models", () => ({
  videoModelDescriptors: vi.fn(() => Promise.resolve([])),
}));

const pages = {
  success: { title: "Done", description: "" },
  failure: { title: "Not done", description: "" },
};
const CLIENT = 7;
const KEY = 0x5a;
const scramble = (data: Buffer) => Buffer.from(data.map((byte) => byte ^ KEY));

let tessera: FakeTessera;
let dataDirectory: string;
let core: PineCore | undefined;
/** Everything the two processes and the windows said to each other. */
let toAgent: { type: string }[];
let fromAgent: { type: string }[];
let toWindows: unknown[];
let canEncrypt: boolean;
let browse: (url: string) => Promise<unknown>;
let opened: string[];
let logged: unknown[][];
let agentStarts = 0;
const realFetch = globalThis.fetch;

/** The real agent worker, in this process instead of one of its own. */
function startAgent() {
  const toMain = new EventEmitter();
  const early: unknown[] = [];
  let receive = (data: unknown): void => void early.push(data);
  Object.defineProperty(process, "parentPort", {
    configurable: true,
    value: {
      postMessage: (message: { type: string }) => {
        fromAgent.push(message);
        queueMicrotask(() => toMain.emit("message", structuredClone(message)));
      },
      on: (_event: string, listener: (event: { data: unknown }) => void) => {
        receive = (data) => listener({ data });
        for (const data of early.splice(0)) receive(data);
      },
    },
  });
  // The query runs the worker's entry again; its modules stay loaded.
  agentStarts += 1;
  void import(/* @vite-ignore */ `../../../agent?start=${agentStarts}`).catch(
    (error: unknown) => toMain.emit("exit", String(error)),
  );
  return Object.assign(toMain, {
    kill: () => true,
    postMessage: (message: { type: string }) => {
      toAgent.push(message);
      receive(structuredClone(message));
    },
  });
}

async function startPine(host: Partial<PineHost> = {}): Promise<PineCore> {
  core = await PineCore.create({
    dataDirectory,
    logsDirectory: path.join(dataDirectory, "logs"),
    geoipDatabasePath: path.join(dataDirectory, "missing.mmdb.gz"),
    version: "0.0.0",
    runtime: {},
    fetch: (url: string, init?: RequestInit) => fetch(url, init),
    createAgentProcess: startAgent,
    credentialStorage: {
      isEncryptionAvailable: () => canEncrypt,
      encryptString: (text: string) => scramble(Buffer.from(text)),
      decryptString: (data: Buffer) => scramble(data).toString(),
    },
    renderer: { root: dataDirectory },
    fileActions: {},
    sendToClient: (_client: number, _channel: string, value: unknown) => {
      toWindows.push(value);
      return true;
    },
    hasClient: () => false,
    libraryChanged: () => undefined,
    openExternal: (url: string) => {
      opened.push(url);
      void browse(url).catch(() => undefined);
      return Promise.resolve();
    },
    aldineAccountChanged: (status: unknown) => toWindows.push(status),
    ...host,
  } as unknown as PineHost);
  return core;
}

const invoke = <T>(channel: string, request?: unknown): Promise<T> =>
  (core as PineCore).router.invoke(
    channel,
    { clientId: CLIENT, source: "desktop" },
    request,
  ) as Promise<T>;
const status = () =>
  invoke<aldine.AldineAccountStatus>(aldine.GET_ALDINE_ACCOUNT_CHANNEL);
const signIn = () =>
  invoke<aldine.AldineAccountResult>(aldine.SIGN_IN_ALDINE_ACCOUNT_CHANNEL, {
    pages,
  });
const accountPath = () => path.join(dataDirectory, accountFile(tessera.config));
const octavoModels = async () =>
  (await invoke<PineModelCatalog>(GET_MODEL_CATALOG_CHANNEL)).models.filter(
    ({ providerId }) => providerId === "octavo-account",
  );

// Loading the agent takes seconds on a busy computer, which no single test
// should have to fit into its own time.
beforeAll(async () => {
  await import("../../../agent/runtime");
}, 60_000);

beforeEach(async () => {
  tessera = await startFakeTessera();
  dataDirectory = await mkdtemp(path.join(os.tmpdir(), "pine-account-"));
  toAgent = [];
  fromAgent = [];
  toWindows = [];
  opened = [];
  canEncrypt = true;
  browse = (url) => tessera.browse(url);
  vi.stubEnv("PINE_ACCOUNT_ISSUER", tessera.config.issuer);
  vi.stubEnv("PINE_OCTAVO_URL", tessera.config.octavoUrl);
  // Nothing but this computer is reachable.
  vi.stubGlobal(
    "fetch",
    (input: string | URL | Request, init?: RequestInit) => {
      const url = input instanceof Request ? input.url : String(input);
      return new URL(url).hostname === "127.0.0.1"
        ? realFetch(input, init)
        : Promise.reject(new Error("offline"));
    },
  );
  const create = ModelRuntime.create.bind(ModelRuntime);
  vi.spyOn(ModelRuntime, "create").mockImplementation((options) =>
    create({ ...options, allowModelNetwork: false }),
  );
  logged = [];
  for (const level of ["log", "info", "warn", "error", "debug"] as const)
    vi.spyOn(console, level).mockImplementation((...values) => {
      logged.push(values);
    });
});

afterEach(async () => {
  await core?.stop();
  core = undefined;
  Reflect.deleteProperty(process, "parentPort");
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await tessera.close();
  await rm(dataDirectory, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 50,
  });
});

describe("without the services' addresses", () => {
  it.each([
    ["no Octavo", "http://localhost:1", undefined],
    ["no account", undefined, "http://localhost:1"],
    ["an unprotected one", "http://account.example", "http://localhost:1"],
  ])("has no account at all (%s)", async (_name, issuer, octavoUrl) => {
    vi.stubEnv("PINE_ACCOUNT_ISSUER", issuer);
    vi.stubEnv("PINE_OCTAVO_URL", octavoUrl);
    // Left by a build that had the addresses.
    await writeFile(accountPath(), "left");
    const pine = await startPine();
    expect(pine.account).toBeUndefined();
    expect(await status()).toEqual({ state: "unavailable" });
    expect(await invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL)).toEqual({
      status: "signed-out",
    });
    await expect(signIn()).rejects.toThrow("no accounts");
    expect(opened).toEqual([]);
    expect(tessera.requests).toEqual([]);
  });

  it("gives the agent nothing new", async () => {
    vi.stubEnv("PINE_ACCOUNT_ISSUER", "http://localhost:1");
    vi.stubEnv("PINE_OCTAVO_URL", undefined);
    await startPine();
    const catalog = await invoke<PineModelCatalog>(GET_MODEL_CATALOG_CHANNEL);
    const ids = catalog.providers.map(({ id }) => id);
    expect(ids).not.toContain("octavo");
    expect(ids).not.toContain("octavo-account");
    expect(toAgent.map(({ type }) => type)).not.toContain(
      "runtime:set-octavo-account",
    );
    expect(fromAgent.map(({ type }) => type)).not.toContain(
      "access-token:request",
    );
  });

  it("has none where no browser can be opened, as on a server", async () => {
    vi.stubEnv("PINE_REMOTE_NEEDS_ACCOUNT", "1");
    const pine = await startPine({ openExternal: undefined });
    expect(pine.account).toBeUndefined();
    expect(await status()).toEqual({ state: "unavailable" });
    // With no way to sign in there, Remote Control asks for no account.
    await pine.remote.enable();
    expect(pine.remote.status().enabled).toBe(true);
    expect(pine.remote.status().needsAccount).toBeUndefined();
  });
});

it("offers Aldine's own account when nothing else is named", async () => {
  vi.stubEnv("PINE_ACCOUNT_ISSUER", undefined);
  vi.stubEnv("PINE_OCTAVO_URL", undefined);
  const pine = await startPine();
  expect(pine.account?.octavoUrl).toBe("https://octavo.aldinelabs.com");
  expect(await status()).toEqual({ state: "signed-out" });
  expect(opened).toEqual([]);
});

describe("an Aldine Account in Pine", () => {
  it("signs in, offers Octavo's models, survives a restart and signs out", async () => {
    await startPine();
    expect(await status()).toEqual({ state: "signed-out" });
    expect(await octavoModels()).toEqual([]);

    expect(await signIn()).toEqual({ ok: true });
    const signedIn = {
      state: "signed-in",
      name: "Ada Example",
      email: "ada@example.com",
    };
    expect(await status()).toEqual(signedIn);
    expect(toWindows).toEqual([{ state: "signing-in" }, signedIn]);
    expect((await octavoModels()).map(({ id }) => id)).toEqual(["fish-1"]);

    // Signing out removes it, not the model list's disconnect button.
    const catalog = await invoke<PineModelCatalog>(GET_MODEL_CATALOG_CHANNEL);
    expect(
      catalog.providers.find(({ id }) => id === "octavo-account"),
    ).toMatchObject({ configured: true, readOnly: true });

    // On disk only encrypted, and no token in what Pi keeps.
    const stored = await readFile(accountPath(), "utf8");
    expect(Buffer.from(stored, "base64").toString()).not.toContain("refresh-");
    expect(scramble(Buffer.from(stored, "base64")).toString()).toContain(
      "refresh-",
    );
    const agentFiles = await readdir(path.join(dataDirectory, "agent"));
    for (const file of agentFiles.filter((name) => name.endsWith(".json")))
      expect(
        await readFile(path.join(dataDirectory, "agent", file), "utf8"),
      ).not.toMatch(/access-|refresh-/);

    await core?.stop();
    await startPine();
    expect(await status()).toEqual(signedIn);
    expect((await octavoModels()).map(({ id }) => id)).toEqual(["fish-1"]);

    expect(await invoke(aldine.SIGN_OUT_ALDINE_ACCOUNT_CHANNEL)).toEqual({
      revoked: true,
    });
    expect(tessera.revoked).toHaveLength(1);
    expect(tessera.isRefreshTokenValid(tessera.revoked[0])).toBe(false);
    expect(await status()).toEqual({ state: "signed-out" });
    expect(await octavoModels()).toEqual([]);
    await expect(readFile(accountPath())).rejects.toThrow();
  });

  it("tells the windows of a new picture and has it after a restart", async () => {
    await startPine();
    await signIn();
    expect(await status()).not.toHaveProperty("picture");
    const picture = "https://account.example/avatars/1";
    tessera.behavior.profile = { name: "Ada Lovelace", picture };
    toWindows = [];
    await invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL);
    const changed = {
      state: "signed-in",
      name: "Ada Lovelace",
      email: "ada@example.com",
      picture,
    };
    await vi.waitFor(() => expect(toWindows).toEqual([changed]));
    await core?.stop();
    await startPine();
    expect(await status()).toEqual(changed);
  });

  it("tells the windows what Octavo says about itself, whoever asked it", async () => {
    await startPine();
    await signIn();
    await octavoModels();
    /** Says it in every reply to requests for one path. */
    const say = (path: string, id: string | undefined, body: unknown) => {
      const notice = {
        id,
        type: "banner",
        level: "warning",
        text: { "en-US": "Maintenance" },
      };
      const header = Buffer.from(JSON.stringify(notice)).toString("base64url");
      tessera.behavior.octavo = (request) =>
        request.path.startsWith(path)
          ? { body, ...(id ? { headers: { "x-octavo-notice": header } } : {}) }
          : undefined;
    };
    const shown = async () => (await status()).notice?.id;

    // Asked by the main process.
    say("/v1/usage", "n1", tessera.behavior.usage);
    toWindows = [];
    await invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL);
    expect(await shown()).toBe("n1");
    await invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL);
    // Said again, it is no news.
    expect(toWindows).toMatchObject([{ notice: { id: "n1" } }]);
    expect(
      tessera.requests.find(({ path }) => path === "/v1/usage")?.headers,
    ).toHaveProperty("x-pine-version");

    // Asked by the agent process.
    say("/v1/models", "n2", { object: "list", data: tessera.behavior.models });
    await core?.runtimes.refreshModelCatalog();
    await vi.waitFor(async () => expect(await shown()).toBe("n2"));

    // Over, by the next reply without it.
    say("/v1/usage", undefined, tessera.behavior.usage);
    await invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL);
    expect(await status()).not.toHaveProperty("notice");
  });

  it("searches through Octavo only once someone is signed in to choose it", async () => {
    await startPine();
    const choose = (request: object) =>
      invoke<WebServiceStatus>(SET_WEB_SERVICE_CHANNEL, request);
    await choose({ provider: "parallel", apiKey: "own-key" });
    await expect(choose({ provider: "octavo" })).rejects.toThrow("signed-in");
    await signIn();
    // A saved key goes on being used until Octavo is chosen.
    expect(core?.credentials.getService()?.provider).toBe("parallel");
    expect((await choose({ provider: "octavo" })).provider).toBe("octavo");
    expect(core?.credentials.getService()).toBeUndefined();

    // The choice outlives the sign-in, and the own key is not used instead.
    await invoke(aldine.SIGN_OUT_ALDINE_ACCOUNT_CHANNEL);
    expect(core?.credentials.status()).toEqual({
      provider: "octavo",
      configured: { parallel: true, tinyfish: false },
    });
    expect(core?.credentials.getService()).toBeUndefined();
    await choose({ provider: "parallel" });
    expect(core?.credentials.getService()?.apiKey).toBe("own-key");
  });

  it("shows tokens to no window, log or agent event", async () => {
    await mkdir(path.join(dataDirectory, "agent"), { recursive: true });
    await writeFile(
      path.join(dataDirectory, "agent", "pine-settings.json"),
      JSON.stringify({ diagnosticLoggingEnabled: true }),
    );
    await startPine();
    await signIn();
    await octavoModels();
    tessera.expireAccessTokens();
    tessera.behavior.octavo = () => octavoError(503, "unavailable");
    await invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL);
    await core?.diagnostics.flush();
    const secret = /(access|refresh|code)-[0-9a-f]{8}-/;
    expect(JSON.stringify([toWindows, logged])).not.toMatch(secret);
    expect(
      JSON.stringify(
        fromAgent.filter(({ type }) => type !== "access-token:request"),
      ),
    ).not.toMatch(secret);
    const log = await readFile(core?.diagnostics.logPath ?? "", "utf8");
    expect(log).toContain(aldine.SIGN_IN_ALDINE_ACCOUNT_CHANNEL);
    expect(log).not.toMatch(secret);
  });

  it("tells usage in percent and follows a sign-in that ended", async () => {
    await startPine();
    await signIn();
    // Starts the agent.
    await octavoModels();
    expect(await invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL)).toEqual({
      status: "ready",
      usage: tessera.behavior.usage,
    });
    // The agent has it at hand when a conversation begins.
    expect(toAgent).toContainEqual(
      expect.objectContaining({
        type: "runtime:set-octavo-usage",
        usage: tessera.behavior.usage,
      }),
    );
    tessera.behavior.octavo = () => octavoError(403, "account_blocked");
    expect(await invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL)).toEqual({
      status: "failed",
      problem: "blocked",
    });
    tessera.expireAccessTokens();
    tessera.endSignIns();
    expect(await invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL)).toEqual({
      status: "signed-out",
    });
    await vi.waitFor(() =>
      expect(toWindows.at(-1)).toEqual({ state: "signed-out" }),
    );
    expect(await octavoModels()).toEqual([]);
  });

  it("reads Octavo's history, and says so when there is none yet", async () => {
    await startPine();
    const range = { from: "2026-12-01", to: "2026-12-22", timeZone: "UTC" };
    const history = (request: unknown = range) =>
      invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_HISTORY_CHANNEL, request);
    expect(await history()).toEqual({
      status: "failed",
      problem: "signed-out",
    });
    await signIn();
    tessera.behavior.octavo = () => ({
      body: { since: null, items: [], buckets: [] },
    });
    expect(await history()).toEqual({
      status: "ready",
      history: { since: null, records: [], modelNames: {} },
    });
    // An Octavo from before it.
    tessera.behavior.octavo = () => octavoError(404, "not_found");
    expect(await history()).toEqual({ status: "failed", problem: "failed" });
    await expect(history({ ...range, from: "soon" })).rejects.toThrow();
    await expect(history({ ...range, timeZone: "Mars" })).rejects.toThrow();
  });

  it("leaves Remote Control open to everyone by default", async () => {
    vi.stubEnv("PINE_REMOTE_NEEDS_ACCOUNT", undefined);
    const remoteControlChanged = vi.fn();
    const pine = await startPine({ remoteControlChanged });
    await pine.remote.enable();
    const before = pine.remote.status();
    expect(before.enabled).toBe(true);
    expect(before).not.toHaveProperty("needsAccount");
    remoteControlChanged.mockClear();
    await signIn();
    await invoke(aldine.SIGN_OUT_ALDINE_ACCOUNT_CHANNEL);
    expect(pine.remote.status()).toEqual(before);
    expect(remoteControlChanged).not.toHaveBeenCalled();
  });

  it("lets Remote Control follow the sign-in, not the network or the plan, once it needs one", async () => {
    vi.stubEnv("PINE_REMOTE_NEEDS_ACCOUNT", "1");
    const changes: (true | undefined)[] = [];
    const host: Partial<PineHost> = {
      remoteControlChanged: ({ needsAccount }) => changes.push(needsAccount),
    };
    const usage = () => invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL);
    let pine = await startPine(host);
    await expect(pine.remote.enable()).rejects.toThrow("Sign in");
    await signIn();
    await pine.remote.enable();
    expect(pine.remote.status().needsAccount).toBeUndefined();

    // Octavo turns the account away: that is about the plan.
    tessera.behavior.octavo = () => octavoError(403, "account_blocked");
    await usage();
    expect(pine.remote.status().needsAccount).toBeUndefined();

    // Offline with a token to renew, then started again while offline.
    tessera.expireAccessTokens();
    const online = globalThis.fetch;
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));
    changes.length = 0;
    expect(await usage()).toMatchObject({ problem: "unreachable" });
    expect(pine.remote.status().needsAccount).toBeUndefined();
    await pine.stop();
    pine = await startPine(host);
    expect(await usage()).toMatchObject({ problem: "unreachable" });
    expect(pine.remote.status()).toMatchObject({ enabled: true });
    expect(pine.remote.status().needsAccount).toBeUndefined();
    expect(changes).not.toContain(true);
    vi.stubGlobal("fetch", online);

    // The account service itself says that the sign-in is over.
    tessera.endSignIns();
    await usage();
    await vi.waitFor(() => expect(changes.at(-1)).toBe(true));
    expect(pine.remote.status()).toMatchObject({
      enabled: true,
      needsAccount: true,
    });
    await signIn();
    expect(changes.at(-1)).toBeUndefined();
    await invoke(aldine.SIGN_OUT_ALDINE_ACCOUNT_CHANNEL);
    expect(changes.at(-1)).toBe(true);
    expect(pine.remote.status().enabled).toBe(true);
  });

  describe("inviting friends", () => {
    const startedAt = "2027-01-05T10:00:00.000Z";
    const endsAt = "2027-01-12T10:00:00.000Z";
    const available = {
      ...FAKE_USAGE,
      trial: { state: "available", plan: "plus", days: 7, startBy: endsAt },
    };
    const active = {
      ...FAKE_USAGE,
      plan: "plus",
      trial: { state: "active", plan: "plus", startedAt, endsAt },
    };
    const paths = () =>
      tessera.requests
        .map(({ path: url }) => url)
        .filter((url) =>
          ["/v1/trial", "/v1/usage", "/v1/chat/completions"].includes(url),
        );
    const trialRequests = () =>
      tessera.requests.filter(({ path: url }) => url === "/v1/trial");

    async function converse() {
      const pine = await startPine();
      await signIn();
      const cwd = path.join(dataDirectory, "work");
      await mkdir(cwd);
      const events: PineAgentEvent[] = [];
      pine.agentHost.subscribe((value) => {
        const event = value as PineAgentEvent;
        events.push(event);
        if (event.type === "host-request")
          pine.agentHost.respondHostRequest(event.requestId, {
            ok: false,
            error: "Not in this test.",
          });
      });
      const { session } = await pine.agentHost.createSession({
        agentDir: pine.agentDirectory,
        cwd,
        folders: [{ access: "read-write", path: cwd }],
        sessionsRoot: path.join(dataDirectory, "sessions"),
        approvalMode: "autonomous",
      });
      await pine.agentHost.selectModel(
        pine.agentDirectory,
        "octavo-account",
        "fish-1",
        "off",
        session.id,
      );
      await invoke(aldine.GET_ALDINE_ACCOUNT_USAGE_CHANNEL);
      return async (message: string) => {
        events.length = 0;
        tessera.requests.length = 0;
        await pine.agentHost.prompt(session.id, message);
        await vi.waitFor(
          () =>
            expect(events).toContainEqual(
              expect.objectContaining({ type: "run-state", state: "idle" }),
            ),
          { timeout: 8_000 },
        );
        expect(JSON.stringify(events)).toContain("Hello from Octavo");
      };
    }

    it(
      "begins the trial right before the first message, and only once",
      { timeout: 20_000 },
      async () => {
        tessera.behavior.usage = available;
        tessera.behavior.octavo = ({ path: url }) => {
          if (url !== "/v1/trial") return undefined;
          tessera.behavior.usage = active;
          return { body: { trial: active.trial } };
        };
        const ask = await converse();
        await ask("Hello");
        // The plan of the trial is known before the message goes out.
        expect(paths().slice(0, 3)).toEqual([
          "/v1/trial",
          "/v1/usage",
          "/v1/chat/completions",
        ]);
        const [{ body }] = trialRequests();
        expect(body).toEqual({
          device: {
            id: expect.stringMatching(/^[\w-]{87}$/) as string,
            time: expect.any(Number) as number,
            signature: expect.stringMatching(/^[\w-]{86}$/) as string,
          },
        });
        expect(await status()).toMatchObject({ trialStartedAt: startedAt });
        await ask("Again");
        expect(trialRequests()).toEqual([]);
        // The device's private key stays in the main process.
        expect(JSON.stringify([toAgent, toWindows])).not.toContain(
          "privateKey",
        );
      },
    );

    it(
      "sends the message whatever keeps the trial from beginning",
      { timeout: 30_000 },
      async () => {
        tessera.behavior.usage = available;
        let answer = (): { status?: number; body: unknown } =>
          octavoError(503, "unavailable");
        tessera.behavior.octavo = ({ path: url }) =>
          url === "/v1/trial" ? answer() : undefined;
        const ask = await converse();
        await ask("One");
        expect(trialRequests()).toHaveLength(1);
        // Unreadable, and asked again with the next message.
        answer = () => ({ body: "?" });
        await ask("Two");
        expect(trialRequests()).toHaveLength(1);

        answer = () => {
          tessera.behavior.usage = {
            ...FAKE_USAGE,
            trial: { state: "review" },
          };
          return octavoError(403, "trial_in_review");
        };
        await ask("Three");
        expect(trialRequests()).toHaveLength(1);
        await ask("Four");
        expect(trialRequests()).toHaveLength(0);
        expect(await status()).not.toHaveProperty("trialStartedAt");
      },
    );

    it(
      "asks for no trial where Octavo tells of none",
      { timeout: 15_000 },
      async () => {
        const ask = await converse();
        await ask("Hello");
        expect(trialRequests()).toEqual([]);
      },
    );

    it("reads whom the account invited, and makes its link", async () => {
      await startPine();
      expect(await invoke(aldine.GET_ALDINE_ACCOUNT_REFERRALS_CHANNEL)).toEqual(
        { ok: false, problem: "signed-out" },
      );
      await signIn();
      tessera.behavior.octavo = ({ path: url, method }) =>
        url === "/v1/referrals"
          ? {
              body: {
                open: true,
                canInvite: true,
                link:
                  method === "POST"
                    ? { url: "https://account.example/join/7KQ2", works: true }
                    : null,
                friends: [],
              },
            }
          : undefined;
      expect(
        await invoke(aldine.GET_ALDINE_ACCOUNT_REFERRALS_CHANNEL),
      ).toMatchObject({ ok: true, referrals: { link: null } });
      expect(
        await invoke(aldine.CREATE_ALDINE_ACCOUNT_REFERRAL_LINK_CHANNEL),
      ).toMatchObject({
        ok: true,
        referrals: { link: { url: "https://account.example/join/7KQ2" } },
      });
      expect(tessera.requests.at(-1)?.body).toHaveProperty("device.signature");
      tessera.behavior.octavo = () => octavoError(403, "referrals_closed");
      expect(
        await invoke(aldine.CREATE_ALDINE_ACCOUNT_REFERRAL_LINK_CHANNEL),
      ).toEqual({ ok: false, problem: "referrals-closed" });
    });
  });

  it(
    "holds a conversation, with web search and what Octavo says it cost",
    { timeout: 15_000 },
    async () => {
      const pine = await startPine();
      await signIn();
      const cwd = path.join(dataDirectory, "work");
      await mkdir(cwd);
      const events: PineAgentEvent[] = [];
      pine.agentHost.subscribe((value) => {
        const event = value as PineAgentEvent;
        events.push(event);
        // No window owns this session, so nobody else answers; the agent would
        // wait for its time limits.
        if (event.type === "host-request")
          pine.agentHost.respondHostRequest(event.requestId, {
            ok: false,
            error: "Not in this test.",
          });
      });
      const { session } = await pine.agentHost.createSession({
        agentDir: pine.agentDirectory,
        cwd,
        folders: [{ access: "read-write", path: cwd }],
        sessionsRoot: path.join(dataDirectory, "sessions"),
        approvalMode: "autonomous",
      });
      await pine.agentHost.selectModel(
        pine.agentDirectory,
        "octavo-account",
        "fish-1",
        "off",
        session.id,
      );
      const ask = async (message: string) => {
        events.length = 0;
        await pine.agentHost.prompt(session.id, message);
        await vi.waitFor(
          () =>
            expect(events).toContainEqual(
              expect.objectContaining({ type: "run-state", state: "idle" }),
            ),
          { timeout: 8_000 },
        );
      };
      const sent = () =>
        tessera.requests
          .filter(
            ({ path: url, headers }) =>
              url === "/v1/chat/completions" &&
              headers["x-octavo-session-id"] === session.id,
          )
          .map(
            ({ body }) =>
              body as {
                messages: { role: string; content: unknown }[];
                tools: { function: { name: string } }[];
              },
          );

      await ask("Hello");
      expect(JSON.stringify(events)).toContain("Hello from Octavo");
      const usage = events.filter((event) => event.type === "context-usage");
      expect(usage.at(-1)?.cost).toBeCloseTo(0.0125);
      expect(sent()[0].tools.map((tool) => tool.function.name)).toEqual(
        expect.arrayContaining(["web_search", "web_fetch"]),
      );

      // A renewed token changes nothing the provider's prompt cache depends on.
      tessera.expireAccessTokens();
      await ask("Again");
      const [first, ...later] = sent();
      const last = later[later.length - 1];
      expect(last.messages.slice(0, 2)).toEqual(first.messages.slice(0, 2));
      expect(last.tools).toEqual(first.tools);
    },
  );

  it("can be cancelled and tried again", async () => {
    browse = () => Promise.resolve();
    await startPine();
    const first = signIn();
    await vi.waitFor(() => expect(opened).toHaveLength(1));
    expect(await status()).toEqual({ state: "signing-in" });
    await invoke(aldine.CANCEL_ALDINE_ACCOUNT_SIGN_IN_CHANNEL);
    expect(await first).toEqual({ ok: false, problem: "cancelled" });
    expect(await status()).toEqual({ state: "signed-out" });
    browse = (url) => tessera.browse(url);
    expect(await signIn()).toEqual({ ok: true });
  });

  it("does not open the browser when nothing could be stored safely", async () => {
    canEncrypt = false;
    await startPine();
    expect(await signIn()).toEqual({
      ok: false,
      problem: "no-secure-storage",
    });
    expect(opened).toEqual([]);
  });

  it("sends a stored sign-in only to the services it came from", async () => {
    await startPine();
    await signIn();
    await core?.stop();
    vi.stubEnv("PINE_OCTAVO_URL", "http://localhost:1");
    await startPine();
    expect(await status()).toEqual({ state: "signed-out" });
  });

  it("opens the pages for a plan, the subscription and the account", async () => {
    await startPine();
    await signIn();
    opened = [];
    browse = () => Promise.resolve();
    await invoke(aldine.CHECKOUT_ALDINE_ACCOUNT_PLAN_CHANNEL, "plus");
    expect(tessera.requests.at(-1)?.body).toEqual({ plan: "plus" });
    for (const page of ["subscription", "account"])
      await invoke(aldine.OPEN_ALDINE_ACCOUNT_PAGE_CHANNEL, page);
    expect(opened).toEqual([
      "https://pay.example.com/checkout",
      "https://pay.example.com/portal",
      `${tessera.config.issuer}/account`,
    ]);
    await expect(
      invoke(aldine.OPEN_ALDINE_ACCOUNT_PAGE_CHANNEL, "https://evil.example"),
    ).rejects.toThrow();
  });

  it("changes the plan once at a time and says when the outcome is unknown", async () => {
    await startPine();
    await signIn();
    const change = () =>
      invoke(aldine.CHANGE_ALDINE_ACCOUNT_PLAN_CHANNEL, "pro");
    expect(
      await invoke(aldine.PREVIEW_ALDINE_ACCOUNT_PLAN_CHANNEL, "pro"),
    ).toEqual({ ok: true, charge: { amount: "321", currency: "USD" } });
    tessera.requests.length = 0;
    expect(await Promise.all([change(), change()])).toEqual([
      { ok: true },
      { ok: false, problem: "plan-change-unavailable" },
    ]);
    expect(tessera.requests).toHaveLength(1);

    for (const [status, code, problem] of [
      [402, "payment_failed", "payment-failed"],
      [409, "plan_change_unavailable", "plan-change-unavailable"],
      [503, "unavailable", "plan-change-unknown"],
    ] as const) {
      tessera.behavior.octavo = () => octavoError(status, code);
      expect(await change()).toEqual({ ok: false, problem });
    }
    await expect(
      invoke(aldine.CHANGE_ALDINE_ACCOUNT_PLAN_CHANNEL, " "),
    ).rejects.toThrow();
  });

  it("reads Octavo's content without a token and tells the agent its plans", async () => {
    await startPine();
    const read = (locale: unknown, refresh = true) =>
      invoke(GET_OCTAVO_CONTENT_CHANNEL, { locale, refresh });
    expect(await read("de-DE", false)).toBeNull();
    await signIn();
    await invoke(GET_MODEL_CATALOG_CHANNEL);
    await vi.waitFor(() =>
      expect(toAgent).toContainEqual(
        expect.objectContaining({
          type: "runtime:set-octavo-plans",
          plans: {
            plans: [
              { id: "free", name: "Free", paid: false },
              { id: "plus", name: "Plus", paid: true },
              { id: "pro", name: "Pro", paid: true },
            ],
            littleLeftPercent: 20,
            models: [],
          },
        }),
      ),
    );
    expect(await read("de-DE")).toMatchObject({
      notes: { credits: "Once." },
    });
    expect(await read("de-DE", false)).not.toBeNull();
    const asked = tessera.requests.filter(({ path }) =>
      path.startsWith("/v1/content"),
    );
    expect(asked.map(({ path }) => path)).toEqual([
      "/v1/content?locale=en-US",
      "/v1/content?locale=de-DE",
    ]);
    for (const { headers } of asked)
      expect(headers.authorization).toBeUndefined();
    await expect(read("../../x")).rejects.toThrow();
  });

  it("tells the plans that cost the account less, or none", async () => {
    await startPine();
    await signIn();
    const read = () => invoke(aldine.GET_ALDINE_ACCOUNT_PLAN_DISCOUNTS_CHANNEL);
    expect(await read()).toEqual({
      pro: { prices: { USD: "499" }, payments: 1 },
    });
    tessera.behavior.octavo = () => ({ status: 404, body: {} });
    expect(await read()).toEqual({});
  });

  it("lists the packs of credits and opens the page for one", async () => {
    await startPine();
    await signIn();
    opened = [];
    browse = () => Promise.resolve();
    expect(
      await invoke(aldine.GET_ALDINE_ACCOUNT_CREDIT_PACKS_CHANNEL),
    ).toMatchObject({
      ok: true,
      packs: [{ credits: 600 }, { credits: 1_300 }],
    });
    const buy = (credits: unknown) =>
      invoke(aldine.BUY_ALDINE_ACCOUNT_CREDITS_CHANNEL, credits);
    expect(await buy(600)).toEqual({ ok: true });
    expect(opened).toEqual(["https://pay.example.com/credits"]);
    await expect(buy("600")).rejects.toThrow();
    tessera.behavior.octavo = () => octavoError(400, "invalid_request");
    expect(await buy(601)).toEqual({ ok: false, problem: "failed" });
  });
});
