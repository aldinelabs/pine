import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  completeOctavoContent,
  fillOctavoContent,
  OctavoClient,
  OidcClient,
  parseOctavoContent,
  signIn,
  type OctavoContent,
} from "..";
import { createOctavoFetch, parsePlanUsage } from "../octavo";
import { parseReferrals } from "../referrals";
import {
  FAKE_CONTENT,
  FAKE_USAGE,
  octavoError,
  startFakeTessera,
  type FakeTessera,
} from "../testing";

const startedAt = "2027-01-05T10:00:00.000Z";
const endsAt = "2027-01-12T10:00:00.000Z";
const isLink = (url: unknown): url is string =>
  typeof url === "string" && url.startsWith("https://");
const REFERRALS = {
  open: true,
  canInvite: true,
  link: { code: "7KQ2", url: "https://account.example/join/7KQ2", works: true },
  places: { total: 5, left: 3, each: "programme", resetsAt: null },
  paused: null,
  credits: { given: 150, pending: 300 },
  friends: [
    {
      number: 1,
      state: "paid",
      joinedAt: startedAt,
      rewards: [
        {
          for: "used",
          credits: 150,
          state: "granted",
          at: startedAt,
          expiresAt: endsAt,
        },
        { for: "paid", credits: 300, state: "pending", at: endsAt },
      ],
    },
  ],
};

describe("the trial", () => {
  const trialOf = (trial: unknown) =>
    parsePlanUsage({ ...FAKE_USAGE, trial })?.trial;

  it.each([
    { state: "available", plan: "plus", days: 7, startBy: endsAt },
    { state: "review" },
    { state: "active", plan: "plus", startedAt, endsAt },
    { state: "ended", plan: "plus", startedAt, endsAt },
  ])("is read: $state", (trial) => {
    expect(trialOf({ ...trial, novelty: 1 })).toEqual(trial);
  });

  it.each([
    undefined,
    null,
    "active",
    { state: "frozen", plan: "plus", startedAt, endsAt },
    { state: "available", plan: "plus", days: 0, startBy: endsAt },
    { state: "active", plan: "plus", startedAt, endsAt: "soon" },
  ])("is left out, and the usage kept: %j", (trial) => {
    expect(parsePlanUsage({ ...FAKE_USAGE, trial })).toEqual(FAKE_USAGE);
  });
});

describe("the rules", () => {
  const notes = { friend: "A week for a friend.", used: "", pause: null };

  it("are taken in words, and gone once Octavo has none", () => {
    const served = parseOctavoContent({
      ...FAKE_CONTENT,
      referrals: { open: true, notes },
    })!;
    expect(served.referrals).toEqual({
      open: true,
      notes: {
        friend: "A week for a friend.",
        used: null,
        paid: null,
        credits: null,
        review: null,
        limit: null,
        pause: null,
      },
    });
    const builtIn = parseOctavoContent(FAKE_CONTENT) as OctavoContent;
    expect(completeOctavoContent(served, builtIn).referrals).toEqual(
      served.referrals,
    );
    const later = fillOctavoContent(parseOctavoContent(FAKE_CONTENT)!, served);
    expect(later).not.toHaveProperty("referrals");
    expect(completeOctavoContent(later, builtIn)).not.toHaveProperty(
      "referrals",
    );
  });
});

describe("the page with all the rules", () => {
  const rulesUrl = (value: unknown) =>
    parseOctavoContent({
      ...FAKE_CONTENT,
      referrals: { open: true, rulesUrl: value, notes: {} },
    })?.referrals?.rulesUrl;

  it("is kept with an https address", () => {
    const url = "https://aldine.example/en/octavo/referrals/";
    expect(rulesUrl(url)).toBe(url);
  });

  it.each([
    undefined,
    null,
    7,
    "",
    "/octavo/referrals/",
    "http://aldine.example/",
    "http://localhost:4321/",
    "javascript:alert(1)",
    "file:///etc/hosts",
  ])("is left out for %j", (value) => {
    expect(rulesUrl(value)).toBeUndefined();
  });
});

describe("the friends", () => {
  it("are read with their rewards", () => {
    expect(parseReferrals(REFERRALS, isLink)).toEqual({
      open: true,
      canInvite: true,
      link: { url: REFERRALS.link.url, works: true },
      places: { total: 5, left: 3, resetsAt: null },
      isPaused: false,
      credits: { given: 150, pending: 300 },
      friends: REFERRALS.friends,
    });
  });

  it("keep states newer than this client, and lose what cannot be read", () => {
    const read = parseReferrals(
      {
        ...REFERRALS,
        link: { url: "javascript:alert(1)", works: true },
        places: { total: "5" },
        paused: { reason: "novelty" },
        credits: null,
        friends: [
          {
            number: 2,
            state: "novel",
            rewards: [
              { for: "novel", credits: 5, state: "none", reason: "novel" },
              { for: "used", credits: "many" },
            ],
          },
          { state: "used" },
          null,
        ],
      },
      isLink,
    );
    expect(read).toEqual({
      open: true,
      canInvite: true,
      link: null,
      isPaused: true,
      credits: { given: 0, pending: 0 },
      friends: [
        {
          number: 2,
          state: "novel",
          rewards: [
            { for: "novel", credits: 5, state: "none", reason: "novel" },
          ],
        },
      ],
    });
  });

  it.each([null, {}, { canInvite: true }, { canInvite: "yes", friends: [] }])(
    "are nothing from %j",
    (body) => expect(parseReferrals(body, isLink)).toBeUndefined(),
  );
});

describe("requests", () => {
  const device = { id: "key", time: 5, signature: "signed" };
  let tessera: FakeTessera;
  let client: OctavoClient;
  beforeEach(async () => {
    tessera = await startFakeTessera();
    const page = { title: "", description: "" };
    const { tokens } = await signIn(new OidcClient(tessera.config, fetch), {
      pages: { success: page, failure: page },
      keep: () => Promise.resolve(),
      openBrowser: async (url) => void tessera.browse(url),
    });
    client = new OctavoClient(
      tessera.config.octavoUrl,
      createOctavoFetch({
        octavoUrl: tessera.config.octavoUrl,
        accessToken: () => Promise.resolve(tokens.accessToken),
        fetch,
      }),
    );
  });
  afterEach(() => tessera.close());

  it("send the device's proof, and report why there is no trial", async () => {
    const trial = { state: "active", plan: "plus", startedAt, endsAt };
    tessera.behavior.octavo = ({ path }) => ({
      body: path === "/v1/trial" ? { trial } : REFERRALS,
    });
    expect(await client.beginTrial(device)).toEqual(trial);
    expect(await client.referrals()).toMatchObject({ canInvite: true });
    expect(await client.createReferralLink(device)).toMatchObject({
      link: { works: true },
    });
    expect(
      tessera.requests.map(({ method, path, body }) => [method, path, body]),
    ).toEqual([
      ["POST", "/v1/trial", { device }],
      ["GET", "/v1/referrals", undefined],
      ["POST", "/v1/referrals", { device }],
    ]);
    for (const code of ["trial_unavailable", "trial_in_review"]) {
      tessera.behavior.octavo = () => octavoError(403, code);
      await expect(client.beginTrial(device)).rejects.toMatchObject({ code });
    }
    tessera.behavior.octavo = () => ({ body: {} });
    await expect(client.beginTrial(device)).rejects.toThrow();
    await expect(client.referrals()).rejects.toThrow();
  });
});
