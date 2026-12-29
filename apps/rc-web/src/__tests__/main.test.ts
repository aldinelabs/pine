import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AccessToken, AccountLinkOptions } from "../accountDevices";
import type { LinkOptions } from "../link";
import type { StoredHost } from "../store";
import type { View } from "../view";

const ISSUER = "https://account.aldine.cn";
const mocks = vi.hoisted(() => ({
  records: new Map<string, unknown>(),
  hosts: new Map<string, unknown>(),
  connect: vi.fn(),
  listDevices: vi.fn(),
  registerDevice: vi.fn(),
  removeDevice: vi.fn(),
  connectDevice: vi.fn(),
  isListening: vi.fn(),
  readPairingUrl: vi.fn(),
}));
vi.mock("../App.vue", () => ({ default: {} }));
vi.mock("vue", async (original) => ({
  ...(await original<typeof import("vue")>()),
  createApp: () => ({ use: () => ({ mount: vi.fn() }) }),
}));
vi.mock("../i18n", () => ({ i18n: {}, t: (key: string) => key }));
vi.mock("../store", () => ({
  deviceIdentity: async () => ({ publicKey: new Uint8Array([7]) }),
  keepStorage: vi.fn(),
  listHosts: async () => [...mocks.hosts.values()],
  saveHost: async (host: StoredHost) => void mocks.hosts.set(host.id, host),
  forgetHost: async (id: string) => void mocks.hosts.delete(id),
  readRecord: async (name: string) => mocks.records.get(name),
  writeRecord: async (name: string, value: unknown) =>
    void mocks.records.set(name, value),
  deleteRecord: async (name: string) => void mocks.records.delete(name),
  forgetEverything: async () => {
    mocks.hosts.clear();
    mocks.records.clear();
  },
}));
vi.mock("../link", () => ({
  connect: mocks.connect,
  LinkError: class extends Error {
    constructor(readonly reason: string) {
      super(reason);
    }
  },
}));
vi.mock("../accountDevices", () => ({
  ACCOUNT_ORIGIN: "https://account.aldine.cn",
  DirectoryError: class extends Error {
    constructor(
      readonly reason: string,
      readonly code?: string,
    ) {
      super(reason);
    }
  },
  listDevices: mocks.listDevices,
  registerDevice: mocks.registerDevice,
  removeDevice: mocks.removeDevice,
  connectDevice: mocks.connectDevice,
  isListening: mocks.isListening,
}));
vi.mock("@pine/rc-protocol", async (original) => ({
  ...(await original<typeof import("@pine/rc-protocol")>()),
  deriveRoomId: async () => "room",
  fromBase64Url: () => new Uint8Array([7]),
  readPairingUrl: mocks.readPairingUrl,
}));

const hostNamed = (id: string): StoredHost => ({
  id,
  name: id,
  signaling: "https://signal.test",
  roomSecret: "c2VjcmV0",
  pairedAt: 1,
});
const deviceNamed = (id: string) => ({
  id,
  name: id,
  kind: "desktop" as const,
  createdAt: 1,
  lastSeenAt: 1,
  host: { room: `room-${id}`, signaling: "https://signal.test" },
});

type Listener = (event: unknown) => void;
let listeners: Map<string, Listener>;
let frames: Array<{
  dataset: Record<string, string>;
  contentWindow: { postMessage: ReturnType<typeof vi.fn> };
  remove: () => void;
}>;
let tabs: {
  onmessage?: (event: { data: string | null }) => void;
  postMessage: ReturnType<typeof vi.fn>;
};
let assign: ReturnType<typeof vi.fn>;
let tokenAnswer: () => Response | Promise<Response>;
let tokenRequests: URLSearchParams[];
let revoked: Array<string | null>;
let features: () => Response | Promise<Response>;

beforeEach(() => {
  mocks.connect.mockImplementation(async (options: LinkOptions) => ({
    tunnel: { send: vi.fn() },
    close: vi.fn(() => options.onClose()),
  }));
  mocks.listDevices.mockResolvedValue([]);
  mocks.registerDevice.mockResolvedValue(undefined);
  mocks.removeDevice.mockResolvedValue(undefined);
  mocks.isListening.mockResolvedValue(true);
  features = () => Response.json({ flags: { cloud: true } });
  tokenAnswer = () =>
    Response.json({
      access_token: "token",
      refresh_token: "kept",
      expires_in: 900,
      id_token: idToken({ iss: ISSUER, aud: "pine-rc", sub: "me" }),
    });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.resetModules();
  mocks.records.clear();
  mocks.hosts.clear();
});

function idToken(claims: Record<string, unknown>): string {
  return `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;
}

/** Loads the page at an address, as a browser that kept its storage would. */
async function visit(address = "/"): Promise<() => View> {
  vi.resetModules();
  listeners = new Map();
  frames = [];
  tokenRequests = [];
  revoked = [];
  assign = vi.fn();
  tabs = { postMessage: vi.fn() };
  const url = new URL(address, "https://rc.test");
  vi.stubGlobal("document", {
    getElementById: () => ({ append: vi.fn() }),
    visibilityState: "visible",
    documentElement: { classList: { toggle: vi.fn() } },
    addEventListener: vi.fn(),
    createElement: () => {
      const frame = {
        dataset: {},
        contentWindow: { postMessage: vi.fn() },
        remove: vi.fn(),
      };
      frames.push(frame);
      return frame;
    },
  });
  vi.stubGlobal("window", {
    addEventListener: (type: string, listener: Listener) =>
      listeners.set(type, listener),
  });
  vi.stubGlobal("location", {
    origin: url.origin,
    pathname: url.pathname,
    search: url.search,
    hash: url.hash,
    href: url.href,
    assign,
  });
  vi.stubGlobal("history", { replaceState: vi.fn() });
  vi.stubGlobal("navigator", {
    userAgent: "iPhone",
    locks: { request: (_: string, work: () => unknown) => work() },
    serviceWorker: {
      ready: Promise.resolve({ active: { postMessage: vi.fn() } }),
      register: vi.fn(),
      addEventListener: vi.fn(),
    },
  });
  vi.stubGlobal("RTCPeerConnection", class {});
  vi.stubGlobal(
    "BroadcastChannel",
    class {
      constructor() {
        return tabs;
      }
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
  }));
  vi.stubGlobal("fetch", async (target: string, init: RequestInit) => {
    if (target === `${ISSUER}/.well-known/openid-configuration`)
      return Response.json({
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/oauth2/authorize`,
        token_endpoint: `${ISSUER}/oauth2/token`,
        revocation_endpoint: `${ISSUER}/oauth2/revoke`,
      });
    if (target === `${ISSUER}/oauth2/revoke`) {
      revoked.push((init.body as URLSearchParams).get("token"));
      return new Response();
    }
    if (target === `${ISSUER}/api/features`) return features();
    if (target !== `${ISSUER}/oauth2/token`) throw new Error(target);
    tokenRequests.push(init.body as URLSearchParams);
    return tokenAnswer();
  });
  await import("../main");
  const { view } = await import("../view");
  return () => view.value;
}

function signedIn(): void {
  mocks.records.set("account", { sub: "me", refreshToken: "kept" });
  mocks.records.set("cloud", true);
}

/** Someone who uses the cloud features and has to sign in again. */
function signInEnded(): void {
  mocks.records.set("account", { sub: "me" });
  mocks.records.set("cloud", true);
}

/** Like the real directory, which asks for a token before each request. */
async function useToken({ accessToken }: { accessToken: AccessToken }) {
  await accessToken();
}

async function directoryError(reason: "signed-out" | "rejected", code: string) {
  const { DirectoryError } = await import("../accountDevices");
  return new DirectoryError(reason, code);
}

function message(view: View): string {
  return view.kind === "status" ? view.message.key : view.kind;
}

async function settled(shown: () => View, key: string): Promise<View> {
  await vi.waitFor(() => expect(message(shown())).toBe(key));
  return shown();
}

async function listed(shown: () => View) {
  await vi.waitFor(() => {
    const view = shown();
    expect(view.kind === "list" && !view.loadingRows).toBe(true);
  });
  const view = shown();
  if (view.kind !== "list") throw new Error("Expected the list");
  return view;
}

/** The page as someone without the cloud features has it. */
async function withoutAccount(shown: () => View): Promise<void> {
  await vi.waitFor(async () => {
    const view = shown();
    expect(view.kind === "list" && !view.loadingRows && !view.account).toBe(
      true,
    );
  });
}

function press(view: View, label: string): void {
  if (view.kind !== "status") throw new Error("Expected a message");
  view.actions.find((action) => action.label === label)!.run();
}

/** Presses "Sign in" and returns where the browser is sent. */
async function leaveFor(shown: () => View): Promise<URL> {
  press(shown(), "cloudSignIn");
  await vi.waitFor(() => expect(assign).toHaveBeenCalled());
  return new URL(assign.mock.calls[0]![0] as string);
}

/** What Aldine Account does once the person agreed. */
function comeBack(left: URL, sub = "me", expiresIn = 900): string {
  tokenAnswer = () =>
    Response.json({
      access_token: "token",
      refresh_token: "first",
      expires_in: expiresIn,
      id_token: idToken({
        iss: ISSUER,
        aud: "pine-rc",
        sub,
        nonce: left.searchParams.get("nonce"),
      }),
    });
  const query = new URLSearchParams({
    code: "code",
    state: left.searchParams.get("state")!,
    iss: ISSUER,
  });
  return `/callback?${query}`;
}

function switchComputer(): void {
  listeners.get("message")!({
    origin: "https://rc.test",
    source: frames.at(-1)!.contentWindow,
    data: { type: "pine-switch-computer" },
  });
}

it("shows only the sign-in page when the account was asked for", async () => {
  mocks.hosts.set("a", hostNamed("a"));
  const shown = await visit("/#account");
  const view = await settled(shown, "signInLead");
  expect(view.kind === "status" && view.actions.map((a) => a.label)).toEqual([
    "cloudSignIn",
  ]);
  expect(mocks.connect).not.toHaveBeenCalled();
  expect(mocks.listDevices).not.toHaveBeenCalled();
});

it("signs in with PKCE and lists the devices, paired ones included", async () => {
  mocks.hosts.set("old", hostNamed("old"));
  let shown = await visit("/#account");
  await settled(shown, "signInLead");
  const left = await leaveFor(shown);
  expect(left.origin + left.pathname).toBe(`${ISSUER}/oauth2/authorize`);
  expect(Object.fromEntries(left.searchParams)).toMatchObject({
    client_id: "pine-rc",
    scope: "openid offline_access",
    resource: ISSUER,
    redirect_uri: "https://rc.test/callback",
    code_challenge_method: "S256",
  });
  const { verifier } = mocks.records.get("sign-in") as { verifier: string };

  mocks.listDevices.mockResolvedValue([
    deviceNamed("new"),
    { ...deviceNamed("Bw"), kind: "web" },
    { ...deviceNamed("cloud"), kind: "cloud" },
  ]);
  shown = await visit(comeBack(left));
  const list = await listed(shown);
  expect(list.devices.map(({ id }) => id)).toEqual(["old", "new"]);
  expect(list.problem).toBeUndefined();
  expect(history.replaceState).toHaveBeenCalledWith(null, "", "/");
  expect(tokenRequests[0]!.get("code_verifier")).toBe(verifier);
  expect(mocks.registerDevice).toHaveBeenCalledWith(
    expect.objectContaining({ sub: "me", name: "iPhone", rejoin: true }),
  );
  expect(mocks.records.get("account")).toEqual({
    sub: "me",
    refreshToken: "first",
  });
  // Nothing that was kept has the access token in it.
  expect(JSON.stringify([...mocks.records])).not.toContain('"token"');
  expect(mocks.records.has("sign-in")).toBe(false);

  list.open(list.devices[0]!);
  await settled(shown, "pine");
  expect(mocks.connect.mock.calls[0]![0]).not.toHaveProperty("pairingSecret");
});

it.each([
  ["another state", (url: string) => url.replace(/state=[^&]+/, "state=x")],
  ["another issuer", (url: string) => url.replace(/iss=[^&]+/, "iss=x")],
])("refuses an answer with %s", async (_, change) => {
  let shown = await visit("/#account");
  await settled(shown, "signInLead");
  shown = await visit(change(comeBack(await leaveFor(shown))));
  await settled(shown, "cloudSignInFailed");
  expect(tokenRequests).toHaveLength(0);
  expect(mocks.records.has("account")).toBe(false);
});

it("refuses a token made for another sign-in", async () => {
  let shown = await visit("/#account");
  await settled(shown, "signInLead");
  const left = await leaveFor(shown);
  const address = comeBack(left);
  left.searchParams.set("nonce", "other");
  comeBack(left);
  shown = await visit(address);
  await settled(shown, "cloudSignInFailed");
});

it("tells a cancelled sign-in from an unreachable account", async () => {
  let shown = await visit("/#account");
  await settled(shown, "signInLead");
  const left = await leaveFor(shown);
  const state = left.searchParams.get("state")!;
  shown = await visit(
    `/callback?${new URLSearchParams({ error: "access_denied", state, iss: ISSUER })}`,
  );
  await settled(shown, "signInCancelled");

  const address = comeBack(await leaveFor(shown));
  tokenAnswer = () => Promise.reject(new TypeError("offline"));
  shown = await visit(address);
  await settled(shown, "accountUnreachable");
});

it("goes on pairing after signing in from a scanned code", async () => {
  mocks.readPairingUrl.mockReturnValue({
    hostKey: "host",
    secret: "c2VjcmV0",
    signaling: "https://signal.test",
  });
  mocks.connect.mockImplementation(async (options: LinkOptions) => {
    options.onControl({
      type: "paired",
      roomSecret: "cm9vbQ",
      hostName: "Studio",
    });
    return { tunnel: { send: vi.fn() }, close: vi.fn() };
  });
  signInEnded();
  let shown = await visit("/#pair=abc");
  await settled(shown, "signInExpired");
  expect(history.replaceState).toHaveBeenCalledWith(null, "", "/");
  expect(mocks.connect).not.toHaveBeenCalled();

  shown = await visit(comeBack(await leaveFor(shown)));
  await settled(shown, "pine");
  expect(mocks.readPairingUrl).toHaveBeenCalledWith(
    "https://rc.test/#pair=abc",
    expect.any(Number),
  );
  // The computer looks this browser up in the account before it agrees.
  expect(mocks.registerDevice.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.connect.mock.invocationCallOrder[0]!,
  );
  expect(mocks.hosts.get("host")).toMatchObject({ name: "Studio" });
  expect(JSON.stringify([...mocks.records])).not.toContain("#pair=");
});

it("keeps the scanned code when the sign-in is cancelled", async () => {
  signInEnded();
  let shown = await visit("/#pair=abc");
  await settled(shown, "signInExpired");
  const state = (await leaveFor(shown)).searchParams.get("state")!;
  shown = await visit(
    `/callback?${new URLSearchParams({ error: "access_denied", state, iss: ISSUER })}`,
  );
  await settled(shown, "signInCancelled");
  await leaveFor(shown);
  expect(mocks.records.get("sign-in")).toMatchObject({
    pairing: "https://rc.test/#pair=abc",
  });
});

it("asks to sign in again once the account refuses to renew", async () => {
  signedIn();
  mocks.hosts.set("a", hostNamed("a"));
  mocks.registerDevice.mockImplementation(useToken);
  tokenAnswer = () =>
    Response.json({ error: "invalid_grant" }, { status: 400 });
  let shown = await visit();
  await settled(shown, "signInExpired");
  expect(tabs.postMessage).toHaveBeenCalledWith("signInExpired");
  shown = await visit();
  await settled(shown, "signInExpired");
  // Signing in again finds the computer still paired.
  expect(mocks.hosts.has("a")).toBe(true);
});

it("forgets the computers when another account signs in", async () => {
  mocks.records.set("account", { sub: "someone" });
  mocks.records.set("cloud", true);
  mocks.hosts.set("a", hostNamed("a"));
  let shown = await visit();
  await settled(shown, "signInExpired");
  shown = await visit(comeBack(await leaveFor(shown)));
  expect((await listed(shown)).devices).toEqual([]);
});

it("shows the number to compare and pairs once the computer agrees", async () => {
  let shown = await visit("/#account");
  await settled(shown, "signInLead");
  mocks.listDevices.mockResolvedValue([deviceNamed("mac")]);
  let tell: () => void = () => undefined;
  let agree: () => void = () => undefined;
  mocks.connectDevice.mockImplementation(
    async (options: AccountLinkOptions) => {
      options.onStage("waiting");
      await new Promise<void>((resolve) => (tell = resolve));
      options.onCode("012345");
      await new Promise<void>((resolve) => (agree = resolve));
      options.onControl({ type: "paired", roomSecret: "cm9vbQ" });
      return { tunnel: { send: vi.fn() }, close: vi.fn() };
    },
  );
  shown = await visit(comeBack(await leaveFor(shown)));
  const list = await listed(shown);
  list.open(list.devices[0]!);
  // Its place is kept until the number is known.
  expect(await settled(shown, "connecting")).toMatchObject({ code: null });
  await vi.waitFor(() => expect(mocks.connectDevice).toHaveBeenCalled());
  tell();
  expect(await settled(shown, "compareCode")).toMatchObject({
    code: "012345",
    busy: true,
  });
  agree();
  await settled(shown, "pine");
  expect(mocks.hosts.get("mac")).toMatchObject({
    name: "mac",
    roomSecret: "cm9vbQ",
  });
});

it("gives up waiting for the computer when another is chosen", async () => {
  signedIn();
  mocks.listDevices.mockResolvedValue([deviceNamed("mac")]);
  let signal: AbortSignal | undefined;
  mocks.connectDevice.mockImplementation((options: AccountLinkOptions) => {
    signal = options.signal;
    options.onCode("012345");
    return new Promise(() => undefined);
  });
  const shown = await visit();
  const list = await listed(shown);
  list.open(list.devices[0]!);
  press(await settled(shown, "compareCode"), "otherComputers");
  await listed(shown);
  expect(signal!.aborted).toBe(true);
});

it("asks a computer anew that no longer knows this browser", async () => {
  signedIn();
  mocks.hosts.set("mac", hostNamed("mac"));
  mocks.listDevices.mockResolvedValue([deviceNamed("mac")]);
  const { LinkError } = await import("../link");
  mocks.connect.mockRejectedValue(new LinkError("offline"));
  mocks.connectDevice.mockRejectedValue(new LinkError("declined"));
  const shown = await visit("/#computers");
  const list = await listed(shown);
  list.open(list.devices[0]!);
  await vi.waitFor(() => expect(mocks.connectDevice).toHaveBeenCalledOnce());
});

it("offers to try again when the computer is busy with another request", async () => {
  signedIn();
  mocks.listDevices.mockResolvedValue([deviceNamed("mac")]);
  const { LinkError } = await import("../link");
  mocks.connectDevice.mockRejectedValue(new LinkError("busy"));
  const shown = await visit();
  const list = await listed(shown);
  list.open(list.devices[0]!);
  const view = await settled(shown, "busy");
  expect(view).toMatchObject({
    busy: false,
    message: { values: { name: "mac" } },
  });
  press(view, "retry");
  await vi.waitFor(() => expect(mocks.connectDevice).toHaveBeenCalledTimes(2));
});

it("keeps paired computers usable when the account does not answer", async () => {
  mocks.hosts.set("a", hostNamed("a"));
  let shown = await visit("/#account");
  await settled(shown, "signInLead");
  const { DirectoryError } = await import("../accountDevices");
  mocks.listDevices.mockRejectedValue(new DirectoryError("unreachable"));
  shown = await visit(comeBack(await leaveFor(shown)));
  const list = await listed(shown);
  expect(list.devices).toHaveLength(1);
  expect(list.problem?.message.key).toBe("accountUnreachable");
});

it("signs out here and in the other tabs", async () => {
  mocks.hosts.set("a", hostNamed("a"));
  let shown = await visit("/#account");
  await settled(shown, "signInLead");
  shown = await visit(comeBack(await leaveFor(shown)));
  (await listed(shown)).account!.signOut();
  await withoutAccount(shown);
  expect(mocks.removeDevice).toHaveBeenCalledWith(expect.any(Function), "Bw");
  expect(revoked).toEqual(["first"]);
  expect(tabs.postMessage).toHaveBeenCalledWith(null);
  expect(mocks.hosts.size + mocks.records.size).toBe(0);
});

it("disconnects when another tab signs out", async () => {
  signedIn();
  mocks.hosts.set("a", hostNamed("a"));
  const shown = await visit();
  await settled(shown, "pine");
  // What Aldine Account was asked meanwhile is over.
  await new Promise((resolve) => setTimeout(resolve));
  mocks.records.clear();
  tabs.onmessage!({ data: null });
  await withoutAccount(shown);
  const link = await mocks.connect.mock.results[0]!.value;
  expect(link.close).toHaveBeenCalledOnce();
  expect(frames[0]!.remove).toHaveBeenCalledOnce();
});

it("signs out without a network", async () => {
  signedIn();
  mocks.hosts.set("a", hostNamed("a"));
  mocks.removeDevice.mockImplementation(async (accessToken: AccessToken) =>
    useToken({ accessToken }),
  );
  tokenAnswer = () => Promise.reject(new TypeError("offline"));
  const shown = await visit("/#computers");
  (await listed(shown)).account!.signOut();
  await withoutAccount(shown);
  expect(mocks.hosts.size + mocks.records.size).toBe(0);
});

it("leaves the computer when this browser was removed, and may come back", async () => {
  signedIn();
  mocks.hosts.set("a", hostNamed("a"));
  let refuse: (error: Error) => void = () => undefined;
  mocks.registerDevice.mockReturnValueOnce(
    new Promise((_, reject) => (refuse = reject)),
  );
  let shown = await visit();
  await settled(shown, "pine");
  expect(mocks.registerDevice).toHaveBeenLastCalledWith(
    expect.objectContaining({ rejoin: false }),
  );
  refuse(await directoryError("rejected", "device_removed"));
  await settled(shown, "deviceRemoved");
  const link = await mocks.connect.mock.results[0]!.value;
  expect(link.close).toHaveBeenCalledOnce();
  expect(revoked).toEqual(["kept"]);
  expect(tabs.postMessage).toHaveBeenCalledWith("deviceRemoved");
  expect(mocks.hosts.size + mocks.records.size).toBe(0);

  shown = await visit(comeBack(await leaveFor(shown)));
  await listed(shown);
  expect(mocks.registerDevice).toHaveBeenLastCalledWith(
    expect.objectContaining({ rejoin: true }),
  );
});

it("stays connected when the account cannot be asked", async () => {
  signedIn();
  mocks.hosts.set("a", hostNamed("a"));
  mocks.registerDevice.mockImplementation(useToken);
  tokenAnswer = () => new Response(null, { status: 503 });
  const shown = await visit();
  await settled(shown, "pine");
  await vi.waitFor(() => expect(tokenRequests).toHaveLength(2));
  expect(message(shown())).toBe("pine");
  expect(mocks.records.get("account")).toMatchObject({ refreshToken: "kept" });
});

it("switches between two computers without reconnecting the closed one", async () => {
  signedIn();
  mocks.hosts.set("a", hostNamed("a"));
  mocks.hosts.set("b", hostNamed("b"));
  const shown = await visit();
  await settled(shown, "pine");
  switchComputer();
  let list = await listed(shown);
  const link = await mocks.connect.mock.results[0]!.value;
  expect(link.close).toHaveBeenCalledOnce();
  list.open(list.devices.find(({ id }) => id === "b")!);
  await settled(shown, "pine");
  expect(mocks.connect).toHaveBeenCalledTimes(2);
  switchComputer();
  list = await listed(shown);
  list.open(list.devices.find(({ id }) => id === "a")!);
  await settled(shown, "pine");
  expect(mocks.connect).toHaveBeenCalledTimes(3);
});

it("opens the list, with the cloud on it, when another site asks for it", async () => {
  vi.stubEnv("VITE_PINE_CLOUD_URL", "https://cloud.test");
  signedIn();
  mocks.hosts.set("a", hostNamed("a"));
  const shown = await visit("/#computers");
  const list = await listed(shown);
  expect(mocks.connect).not.toHaveBeenCalled();
  expect(history.replaceState).toHaveBeenCalledWith(null, "", "/");
  list.open(list.devices[0]!);
  await settled(shown, "pine");
  const pine = frames.at(-1)!.contentWindow;
  listeners.get("message")!({
    origin: "https://rc.test",
    source: pine,
    data: { type: "pine-computers-request" },
  });
  await vi.waitFor(() =>
    expect(pine.postMessage).toHaveBeenCalledWith(
      { type: "pine-computers", count: 2 },
      "https://rc.test",
    ),
  );
});

describe("without the cloud features", () => {
  it("opens a paired computer without an account", async () => {
    vi.stubEnv("VITE_PINE_CLOUD_URL", "https://cloud.test");
    mocks.hosts.set("a", hostNamed("a"));
    const shown = await visit();
    await settled(shown, "pine");
    switchComputer();
    await withoutAccount(shown);
    const view = shown();
    expect(view.kind === "list" && view.devices).toEqual([
      expect.objectContaining({ id: "a", host: expect.anything() }),
    ]);
    const pine = frames.at(-1)!.contentWindow;
    listeners.get("message")!({
      origin: "https://rc.test",
      source: pine,
      data: { type: "pine-computers-request" },
    });
    await Promise.resolve();
    expect(mocks.registerDevice).not.toHaveBeenCalled();
    expect(mocks.listDevices).not.toHaveBeenCalled();
    expect(tokenRequests).toHaveLength(0);
  });

  it("pairs by code without an account", async () => {
    mocks.readPairingUrl.mockReturnValue({
      hostKey: "host",
      secret: "c2VjcmV0",
      signaling: "https://signal.test",
    });
    mocks.connect.mockImplementation(async (options: LinkOptions) => {
      options.onControl({ type: "paired", roomSecret: "cm9vbQ" });
      return { tunnel: { send: vi.fn() }, close: vi.fn() };
    });
    const shown = await visit("/#pair=abc");
    await settled(shown, "pine");
    expect(mocks.registerDevice).not.toHaveBeenCalled();
  });

  it("shows nothing of the account after signing in", async () => {
    features = () =>
      Response.json({ flags: { cloud: false, "settings-sync": true } });
    mocks.hosts.set("a", hostNamed("a"));
    let shown = await visit("/#account");
    await settled(shown, "signInLead");
    shown = await visit(comeBack(await leaveFor(shown)));
    await withoutAccount(shown);
    expect(mocks.listDevices).not.toHaveBeenCalled();
    expect(mocks.hosts.has("a")).toBe(true);
  });

  it("follows the account while the page is open", async () => {
    signedIn();
    mocks.hosts.set("a", hostNamed("a"));
    const shown = await visit("/#computers");
    const list = await listed(shown);
    expect(list.account).toBeDefined();
    features = () =>
      Response.json({ flags: { cloud: false, "settings-sync": true } });
    list.account!.refresh();
    await withoutAccount(shown);
    expect(mocks.records.get("cloud")).toBe(false);

    features = () => Response.json({ flags: { cloud: true } });
    const off = shown();
    if (off.kind === "list") await off.forget(hostNamed("a"));
    await vi.waitFor(async () =>
      expect((await listed(shown)).account).toBeDefined(),
    );
  });

  it("keeps the last answer while the account is away", async () => {
    signedIn();
    features = () => Promise.reject(new TypeError("offline"));
    const shown = await visit("/#computers");
    expect((await listed(shown)).account).toBeDefined();
    expect(mocks.records.get("cloud")).toBe(true);
  });
});
