// @vitest-environment node
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { generateIdentity } from "@pine/rc-protocol";
import { FAKE_USAGE } from "@pine/tessera-client/testing";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AldineAccount, aldineAccountConfig } from "../aldineAccount";

const ISSUER = "https://account.aldine.cn";
/** Named and written by Pine 0.42.1, when Octavo's address was its resource. */
const FILE = "aldine-account-9bdf609ba693";
const SAVED = {
  issuer: ISSUER,
  octavoUrl: "https://octavo.aldine.cn",
  identity: { sub: "user-1", name: "Ada Example" },
  refreshToken: "refresh-1",
};

const scramble = (data: Buffer) => Buffer.from(data.map((byte) => byte ^ 0x5a));
const storage = {
  isEncryptionAvailable: () => true,
  encryptString: (text: string) => scramble(Buffer.from(text)),
  decryptString: (data: Buffer) => scramble(data).toString(),
};

let directory: string;
let tokenRequests: Record<string, string>[];
let octavoRequests: { url: string; authorization: string | null }[];

/** Aldine's own services, as far as a signed-in Pine asks them. */
const fetch = vi.fn((url: string, init: RequestInit = {}) => {
  const { origin, pathname } = new URL(url);
  if (origin !== ISSUER) {
    const authorization = new Headers(init.headers).get("Authorization");
    octavoRequests.push({ url, authorization });
    return Promise.resolve(Response.json(FAKE_USAGE));
  }
  if (pathname === "/.well-known/openid-configuration")
    return Promise.resolve(
      Response.json({
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/oauth2/authorize`,
        token_endpoint: `${ISSUER}/oauth2/token`,
      }),
    );
  tokenRequests.push(
    Object.fromEntries(new URLSearchParams(init.body as string)),
  );
  return Promise.resolve(
    Response.json({
      access_token: "access-2",
      refresh_token: "refresh-2",
      token_type: "Bearer",
      expires_in: 900,
    }),
  );
});

beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), "pine-aldine-account-"));
  tokenRequests = [];
  octavoRequests = [];
});
afterEach(() => rm(directory, { recursive: true, force: true }));

it("goes on with a sign-in from before Octavo moved, and leaves it readable there", async () => {
  const file = path.join(directory, FILE);
  await writeFile(
    file,
    storage.encryptString(JSON.stringify(SAVED)).toString("base64"),
  );
  const config = aldineAccountConfig({});
  if (!config) throw new Error("Pine has no services.");
  const account = new AldineAccount({
    config,
    directory,
    storage,
    fetch,
    version: "0.0.0",
    deviceIdentity: generateIdentity,
    openExternal: () => Promise.resolve(),
    onStatus: () => undefined,
    onSignedInChange: () => Promise.resolve(),
  });

  await account.load();
  expect(account.status()).toMatchObject({
    state: "signed-in",
    name: "Ada Example",
  });
  expect(await account.usage()).toMatchObject({ status: "ready" });
  await account.settled();

  expect(tokenRequests).toEqual([
    {
      grant_type: "refresh_token",
      refresh_token: "refresh-1",
      client_id: "pine-desktop",
      resource: "https://octavo.aldine.cn",
    },
  ]);
  expect(octavoRequests).toEqual([
    {
      url: "https://octavo.aldinelabs.com/v1/usage",
      authorization: "Bearer access-2",
    },
  ]);

  // The same file with the same fields, so that an earlier Pine takes it too.
  expect(await readdir(directory)).toEqual([FILE]);
  const saved = Buffer.from(await readFile(file, "utf8"), "base64");
  expect(JSON.parse(storage.decryptString(saved))).toEqual({
    ...SAVED,
    refreshToken: "refresh-2",
  });
});

it("opens the passkey page of the account, with nothing but the request", async () => {
  const config = aldineAccountConfig({});
  if (!config) throw new Error("Pine has no services.");
  const openExternal = vi.fn(() => Promise.resolve());
  const account = new AldineAccount({
    config,
    directory,
    storage,
    fetch,
    version: "0.0.0",
    deviceIdentity: generateIdentity,
    openExternal,
    onStatus: () => undefined,
    onSignedInChange: () => Promise.resolve(),
  });
  await account.openSyncPasskeyPage();
  await account.openSyncPasskeyPage("a&b");
  expect(openExternal.mock.calls).toEqual([
    [`${ISSUER}/sync/passkey`],
    [`${ISSUER}/sync/passkey?request=a%26b`],
  ]);
});
