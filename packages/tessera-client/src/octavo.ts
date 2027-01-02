import { isSecureUrl, type Fetch } from "./config";
import { AccountError, readOctavoError } from "./errors";
import { isoTime, isRecord, readJson, text } from "./json";
import { CLIENT_VERSION_HEADER, noticeIn, type OctavoNotice } from "./notice";
import {
  parseReferrals,
  parseTrial,
  type OctavoDeviceProof,
  type OctavoReferrals,
  type OctavoTrial,
} from "./referrals";

export const OCTAVO_SESSION_HEADER = "x-octavo-session-id";

/** Gives a working access token; see `AccountSession.accessToken`. */
export type AccessTokenSource = (rejected?: string) => Promise<string>;

/** How much of one allowance is used. Octavo never tells the amounts. */
export interface OctavoAllowance {
  /** A whole number from 0 to 100; 100 means nothing is left. */
  usedPercent: number;
  /** ISO time; null when none is planned. */
  resetsAt: string | null;
  /** ISO time; missing when Octavo does not tell. */
  startsAt?: string;
}

/** `other`: from before Octavo told kinds apart, or a kind newer than this client. */
export type OctavoUsageKind = (typeof USAGE_KINDS)[number];

export interface OctavoUsageShare {
  kind: OctavoUsageKind;
  /** Percent of what was used, not of the allowance; all of them make 100. */
  share: number;
}

export interface OctavoAllowanceWindow extends OctavoAllowance {
  /** `month`, `week`, `5h` and others that may come. */
  id: string;
  /**
   * What it was used for, the largest first and each kind once. Missing when
   * Octavo does not tell.
   */
  breakdown?: OctavoUsageShare[];
}

/**
 * A model that is being tried out, opened to this account. Its limit is its
 * own: neither the plan nor credits pay for it.
 */
export interface OctavoTestModelUsage extends OctavoAllowance {
  id: string;
  kind: OctavoUsageKind;
  /** What to show for it. */
  name: string;
  /** The limit is a single amount that never resets. */
  once?: true;
}

export interface OctavoSubscription {
  status: "active" | "past_due" | "paused" | "canceled";
  renewsAt: string | null;
  /** Set when it ends instead of renewing. */
  endsAt: string | null;
  /** The lower plan that begins at `renewsAt`; the present one stays until then. */
  nextPlan: string | null;
}

/**
 * One price before tax in each currency that has its own, by ISO 4217 code: a
 * whole number of the smallest unit. The buyer's country decides which of them
 * a checkout charges.
 */
export type OctavoPrices = { USD: string } & Partial<Record<string, string>>;

/**
 * What this account pays instead, before tax. It holds only the currencies in
 * which there is a lower price; in any other the full price is charged.
 */
export type OctavoLowerPrices = Partial<Record<string, string>>;

/** A plan that costs this account less than others. */
export interface OctavoPlanDiscount {
  prices: OctavoLowerPrices;
  /** How many payments it lasts for; null for as long as the plan goes on. */
  payments: number | null;
}

/** A pack of Usage Credits, bought once. */
export interface OctavoCreditPack {
  credits: number;
  /** Null when Octavo does not know now; the pack is on sale all the same. */
  prices: OctavoPrices | null;
  /** How many times its price the pack pays for, as in 1.2. */
  multiplier?: number;
  /** Missing when this account pays the full price. */
  discount?: { prices: OctavoLowerPrices };
}

/** What a change of plan charges at once, tax included. */
export interface OctavoCharge {
  /** A whole number of the currency's smallest unit, such as cents. */
  amount: string;
  /** ISO 4217, such as "USD". */
  currency: string;
}

/** What a plan opens besides models, by the names Octavo gives it. */
export const OCTAVO_FEATURES = ["projectSync", "pineCloud"] as const;
export type OctavoFeature = (typeof OCTAVO_FEATURES)[number];

/** How a plan's work runs. */
export interface OctavoPlanLimits {
  /** Octavo turns further chat requests away. */
  parallelRequests: number;
  /** Octavo does not check this one: the app keeps to it. */
  subSessions: number;
  /**
   * What a sub-session runs on when nobody chose its model: Octavo's default
   * one, or that of the conversation starting it. Missing when Octavo does not
   * say.
   */
  subSessionModel?: "default" | "conversation";
}

export interface OctavoPlanUsage {
  /** The `id` of a plan in Octavo's content, which may not list it any more. */
  plan: string;
  /**
   * Free takes no new accounts and this one has neither a paid plan nor
   * credits: nothing can be used.
   */
  closed?: true;
  /** What conversations and web searches use together. */
  windows: OctavoAllowanceWindow[];
  /**
   * Usage Credits left, which pay once a window is used up. Missing when
   * Octavo does not tell, as before it sold any.
   */
  credits?: number;
  /** Those of the credits left that expire first. */
  creditsExpiring?: { credits: number; at: string };
  subscription: OctavoSubscription | null;
  /** Missing when Octavo does not tell. */
  limits?: OctavoPlanLimits;
  /**
   * Whether the account's plan has each feature. Missing when Octavo does not
   * tell, which means that no plan is needed.
   */
  features?: Partial<Record<OctavoFeature, boolean>>;
  /** Missing when the account has none. They can be used also when `closed`. */
  testModels?: OctavoTestModelUsage[];
  /** Missing for everyone who was not invited. */
  trial?: OctavoTrial;
}

/** Calendar days in the time zone, both included; Octavo takes at most 400. */
export interface OctavoUsageHistoryRequest {
  from: string;
  to: string;
  timeZone: string;
}

/** What one model used for one kind of work on one day. */
export interface OctavoUsageRecord {
  /** ISO time at which the day begins. */
  start: string;
  kind: OctavoUsageKind;
  /** Null for a search or a page read, and when Octavo does not know. */
  model: string | null;
  requests: number;
  /** With those from the cache. */
  inputTokens: number;
  cachedInputTokens: number;
  outputTokens: number;
  /** In US dollars; null where none is stated. Never to be set against the plan. */
  cost: number | null;
}

export interface OctavoUsageHistory {
  /** ISO time from when on there are records; null while there are none. */
  since: string | null;
  /** The oldest first; a day without use has none. */
  records: OctavoUsageRecord[];
  /** What to show for the models, by id. */
  modelNames: Record<string, string>;
}

const REQUEST_TIMEOUT_MS = 15_000;
/** Octavo collects the payment for an upgrade before it answers. */
const PLAN_CHANGE_TIMEOUT_MS = 90_000;
const USAGE_KINDS = [
  "chat",
  "image",
  "video",
  "decisions",
  "search",
  "extract",
  "transcription",
  "other",
] as const;
const SUBSCRIPTION_STATUSES = [
  "active",
  "past_due",
  "paused",
  "canceled",
] as const;

/**
 * A `fetch` that sends the account's token, and only to Octavo. A refused
 * token is renewed and the request sent once more.
 */
export function createOctavoFetch(options: {
  octavoUrl: string;
  accessToken: AccessTokenSource;
  fetch: Fetch;
  /** The version of the app. */
  version?: string;
  /** Told with every reply what Octavo has to say about itself now. */
  onNotice?: (notice: OctavoNotice | null) => void;
}): Fetch {
  return async (url, init = {}) => {
    // Parsed, so that "octavo.example.evil" or "/../" cannot pass as Octavo.
    if (!new URL(url).href.startsWith(`${options.octavoUrl}/`))
      throw new Error("The account's token is only for Octavo.");
    const send = async (token: string) => {
      const headers = new Headers(init.headers);
      headers.set("Authorization", `Bearer ${token}`);
      if (options.version) headers.set(CLIENT_VERSION_HEADER, options.version);
      const response = await options.fetch(url, {
        ...init,
        headers,
        redirect: "error",
      });
      const notice = noticeIn(response);
      if (notice !== undefined) options.onNotice?.(notice);
      return response;
    };
    const token = await options.accessToken();
    const response = await send(token);
    if (response.status !== 401) return response;
    const renewed = await options.accessToken(token);
    if (renewed === token) return response;
    await response.body?.cancel().catch(() => undefined);
    return send(renewed);
  };
}

/** Octavo's own endpoints beside the models: usage and billing. */
export class OctavoClient {
  constructor(
    private readonly octavoUrl: string,
    /** From `createOctavoFetch`. */
    private readonly fetch: Fetch,
  ) {}

  async usage(): Promise<OctavoPlanUsage> {
    const usage = parsePlanUsage(await this.request("/v1/usage"));
    if (!usage) throw invalidResponse();
    return usage;
  }

  /** What the account used on each day of a range. */
  async usageHistory(
    range: OctavoUsageHistoryRequest,
  ): Promise<OctavoUsageHistory> {
    const query = new URLSearchParams({ ...range, interval: "day" });
    const history = parseUsageHistory(
      await this.request(`/v1/usage/history?${query}`),
    );
    if (!history) throw invalidResponse();
    return history;
  }

  /** The address of a checkout for a first subscription. */
  checkoutUrl(plan: string): Promise<string> {
    return this.link("/v1/billing/checkout", { plan });
  }

  /** What `changePlan` would charge now; null for nothing. */
  async previewPlan(plan: string): Promise<OctavoCharge | null> {
    const charge = parseCharge(
      await this.request("/v1/billing/plan/preview", post({ plan })),
    );
    if (charge === undefined) throw invalidResponse();
    return charge;
  }

  /**
   * Moves the subscription to another plan, charging the saved payment method
   * for an upgrade. When no answer comes, it may still have happened.
   */
  async changePlan(plan: string): Promise<void> {
    await this.request(
      "/v1/billing/plan",
      post({ plan }),
      PLAN_CHANGE_TIMEOUT_MS,
    );
  }

  /**
   * The plans that cost this account less, by `id`. An Octavo that knows no
   * discounts tells none.
   */
  async planDiscounts(): Promise<Record<string, OctavoPlanDiscount>> {
    const discounts = parsePlanDiscounts(
      await this.request("/v1/billing/plans"),
    );
    if (!discounts) throw invalidResponse();
    return discounts;
  }

  /** The packs of Usage Credits on sale. */
  async creditPacks(): Promise<OctavoCreditPack[]> {
    const packs = parseCreditPacks(await this.request("/v1/billing/credits"));
    if (!packs) throw invalidResponse();
    return packs;
  }

  /** The address of a checkout for one of the packs. */
  creditsUrl(credits: number): Promise<string> {
    return this.link("/v1/billing/credits", { credits });
  }

  /** Whom the account invited, and its link once it has one. */
  referrals(): Promise<OctavoReferrals> {
    return this.readReferrals();
  }

  /** Makes the account's link to invite friends; later it is the same one. */
  createReferralLink(device: OctavoDeviceProof): Promise<OctavoReferrals> {
    return this.readReferrals(post({ device }));
  }

  /** Begins the trial; asked again, it is the same one. */
  async beginTrial(device: OctavoDeviceProof): Promise<OctavoTrial> {
    const body = await this.request("/v1/trial", post({ device }));
    const trial = isRecord(body) ? parseTrial(body.trial) : undefined;
    if (!trial) throw invalidResponse();
    return trial;
  }

  private async readReferrals(init?: RequestInit): Promise<OctavoReferrals> {
    const referrals = parseReferrals(
      await this.request("/v1/referrals", init),
      isSecureUrl,
    );
    if (!referrals) throw invalidResponse();
    return referrals;
  }

  /** The address where the subscription is managed. */
  portalUrl(): Promise<string> {
    return this.link("/v1/billing/portal");
  }

  private async link(path: string, input?: object): Promise<string> {
    const body = await this.request(path, post(input));
    const url = isRecord(body) ? body.url : undefined;
    if (!isSecureUrl(url)) throw invalidResponse();
    return url;
  }

  private async request(
    path: string,
    init?: RequestInit,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetch(`${this.octavoUrl}${path}`, {
        ...init,
        headers: { ...(init?.headers as object), Accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      if (error instanceof AccountError) throw error;
      throw new AccountError("unreachable", "Octavo could not be reached.", {
        cause: error,
      });
    }
    if (!response.ok) throw await readOctavoError(response);
    return readJson(response);
  }
}

function post(input?: object): RequestInit {
  return input
    ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }
    : { method: "POST" };
}

/** Undefined when unreadable: that must not pass as "nothing is charged". */
function parseCharge(body: unknown): OctavoCharge | null | undefined {
  if (!isRecord(body)) return undefined;
  if (body.charge === null) return null;
  if (!isRecord(body.charge)) return undefined;
  const { amount, currency } = body.charge;
  return isAmount(amount) &&
    typeof currency === "string" &&
    CURRENCY.test(currency)
    ? { amount, currency }
    : undefined;
}

const CURRENCY = /^[A-Z]{3}$/;
const isAmount = (value: unknown): value is string =>
  typeof value === "string" && /^\d{1,12}$/.test(value);

/** Null without a price in USD, which stands in for every missing currency. */
export function parsePrices(value: unknown): OctavoPrices | null {
  if (!isRecord(value) || !isAmount(value.USD)) return null;
  return {
    ...Object.fromEntries(
      Object.entries(value).filter(
        (entry): entry is [string, string] =>
          CURRENCY.test(entry[0]) && isAmount(entry[1]),
      ),
    ),
    USD: value.USD,
  };
}

/** Undefined without any: an unreadable discount shows the full price. */
function parseLowerPrices(value: unknown): OctavoLowerPrices | undefined {
  const prices = isRecord(value)
    ? Object.entries(value).filter(
        (entry): entry is [string, string] =>
          CURRENCY.test(entry[0]) && isAmount(entry[1]),
      )
    : [];
  return prices.length > 0 ? Object.fromEntries(prices) : undefined;
}

function parsePlanDiscounts(
  body: unknown,
): Record<string, OctavoPlanDiscount> | undefined {
  if (!isRecord(body) || !Array.isArray(body.plans)) return undefined;
  return Object.fromEntries(
    (body.plans as unknown[]).flatMap((entry) => {
      const plan = isRecord(entry) ? text(entry.plan) : undefined;
      const discount = isRecord(entry) ? entry.discount : undefined;
      if (!plan || !isRecord(discount)) return [];
      const prices = parseLowerPrices(discount.prices);
      const { payments } = discount;
      return prices &&
        (payments === null || (isCount(payments) && payments > 0))
        ? [[plan, { prices, payments }]]
        : [];
    }),
  );
}

function parsePackDiscount(value: unknown): Pick<OctavoCreditPack, "discount"> {
  const prices = isRecord(value) ? parseLowerPrices(value.prices) : undefined;
  return prices ? { discount: { prices } } : {};
}

function parseCredits(
  value: unknown,
): Pick<OctavoPlanUsage, "credits" | "creditsExpiring"> {
  if (!isRecord(value) || !isCount(value.remaining)) return {};
  const expiring = isRecord(value.expiring) ? value.expiring : {};
  const at = isoTime(expiring.at);
  return {
    credits: value.remaining,
    ...(at && isCount(expiring.credits) && expiring.credits > 0
      ? { creditsExpiring: { credits: expiring.credits, at } }
      : {}),
  };
}

function parseCreditPacks(body: unknown): OctavoCreditPack[] | undefined {
  if (!isRecord(body) || !Array.isArray(body.packs)) return undefined;
  const packs = body.packs.flatMap((pack) =>
    isRecord(pack) && isCount(pack.credits) && pack.credits > 0
      ? [
          {
            credits: pack.credits,
            prices: parsePrices(pack.prices),
            ...(typeof pack.multiplier === "number" && pack.multiplier > 1
              ? { multiplier: pack.multiplier }
              : {}),
            ...parsePackDiscount(pack.discount),
          },
        ]
      : [],
  );
  return packs.length === body.packs.length ? packs : undefined;
}

const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;

function invalidResponse(): AccountError {
  return new AccountError("invalid-response", "Octavo's answer is not valid.");
}

/** Undefined when a figure is missing: a guess could read as "nothing used". */
export function parsePlanUsage(body: unknown): OctavoPlanUsage | undefined {
  if (!isRecord(body) || !Array.isArray(body.windows)) return undefined;
  const plan = text(body.plan);
  if (!plan) return undefined;
  const windows = body.windows.flatMap((window) => {
    const allowance = parseAllowance(window);
    const id = isRecord(window) ? text(window.id) : undefined;
    const breakdown = isRecord(window)
      ? parseBreakdown(window.breakdown)
      : undefined;
    return allowance && id
      ? [{ id, ...allowance, ...(breakdown ? { breakdown } : {}) }]
      : [];
  });
  if (windows.length === 0 || windows.length !== body.windows.length)
    return undefined;
  const trial = parseTrial(body.trial);
  return {
    plan,
    ...(body.open === false ? { closed: true as const } : {}),
    windows,
    ...parseCredits(body.credits),
    subscription: parseSubscription(body.subscription),
    ...parseLimits(body.limits),
    ...parseFeatures(body.features),
    ...parseTestModels(body.testModels),
    ...(trial ? { trial } : {}),
  };
}

function parseFeatures(value: unknown): Pick<OctavoPlanUsage, "features"> {
  if (!isRecord(value)) return {};
  const features = OCTAVO_FEATURES.flatMap((name) => {
    const has = value[name];
    return typeof has === "boolean" ? [[name, has] as const] : [];
  });
  return features.length > 0 ? { features: Object.fromEntries(features) } : {};
}

/** One that is unreadable is left out: the plan's figures hold without it. */
function parseTestModels(value: unknown): Pick<OctavoPlanUsage, "testModels"> {
  if (!Array.isArray(value)) return {};
  const testModels = value.flatMap((entry: unknown) => {
    const allowance = parseAllowance(entry);
    const id = isRecord(entry) ? text(entry.id) : undefined;
    return isRecord(entry) && allowance && id
      ? [
          {
            id,
            kind: usageKind(entry.kind),
            name: text(entry.name) ?? id,
            ...allowance,
            ...(entry.once === true ? { once: true as const } : {}),
          },
        ]
      : [];
  });
  return testModels.length > 0 ? { testModels } : {};
}

const usageKind = (value: unknown): OctavoUsageKind =>
  USAGE_KINDS.find((known) => known === value) ?? "other";

function parseLimits(value: unknown): Pick<OctavoPlanUsage, "limits"> {
  if (!isRecord(value)) return {};
  const { parallelRequests, subSessions, subSessionModel } = value;
  return isCount(parallelRequests) &&
    parallelRequests > 0 &&
    isCount(subSessions) &&
    subSessions > 0
    ? {
        limits: {
          parallelRequests,
          subSessions,
          ...(subSessionModel === "default" ||
          subSessionModel === "conversation"
            ? { subSessionModel }
            : {}),
        },
      }
    : {};
}

function parseAllowance(value: unknown): OctavoAllowance | undefined {
  if (!isRecord(value)) return undefined;
  const used = value.usedPercent;
  if (typeof used !== "number" || !Number.isFinite(used)) return undefined;
  const startsAt = isoTime(value.startsAt);
  return {
    usedPercent: Math.min(100, Math.max(0, Math.ceil(used))),
    resetsAt: isoTime(value.resetsAt) ?? null,
    ...(startsAt ? { startsAt } : {}),
  };
}

/** Undefined when any of it is unreadable, as the rest would not make 100. */
function parseBreakdown(value: unknown): OctavoUsageShare[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const shares = new Map<OctavoUsageKind, number>();
  for (const entry of value as unknown[]) {
    if (!isRecord(entry) || !text(entry.kind)) return undefined;
    const { share } = entry;
    if (typeof share !== "number" || !(share >= 0 && share <= 100))
      return undefined;
    const kind = usageKind(entry.kind);
    if (share > 0) shares.set(kind, (shares.get(kind) ?? 0) + share);
  }
  return [...shares]
    .map(([kind, share]) => ({ kind, share }))
    .sort((a, b) => b.share - a.share);
}

/** Undefined when any of it is unreadable, as the sums would be wrong. */
export function parseUsageHistory(
  body: unknown,
): OctavoUsageHistory | undefined {
  if (
    !isRecord(body) ||
    !Array.isArray(body.items) ||
    !Array.isArray(body.buckets)
  )
    return undefined;
  const records: OctavoUsageRecord[] = [];
  for (const bucket of body.buckets as unknown[]) {
    const start = isRecord(bucket) ? isoTime(bucket.start) : undefined;
    if (!isRecord(bucket) || !start || !Array.isArray(bucket.items))
      return undefined;
    for (const item of bucket.items as unknown[]) {
      const record = parseUsageRecord(item, start);
      if (!record) return undefined;
      records.push(record);
    }
  }
  return {
    since: isoTime(body.since) ?? null,
    records,
    modelNames: Object.fromEntries(
      (body.items as unknown[]).flatMap((item) => {
        const model = isRecord(item) ? text(item.model) : undefined;
        const name = isRecord(item) ? text(item.name) : undefined;
        return model && name ? [[model, name]] : [];
      }),
    ),
  };
}

function parseUsageRecord(
  value: unknown,
  start: string,
): OctavoUsageRecord | undefined {
  if (!isRecord(value) || !text(value.kind)) return undefined;
  const { requests, inputTokens, cachedInputTokens, outputTokens } = value;
  const cost = value.cost ?? null;
  if (
    !isCount(requests) ||
    !isCount(inputTokens) ||
    !isCount(cachedInputTokens) ||
    !isCount(outputTokens) ||
    (cost !== null &&
      !(typeof cost === "number" && Number.isFinite(cost) && cost >= 0))
  )
    return undefined;
  return {
    start,
    kind: usageKind(value.kind),
    model: text(value.model) ?? null,
    requests,
    inputTokens,
    cachedInputTokens: Math.min(cachedInputTokens, inputTokens),
    outputTokens,
    cost,
  };
}

function parseSubscription(value: unknown): OctavoSubscription | null {
  if (!isRecord(value)) return null;
  const status = SUBSCRIPTION_STATUSES.find((known) => known === value.status);
  if (!status) return null;
  return {
    status,
    renewsAt: isoTime(value.renewsAt) ?? null,
    endsAt: isoTime(value.endsAt) ?? null,
    nextPlan: text(value.nextPlan) ?? null,
  };
}
