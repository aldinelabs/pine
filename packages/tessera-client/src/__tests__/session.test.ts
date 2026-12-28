import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OidcClient } from "../oidc";
import { AccountSession, type StoredAccount } from "../session";
import { signIn } from "../signIn";
import { startFakeTessera, type FakeTessera } from "../testing";

const page = { title: "", description: "" };
let tessera: FakeTessera;
let client: OidcClient;
let stored: StoredAccount | undefined;
let now: number;
const onChange = vi.fn();
let turn = Promise.resolve();
const store = {
  exclusively: <T>(work: () => Promise<T>): Promise<T> => {
    const result = turn.then(work);
    turn = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  },
  read: () => Promise.resolve(stored && { ...stored }),
  write: vi.fn((account: StoredAccount) => {
    stored = { ...account };
    return Promise.resolve();
  }),
  clear: vi.fn(() => {
    stored = undefined;
    return Promise.resolve();
  }),
};

const createSession = () =>
  new AccountSession(client, store, { onChange, now: () => now });

async function signedIn(): Promise<AccountSession> {
  const session = createSession();
  await signIn(client, {
    pages: { success: page, failure: page },
    keep: (result) => session.adopt(result),
    openBrowser: async (url) => void tessera.browse(url),
  });
  tessera.tokenRequests.length = 0;
  return session;
}

beforeEach(async () => {
  tessera = await startFakeTessera();
  now = Date.now();
  client = new OidcClient(tessera.config, fetch, () => now);
  stored = undefined;
  onChange.mockReset();
  store.write.mockClear();
  store.clear.mockClear();
});
afterEach(() => tessera.close());

it("keeps the access token in memory and stores only the refresh token", async () => {
  const session = await signedIn();
  const token = await session.accessToken();
  expect(await session.accessToken()).toBe(token);
  expect(tessera.tokenRequests).toEqual([]);
  expect(stored?.refreshToken).toMatch(/^refresh-/);
  expect(JSON.stringify(stored)).not.toContain(token);
});

it("renews shortly before the end and stores the rotated token", async () => {
  const session = await signedIn();
  const first = await session.accessToken();
  const before = stored?.refreshToken ?? "";
  now += 850_000;
  const second = await session.accessToken();
  expect(second).not.toBe(first);
  expect(stored?.refreshToken).not.toBe(before);
  expect(tessera.isRefreshTokenValid(stored?.refreshToken ?? "")).toBe(true);
  // A restarted app goes on from the stored token.
  const restarted = createSession();
  await restarted.load();
  expect(restarted.identity?.email).toBe("ada@example.com");
  await expect(restarted.accessToken()).resolves.toMatch(/^access-/);
});

it("refreshes once for everyone who asks at the same time", async () => {
  const session = await signedIn();
  const old = await session.accessToken();
  tessera.behavior.tokenDelayMs = 30;
  const tokens = await Promise.all([
    session.accessToken(old),
    session.accessToken(old),
    session.accessToken(),
  ]);
  expect(new Set(tokens).size).toBe(1);
  expect(tessera.tokenRequests).toHaveLength(1);
  // Refused late with the token from before: it has been renewed already.
  expect(await session.accessToken(old)).toBe(tokens[0]);
  expect(tessera.tokenRequests).toHaveLength(1);
});

it("stays signed in when the server cannot answer", async () => {
  const session = await signedIn();
  const old = await session.accessToken();
  tessera.behavior.token = () => ({ status: 503, body: "down" });
  await expect(session.accessToken(old)).rejects.toMatchObject({
    code: "unreachable",
  });
  expect(session.identity).toBeDefined();
  expect(onChange).not.toHaveBeenCalled();
  tessera.behavior.token = undefined;
  await expect(session.accessToken(old)).resolves.toMatch(/^access-/);
});

it("signs out when the server no longer knows the sign-in", async () => {
  const session = await signedIn();
  const old = await session.accessToken();
  tessera.endSignIns();
  await expect(session.accessToken(old)).rejects.toMatchObject({
    code: "signed-out",
  });
  expect(session.identity).toBeUndefined();
  expect(stored).toBeUndefined();
  expect(onChange).toHaveBeenCalledOnce();
});

it("goes on when the rotated token cannot be saved", async () => {
  const session = await signedIn();
  const first = await session.accessToken();
  store.write.mockRejectedValueOnce(new Error("disk full"));
  const second = await session.accessToken(first);
  // The used token is gone: a restart would end every device's sign-in with it.
  expect(stored).toBeUndefined();
  await expect(session.accessToken(second)).resolves.toMatch(/^access-/);
  expect(stored).toBeDefined();
  expect(tessera.reused).toEqual([]);
});

it("does not use a spent token that could not be removed either", async () => {
  const session = await signedIn();
  const first = await session.accessToken();
  store.write.mockRejectedValueOnce(new Error("disk full"));
  store.clear.mockRejectedValueOnce(new Error("disk full"));
  const second = await session.accessToken(first);
  await session.accessToken(second);
  expect(tessera.reused).toEqual([]);
  expect(tessera.isRefreshTokenValid(stored?.refreshToken ?? "")).toBe(true);
});

it("stores the new token before anyone gets the access token", async () => {
  const session = await signedIn();
  const old = await session.accessToken();
  let saved: () => void = () => undefined;
  store.write.mockImplementationOnce((account) => {
    return new Promise<void>((resolve) => {
      saved = () => {
        stored = { ...account };
        resolve();
      };
    });
  });
  store.write.mockClear();
  const given = vi.fn();
  const refresh = session.accessToken(old).then(given);
  await vi.waitFor(() => expect(store.write).toHaveBeenCalledOnce());
  expect(given).not.toHaveBeenCalled();
  saved();
  await refresh;
  expect(given).toHaveBeenCalledOnce();
});

it("gets the same tokens again when the answer was lost", async () => {
  const session = await signedIn();
  const old = await session.accessToken();
  tessera.behavior.lostTokenAnswers = 1;
  await expect(session.accessToken(old)).resolves.toMatch(/^access-/);
  expect(tessera.tokenRequests).toHaveLength(2);
  expect(tessera.tokenRequests[0]).toEqual(tessera.tokenRequests[1]);
  expect(tessera.isRefreshTokenValid(stored?.refreshToken ?? "")).toBe(true);
});

it("does not press a server that asks for fewer requests", async () => {
  const session = await signedIn();
  const old = await session.accessToken();
  tessera.behavior.token = () => ({ status: 429, body: {} });
  await expect(session.accessToken(old)).rejects.toMatchObject({
    code: "unreachable",
  });
  expect(tessera.tokenRequests).toHaveLength(1);
  expect(session.identity).toBeDefined();
});

it("takes turns with other Pine processes and uses each token once", async () => {
  tessera.behavior.graceMs = 0;
  const first = await signedIn();
  const second = createSession();
  await second.load();
  tessera.behavior.tokenDelayMs = 20;
  for (let round = 0; round < 3; round += 1) {
    now += 900_000;
    await Promise.all([first.accessToken(), second.accessToken()]);
  }
  expect(tessera.tokenRequests).toHaveLength(6);
  expect(tessera.reused).toEqual([]);
  expect(onChange).not.toHaveBeenCalled();

  // Signing out in one ends it in the other when it next needs a token.
  await expect(first.signOut()).resolves.toBe(true);
  now += 900_000;
  await expect(second.accessToken()).rejects.toMatchObject({
    code: "signed-out",
  });
  expect(second.identity).toBeUndefined();
  expect(onChange).toHaveBeenCalledOnce();
  expect(tessera.reused).toEqual([]);
});

it("revokes the newest token when another process renewed it", async () => {
  const first = await signedIn();
  const second = createSession();
  await second.load();
  await second.accessToken();
  const newest = stored?.refreshToken;
  await first.signOut();
  expect(tessera.revoked).toEqual([newest]);
});

it("ends a refresh when another process signs out meanwhile", async () => {
  const session = await signedIn();
  const old = await session.accessToken();
  // The other process clears the store while the answer is on its way.
  tessera.behavior.token = () => void (stored = undefined);
  await expect(session.accessToken(old)).rejects.toMatchObject({
    code: "signed-out",
  });
  expect(stored).toBeUndefined();
  expect(session.identity).toBeUndefined();
  await vi.waitFor(() => expect(tessera.revoked).toHaveLength(1));
  expect(tessera.revoked[0]).not.toBe(tessera.tokenRequests[0]?.refresh_token);
});

it("follows another process that signed in as someone else", async () => {
  const first = await signedIn();
  tessera.behavior.claims = { sub: "user-2", email: "bo@example.com" };
  await signedIn();
  now += 900_000;
  await first.accessToken();
  expect(first.identity?.email).toBe("bo@example.com");
  expect(onChange).toHaveBeenCalledOnce();
  expect(tessera.reused).toEqual([]);
});

it("revokes on signing out and forgets even when offline", async () => {
  const session = await signedIn();
  const token = stored?.refreshToken;
  await expect(session.signOut()).resolves.toBe(true);
  expect(tessera.revoked).toEqual([token]);
  expect(stored).toBeUndefined();
  await expect(session.accessToken()).rejects.toMatchObject({
    code: "signed-out",
  });

  const offline = await signedIn();
  await tessera.close();
  await expect(offline.signOut()).resolves.toBe(false);
  expect(stored).toBeUndefined();
  expect(offline.identity).toBeUndefined();
  expect(onChange).not.toHaveBeenCalled();
  tessera = await startFakeTessera();
});

it("revokes what a refresh under way brings when signing out", async () => {
  const session = await signedIn();
  const old = await session.accessToken();
  tessera.behavior.tokenDelayMs = 250;
  const refresh = session.accessToken(old);
  refresh.catch(() => undefined);
  await vi.waitFor(() => expect(tessera.tokenRequests).toHaveLength(1));
  await session.signOut();
  await expect(refresh).rejects.toMatchObject({ code: "signed-out" });
  expect(stored).toBeUndefined();
  expect(tessera.revoked).toHaveLength(1);
  expect(tessera.isRefreshTokenValid(tessera.revoked[0] ?? "")).toBe(false);
  expect(tessera.revoked[0]).not.toBe(tessera.tokenRequests[0]?.refresh_token);
});

it("revokes the former sign-in when another one replaces it", async () => {
  const session = await signedIn();
  const former = stored?.refreshToken;
  await signIn(client, {
    pages: { success: page, failure: page },
    keep: (result) => session.adopt(result),
    openBrowser: async (url) => void tessera.browse(url),
  });
  await vi.waitFor(() => expect(tessera.revoked).toEqual([former]));
  expect(tessera.isRefreshTokenValid(stored?.refreshToken ?? "")).toBe(true);
});

it("reads the name and picture again and keeps them for the next start", async () => {
  const picture = "https://account.example/avatars/1";
  tessera.behavior.profile = { name: "Ada", picture };
  const session = await signedIn();
  expect(session.identity).toMatchObject({ name: "Ada", picture });
  await expect(session.updateIdentity()).resolves.toBe(false);

  tessera.behavior.profile = { name: "Ada", picture: `${picture}2` };
  const { refreshToken } = stored!;
  await expect(session.updateIdentity()).resolves.toBe(true);
  expect(stored).toMatchObject({
    identity: { email: "ada@example.com", picture: `${picture}2` },
    refreshToken,
  });

  // Removed, or an address that is not to be loaded.
  tessera.behavior.profile = { name: "Ada", picture: "http://example.com/1" };
  await expect(session.updateIdentity()).resolves.toBe(true);
  expect(session.identity).not.toHaveProperty("picture");
  expect(stored?.identity).not.toHaveProperty("picture");
});

it("keeps the name and picture when they cannot be read", async () => {
  const session = await signedIn();
  const before = session.identity;
  tessera.behavior.profile = { sub: "user-2", name: "Bo" };
  await expect(session.updateIdentity()).rejects.toThrow();
  expect(session.identity).toEqual(before);
});

it("stores no person who signs out while they are read again", async () => {
  const session = await signedIn();
  tessera.behavior.profile = { name: "Ada Lovelace" };
  store.write.mockImplementationOnce(async (account: StoredAccount) => {
    await session.signOut();
    stored = { ...account };
  });
  await expect(session.updateIdentity()).resolves.toBe(false);
  expect(stored).toBeUndefined();
});

it("gets tokens for other services with the same sign-in and keeps them apart", async () => {
  const session = await signedIn();
  const { issuer, octavoResource } = tessera.config;
  const [directory, octavo, again] = await Promise.all([
    session.accessTokenFor(issuer),
    session.accessToken(),
    session.accessTokenFor(issuer),
  ]);
  expect(tessera.resourceOf(directory)).toBe(issuer);
  expect(tessera.resourceOf(octavo)).toBe(octavoResource);
  expect(again).toBe(directory);
  expect(await session.accessTokenFor(issuer)).toBe(directory);
  expect(tessera.tokenRequests).toHaveLength(1);

  // One that is refused is renewed alone.
  expect(await session.accessTokenFor(issuer, directory)).not.toBe(directory);
  expect(await session.accessToken()).toBe(octavo);
});

it("uses each refresh token once when several services need one", async () => {
  tessera.behavior.graceMs = 0;
  tessera.behavior.tokenDelayMs = 20;
  const session = await signedIn();
  now += 900_000;
  await Promise.all([
    session.accessToken(),
    session.accessTokenFor(tessera.config.issuer),
  ]);
  expect(tessera.reused).toEqual([]);
  expect(tessera.isRefreshTokenValid(stored?.refreshToken ?? "")).toBe(true);
  await session.signOut();
  await expect(
    session.accessTokenFor(tessera.config.issuer),
  ).rejects.toMatchObject({ code: "signed-out" });
});

it("stays signed in when a service is not known", async () => {
  const session = await signedIn();
  await expect(
    session.accessTokenFor("https://other.example"),
  ).rejects.toMatchObject({ code: "unreachable" });
  expect(session.identity).toBeDefined();
  await expect(session.accessToken()).resolves.toMatch(/^access-/);
});
