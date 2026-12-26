import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { tesseraConfig } from "../config";
import { OidcClient } from "../oidc";
import { signIn } from "../signIn";
import { startFakeTessera, type FakeTessera } from "../testing";

const pages = {
  success: { title: "Signed in", description: "Return to <Pine>" },
  failure: { title: "Not signed in", description: "Try again" },
};

let tessera: FakeTessera;
let client: OidcClient;
const keep = vi.fn(() => Promise.resolve());

beforeEach(async () => {
  tessera = await startFakeTessera();
  client = new OidcClient(tessera.config, fetch);
  keep.mockReset().mockResolvedValue(undefined);
});
afterEach(() => tessera.close());

type Change = (callback: URL) => void;

function start(
  options: { change?: Change; signal?: AbortSignal; timeoutMs?: number } = {},
) {
  let shown: Promise<{ status: number; text: string }> | undefined;
  let opened = "";
  const result = signIn(client, {
    pages,
    keep,
    signal: options.signal,
    timeoutMs: options.timeoutMs,
    openBrowser: (url) => {
      opened = url;
      shown = tessera.browse(url, options.change);
      shown.catch(() => undefined);
      return Promise.resolve();
    },
  });
  result.catch(() => undefined);
  return { result, shown: () => shown, opened: () => opened };
}

describe("signing in", () => {
  it("signs in through the browser with PKCE and Octavo as the resource", async () => {
    const flow = start();
    const { identity, tokens } = await flow.result;
    expect(identity).toEqual({
      sub: "user-1",
      name: "Ada Example",
      email: "ada@example.com",
    });
    expect(tokens.refreshToken).toMatch(/^refresh-/);

    const request = new URL(flow.opened()).searchParams;
    expect(Object.fromEntries(request)).toMatchObject({
      client_id: "pine-desktop",
      response_type: "code",
      code_challenge_method: "S256",
      scope: "openid profile email offline_access octavo",
      resource: tessera.config.octavoUrl,
    });
    expect(request.get("redirect_uri")).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/callback$/,
    );
    const page = await flow.shown();
    expect(page?.status).toBe(200);
    expect(page?.text).toContain("Signed in");
    // Text from the host is never markup.
    expect(page?.text).toContain("&#60;Pine&#62;");
  });

  it("frees the port once it is done", async () => {
    const flow = start();
    await flow.result;
    const redirect = new URL(flow.opened()).searchParams.get("redirect_uri");
    await vi.waitFor(() => expect(fetch(redirect ?? "")).rejects.toThrow());
  });

  it("turns away a wrong state and still takes the right one", async () => {
    const flow = start({
      change: (callback) => callback.searchParams.set("state", "guess"),
      timeoutMs: 5_000,
    });
    await vi.waitFor(() => expect(flow.shown()).toBeDefined());
    expect((await flow.shown())?.status).toBe(400);
    expect(tessera.tokenRequests).toEqual([]);
    await tessera.browse(flow.opened());
    await expect(flow.result).resolves.toBeDefined();
  });

  it("never finishes with only a wrong state", async () => {
    const flow = start({
      change: (callback) => callback.searchParams.set("state", "guess"),
      timeoutMs: 150,
    });
    await expect(flow.result).rejects.toMatchObject({ code: "timeout" });
    expect(tessera.tokenRequests).toEqual([]);
  });

  it.each<[string, Change]>([
    [
      "another issuer",
      (url) => url.searchParams.set("iss", "https://evil.example"),
    ],
    ["no issuer", (url) => url.searchParams.delete("iss")],
    ["two codes' states", (url) => url.searchParams.append("state", "x")],
    ["another path", (url) => (url.pathname = "/other")],
  ])("turns away a callback with %s", async (_name, change) => {
    const flow = start({ change, timeoutMs: 150 });
    await expect(flow.result).rejects.toMatchObject({ code: "timeout" });
    expect((await flow.shown())?.status).toBeGreaterThanOrEqual(400);
  });

  it("turns away a page that reaches the port under another name", async () => {
    const flow = start({
      change: (url) => (url.hostname = "localhost"),
      timeoutMs: 150,
    });
    await expect(flow.result).rejects.toMatchObject({ code: "timeout" });
  });

  it("reports a refusal", async () => {
    const flow = start({
      change: (callback) => {
        callback.searchParams.delete("code");
        callback.searchParams.set("error", "access_denied");
      },
    });
    await expect(flow.result).rejects.toMatchObject({ code: "denied" });
    expect((await flow.shown())?.text).toContain("Not signed in");
  });

  it("stops when cancelled, before and during the wait", async () => {
    const controller = new AbortController();
    const waiting = signIn(client, {
      pages,
      keep,
      signal: controller.signal,
      openBrowser: () => {
        setTimeout(() => controller.abort(), 20);
        return Promise.resolve();
      },
    });
    await expect(waiting).rejects.toMatchObject({ code: "cancelled" });
    await expect(
      start({ signal: AbortSignal.abort() }).result,
    ).rejects.toMatchObject({ code: "cancelled" });
    expect(keep).not.toHaveBeenCalled();
  });

  it.each([
    ["nonce", { nonce: "other" }],
    ["issuer", { iss: "https://evil.example" }],
    ["audience", { aud: "other-client" }],
    ["shared audience", { aud: ["pine-desktop", "other-client"] }],
    ["expiry", { exp: 1 }],
  ])(
    "refuses an ID token with a wrong %s and revokes",
    async (_name, claims) => {
      tessera.behavior.claims = claims;
      const flow = start();
      await expect(flow.result).rejects.toMatchObject({
        code: "invalid-response",
      });
      expect(keep).not.toHaveBeenCalled();
      expect((await flow.shown())?.text).toContain("Not signed in");
      await vi.waitFor(() => expect(tessera.revoked).toHaveLength(1));
    },
  );

  it("revokes tokens that could not be kept", async () => {
    keep.mockRejectedValue(new Error("no keychain"));
    const flow = start();
    await expect(flow.result).rejects.toThrow("no keychain");
    expect((await flow.shown())?.text).toContain("Not signed in");
    await vi.waitFor(() => expect(tessera.revoked).toHaveLength(1));
  });

  it("asks for what the ID token does not tell", async () => {
    tessera.behavior.claims = { email: undefined };
    const picture = "https://account.example/avatars/1";
    tessera.behavior.profile = { name: "Ada", picture };
    const { identity } = await start().result;
    expect(identity).toEqual({
      sub: "user-1",
      name: "Ada",
      email: "ada@example.com",
      picture,
    });
  });

  it("signs in though the profile cannot be read", async () => {
    tessera.behavior.profile = { sub: "user-2" };
    const { identity } = await start().result;
    expect(identity).toEqual({ sub: "user-1", email: "ada@example.com" });
  });

  it("reads the configuration again after a failure", async () => {
    let fail = true;
    client = new OidcClient(tessera.config, (url, init) =>
      fail ? Promise.reject(new Error("offline")) : fetch(url, init),
    );
    await expect(client.discover()).rejects.toMatchObject({
      code: "unreachable",
    });
    fail = false;
    await expect(client.discover()).resolves.toBeDefined();
  });

  it("refuses a configuration of another issuer or without protection", async () => {
    const answer = (changes: object) =>
      new OidcClient(
        {
          issuer: "https://account.example",
          octavoUrl: "https://o.example",
          octavoResource: "https://o.example",
        },
        () =>
          Promise.resolve(
            Response.json({
              issuer: "https://account.example",
              authorization_endpoint: "https://account.example/authorize",
              token_endpoint: "https://account.example/token",
              ...changes,
            }),
          ),
      ).discover();
    await expect(answer({})).resolves.toBeDefined();
    for (const changes of [
      { issuer: "https://evil.example" },
      { token_endpoint: "http://account.example/token" },
      { code_challenge_methods_supported: ["plain"] },
    ])
      await expect(answer(changes)).rejects.toMatchObject({
        code: "invalid-response",
      });
  });
});

describe("the addresses", () => {
  it("needs both, over TLS or on this computer", () => {
    const issuer = "https://account.example/";
    const octavoUrl = "http://localhost:8788";
    expect(tesseraConfig({ issuer, octavoUrl })).toEqual({
      issuer: "https://account.example",
      octavoUrl,
      octavoResource: octavoUrl,
    });
    for (const broken of [
      undefined,
      "",
      "account.example",
      "http://account.example",
      "http://localhost.evil.example",
      "https://user:pass@account.example",
      "https://account.example/?a=1",
    ]) {
      expect(tesseraConfig({ issuer: broken, octavoUrl })).toBeUndefined();
      expect(tesseraConfig({ issuer, octavoUrl: broken })).toBeUndefined();
    }
  });

  it("asks for tokens by Octavo's resource, wherever Octavo is", async () => {
    await tessera.close();
    const octavoResource = "https://octavo.first.example";
    tessera = await startFakeTessera({ octavoResource });
    expect(tesseraConfig(tessera.config)).toEqual(tessera.config);
    client = new OidcClient(tessera.config, fetch);
    const flow = start();
    const { tokens } = await flow.result;
    await client.refresh(tokens.refreshToken);
    expect(new URL(flow.opened()).searchParams.get("resource")).toBe(
      octavoResource,
    );
    expect(
      tessera.tokenRequests.map(({ grant_type, resource }) => [
        grant_type,
        resource,
      ]),
    ).toEqual([
      ["authorization_code", octavoResource],
      ["refresh_token", octavoResource],
    ]);
  });
});
