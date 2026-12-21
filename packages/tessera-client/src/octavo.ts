import { isSecureUrl, type Fetch } from "./config";
import { AccountError, readOctavoError } from "./errors";
import { isoTime, isRecord, readJson, text } from "./json";

export const OCTAVO_SESSION_HEADER = "x-octavo-session-id";

/** Gives a working access token; see `AccountSession.accessToken`. */
export type AccessTokenSource = (rejected?: string) => Promise<string>;

/** Plans that can be bought. */
export type OctavoPaidPlan = "plus" | "pro";
/** `other`: a plan newer than this client, which is a paid one. */
export type OctavoPlan = "free" | OctavoPaidPlan | "other";

/** How much of one allowance is used. Octavo never tells the amounts. */
export interface OctavoAllowance {
  /** A whole number from 0 to 100; 100 means nothing is left. */
  usedPercent: number;
  /** ISO time; null when none is planned. */
  resetsAt: string | null;
}

export interface OctavoAllowanceWindow extends OctavoAllowance {
  /** `month`, `week`, `5h` and others that may come. */
  id: string;
}

export interface OctavoSubscription {
  status: "active" | "past_due" | "paused" | "canceled";
  renewsAt: string | null;
  /** Set when it ends instead of renewing. */
  endsAt: string | null;
  /** The lower plan that begins at `renewsAt`; the present one stays until then. */
  nextPlan: OctavoPaidPlan | null;
}

/** What a change of plan charges at once, tax included. */
export interface OctavoCharge {
  /** A whole number of the currency's smallest unit, such as cents. */
  amount: string;
  /** ISO 4217, such as "USD". */
  currency: string;
}

export interface OctavoPlanUsage {
  plan: OctavoPlan;
  /** Free takes no new accounts and this one has no paid plan: nothing can be used. */
  closed?: true;
  /** What conversations and web searches use together. */
  windows: OctavoAllowanceWindow[];
  subscription: OctavoSubscription | null;
}

const REQUEST_TIMEOUT_MS = 15_000;
/** Octavo collects the payment for an upgrade before it answers. */
const PLAN_CHANGE_TIMEOUT_MS = 90_000;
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
}): Fetch {
  return async (url, init = {}) => {
    // Parsed, so that "octavo.example.evil" or "/../" cannot pass as Octavo.
    if (!new URL(url).href.startsWith(`${options.octavoUrl}/`))
      throw new Error("The account's token is only for Octavo.");
    const send = (token: string) => {
      const headers = new Headers(init.headers);
      headers.set("Authorization", `Bearer ${token}`);
      return options.fetch(url, { ...init, headers, redirect: "error" });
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

  /** The address of a checkout for a first subscription. */
  checkoutUrl(plan: OctavoPaidPlan): Promise<string> {
    return this.link("/v1/billing/checkout", { plan });
  }

  /** What `changePlan` would charge now; null for nothing. */
  async previewPlan(plan: OctavoPaidPlan): Promise<OctavoCharge | null> {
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
  async changePlan(plan: OctavoPaidPlan): Promise<void> {
    await this.request(
      "/v1/billing/plan",
      post({ plan }),
      PLAN_CHANGE_TIMEOUT_MS,
    );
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
  return typeof amount === "string" &&
    /^\d{1,12}$/.test(amount) &&
    typeof currency === "string" &&
    /^[A-Z]{3}$/.test(currency)
    ? { amount, currency }
    : undefined;
}

function invalidResponse(): AccountError {
  return new AccountError("invalid-response", "Octavo's answer is not valid.");
}

/** Undefined when a figure is missing: a guess could read as "nothing used". */
export function parsePlanUsage(body: unknown): OctavoPlanUsage | undefined {
  if (!isRecord(body) || !Array.isArray(body.windows)) return undefined;
  if (!text(body.plan)) return undefined;
  const plan = body.plan === "free" ? "free" : (paidPlan(body.plan) ?? "other");
  const windows = body.windows.flatMap((window) => {
    const allowance = parseAllowance(window);
    const id = isRecord(window) ? text(window.id) : undefined;
    return allowance && id ? [{ id, ...allowance }] : [];
  });
  if (windows.length === 0 || windows.length !== body.windows.length)
    return undefined;
  return {
    plan,
    ...(body.open === false ? { closed: true as const } : {}),
    windows,
    subscription: parseSubscription(body.subscription),
  };
}

function paidPlan(value: unknown): OctavoPaidPlan | undefined {
  return value === "plus" || value === "pro" ? value : undefined;
}

function parseAllowance(value: unknown): OctavoAllowance | undefined {
  if (!isRecord(value)) return undefined;
  const used = value.usedPercent;
  if (typeof used !== "number" || !Number.isFinite(used)) return undefined;
  return {
    usedPercent: Math.min(100, Math.max(0, Math.ceil(used))),
    resetsAt: isoTime(value.resetsAt) ?? null,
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
    nextPlan: paidPlan(value.nextPlan) ?? null,
  };
}
