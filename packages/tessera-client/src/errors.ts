import { isoTime, isRecord, readJson, text } from "./json";

/**
 * `cancelled`: the person or the app stopped it. `timeout`: nobody finished
 * in the browser. `denied`: the person declined there. `failed`: the account
 * service refused for another reason. `unreachable`: no
 * usable answer, so trying again may work. `invalid-response`: an answer that
 * must not be trusted. `signed-out`: there is no account, or its sign-in no
 * longer holds.
 */
export type AccountErrorCode =
  | "cancelled"
  | "timeout"
  | "denied"
  | "failed"
  | "unreachable"
  | "invalid-response"
  | "signed-out";

/** Its message never contains a token, a code or a response body. */
export class AccountError extends Error {
  constructor(
    readonly code: AccountErrorCode,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "AccountError";
  }
}

export const OCTAVO_ERROR_CODES = [
  "invalid_token",
  "insufficient_scope",
  "account_blocked",
  "plan_closed",
  "invalid_request",
  "model_not_found",
  "not_found",
  "already_subscribed",
  "payment_failed",
  "plan_change_unavailable",
  "referrals_closed",
  "trial_unavailable",
  "trial_in_review",
  "usage_limit_reached",
  "model_limit_reached",
  "rate_limited",
  "upstream_error",
  "unavailable",
] as const;
export type OctavoErrorCode = (typeof OCTAVO_ERROR_CODES)[number];

export class OctavoError extends Error {
  readonly status: number;
  /** When a used-up allowance returns. */
  readonly resetsAt?: string;
  readonly retryAfterMs?: number;
  /** The id of the smallest plan that has what was asked for. */
  readonly plan?: string;

  constructor(
    readonly code: OctavoErrorCode,
    details: {
      status: number;
      message?: string;
      resetsAt?: string;
      retryAfterMs?: number;
      plan?: string;
    },
  ) {
    super(details.message ?? `Octavo returned HTTP ${details.status}.`);
    this.name = "OctavoError";
    this.status = details.status;
    if (details.resetsAt) this.resetsAt = details.resetsAt;
    if (details.retryAfterMs !== undefined)
      this.retryAfterMs = details.retryAfterMs;
    if (details.plan) this.plan = details.plan;
  }
}

/** Something between the client and Octavo answered, or a newer Octavo did. */
function codeForStatus(status: number): OctavoErrorCode {
  switch (status) {
    case 401:
      return "invalid_token";
    case 403:
      return "insufficient_scope";
    case 404:
      return "model_not_found";
    case 429:
      return "rate_limited";
    default:
      return status >= 400 && status < 500 ? "invalid_request" : "unavailable";
  }
}

function retryAfter(response: Response, now: number): number | undefined {
  const value = response.headers.get("retry-after")?.trim();
  if (!value) return undefined;
  const delay = /^\d+(\.\d+)?$/.test(value)
    ? Number(value) * 1000
    : Date.parse(value) - now;
  return Number.isFinite(delay) ? Math.max(0, delay) : undefined;
}

/** Reads a failed answer of Octavo, using up its body. */
export async function readOctavoError(
  response: Response,
  now = Date.now(),
): Promise<OctavoError> {
  const body = await readJson(response);
  const error = isRecord(body) && isRecord(body.error) ? body.error : {};
  const known = OCTAVO_ERROR_CODES.find((code) => code === error.code);
  return new OctavoError(known ?? codeForStatus(response.status), {
    status: response.status,
    // Only Octavo's own words; what a proxy wrote is not for people.
    message: known && text(error.message),
    resetsAt: isoTime(error.resetsAt),
    retryAfterMs: retryAfter(response, now),
    plan: known && text(error.plan),
  });
}
