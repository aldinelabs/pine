import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OctavoError, readOctavoError } from "../errors";
import {
  createOctavoFetch,
  OctavoClient,
  parsePlanUsage,
  parseUsageHistory,
} from "../octavo";
import {
  FAKE_USAGE,
  octavoError,
  startFakeTessera,
  type FakeTessera,
} from "../testing";

describe("usage", () => {
  it("reads the plan, the windows and the subscription", () => {
    expect(parsePlanUsage(FAKE_USAGE)).toEqual(FAKE_USAGE);
    const [window] = FAKE_USAGE.windows;
    const startsAt = "2027-01-12T18:00:00.000Z";
    const startOf = (value: unknown) =>
      parsePlanUsage({
        ...FAKE_USAGE,
        windows: [{ ...window, startsAt: value }],
      })?.windows[0];
    expect(startOf(startsAt)).toEqual({ ...window, startsAt });
    expect(startOf(null)).toEqual(window);
    const limits = { parallelRequests: 8, subSessions: 3 };
    expect(parsePlanUsage({ ...FAKE_USAGE, limits })?.limits).toEqual(limits);
    for (const unreadable of [
      { parallelRequests: 8 },
      { ...limits, subSessions: 0 },
      { ...limits, parallelRequests: "8" },
    ])
      expect(parsePlanUsage({ ...FAKE_USAGE, limits: unreadable })).toEqual(
        FAKE_USAGE,
      );
    expect(parsePlanUsage({ ...FAKE_USAGE, open: true })).toEqual(FAKE_USAGE);
    // An Octavo that still counts searches apart is read all the same.
    expect(
      parsePlanUsage({ ...FAKE_USAGE, search: { usedPercent: 4 } }),
    ).toEqual(FAKE_USAGE);
    expect(parsePlanUsage({ ...FAKE_USAGE, open: false })?.closed).toBe(true);
    expect(
      parsePlanUsage({
        plan: "pro",
        windows: [
          { id: "5h", usedPercent: 12.2, resetsAt: null },
          { id: "month", usedPercent: 130, resetsAt: "soon" },
        ],
        subscription: {
          status: "active",
          renewsAt: null,
          endsAt: "2027-02-01T00:00:00Z",
        },
        spend: 3,
      }),
    ).toEqual({
      plan: "pro",
      windows: [
        { id: "5h", usedPercent: 13, resetsAt: null },
        { id: "month", usedPercent: 100, resetsAt: null },
      ],
      subscription: {
        status: "active",
        renewsAt: null,
        endsAt: "2027-02-01T00:00:00.000Z",
        nextPlan: null,
      },
    });
  });

  it("reads the sub-sessions' model and what the account's plan has", () => {
    const limits = {
      parallelRequests: 3,
      subSessions: 1,
      subSessionModel: "conversation",
    };
    const features = { projectSync: false, pineCloud: false };
    const usage = parsePlanUsage({ ...FAKE_USAGE, limits, features });
    expect(usage?.limits).toEqual(limits);
    expect(usage?.features).toEqual(features);
    const unreadable = parsePlanUsage({
      ...FAKE_USAGE,
      limits: { ...limits, subSessionModel: "newer" },
      features: { projectSync: "no", novelty: true },
    });
    expect(unreadable?.limits).toEqual({
      parallelRequests: 3,
      subSessions: 1,
    });
    expect(unreadable?.features).toBeUndefined();
  });

  it("reads the limits of test models, and leaves out what it cannot read", () => {
    const next = {
      id: "next",
      kind: "chat",
      name: "Next",
      usedPercent: 12,
      startsAt: "2027-01-12T18:00:00.000Z",
      resetsAt: "2027-01-20T00:00:00.000Z",
    };
    const read = (testModels: unknown, more: object = {}) =>
      parsePlanUsage({ ...FAKE_USAGE, ...more, testModels });
    expect(read([next])).toEqual({ ...FAKE_USAGE, testModels: [next] });
    expect(read([next], { open: false })?.testModels).toEqual([next]);
    const single = { ...next, startsAt: null, resetsAt: null, once: true };
    expect(read([single])?.testModels?.[0]).toMatchObject({
      resetsAt: null,
      once: true,
    });
    expect(
      read([
        { id: "bare", kind: "music", usedPercent: 0.2, resetsAt: null },
        { ...next, usedPercent: undefined },
        { ...next, id: "" },
        null,
      ])?.testModels,
    ).toEqual([
      {
        id: "bare",
        kind: "other",
        name: "bare",
        usedPercent: 1,
        resetsAt: null,
      },
    ]);
    for (const none of [undefined, null, [], {}])
      expect(read(none)).toEqual(FAKE_USAGE);
  });

  it("takes any plan by its id, also for a downgrade that waits", () => {
    const subscription = {
      status: "active",
      renewsAt: "2027-02-01T00:00:00.000Z",
      endsAt: null,
      nextPlan: "plus",
    };
    expect(
      parsePlanUsage({ ...FAKE_USAGE, plan: "pro", subscription }),
    ).toMatchObject({ plan: "pro", subscription });
    expect(parsePlanUsage({ ...FAKE_USAGE, plan: "plus" })?.plan).toBe("plus");
    expect(parsePlanUsage({ ...FAKE_USAGE, plan: "max" })?.plan).toBe("max");
  });

  it.each([
    undefined,
    {},
    { ...FAKE_USAGE, plan: 3 },
    { ...FAKE_USAGE, windows: [] },
    { ...FAKE_USAGE, windows: [{ id: "month" }] },
    { ...FAKE_USAGE, windows: [{ id: "month", usedPercent: "37" }] },
  ])("does not guess a missing figure (%#)", (body) => {
    expect(parsePlanUsage(body)).toBeUndefined();
  });
});

describe("errors", () => {
  const read = (
    status: number,
    body: string,
    headers: Record<string, string> = {},
  ) => readOctavoError(new Response(body, { status, headers }), 1_000_000);

  it("reads which plan a model needs", async () => {
    const answer = (code: string) =>
      read(404, JSON.stringify({ error: { code, plan: "pro" } }));
    await expect(answer("model_not_found")).resolves.toMatchObject({
      code: "model_not_found",
      plan: "pro",
    });
    // Only Octavo's own answers are gone by.
    expect((await answer("something_else")).plan).toBeUndefined();
  });

  it("reads the code, the reset and how long to wait", async () => {
    const error = await read(
      429,
      JSON.stringify({
        error: {
          code: "usage_limit_reached",
          message: "Used up.",
          resetsAt: "2027-01-20T00:00:00Z",
        },
      }),
      { "retry-after": "12" },
    );
    expect(error).toBeInstanceOf(OctavoError);
    expect(error).toMatchObject({
      code: "usage_limit_reached",
      message: "Used up.",
      resetsAt: "2027-01-20T00:00:00.000Z",
      retryAfterMs: 12_000,
    });
    const date = await read(429, "", {
      "retry-after": new Date(1_060_000).toUTCString(),
    });
    expect(date.retryAfterMs).toBe(60_000);
  });

  it.each([
    [401, "invalid_token"],
    [429, "rate_limited"],
    [400, "invalid_request"],
    [500, "unavailable"],
    [502, "unavailable"],
  ])("falls back to the status %d", async (status, code) => {
    const error = await read(status, "<html>proxy secret</html>");
    expect(error.code).toBe(code);
    expect(error.message).not.toContain("secret");
  });
});

describe("requests", () => {
  let tessera: FakeTessera;
  let current: string;
  const accessToken = vi.fn<(rejected?: string) => Promise<string>>();

  beforeEach(async () => {
    tessera = await startFakeTessera();
    current = "stale";
    accessToken.mockReset().mockImplementation(async (rejected) => {
      if (rejected !== undefined) {
        // Any sign-in gives a token the fake accepts.
        const { OidcClient } = await import("../oidc");
        const { signIn } = await import("../signIn");
        const page = { title: "", description: "" };
        const { tokens } = await signIn(new OidcClient(tessera.config, fetch), {
          pages: { success: page, failure: page },
          keep: () => Promise.resolve(),
          openBrowser: async (url) => void tessera.browse(url),
        });
        current = tokens.accessToken;
      }
      return current;
    });
  });
  afterEach(() => tessera.close());

  const octavoFetch = () =>
    createOctavoFetch({
      octavoUrl: tessera.config.octavoUrl,
      accessToken,
      fetch,
    });

  it("renews a refused token once and repeats the request", async () => {
    const response = await octavoFetch()(
      `${tessera.config.octavoUrl}/v1/chat/completions`,
      {
        method: "POST",
        headers: { Authorization: "Bearer placeholder" },
        body: JSON.stringify({ model: "fish-1" }),
      },
    );
    expect(response.status).toBe(200);
    expect(accessToken.mock.calls).toEqual([[], ["stale"]]);
    expect(tessera.requests.map(({ body }) => body)).toEqual([
      { model: "fish-1" },
      { model: "fish-1" },
    ]);
  });

  it("gives up after one renewal", async () => {
    accessToken.mockResolvedValue("stale");
    accessToken.mockResolvedValueOnce("older");
    const response = await octavoFetch()(
      `${tessera.config.octavoUrl}/v1/usage`,
    );
    expect(response.status).toBe(401);
    expect(tessera.requests).toHaveLength(2);
  });

  it("sends the token nowhere else", async () => {
    const { octavoUrl } = tessera.config;
    for (const url of [
      "https://evil.example/v1/usage",
      `${octavoUrl.replace("127.0.0.1", "127.0.0.1.evil.example")}/v1/usage`,
      octavoUrl.replace("http://", "http://user@") + "/v1/usage",
    ])
      await expect(octavoFetch()(url)).rejects.toThrow("only for Octavo");
    expect(accessToken).not.toHaveBeenCalled();
  });

  it("reads usage and billing links, and reports Octavo's errors", async () => {
    const client = new OctavoClient(tessera.config.octavoUrl, octavoFetch());
    await expect(client.usage()).resolves.toEqual(FAKE_USAGE);
    await expect(client.checkoutUrl("plus")).resolves.toBe(
      "https://pay.example.com/checkout",
    );
    await expect(client.portalUrl()).resolves.toBe(
      "https://pay.example.com/portal",
    );
    tessera.behavior.octavo = () => octavoError(409, "already_subscribed");
    await expect(client.checkoutUrl("plus")).rejects.toMatchObject({
      code: "already_subscribed",
    });
    tessera.behavior.octavo = () => ({ body: { url: "javascript:alert(1)" } });
    await expect(client.checkoutUrl("plus")).rejects.toMatchObject({
      code: "invalid-response",
    });
  });

  it("asks for the history of a range by day", async () => {
    const client = new OctavoClient(tessera.config.octavoUrl, octavoFetch());
    const range = {
      from: "2026-12-01",
      to: "2026-12-22",
      timeZone: "Asia/Shanghai",
    };
    tessera.behavior.octavo = () => ({
      body: { since: null, items: [], buckets: [] },
    });
    await expect(client.usageHistory(range)).resolves.toEqual({
      since: null,
      records: [],
      modelNames: {},
    });
    const url = new URL(tessera.requests.at(-1)!.path, "http://octavo");
    expect(url.pathname).toBe("/v1/usage/history");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      ...range,
      interval: "day",
    });
  });

  it("previews and changes the plan, and never takes a riddle for no charge", async () => {
    const client = new OctavoClient(tessera.config.octavoUrl, octavoFetch());
    await expect(client.previewPlan("pro")).resolves.toEqual({
      amount: "321",
      currency: "USD",
    });
    await expect(client.previewPlan("plus")).resolves.toBeNull();
    await expect(client.changePlan("pro")).resolves.toBeUndefined();
    expect(tessera.requests.at(-1)).toMatchObject({
      method: "POST",
      path: "/v1/billing/plan",
      body: { plan: "pro" },
    });
    for (const charge of [
      undefined,
      { amount: 321, currency: "USD" },
      { amount: "3.21", currency: "USD" },
      { amount: "321" },
    ]) {
      tessera.behavior.octavo = () => ({ body: { charge } });
      await expect(client.previewPlan("pro")).rejects.toMatchObject({
        code: "invalid-response",
      });
    }
    tessera.behavior.octavo = () => octavoError(402, "payment_failed");
    await expect(client.changePlan("pro")).rejects.toMatchObject({
      code: "payment_failed",
    });
  });

  it("reads the history by day, and nothing from half an answer", () => {
    const start = "2026-12-20T16:00:00.000Z";
    const chat = {
      kind: "chat",
      model: "fish-1",
      requests: 2,
      inputTokens: 100,
      cachedInputTokens: 60,
      outputTokens: 5,
      cost: 0.25,
    };
    const search = {
      ...chat,
      kind: "search",
      model: null,
      inputTokens: 0,
      cachedInputTokens: 0,
      outputTokens: 0,
      cost: null,
    };
    const read = (...items: unknown[]) =>
      parseUsageHistory({
        since: start,
        items: [
          { ...chat, name: "Fish 1", share: 97 },
          { ...search, name: null, share: 3 },
        ],
        buckets: [{ start, items }],
      });
    expect(read(chat, search, { ...chat, kind: "music", more: 1 })).toEqual({
      since: start,
      records: [
        { start, ...chat },
        { start, ...search },
        { start, ...chat, kind: "other" },
      ],
      modelNames: { "fish-1": "Fish 1" },
    });
    for (const broken of [
      { ...chat, requests: "2" },
      { ...chat, inputTokens: undefined },
      { ...chat, cost: -1 },
      { ...chat, kind: undefined },
      null,
    ])
      expect(read(chat, broken)).toBeUndefined();
    expect(parseUsageHistory({ items: [] })).toBeUndefined();
    expect(
      parseUsageHistory({ items: [], buckets: [{ start: "soon", items: [] }] }),
    ).toBeUndefined();
  });

  it("reads what the week was used for, and nothing from half an answer", () => {
    const read = (breakdown: unknown) =>
      parsePlanUsage({
        ...FAKE_USAGE,
        windows: [{ ...FAKE_USAGE.windows[0], breakdown }],
      })?.windows[0]?.breakdown;
    expect(read([])).toEqual([]);
    // A kind this client does not know joins the others.
    expect(
      read([
        { kind: "chat", share: 50 },
        { kind: "search", share: 20 },
        { kind: "other", share: 18 },
        { kind: "music", share: 12 },
      ]),
    ).toEqual([
      { kind: "chat", share: 50 },
      { kind: "other", share: 30 },
      { kind: "search", share: 20 },
    ]);
    const kinds = ["image", "video", "decisions"].map((kind, index) => ({
      kind,
      share: 50 - index * 20,
    }));
    expect(read(kinds)).toEqual(kinds);
    for (const breakdown of [
      undefined,
      {},
      [{ kind: "chat" }],
      [{ kind: "chat", share: 101 }],
      [{ kind: "chat", share: 60 }, { share: 40 }],
    ])
      expect(read(breakdown)).toBeUndefined();
  });

  it("reads the credits left, and none from an Octavo that does not tell", () => {
    const read = (credits: unknown) =>
      parsePlanUsage({ ...FAKE_USAGE, credits })?.credits;
    expect(read({ remaining: 0 })).toBe(0);
    expect(read({ remaining: 1_250 })).toBe(1_250);
    for (const credits of [
      undefined,
      {},
      { remaining: -1 },
      { remaining: "3" },
    ])
      expect(read(credits)).toBeUndefined();
  });

  it("reads which credits expire first, when Octavo says so", () => {
    const read = (expiring?: unknown) =>
      parsePlanUsage({ ...FAKE_USAGE, credits: { remaining: 900, expiring } });
    expect(
      read({ credits: 300, at: "2027-12-21T08:00:00Z" })?.creditsExpiring,
    ).toEqual({ credits: 300, at: "2027-12-21T08:00:00.000Z" });
    for (const expiring of [
      undefined,
      null,
      { credits: 300 },
      { credits: 0, at: "2027-12-21T08:00:00Z" },
      { credits: 300, at: "soon" },
    ]) {
      expect(read(expiring)?.creditsExpiring).toBeUndefined();
      expect(read(expiring)?.credits).toBe(900);
    }
  });

  it("tells which plans and packs cost this account less, and only what is sure", async () => {
    const client = new OctavoClient(tessera.config.octavoUrl, octavoFetch());
    await expect(client.planDiscounts()).resolves.toEqual({
      pro: { prices: { USD: "499" }, payments: 1 },
    });
    // Free of charge is a price; what cannot be read is no discount.
    const answer = (discount: unknown) => {
      tessera.behavior.octavo = () => ({
        body: {
          plans: [{ plan: "plus", prices: { USD: "499" }, discount }],
          packs: [{ credits: 600, prices: { USD: "500" }, discount }],
        },
      });
    };
    answer({ prices: { USD: "0", eur: "1", CNY: 5 }, payments: null });
    await expect(client.planDiscounts()).resolves.toEqual({
      plus: { prices: { USD: "0" }, payments: null },
    });
    await expect(client.creditPacks()).resolves.toEqual([
      {
        credits: 600,
        prices: { USD: "500" },
        discount: { prices: { USD: "0" } },
      },
    ]);
    for (const discount of [undefined, null, "half", { prices: {} }]) {
      answer(discount);
      await expect(client.planDiscounts()).resolves.toEqual({});
      await expect(client.creditPacks()).resolves.toEqual([
        { credits: 600, prices: { USD: "500" } },
      ]);
    }
    for (const payments of [undefined, 0, 1.5, "1"]) {
      answer({ prices: { USD: "1" }, payments });
      await expect(client.planDiscounts()).resolves.toEqual({});
    }
    tessera.behavior.octavo = () => ({ status: 404, body: {} });
    await expect(client.planDiscounts()).rejects.toThrow();
  });

  it("lists the packs of credits as they come and opens one", async () => {
    const client = new OctavoClient(tessera.config.octavoUrl, octavoFetch());
    await expect(client.creditPacks()).resolves.toEqual([
      { credits: 600, prices: { USD: "500", CNY: "3500" } },
      { credits: 1_300, prices: null },
    ]);
    await expect(client.creditsUrl(1_300)).resolves.toBe(
      "https://pay.example.com/credits",
    );
    expect(tessera.requests.at(-1)).toMatchObject({
      method: "POST",
      path: "/v1/billing/credits",
      body: { credits: 1_300 },
    });
    // A price that cannot be read does not keep the pack from being sold.
    tessera.behavior.octavo = () => ({
      body: {
        packs: [
          { credits: 600, multiplier: 1.2 },
          { credits: 700, prices: { CAD: "699" }, multiplier: null },
        ],
      },
    });
    await expect(client.creditPacks()).resolves.toEqual([
      { credits: 600, prices: null, multiplier: 1.2 },
      { credits: 700, prices: null },
    ]);
    for (const body of [{}, { packs: [{ credits: "600" }] }]) {
      tessera.behavior.octavo = () => ({ body });
      await expect(client.creditPacks()).rejects.toMatchObject({
        code: "invalid-response",
      });
    }
  });
});
