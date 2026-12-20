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
const onSignedOut = vi.fn();
const store = {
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
  new AccountSession(client, store, { onSignedOut, now: () => now });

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
  onSignedOut.mockReset();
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
  expect(onSignedOut).not.toHaveBeenCalled();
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
  expect(onSignedOut).toHaveBeenCalledOnce();
});

it("goes on when the rotated token cannot be saved", async () => {
  const session = await signedIn();
  const first = await session.accessToken();
  store.write.mockRejectedValueOnce(new Error("disk full"));
  const second = await session.accessToken(first);
  await expect(session.accessToken(second)).resolves.toMatch(/^access-/);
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
  expect(onSignedOut).not.toHaveBeenCalled();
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
