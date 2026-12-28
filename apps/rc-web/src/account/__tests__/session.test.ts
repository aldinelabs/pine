import { afterEach, beforeEach, expect, it, vi } from "vitest";

const ISSUER = "https://account.aldine.cn";
const records = vi.hoisted(() => new Map<string, unknown>());
vi.mock("../../store", () => ({
  readRecord: async (name: string) => records.get(name),
  writeRecord: async (name: string, value: unknown) =>
    void records.set(name, value),
  deleteRecord: async (name: string) => void records.delete(name),
  forgetEverything: async () => records.clear(),
}));

/** The refresh token that counts; each one works once. */
let current: string;
let refreshes: URLSearchParams[];
let answer: (() => Response | Promise<Response>) | undefined;

beforeEach(() => {
  current = "r0";
  refreshes = [];
  answer = undefined;
  records.set("account", { sub: "me", refreshToken: current });
  let last: Promise<unknown> = Promise.resolve();
  vi.stubGlobal("navigator", {
    locks: {
      request: (_: string, work: () => Promise<unknown>) => {
        const next = last.then(work);
        last = next.catch(() => undefined);
        return next;
      },
    },
  });
  vi.stubGlobal("fetch", async (target: string, init: RequestInit) => {
    if (target.endsWith("/.well-known/openid-configuration"))
      return Response.json({
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/oauth2/authorize`,
        token_endpoint: `${ISSUER}/oauth2/token`,
      });
    const body = init.body as URLSearchParams;
    refreshes.push(body);
    if (answer) return answer();
    if (body.get("refresh_token") !== current)
      return Response.json({ error: "invalid_grant" }, { status: 400 });
    current = `r${refreshes.length}`;
    return Response.json({
      access_token: `a${refreshes.length}`,
      refresh_token: current,
      expires_in: 900,
    });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  records.clear();
});

/** Another tab has its own memory, and shares storage and locks. */
async function openTab() {
  vi.resetModules();
  return import("../session");
}

it("lets tabs renew one after another, each with the newest token", async () => {
  const [one, two] = [await openTab(), await openTab()];
  const tokens = await Promise.all([
    one.accessToken(),
    one.accessToken(),
    two.accessToken(),
  ]);
  expect(tokens).toEqual(["a1", "a1", "a2"]);
  expect(refreshes.map((body) => body.get("refresh_token"))).toEqual([
    "r0",
    "r1",
  ]);
  expect(records.get("account")).toEqual({ sub: "me", refreshToken: "r2" });
  expect(Object.fromEntries(refreshes[0]!)).toEqual({
    grant_type: "refresh_token",
    client_id: "pine-rc",
    refresh_token: "r0",
    resource: ISSUER,
  });
});

it("renews a token that the directory refused", async () => {
  const { accessToken } = await openTab();
  expect(await accessToken()).toBe("a1");
  expect(await accessToken("a1")).toBe("a2");
  expect(await accessToken("a1")).toBe("a2");
});

it("asks once more when the answer got lost", async () => {
  const { accessToken } = await openTab();
  answer = () => {
    answer = undefined;
    return Promise.reject(new TypeError("lost"));
  };
  expect(await accessToken()).toBe("a2");
});

it("keeps the sign-in while the account is away", async () => {
  const { accessToken, accountState } = await openTab();
  answer = () => Promise.reject(new TypeError("offline"));
  await expect(accessToken()).rejects.toMatchObject({ reason: "unreachable" });
  answer = () => new Response(null, { status: 503 });
  await expect(accessToken()).rejects.toMatchObject({ reason: "unreachable" });
  expect((await accountState()).state).toBe("signed-in");
  answer = undefined;
  expect(await accessToken()).toMatch(/^a/);
});

it("expires once the refresh token is refused", async () => {
  const { accessToken, accountState } = await openTab();
  current = "other";
  await expect(accessToken()).rejects.toMatchObject({ reason: "signed-out" });
  expect(await accountState()).toEqual({ state: "expired" });
  await expect(accessToken()).rejects.toMatchObject({ reason: "signed-out" });
  expect(refreshes).toHaveLength(1);
});

it("does not renew for a tab that waited while another signed out", async () => {
  const [one, two] = [await openTab(), await openTab()];
  const ended = one.endSession();
  await expect(two.accessToken()).rejects.toMatchObject({
    reason: "signed-out",
  });
  await ended;
  expect(records.size).toBe(0);
});
