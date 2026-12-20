import { isSecureUrl, type Fetch } from "./config";
import { AccountError, readOctavoError } from "./errors";
import { isoTime, isRecord, readJson, text } from "./json";

export const OCTAVO_SESSION_HEADER = "x-octavo-session-id";

/** Gives a working access token; see `AccountSession.accessToken`. */
export type AccessTokenSource = (rejected?: string) => Promise<string>;

export type OctavoPlan = "free" | "pro";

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
}

export interface OctavoPlanUsage {
  plan: OctavoPlan;
  /** Free takes no new accounts and this one has no Pro: nothing can be used. */
  closed?: true;
  windows: OctavoAllowanceWindow[];
  search: OctavoAllowance | null;
  subscription: OctavoSubscription | null;
}

const REQUEST_TIMEOUT_MS = 15_000;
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

  /** The address of a checkout for Pro. */
  checkoutUrl(): Promise<string> {
    return this.link("/v1/billing/checkout");
  }

  /** The address where the subscription is managed. */
  portalUrl(): Promise<string> {
    return this.link("/v1/billing/portal");
  }

  private async link(path: string): Promise<string> {
    const body = await this.request(path, { method: "POST" });
    const url = isRecord(body) ? body.url : undefined;
    if (!isSecureUrl(url)) throw invalidResponse();
    return url;
  }

  private async request(path: string, init?: RequestInit): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetch(`${this.octavoUrl}${path}`, {
        ...init,
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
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

function invalidResponse(): AccountError {
  return new AccountError("invalid-response", "Octavo's answer is not valid.");
}

/** Undefined when a figure is missing: a guess could read as "nothing used". */
export function parsePlanUsage(body: unknown): OctavoPlanUsage | undefined {
  if (!isRecord(body) || !Array.isArray(body.windows)) return undefined;
  const plan = body.plan;
  if (plan !== "free" && plan !== "pro") return undefined;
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
    search: parseAllowance(body.search) ?? null,
    subscription: parseSubscription(body.subscription),
  };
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
  };
}
